// End-to-end check in a real browser with the public APIs mocked.
// Run: python3 -m http.server 8765 &  then  node tests/e2e.cjs [outdir]
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || '.';
const APP = 'http://localhost:8765/';

const day = i => { const d = new Date(Date.now() - i * 864e5); return d.toISOString().slice(0, 10); };
const mocks = {
  'api.frankfurter.app': () => {
    const rates = {}; for (let i = 30; i >= 0; i--) rates[day(i)] = { BRL: +(6.2 + Math.sin(i / 3) * 0.05 + (30 - i) * 0.003).toFixed(4) };
    return { amount: 1, base: 'EUR', start_date: day(30), end_date: day(0), rates };
  },
  'api.open-meteo.com': () => [0, 1].map(k => ({
    current: { temperature_2m: k ? 6.4 : 28.7, apparent_temperature: k ? 3 : 30, weather_code: k ? 61 : 1, is_day: 1, wind_speed_10m: 12 },
    daily: { time: [0, 1, 2, 3, 4].map(i => day(-i)), weather_code: [1, 2, 3, 61, 95], temperature_2m_max: [30, 29, 27, 25, 28], temperature_2m_min: [20, 19, 18, 18, 21], precipitation_probability_max: [5, 10, 40, 80, 60] },
  })),
  'geocoding-api.open-meteo.com': () => ({ results: [{ name: 'Cork', admin1: 'Munster', country_code: 'IE', latitude: 51.9, longitude: -8.47, timezone: 'Europe/Dublin' }] }),
  'api.gdeltproject.org': u => {
    const q = decodeURIComponent(u);
    const all = [
      { url: 'https://g1.globo.com/a', title: 'g1 headline one', seendate: '20261217T143000Z', domain: 'g1.globo.com', sourcecountry: 'Brazil' },
      { url: 'https://g1.globo.com/b', title: 'g1 headline <two> & more', seendate: '20261217T120000Z', domain: 'g1.globo.com', sourcecountry: 'Brazil' },
      { url: 'https://other.com.br/x', title: 'Unchosen Brazilian outlet', seendate: '20261217T120000Z', domain: 'other.com.br', sourcecountry: 'Brazil' },
      { url: 'https://www.rte.ie/c', title: 'RTE headline one', seendate: '20261217T150000Z', domain: 'rte.ie', sourcecountry: 'Ireland' },
      { url: 'https://corkbeo.ie/d', title: 'Cork local headline', seendate: '20261217T110000Z', domain: 'corkbeo.ie', sourcecountry: 'Ireland' },
    ];
    // emulate GDELT filtering
    return { articles: all.filter(a => q.includes('domain:' + a.domain) || q.includes('sourcecountry:' + a.sourcecountry.toLowerCase())) };
  },
  'en.wikipedia.org': u => u.includes('onthisday') ? { events: [
      { text: 'Brazil does something historic.', year: 1822, pages: [{ titles: { normalized: 'Brazil' }, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Brazil' } } }] },
      { text: 'Something unrelated happens in Peru.', year: 1900, pages: [] },
      { text: 'The Irish parliament meets in Dublin.', year: 1919, pages: [{ titles: { normalized: 'Dáil Éireann' }, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/D%C3%A1il_%C3%89ireann' } } }] },
    ] } : { type: 'standard', title: decodeURIComponent(u.split('/').pop()).replace(/_/g, ' '),
      extract: 'Cork is a city in Ireland. It is the second largest city in the Republic of Ireland and sits on the River Lee. Its English Market has traded since 1788 in the city centre.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Cork_(city)' } } },
  'date.nager.at': u => [{ date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), localName: u.includes('/BR') ? 'Natal' : 'Lá Nollag', name: 'Christmas Day', global: true }],
  'wikimedia.org': u => ({ items: [{ country: u.includes('/BR/') ? 'BR' : 'IE', articles: [
    { article: 'Main_Page', project: 'en.wikipedia', views_ceil: 900000, rank: 1 },
    { article: 'Especial:Pesquisar', project: 'pt.wikipedia', views_ceil: 500000, rank: 2 },
    { article: u.includes('/BR/') ? 'Copa_do_Brasil' : 'Six_Nations_Championship', project: u.includes('/BR/') ? 'pt.wikipedia' : 'en.wikipedia', views_ceil: 120000, rank: 3 },
    { article: 'Some_Article', project: u.includes('/BR/') ? 'pt.wikipedia' : 'en.wikipedia', views_ceil: 60000, rank: 4 },
  ] }] }),
};

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const results = [];
  const check = (name, ok) => { results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}`); };

  async function ctx(opts) {
    const c = await browser.newContext(opts);
    await c.route(/^https:\/\//, route => {
      const u = route.request().url(), host = new URL(u).hostname;
      const m = mocks[host];
      if (!m) return route.abort();
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(m(u)) });
    });
    const p = await c.newPage();
    p.on('pageerror', e => errors.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    return { c, p };
  }

  // ---- phone: setup flow
  const { c, p } = await ctx({ ...devices['Pixel 7'], colorScheme: 'dark' });
  await p.goto(APP);
  await p.fill('#pk-home', 'São');
  await p.click('#pk-home-list button >> text=São Paulo');
  check('home city picked from offline presets', (await p.textContent('#pk-home-chosen')).includes('São Paulo'));
  await p.waitForTimeout(600);
  check('no stale search results after picking', await p.locator('#pk-home-list li').count() === 0);
  await p.fill('#pk-here', 'Cork');
  await p.waitForSelector('#pk-here-list button');
  await p.click('#pk-here-list button >> nth=0');
  check('news question appears after both places', await p.isVisible('#news-pick'));
  await p.click('fieldset[data-k=home] .chip-t >> text=g1');
  await p.click('fieldset[data-k=here] .chip-t >> text=RTÉ');
  await p.fill('#add-here', 'https://www.corkbeo.ie/news');
  await p.click('[data-add=here]');
  check('custom outlet added and cleaned', await p.isVisible('fieldset[data-k=here] [data-d="corkbeo.ie"][aria-pressed=true]'));
  await p.fill('#add-home', 'not a site');
  await p.click('[data-add=home]');
  check('invalid site rejected with message', (await p.textContent('#add-home-msg')).includes("doesn't look like"));
  await p.screenshot({ path: `${OUT}/01-setup-phone.png`, fullPage: true });
  await p.click('#setup-go');
  await p.waitForSelector('#t-home');
  await p.waitForSelector('.rate .big');
  await p.waitForTimeout(400);
  check('clocks render', /\d\d:\d\d/.test(await p.textContent('#t-home')));
  check('time difference shown', /[34]h/.test(await p.textContent('#t-diff')));
  check('exchange rate shown (EUR→BRL)', (await p.textContent('.rate')).includes('EUR') && (await p.textContent('.rate')).includes('BRL'));
  check('weather temp in clock subline', (await p.textContent('#t-home-sub')).includes('29°'));
  check('DST note present', (await p.textContent('#t-dst')).includes('Cork moves clocks'));
  check('flight links prefilled ORK→GRU', (await p.getAttribute('#fl-links a >> nth=2', 'href')).includes('ORK-GRU'));
  const fold = await p.evaluate(() => ({ vh: innerHeight, fxTop: document.querySelector('.rate').getBoundingClientRect().bottom }));
  check(`time + rate visible without scrolling on phone (rate bottom ${Math.round(fold.fxTop)} / ${fold.vh})`, fold.fxTop <= fold.vh);
  await p.screenshot({ path: `${OUT}/02-main-phone.png` });
  await p.screenshot({ path: `${OUT}/03-main-phone-full.png`, fullPage: true });

  // headlines card
  await p.waitForSelector('#card-news .news li');
  const hl = await p.textContent('#card-news');
  check('headlines: chosen outlets only, both sides', hl.includes('g1 headline one') && hl.includes('RTE headline one') && hl.includes('Cork local headline') && !hl.includes('Unchosen'));
  check('headlines: titles escaped', hl.includes('g1 headline <two> & more'));
  await p.locator('#card-news').screenshot({ path: `${OUT}/11-headlines-phone.png` });

  // Mala notes: cycle until a Wikipedia fact and a holiday show up
  await p.waitForTimeout(300);
  const seen = new Set(); let wiki = false;
  for (let i = 0; i < 25; i++) {
    seen.add(await p.textContent('#bubble .note-k'));
    if (await p.locator('#bubble a[href*="wikipedia.org"]').count()) wiki = true;
    await p.click('#mala');
  }
  const kinds = [...seen].join(' | ');
  check(`Mala delivers tips, holidays and Wikipedia facts (${kinds})`, /quick tip/.test(kinds) && /holiday ahead/.test(kinds) && /on this day/.test(kinds) && /did you know/.test(kinds) && wiki);
  const days = await p.evaluate(() => 1);
  await p.click('#note-next');
  check('Next note button works', !!(await p.textContent('#bubble .note-t')));

  // converter + swap
  await p.fill('#fx-amt', '250');
  const out = await p.textContent('#fx-out');
  check(`converter works (250 EUR = ${out} BRL)`, parseFloat(out.replace(/,/g, '')) > 1000);
  await p.click('#fx-swap');
  check('swap shows BRL→EUR', (await p.textContent('.rate')).startsWith('1 BRL'));

  // fare log
  await p.click('.fares summary');
  await p.fill('#fare-p', '689');
  await p.click('#fare-form button');
  check('fare logged', (await p.textContent('.fares summary')).includes('689.00'));

  // Pixo
  const q1 = await p.textContent('#bubble'); await p.click('#mala'); const q2 = await p.textContent('#bubble');
  check('Mala talks and changes note', q1 && q2 && q1 !== q2);

  // panels
  await p.click('[data-tile=weather]'); await p.waitForSelector('.wx-days');
  check('weather panel', (await p.textContent('#sheet-body')).includes('Cork'));
  await p.screenshot({ path: `${OUT}/04-weather-phone.png` });
  await p.click('#sheet-close');
  await p.click('[data-tile=news-home]'); await p.waitForSelector('.news');
  const news = await p.textContent('#sheet-body');
  check('news panel from home: chosen outlet only', news.includes('g1 headline one') && !news.includes('RTE') && !news.includes('Unchosen'));
  await p.screenshot({ path: `${OUT}/05-news-phone.png` });
  await p.click('#sheet-close');
  await p.click('[data-tile=trending]'); await p.waitForSelector('.trend');
  const tr = await p.textContent('#sheet-body');
  check('trending filters main pages', tr.includes('Copa do Brasil') && tr.includes('Six Nations') && !tr.includes('Main Page') && !tr.includes('Especial'));
  await p.click('#sheet-close');
  await p.click('[data-tile=settings]'); await p.waitForSelector('#set-order');
  await p.click('[data-mv="0"][data-d="1"]'); // move time down
  check('reorder cards (money first)', await p.evaluate(() => document.querySelector('#main .card').id === 'card-fx'));
  await p.uncheck('[data-tile-vis=mala]');
  check('hide a bottom button', await p.evaluate(() => !document.querySelector('[data-tile=mala]')));
  await p.click('#set-outlets fieldset[data-k=home] [data-d="g1.globo.com"]');
  check('untick outlet in settings → general news from Brazil', await p.evaluate(() => JSON.parse(localStorage.getItem('bridge:settings')).news.home.length === 0));
  await p.uncheck('#set-h24');
  check('12-hour clock', /[ap]m/i.test(await p.textContent('#t-home')));
  await p.screenshot({ path: `${OUT}/06-settings-phone.png` });
  await p.click('#sheet-close');

  // reload keeps settings
  await p.reload(); await p.waitForSelector('#t-home');
  check('settings persist after reload', await p.evaluate(() => document.querySelector('#main .card').id === 'card-fx'));

  // offline: API failure → cached data
  await c.unroute(/^https:\/\//); await c.route(/^https:\/\//, r => r.abort());
  await p.reload(); await p.waitForSelector('.rate .big');
  check('offline: recent saved rate still shown', (await p.textContent('.rate')).includes('BRL'));
  await p.click('#fx-refresh'); await p.waitForSelector('#fx-body .warn');
  check('offline refresh: marked as saved copy, no crash', (await p.textContent('#fx-body')).includes('Offline'));
  await c.close();

  // ---- desktop, light theme
  const d = await ctx({ viewport: { width: 1280, height: 860 }, colorScheme: 'light' });
  await d.p.goto(APP);
  await d.p.evaluate(() => localStorage.setItem('bridge:settings', JSON.stringify({
    home: { name: 'São Paulo', admin1: 'São Paulo', cc: 'BR', lat: -23.55, lon: -46.63, tz: 'America/Sao_Paulo' },
    here: { name: 'Dublin', admin1: 'Leinster', cc: 'IE', lat: 53.35, lon: -6.26, tz: 'Europe/Dublin' } })));
  await d.p.reload(); await d.p.waitForSelector('.rate .big'); await d.p.waitForTimeout(300);
  await d.p.screenshot({ path: `${OUT}/07-main-desktop-light.png` });
  await d.p.emulateMedia({ colorScheme: 'dark' });
  await d.p.screenshot({ path: `${OUT}/08-main-desktop-dark.png` });
  // no-cache + offline: must not crash
  const e = await ctx({ viewport: { width: 400, height: 800 } });
  await e.c.unroute(/^https:\/\//); await e.c.route(/^https:\/\//, r => r.abort());
  await e.p.goto(APP);
  await e.p.evaluate(() => localStorage.setItem('bridge:settings', JSON.stringify({
    home: { name: 'Manaus', admin1: 'Amazonas', cc: 'BR', lat: -3.12, lon: -60.02, tz: 'America/Manaus' },
    here: { name: 'Lisbon', admin1: 'Lisboa', cc: 'PT', lat: 38.72, lon: -9.14, tz: 'Europe/Lisbon' } })));
  await e.p.reload(); await e.p.waitForSelector('#fx-body .err');
  check('offline with no cache: clear error, clocks still work', /\d\d:\d\d/.test(await e.p.textContent('#t-home')));


  // ---- Android app mode: headlines come from Google News through the native /__fetch bridge
  const rss = items => `<?xml version="1.0"?><rss><channel>${items.map(([t, src, site, h]) =>
    `<item><title>${t} - ${src}</title><link>https://news.google.com/rss/articles/${encodeURIComponent(t)}</link>` +
    `<pubDate>${new Date(Date.now() - h * 36e5).toUTCString()}</pubDate><source url="https://${site}">${src}</source></item>`).join('')}</channel></rss>`;
  const feeds = {
    'g1.globo.com': [['Synthetic g1 story number one', 'g1', 'g1.globo.com', 1], ['Synthetic g1 story number two', 'g1', 'g1.globo.com', 3]],
    'poder360.com.br': [['Synthetic Poder360 story one', 'Poder360', 'poder360.com.br', 2], ['Synthetic Poder360 story two', 'Poder360', 'poder360.com.br', 4]],
    'rte.ie': [['Synthetic RTE story number one', 'RTÉ', 'rte.ie', 1]],
    top: [['Synthetic Irish top story one', 'Irish Examiner', 'irishexaminer.com', 1]],
  };
  const a = await ctx({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1 });
  const asked = [];
  await a.c.addInitScript(() => { window.MALABRIDGE_APK = true; });
  await a.c.route(/\/__fetch\?/, route => {
    const feed = new URL(route.request().url()).searchParams.get('url'); asked.push(feed);
    const q = new URL(feed).searchParams.get('q') || '';
    const site = (q.match(/site:(\S+)/) || [])[1];
    if (site && !feeds[site]) return route.fulfill({ status: 502, body: 'down' });
    route.fulfill({ status: 200, contentType: 'text/xml', body: rss(site ? feeds[site] : feeds.top) });
  });
  await a.p.goto(APP);
  await a.p.evaluate(() => localStorage.setItem('bridge:settings', JSON.stringify({
    home: { name: 'São Paulo', admin1: 'São Paulo', cc: 'BR', lat: -23.55, lon: -46.63, tz: 'America/Sao_Paulo' },
    here: { name: 'Dublin', admin1: 'Leinster', cc: 'IE', lat: 53.35, lon: -6.26, tz: 'Europe/Dublin' },
    news: { home: ['poder360.com.br', 'g1.globo.com', 'cnnbrasil.com.br'], here: [] } })));
  await a.p.reload(); await a.p.waitForSelector('#card-news a[href^="https://news.google.com/"]', { timeout: 10000 });
  const ahl = await a.p.textContent('#card-news');
  check('app: one Google News request per outlet, top stories when none chosen',
    asked.filter(u => u.includes('site%3A') || u.includes('site:')).length === 3 && asked.some(u => /news\.google\.com\/rss\?hl=en-IE/.test(u)));
  const firstTwo = await a.p.evaluate(() => [...document.querySelectorAll('#card-news a')].map(x => x.textContent).filter(t => /Synthetic (g1|Poder360)/.test(t)).slice(0, 2).join('|'));
  check(`app: outlets mixed, not one outlet first (${firstTwo.replace(/Synthetic /g, '')})`, /g1/.test(firstTwo) && /Poder360/.test(firstTwo));
  check('app: a failing outlet does not hide the others; Ireland shows top stories', ahl.includes('Synthetic Irish top story one') && !ahl.includes("Couldn't load"));
  check('app: source suffix stripped from titles', !ahl.includes('number one - g1'));
  // the seconds and the time-difference box must not touch on a narrow phone
  for (const h24 of [true, false]) {
    await a.p.evaluate(v => { const s = JSON.parse(localStorage.getItem('bridge:settings')); s.h24 = v; localStorage.setItem('bridge:settings', JSON.stringify(s)); }, h24);
    await a.p.reload(); await a.p.waitForSelector('#t-home'); await a.p.waitForTimeout(1200);
    const hit = await a.p.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect();
      const ov = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom;
      const H = r('#t-home'), D = r('.gap'), E = r('#t-here');
      return ov(H, D) || ov(E, D) || ov(H, E) || document.querySelector('#t-home').scrollWidth > document.querySelector('#t-home').clientWidth + 1;
    });
    check(`clock and time-difference box don't collide at 360px (${h24 ? '24h' : '12h'})`, !hit);
  }
  await a.c.close();

  await browser.close();
  const real = errors.filter(x => !/ERR_FAILED|net::|Failed to load resource/.test(x));
  console.log(results.join('\n'));
  console.log(real.length ? 'JS ERRORS:\n' + real.join('\n') : 'No JS errors');
  process.exit(results.some(r => r.startsWith('FAIL')) || real.length ? 1 : 0);
})();
