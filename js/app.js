import { localParts, diffMinutes, fmtDuration, nextTransition, dayRelation, callState, hourMap } from './time.js';
import * as API from './services.js';
import { CITIES, countryName, currencyOf, wikiLang, nearestAirport, newsPresets, cleanDomain, outletLabel, placeWords } from './data.js';
import { MALA_SVG, buildNotes, NOTE_LABEL } from './mascot.js';

const VERSION = '0.2.1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------------------------------------------------------------- settings
const KEY = 'bridge:settings';
const DEF = {
  home: null, here: null,
  order: ['time', 'fx', 'flights', 'news'], hide: [],
  tiles: ['weather', 'news-home', 'news-here', 'trending', 'settings', 'mala'], hideTiles: [],
  h24: true, theme: 'auto', fxDir: 'here', amount: 100,
  air: { home: '', here: '' }, flDir: 'here', flOut: '', flBack: '',
  feeds: { home: [], here: [] }, fares: [], news: { home: [], here: [] },
};
let S = load();
function load() {
  try {
    const s = { ...structuredClone(DEF), ...JSON.parse(localStorage.getItem(KEY)) };
    for (const k of DEF.order) if (!s.order.includes(k)) s.order.push(k); // cards added in later versions
    s.tiles = s.tiles.map(t => t === 'pixo' ? 'mala' : t); s.news ||= { home: [], here: [] };
    return s;
  }
  catch { return structuredClone(DEF); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

// ---------------------------------------------------------------- icons
const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  refresh: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  swap: ic('<path d="M7 7h13l-4-4M17 17H4l4 4"/>'),
  close: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
  up: ic('<path d="m6 15 6-6 6 6"/>'), down: ic('<path d="m6 9 6 6 6-6"/>'),
  plane: ic('<path d="M10.5 20.5 12 15l-6-1-2 2-1-.5 1.5-3L3 9.5l1-.5 2 2 6-1-1.5-5.5 1.5-.5 4 6 4-.5a1.6 1.6 0 0 1 0 3.2l-4-.5-4 6Z"/>'),
  ext: ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  weather: ic('<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M2.5 8H1M3.8 3.8l1 1M12.2 3.8l-1 1"/><path d="M8 20h9a4 4 0 0 0 0-8 5 5 0 0 0-9.6 1.5A3.3 3.3 0 0 0 8 20Z"/>'),
  news: ic('<rect x="3" y="4" width="15" height="16" rx="2"/><path d="M18 8h3v10a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4"/>'),
  trend: ic('<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  suitcase: ic('<rect x="3.5" y="7" width="17" height="13" rx="3"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/><circle cx="9.5" cy="12.5" r=".8" fill="currentColor"/><circle cx="14.5" cy="12.5" r=".8" fill="currentColor"/><path d="M10 15.5q2 1.6 4 0"/>'),
};

// Weather codes (WMO) → label + tiny glyph
const WX = c => c === 0 ? ['Clear', '☀'] : c <= 2 ? ['Partly cloudy', '⛅'] : c === 3 ? ['Overcast', '☁'] : c <= 48 ? ['Fog', '≋']
  : c <= 57 ? ['Drizzle', '☂'] : c <= 67 ? ['Rain', '☂'] : c <= 77 ? ['Snow', '❄'] : c <= 82 ? ['Showers', '☂'] : c <= 86 ? ['Snow showers', '❄'] : ['Thunderstorm', '⚡'];

// ---------------------------------------------------------------- formatting
const fmtCache = {};
function clockFmt(tz) {
  const k = tz + S.h24;
  return fmtCache[k] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: S.h24 ? 'h23' : 'h12' });
}
const dateFmt = tz => fmtCache['d' + tz] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' });
const hh = h => S.h24 ? `${String(h).padStart(2, '0')}:00` : `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
function ago(t) {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
const num = (v, sig = 5) => Number(v).toLocaleString('en-GB', { maximumSignificantDigits: sig });
const money = v => Number(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortDate = s => new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// ---------------------------------------------------------------- boot
const app = $('#app');
function applyTheme() {
  if (S.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = S.theme;
}
function boot() {
  applyTheme();
  if (!S.home || !S.here) showSetup(); else showMain();
}

// ---------------------------------------------------------------- news outlet picker (setup + settings)
const MAX_OUTLETS = 4;
function outletsHTML(sel, places) {
  return ['home', 'here'].map(k => {
    const cc = places[k].cc, pre = newsPresets(cc), chosen = sel[k] || [];
    const custom = chosen.filter(d => !pre.some(p => p.d === d));
    const chips = [...pre.map(p => [p.d, p.l]), ...custom.map(d => [d, d])];
    return `<fieldset class="outlets" data-k="${k}">
      <legend>${k === 'home' ? 'From' : 'In'} ${esc(countryName(cc))}</legend>
      ${chips.length ? `<div class="chips">${chips.map(([d, l]) => `<button type="button" class="chip-t" data-d="${esc(d)}" aria-pressed="${chosen.includes(d)}">${chosen.includes(d) ? '✓ ' : ''}${esc(l)}</button>`).join('')}</div>` : ''}
      <div class="add-outlet">
        <label class="sr-only" for="add-${k}">Add a news website from ${esc(countryName(cc))}</label>
        <input id="add-${k}" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="${pre.length ? 'Another site, e.g. ' + esc(pre.at(-1).d) : 'Type a website, e.g. news.example.com'}">
        <button type="button" class="btn" data-add="${k}">Add</button>
      </div>
      <p class="small muted" id="add-${k}-msg" aria-live="polite">${chosen.length ? `${chosen.length} of ${MAX_OUTLETS} chosen.` : 'None chosen: you get general news from the whole country.'}</p>
    </fieldset>`;
  }).join('');
}
/** Wire chip toggles + "Add" inside `root`. Calls onChange after each change. */
function bindOutlets(root, sel, places, onChange) {
  const redraw = (k, focusSel) => {
    const fs = root.querySelector(`fieldset.outlets[data-k="${k}"]`);
    const tmp = document.createElement('div'); tmp.innerHTML = outletsHTML(sel, places);
    fs.replaceWith(tmp.querySelector(`fieldset[data-k="${k}"]`));
    if (focusSel) root.querySelector(focusSel)?.focus();
  };
  root.addEventListener('click', e => {
    const chip = e.target.closest('.chip-t'), add = e.target.closest('[data-add]');
    if (chip) {
      const k = chip.closest('fieldset').dataset.k, d = chip.dataset.d, list = sel[k] ||= [];
      if (list.includes(d)) sel[k] = list.filter(x => x !== d);
      else if (list.length < MAX_OUTLETS) list.push(d);
      else { root.querySelector(`#add-${k}-msg`).textContent = `Up to ${MAX_OUTLETS} per country. Untick one first.`; return; }
      redraw(k, `fieldset[data-k="${k}"] [data-d="${CSS.escape(d)}"]`); onChange();
    }
    if (add) {
      const k = add.dataset.add, inp = root.querySelector(`#add-${k}`), d = cleanDomain(inp.value), list = sel[k] ||= [];
      const msg = root.querySelector(`#add-${k}-msg`);
      if (!d) { msg.textContent = "That doesn't look like a website. Try something like rte.ie"; inp.focus(); return; }
      if (list.length >= MAX_OUTLETS) { msg.textContent = `Up to ${MAX_OUTLETS} per country. Untick one first.`; return; }
      if (!list.includes(d)) list.push(d);
      redraw(k, `#add-${k}`); onChange();
    }
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id?.startsWith('add-')) { e.preventDefault(); root.querySelector(`[data-add="${e.target.id.slice(4)}"]`).click(); }
  });
}

// ---------------------------------------------------------------- setup
function showSetup(back) {
  stopTick();
  const pick = { home: S.home, here: S.here };
  const sel = { home: [...(S.news.home || [])], here: [...(S.news.here || [])] };
  app.innerHTML = `
  <main class="setup" id="main">
    <div class="card setup-card">
      <div class="setup-hello">
        <div class="mala mala-lg" aria-hidden="true">${MALA_SVG}</div>
        <p class="bubble static">hi, I'm Mala. three quick questions and we're packed.<br>no account, no email. it all stays on this device.</p>
      </div>
      ${['home', 'here'].map((k, i) => `
      <div class="picker" data-k="${k}">
        <h2><label for="pk-${k}"><span class="step">${i + 1}</span>${k === 'home' ? 'Where are you from?' : 'Where do you live now?'}</label></h2>
        <input id="pk-${k}" type="search" autocomplete="off" spellcheck="false" placeholder="Type a city, e.g. ${k === 'home' ? 'São Paulo' : 'Cork'}" aria-describedby="pk-${k}-chosen">
        <ul class="results" id="pk-${k}-list" aria-label="Matching cities"></ul>
        <p class="chosen" id="pk-${k}-chosen" aria-live="polite"></p>
      </div>`).join('')}
      <div class="news-pick" id="news-pick" hidden>
        <h2><span class="step">3</span>Which news do you read?</h2>
        <p class="muted small">Pick the newspapers or websites you trust, or skip this for general news from each country. You can change it later.</p>
        <div id="outlets"></div>
      </div>
      <div class="setup-actions">
        ${back ? '<button class="btn ghost" id="setup-cancel" type="button">Cancel</button>' : ''}
        <button class="btn primary" id="setup-go" type="button" disabled>Let's go</button>
      </div>
    </div>
  </main>`;

  const drawOutlets = () => {
    const ready = pick.home && pick.here;
    $('#news-pick').hidden = !ready;
    if (ready) $('#outlets').innerHTML = outletsHTML(sel, pick);
  };
  bindOutlets($('#outlets'), sel, pick, () => {});
  const show = k => {
    const p = pick[k];
    $(`#pk-${k}-chosen`).innerHTML = p ? `<span class="chip">✓ ${esc(p.name)}${p.admin1 ? ', ' + esc(p.admin1) : ''} · ${esc(countryName(p.cc))}</span>` : '';
    $('#setup-go').disabled = !(pick.home && pick.here);
  };
  ['home', 'here'].forEach(k => {
    show(k);
    const input = $(`#pk-${k}`), list = $(`#pk-${k}-list`);
    let timer, seq = 0, results = [];
    const draw = () => {
      list.innerHTML = results.map((r, i) => `<li><button type="button" data-i="${i}"><b>${esc(r.name)}</b><span>${esc([r.admin1, countryName(r.cc)].filter(Boolean).join(', '))}</span></button></li>`).join('');
    };
    input.addEventListener('input', () => {
      const q = norm(input.value.trim());
      clearTimeout(timer);
      if (q.length < 2) { results = []; draw(); return; }
      results = CITIES.filter(c => norm(c.name).includes(q) || norm(countryName(c.cc)).startsWith(q)).slice(0, 6);
      draw();
      const my = ++seq;
      timer = setTimeout(async () => {
        try {
          const online = await API.geocode(input.value.trim());
          if (my !== seq) return;
          const seen = new Set(results.map(r => r.name + r.cc));
          results = results.concat(online.filter(r => !seen.has(r.name + r.cc))).slice(0, 8);
          draw();
        } catch { /* offline: presets only */ }
      }, 350);
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      clearTimeout(timer); seq++; // drop any search still in flight
      const prevCC = pick[k]?.cc;
      pick[k] = results[+b.dataset.i];
      if (prevCC && prevCC !== pick[k].cc) sel[k] = [];
      input.value = ''; results = []; draw(); show(k); drawOutlets();
      (k === 'home' ? $('#pk-here') : $('#news-pick h2')).focus?.();
    });
  });
  drawOutlets();
  $('#setup-go').addEventListener('click', () => {
    const changed = S.home?.tz !== pick.home.tz || S.here?.tz !== pick.here.tz || S.home?.cc !== pick.home.cc || S.here?.cc !== pick.here.cc;
    S.home = pick.home; S.here = pick.here; S.news = sel;
    if (changed) S.air = { home: '', here: '' };
    save(); showMain();
  });
  $('#setup-cancel')?.addEventListener('click', showMain);
  if (!back) $('#pk-home').focus();
}

// ---------------------------------------------------------------- main screen
let tickTimer = null, lastMinute = -1, lastHour = -1, fxData = null, wxData = null, notes = [], noteIdx = 0, lore = [], holidayNotes = [], dstSoon = '';
const stopTick = () => { clearInterval(tickTimer); tickTimer = null; };

function showMain() {
  const { home, here } = S;
  const cards = { time: timeCard, fx: fxCard, flights: flightCard, news: newsCard };
  app.innerHTML = `
  ${API.DEMO ? '<p class="demo-bar">Preview with sample rates, weather, headlines and facts. Clocks are live. The installed app fetches real data.</p>' : ''}
  <header class="top">
    <div class="brand">
      <p class="logo"><span aria-hidden="true">~/</span>mala<span class="logo-b">bridge</span></p>
      <p class="route">${esc(home.name)} <span aria-hidden="true">⇄</span><span class="sr-only">and</span> ${esc(here.name)}</p>
    </div>
    <button class="mala" id="mala" type="button" aria-label="Mala the suitcase. Tap for the next note." aria-controls="bubble">${MALA_SVG}</button>
    <div class="bubble note" id="bubble" aria-live="polite" aria-atomic="true"></div>
  </header>
  <main id="main" class="grid">
    ${S.order.filter(k => !S.hide.includes(k) && cards[k]).map(k => cards[k]()).join('')}
  </main>
  <nav class="tiles" aria-label="More tools">
    ${S.tiles.filter(k => !S.hideTiles.includes(k) || k === 'settings').map(tileHTML).join('')}
  </nav>
  <footer class="foot">
    <p>No accounts. No tracking. Nothing leaves this device except requests to public data sources.</p>
    <p><button class="link" id="install" type="button" hidden>Install app</button> <a href="https://github.com/MalaBridge/migrant-dashboard-app" id="src" rel="noopener noreferrer">Source code</a> · MIT licence · v${VERSION}</p>
  </footer>`;

  scrollTo(0, 0);
  bindMain();
  lastMinute = lastHour = -1;
  tick(); stopTick(); tickTimer = setInterval(tick, 1000);
  loadFx(); loadWx(); loadNews(); loadLore();
  sayNote(true);
  if (deferredInstall) $('#install').hidden = false;
}

function tileHTML(k) {
  const { home, here } = S;
  const t = {
    weather: [I.weather, 'Weather', `${home.name} & ${here.name}`],
    'news-home': [I.news, `News from ${countryName(home.cc)}`, S.news.home?.length ? S.news.home.map(d => outletLabel(home.cc, d)).join(', ') : 'Headlines from back home'],
    'news-here': [I.news, `News in ${countryName(here.cc)}`, S.news.here?.length ? S.news.here.map(d => outletLabel(here.cc, d)).join(', ') : 'What is happening here'],
    trending: [I.trend, 'Trending', 'What both countries are reading'],
    settings: [I.gear, 'Customise', 'Places, news, layout'],
    mala: [I.suitcase, 'About Mala', 'And this app'],
  }[k];
  if (!t) return '';
  return `<button class="tile card" type="button" data-tile="${k}">
    <span class="tile-ic">${t[0]}</span><span class="tile-t">${esc(t[1])}</span><span class="tile-s" id="tile-s-${k}">${esc(t[2])}</span></button>`;
}

function bindMain() {
  $('#mala').addEventListener('click', () => sayNote());
  $('#bubble').addEventListener('click', e => { if (e.target.closest('#note-next')) sayNote(); });
  $('.tiles').addEventListener('click', e => {
    const b = e.target.closest('[data-tile]'); if (!b) return;
    ({ weather: openWeather, 'news-home': () => openNews('home'), 'news-here': () => openNews('here'), trending: openTrending, settings: openSettings, mala: openAbout })[b.dataset.tile]?.();
  });
  $('#fx-refresh')?.addEventListener('click', () => loadFx(true));
  $('#news-refresh')?.addEventListener('click', () => loadNews(true));
  $('#card-news')?.addEventListener('click', e => {
    const m = e.target.closest('[data-more]'); if (m) openNews(m.dataset.more);
    if (e.target.closest('#news-sources')) openSettings('news');
  });
  $('#install').addEventListener('click', async () => { if (!deferredInstall) return; deferredInstall.prompt(); deferredInstall = null; $('#install').hidden = true; });
  bindFlights();
}

// ---------------------------------------------------------------- Mala's notes
function noteCtx() {
  const p = localParts(S.home.tz);
  return {
    offline: !navigator.onLine, homeName: S.home.name,
    homeTime: clockFmt(S.home.tz).format(new Date()), homeState: callState(p.hour),
    fxMove: fxData?.series?.length > 5 ? fxMove(fxData) : null, fxFrom: currencyOf(S.here.cc),
    dstSoon, holidays: holidayNotes, lore,
  };
}
function sayNote(first) {
  const b = $('#bubble'); if (!b) return;
  if (first || !notes.length) { notes = buildNotes(noteCtx()); noteIdx = 0; }
  else if (++noteIdx >= notes.length) { notes = buildNotes(noteCtx()); noteIdx = 0; }
  const n = notes[noteIdx]; if (!n) return;
  const host = n.url ? (n.url.includes('wikipedia.org') ? 'Wikipedia' : new URL(n.url).hostname) : '';
  b.innerHTML = `<p class="note-k">${esc(NOTE_LABEL[n.k] || '')}${n.place ? ' · ' + esc(n.place) : ''}</p>
    <p class="note-t">${esc(n.t)}</p>
    <p class="note-f">${n.url ? `<a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">Read on ${esc(host)}<span class="sr-only"> (opens in browser)</span></a>` : '<span></span>'}
    <button class="link" type="button" id="note-next">Next note <span aria-hidden="true">›</span></button></p>`;
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
async function loadLore() {
  const places = ['home', 'here'].map(k => ({ name: S[k].name, country: countryName(S[k].cc), words: placeWords(S[k]) }));
  const [l, ...hs] = await Promise.allSettled([API.getLore(places), API.getHolidays(S.home.cc), API.getHolidays(S.here.cc)]);
  lore = l.status === 'fulfilled' ? l.value.items : [];
  holidayNotes = [];
  hs.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    const cc = (i ? S.here : S.home).cc, h = r.value.items[0]; if (!h) return;
    const days = Math.round((new Date(h.date + 'T12:00:00') - new Date(ymd(new Date()) + 'T12:00:00')) / 864e5);
    if (days > 30) return;
    const name = h.local && h.local !== h.name ? `${h.name} (${h.local})` : h.name;
    const when = new Date(h.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    holidayNotes.push(days === 0 ? `Today is a public holiday in ${countryName(cc)}: ${name}. Banks and many offices are closed.`
      : `Public holiday in ${countryName(cc)} on ${when}, in ${days} day${days === 1 ? '' : 's'}: ${name}. Banks close, and family may be free to call.`);
  });
  notes = buildNotes(noteCtx()).filter((n, i) => i > 0 || true);
  noteIdx = Math.min(noteIdx, notes.length - 1);
}

// ---------------------------------------------------------------- Headlines card
function newsSides() {
  return { home: { cc: S.home.cc, domains: S.news.home || [] }, here: { cc: S.here.cc, domains: S.news.here || [] } };
}
function newsCard() {
  return `<section class="card newscard" id="card-news" aria-labelledby="h-news">
    <div class="card-h"><h2 id="h-news">Headlines</h2><button class="icon-btn" id="news-refresh" type="button" aria-label="Refresh headlines">${I.refresh}</button></div>
    <div id="news-body"><p class="muted">Fetching headlines…</p></div>
  </section>`;
}
const sourceNames = k => (S.news[k] || []).map(d => outletLabel(S[k].cc, d));
async function loadNews(force) {
  const body = $('#news-body'); if (!body) return;
  $('#news-refresh')?.classList.add('spin');
  try {
    const d = await API.getNews(newsSides(), { force });
    body.innerHTML = `<div class="news-cols">${['home', 'here'].map(k => {
      const list = (d.by?.[k] || []).slice(0, 5), names = sourceNames(k);
      return `<div class="news-col">
        <h3>${esc(countryName(S[k].cc))} <span class="muted">${names.length ? '· ' + esc(names.join(', ')) : '· all outlets'}</span></h3>
        ${list.length ? `<ul class="news">${list.map(newsItem).join('')}</ul>`
          : `<p class="muted small">No stories from ${names.length ? esc(names.join(', ')) : 'here'} in the last two days.
             ${(S.news[k] || []).map(dm => `<a href="https://${esc(dm)}" target="_blank" rel="noopener noreferrer">Open ${esc(outletLabel(S[k].cc, dm))}</a>`).join(' · ')}</p>`}
        <button class="link" type="button" data-more="${k}">More from ${esc(countryName(S[k].cc))} <span aria-hidden="true">›</span></button>
      </div>`;
    }).join('')}</div>
    <p class="meta">${d.stale ? '<b class="warn">Offline · saved headlines.</b> ' : ''}Newest first, via ${esc(d.via || 'GDELT open news index')}. Nothing is ranked for engagement · ${esc(ago(d.fetchedAt))} ·
      <button class="link" type="button" id="news-sources">Change sources</button></p>`;
  } catch {
    body.innerHTML = `<p class="err">Couldn't load headlines and there's no saved copy yet. Check your connection and tap refresh.</p>`;
  } finally { $('#news-refresh')?.classList.remove('spin'); }
}

// ---------------------------------------------------------------- Time card
function timeCard() {
  const clock = k => `<div class="clock ${k}">
      <p class="label">${k === 'home' ? 'Home' : 'Here'} · ${esc(S[k].name)}</p>
      <p class="big" id="t-${k}"></p>
      <p class="sub" id="t-${k}-sub"></p></div>`;
  return `<section class="card time${S.h24 ? '' : ' h12'}" id="card-time" aria-labelledby="h-time">
    <div class="card-h"><h2 id="h-time">Time</h2><p class="tag" id="t-tag"></p></div>
    <div class="clocks">${clock('home')}
      <div class="gap" aria-hidden="true"><span class="diff" id="t-diff"></span><span class="gap-sub" id="t-diff-sub"></span></div>
      ${clock('here')}</div>
    <p class="call" id="t-call"></p>
    <div class="daybar" id="t-bar"></div>
    <p class="note" id="t-dst"></p>
  </section>`;
}

function tick() {
  if (!$('#card-time')) { // time card hidden: still refresh hourly things
    return;
  }
  const now = new Date(), { home, here } = S;
  for (const k of ['home', 'here']) {
    const tz = S[k].tz, p = localParts(tz, now);
    $(`#t-${k}`).innerHTML = `${esc(clockFmt(tz).format(now))}<small>:${String(p.second).padStart(2, '0')}</small>`;
  }
  if (now.getMinutes() === lastMinute) return;
  lastMinute = now.getMinutes();

  const d = diffMinutes(home.tz, here.tz, now);
  const ahead = d >= 0 ? here : home;
  $('#t-diff').textContent = d === 0 ? 'same' : `${d > 0 ? '+' : '−'}${fmtDuration(d)}`;
  $('#t-diff-sub').textContent = d === 0 ? 'time' : `${ahead.name} ahead`;
  $('#t-tag').textContent = d === 0 ? 'Same time in both places' : `${ahead.name} is ${fmtDuration(d)} ahead`;

  for (const k of ['home', 'here']) {
    const other = k === 'home' ? here : home, rel = dayRelation(S[k].tz, other.tz, now);
    const w = wxData?.list?.[k === 'home' ? 0 : 1]?.current;
    $(`#t-${k}-sub`).textContent = [dateFmt(S[k].tz).format(now) + (rel < 0 ? ' (yesterday)' : rel > 0 ? ' (tomorrow)' : ''),
      w ? `${Math.round(w.temperature_2m)}° ${WX(w.weather_code)[0].toLowerCase()}` : ''].filter(Boolean).join(' · ');
  }

  const hp = localParts(home.tz, now), st = callState(hp.hour), ht = clockFmt(home.tz).format(now);
  $('#t-call').className = 'call ' + st;
  $('#t-call').innerHTML = `<span class="dot" aria-hidden="true"></span>` + esc({
    good: `Good time to call home. It's ${ht} in ${home.name}.`,
    edge: `It's ${ht} in ${home.name}. Early or late: maybe send a message.`,
    asleep: `It's ${ht} in ${home.name}. They're probably asleep.`,
  }[st]);

  drawDaybar(now);
  if (now.getHours() !== lastHour) { lastHour = now.getHours(); drawDst(now); }
}

function drawDaybar(now) {
  const m = hourMap(S.here.tz, S.home.tz, now), hp = localParts(S.here.tz, now);
  const row = (k, label) => `<div class="db-row"><span class="db-l">${label}</span><div class="db-cells">${m.map(x => `<i class="${callState(x[k])}" title="${hh(x[k])}"></i>`).join('')}</div></div>`;
  const both = m.map((x, i) => callState(x.here) === 'good' && callState(x.home) === 'good' ? i : -1).filter(i => i >= 0);
  let overlap = 'No comfortable overlap today.';
  if (both.length) {
    const a = both[0], b = both[both.length - 1] + 1;
    overlap = `Best overlap: ${hh(m[a].here)}–${hh(m[b % 24].here)} here (${hh(m[a].home)}–${hh(m[b % 24].home)} in ${S.home.name}).`;
  }
  const pos = ((hp.hour + hp.minute / 60) / 24) * 100;
  $('#t-bar').innerHTML = `<div class="db-grid" aria-hidden="true">${row('here', 'Here')}${row('home', 'Home')}
    <span class="db-now" style="left:calc(var(--db-l) + (100% - var(--db-l)) * ${pos / 100})"></span>
    <div class="db-ticks"><span>${hh(0)}</span><span>${hh(6)}</span><span>${hh(12)}</span><span>${hh(18)}</span><span>${hh(0)}</span></div></div>
    <p class="db-text">${esc(overlap)} <span class="legend"><i class="good"></i>awake <i class="edge"></i>early/late <i class="asleep"></i>asleep</span></p>`;
}

function drawDst(now) {
  const cand = ['home', 'here'].map(k => ({ k, t: nextTransition(S[k].tz, now) })).filter(x => x.t).sort((a, b) => a.t.at - b.t.at);
  const el = $('#t-dst');
  if (!cand.length) { el.textContent = 'Neither place changes its clocks in the next year.'; dstSoon = ''; return; }
  const { k, t } = cand[0];
  const p = S[k], dir = t.after > t.before ? 'forward' : 'back';
  const newGap = diffMinutes(S.home.tz, S.here.tz, new Date(t.at.getTime() + 60000));
  const when = t.at.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: p.tz });
  el.textContent = `Next change: ${p.name} moves clocks ${dir} ${fmtDuration(t.after - t.before)} on ${when}. The gap becomes ${newGap === 0 ? 'zero' : fmtDuration(newGap)}.`;
  const days = Math.ceil((t.at - now) / 864e5);
  dstSoon = days <= 30 ? `In ${days} day${days === 1 ? '' : 's'}, ${p.name} moves its clocks ${dir}. The gap becomes ${newGap === 0 ? 'zero' : fmtDuration(newGap)}. Worth telling the family group chat.` : '';
}

// ---------------------------------------------------------------- Money card
function fxCard() {
  return `<section class="card fx" id="card-fx" aria-labelledby="h-fx">
    <div class="card-h"><h2 id="h-fx">Money</h2><button class="icon-btn" id="fx-refresh" type="button" aria-label="Refresh exchange rate">${I.refresh}</button></div>
    <div id="fx-body" aria-live="polite"><p class="muted">Fetching today's rate…</p></div>
  </section>`;
}
function fxPair() {
  const a = currencyOf(S.here.cc), b = currencyOf(S.home.cc);
  return S.fxDir === 'here' ? [a, b] : [b, a];
}
function fxMove(d) {
  const s = d.series, last = s[s.length - 1][1], prev = s[Math.max(0, s.length - 6)][1];
  return (last / prev - 1) * 100;
}
async function loadFx(force) {
  const body = $('#fx-body'); if (!body) return;
  const a = currencyOf(S.here.cc), b = currencyOf(S.home.cc);
  if (a === b) { body.innerHTML = `<p class="same">Both places use ${esc(a)}. Nothing to convert. Lucky you.</p>`; return; }
  $('#fx-refresh')?.classList.add('spin');
  try { fxData = await API.getRate(a, b, { force }); renderFx(); }
  catch (e) { body.innerHTML = `<p class="err">Couldn't get the exchange rate and there's no saved copy yet. Check your connection and tap refresh.</p>`; }
  finally { $('#fx-refresh')?.classList.remove('spin'); }
}
function renderFx() {
  const body = $('#fx-body'); if (!body || !fxData) return;
  const [from, to] = fxPair(), inv = S.fxDir !== 'here';
  const rate = inv ? 1 / fxData.rate : fxData.rate;
  const series = (fxData.series || []).map(([d, r]) => [d, inv ? 1 / r : r]);
  let chg = '', spark = '';
  if (series.length > 5) {
    const last = series.at(-1)[1], prev = series[Math.max(0, series.length - 6)][1], pc = (last / prev - 1) * 100;
    chg = `<p class="chg ${pc >= 0 ? 'up' : 'down'}"><span aria-hidden="true">${pc >= 0 ? '▲' : '▼'}</span> ${Math.abs(pc).toFixed(2)}% <span class="muted">this week</span></p>`;
    const vs = series.map(x => x[1]), lo = Math.min(...vs), hi = Math.max(...vs), rg = hi - lo || 1;
    const pts = vs.map((v, i) => `${(i / (vs.length - 1) * 100).toFixed(2)},${(28 - (v - lo) / rg * 24).toFixed(2)}`).join(' ');
    spark = `<figure class="spark"><svg viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="${esc(`Last ${series.length} rates for ${from} to ${to}: low ${num(lo)}, high ${num(hi)}`)}">
      <polyline points="0,30 ${pts} 100,30" class="area"/><polyline points="${pts}" class="line"/></svg>
      <figcaption><span>${esc(shortDate(series[0][0]))}</span><span>low ${num(lo)} · high ${num(hi)}</span><span>${esc(shortDate(series.at(-1)[0]))}</span></figcaption></figure>`;
  }
  const amt = S.amount;
  body.innerHTML = `
    <div class="fx-top">
      <p class="rate"><span class="unit">1 ${esc(from)} =</span> <span class="big">${num(rate)}</span> <span class="unit">${esc(to)}</span></p>
      ${chg}
    </div>
    ${spark}
    <form class="conv" id="fx-conv" onsubmit="return false">
      <label class="sr-only" for="fx-amt">Amount in ${esc(from)}</label>
      <input id="fx-amt" type="text" inputmode="decimal" value="${esc(amt)}" autocomplete="off">
      <span class="cur">${esc(from)}</span><span class="eq" aria-hidden="true">=</span>
      <output id="fx-out" for="fx-amt" aria-live="polite">${money(amt * rate)}</output><span class="cur">${esc(to)}</span>
      <button class="icon-btn" id="fx-swap" type="button" aria-label="Swap: show ${esc(to)} to ${esc(from)}">${I.swap}</button>
    </form>
    <p class="meta">${fxData.stale ? '<b class="warn">Offline · saved rate.</b> ' : ''}Rate for ${esc(shortDate(fxData.date))} from ${esc(fxData.source)} · checked ${esc(ago(fxData.fetchedAt))}</p>`;
  const inp = $('#fx-amt');
  inp.addEventListener('input', () => {
    const v = parseFloat(inp.value.replace(/\s/g, '').replace(',', '.'));
    $('#fx-out').textContent = isFinite(v) ? money(v * rate) : '—';
    if (isFinite(v)) { S.amount = v; save(); }
  });
  $('#fx-swap').addEventListener('click', () => { S.fxDir = S.fxDir === 'here' ? 'home' : 'here'; save(); renderFx(); $('#fx-swap').focus(); });
}

// ---------------------------------------------------------------- Flights card
function airports() {
  return { home: (S.air.home || nearestAirport(S.home)).toUpperCase(), here: (S.air.here || nearestAirport(S.here)).toUpperCase() };
}
function flightCard() {
  const a = airports();
  if (!S.flOut) { const o = new Date(Date.now() + 30 * 864e5), b = new Date(o.getTime() + 21 * 864e5); S.flOut = ymd(o); S.flBack = ymd(b); }
  const [o, d] = S.flDir === 'here' ? [a.here, a.home] : [a.home, a.here];
  const fares = S.fares.slice(-8).reverse();
  const low = S.fares.length ? S.fares.reduce((m, f) => f.p < m.p ? f : m) : null;
  return `<section class="card flights" id="card-flights" aria-labelledby="h-fl">
    <div class="card-h"><h2 id="h-fl">Flights</h2>
      <button class="route-btn" id="fl-dir" type="button" aria-label="Route ${esc(o)} to ${esc(d)}. Tap to reverse.">${esc(o)} <span aria-hidden="true">→</span> ${esc(d)} ${I.swap}</button></div>
    <div class="fl-dates">
      <label>Leave<input type="date" id="fl-out" value="${esc(S.flOut)}" min="${ymd(new Date())}"></label>
      <label>Return<input type="date" id="fl-back" value="${esc(S.flBack)}" min="${esc(S.flOut)}"></label>
    </div>
    <div class="fl-links" id="fl-links"></div>
    <details class="fares">
      <summary>Your fare log${low ? ` · lowest <b>${esc(low.cur)} ${money(low.p)}</b>` : ''}</summary>
      <form id="fare-form" class="fare-form">
        <label class="sr-only" for="fare-p">Price you saw</label>
        <input id="fare-p" type="text" inputmode="decimal" placeholder="Price you saw" autocomplete="off">
        <label class="sr-only" for="fare-n">Airline or site (optional)</label>
        <input id="fare-n" type="text" placeholder="Where (optional)" autocomplete="off">
        <button class="btn" type="submit">Log</button>
      </form>
      ${fares.length ? `<ul class="fare-list">${fares.map(f => `<li><b>${esc(f.cur)} ${money(f.p)}</b> <span>${esc(f.r)}${f.n ? ' · ' + esc(f.n) : ''}</span> <span class="muted">${esc(shortDate(f.d))}</span> <button class="link" type="button" data-del="${f.id}" aria-label="Delete this fare">remove</button></li>`).join('')}</ul>` : '<p class="muted small">Log prices you spot and see your lowest at a glance. Stored only here.</p>'}
    </details>
    <p class="note">Live fare prices need a paid data feed that tracks you. These buttons open a search already filled in.</p>
  </section>`;
}
function flightLinks() {
  const a = airports(), [o, d] = S.flDir === 'here' ? [a.here, a.home] : [a.home, a.here];
  const out = S.flOut, back = S.flBack && S.flBack >= out ? S.flBack : '';
  const yy = s => s.slice(2).replace(/-/g, '');
  const L = [
    ['Google Flights', `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${o} to ${d} on ${out}${back ? ' through ' + back : ' one way'}`)}`],
    ['Skyscanner', `https://www.skyscanner.net/transport/flights/${o.toLowerCase()}/${d.toLowerCase()}/${yy(out)}/${back ? yy(back) + '/' : ''}`],
    ['Kayak', `https://www.kayak.com/flights/${o}-${d}/${out}${back ? '/' + back : ''}`],
    ['Momondo', `https://www.momondo.com/flight-search/${o}-${d}/${out}${back ? '/' + back : ''}`],
  ];
  return L.map(([n, u]) => `<a class="btn ext" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}${I.ext}<span class="sr-only"> (opens in browser)</span></a>`).join('');
}
function bindFlights() {
  if (!$('#card-flights')) return;
  $('#fl-links').innerHTML = flightLinks();
  const rerender = focusId => { $('#card-flights').outerHTML = flightCard(); bindFlights(); if (focusId) $(focusId)?.focus(); };
  $('#fl-dir').addEventListener('click', () => { S.flDir = S.flDir === 'here' ? 'home' : 'here'; save(); rerender('#fl-dir'); });
  $('#fl-out').addEventListener('change', e => {
    S.flOut = e.target.value;
    if (S.flBack && S.flBack < S.flOut) { S.flBack = ''; $('#fl-back').value = ''; }
    $('#fl-back').min = S.flOut; save(); $('#fl-links').innerHTML = flightLinks();
  });
  $('#fl-back').addEventListener('change', e => { S.flBack = e.target.value; save(); $('#fl-links').innerHTML = flightLinks(); });
  $('#fare-form').addEventListener('submit', e => {
    e.preventDefault();
    const p = parseFloat($('#fare-p').value.replace(/\s/g, '').replace(',', '.'));
    if (!isFinite(p) || p <= 0) { $('#fare-p').focus(); return; }
    const a = airports(), r = S.flDir === 'here' ? `${a.here}→${a.home}` : `${a.home}→${a.here}`;
    S.fares.push({ id: Date.now(), p, cur: currencyOf(S.here.cc), n: $('#fare-n').value.trim().slice(0, 40), d: ymd(new Date()), r });
    S.fares = S.fares.slice(-50); save();
    rerender(); $('#card-flights details').open = true; $('#fare-p').focus();
  });
  $('#card-flights .fare-list')?.addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    S.fares = S.fares.filter(f => f.id !== +b.dataset.del); save();
    rerender(); $('#card-flights details').open = true;
  });
}

// ---------------------------------------------------------------- weather
async function loadWx(force) {
  try {
    wxData = await API.getWeather([S.home, S.here], { force });
    const [h, n] = wxData.list.map(x => x?.current);
    const s = $('#tile-s-weather');
    if (s && h && n) s.textContent = `${S.home.name} ${Math.round(h.temperature_2m)}° · ${S.here.name} ${Math.round(n.temperature_2m)}°`;
    lastMinute = -1; tick();
  } catch { /* weather is optional on the main screen */ }
}

// ---------------------------------------------------------------- sheet (dialog)
const sheet = $('#sheet');
function openSheet(title, html) {
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = html;
  if (!sheet.open) sheet.showModal();
  $('#sheet-body').scrollTop = 0;
}
$('#sheet-close').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener('close', () => { if (S.home && S.here && !$('#main.grid')) return; });

const loading = what => `<p class="muted loading"><span class="spinner" aria-hidden="true"></span>Fetching ${what}…</p>`;

async function openWeather() {
  openSheet('Weather', loading('the forecast'));
  try {
    const d = await API.getWeather([S.home, S.here]);
    wxData = d;
    $('#sheet-body').innerHTML = `<div class="two">${['home', 'here'].map((k, i) => {
      const w = d.list[i]; if (!w?.current) return `<div class="panel"><h3>${esc(S[k].name)}</h3><p class="muted">No forecast for this place.</p></div>`;
      const [lbl, g] = WX(w.current.weather_code);
      return `<div class="panel wx">
        <h3>${esc(S[k].name)}</h3>
        <p class="wx-now"><span class="wx-g" aria-hidden="true">${g}</span><span class="big">${Math.round(w.current.temperature_2m)}°</span></p>
        <p>${lbl} · feels ${Math.round(w.current.apparent_temperature)}° · wind ${Math.round(w.current.wind_speed_10m)} km/h</p>
        <ul class="wx-days">${w.daily.time.map((t, j) => `<li><span>${j === 0 ? 'Today' : new Date(t + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short' })}</span>
          <span aria-hidden="true">${WX(w.daily.weather_code[j])[1]}</span><span class="sr-only">${WX(w.daily.weather_code[j])[0]}</span>
          <span>${Math.round(w.daily.temperature_2m_max[j])}° / ${Math.round(w.daily.temperature_2m_min[j])}°</span>
          <span class="muted">${w.daily.precipitation_probability_max?.[j] ?? '–'}% rain</span></li>`).join('')}</ul>
      </div>`;
    }).join('')}</div>
    <p class="meta">${d.stale ? '<b class="warn">Offline · saved forecast.</b> ' : ''}Open-Meteo · updated ${esc(ago(d.fetchedAt))}</p>`;
  } catch { $('#sheet-body').innerHTML = `<p class="err">Couldn't load the forecast. Check your connection and try again.</p>`; }
}

const newsItem = n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a>
  <span class="meta">${esc(n.source)}${n.time ? ' · ' + esc(ago(n.time)) : ''}</span></li>`;

async function openNews(side) {
  const p = S[side], cc = p.cc, lang = wikiLang(cc), names = sourceNames(side);
  const gn = `https://news.google.com/home?hl=${lang}&gl=${cc}&ceid=${cc}:${lang}`;
  openSheet(side === 'home' ? `News from ${countryName(cc)}` : `News in ${countryName(cc)}`, loading('headlines'));
  const feeds = S.feeds[side] || [];
  let html = `<p class="muted small">${names.length ? 'From ' + esc(names.join(', ')) : 'From all outlets in ' + esc(countryName(cc))}. Newest first.</p>`;
  try {
    const d = await API.getNews(newsSides());
    const list = d.by?.[side] || [];
    html += list.length ? `<ul class="news">${list.map(newsItem).join('')}</ul>` : '<p class="muted">No stories in the last two days.</p>';
    html += `<p class="meta">${d.stale ? '<b class="warn">Offline · saved headlines.</b> ' : ''}Via ${esc(d.via || 'GDELT open news index')} · ${esc(ago(d.fetchedAt))}</p>`;
  } catch { html += `<p class="err">Couldn't load headlines. Check your connection.</p>`; }
  html += `<div id="feeds"></div><p class="row-links">
    ${(S.news[side] || []).map(dm => `<a class="btn ext" href="https://${esc(dm)}" target="_blank" rel="noopener noreferrer">${esc(outletLabel(cc, dm))}${I.ext}</a>`).join('')}
    <a class="btn ext" href="${esc(gn)}" target="_blank" rel="noopener noreferrer">Google News · ${esc(countryName(cc))}${I.ext}</a>
    <button class="btn ghost" type="button" id="news-add">Change sources</button></p>`;
  $('#sheet-body').innerHTML = html;
  $('#news-add').addEventListener('click', () => openSettings('news'));
  for (const url of feeds) {
    const box = document.createElement('section'); box.className = 'feed';
    box.innerHTML = `<h3>${esc(url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60))}</h3><p class="muted">Loading…</p>`;
    $('#feeds').append(box);
    API.getFeed(url).then(items => { box.innerHTML = `<h3>${esc(items[0]?.source || url)}</h3>${items.length ? `<ul class="news">${items.map(newsItem).join('')}</ul>` : '<p class="muted">No items.</p>'}`; })
      .catch(() => { box.innerHTML = `<h3>${esc(url)}</h3><p class="muted">This feed can't be read from here. Some sites block apps from reading their feed.</p>`; });
  }
}

async function openTrending() {
  openSheet('Trending', loading('what people are reading'));
  const parts = await Promise.all(['home', 'here'].map(async k => {
    const cc = S[k].cc;
    const g = `<a class="btn ext" href="https://trends.google.com/trending?geo=${esc(cc)}" target="_blank" rel="noopener noreferrer">Google Trends · ${esc(countryName(cc))}${I.ext}</a>`;
    try {
      const d = await API.getTrending(cc);
      return `<div class="panel"><h3>${esc(countryName(cc))}</h3>
        <ol class="trend">${d.items.map(t => `<li><a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${esc(t.title)}</a> <span class="muted">${num(t.views, 2)} views</span></li>`).join('')}</ol>
        <p class="meta">Most-read on ${esc(d.lang)}.wikipedia from ${esc(countryName(cc))}, ${esc(shortDate(d.date))}${d.stale ? ' · offline copy' : ''}</p>${g}</div>`;
    } catch {
      return `<div class="panel"><h3>${esc(countryName(cc))}</h3><p class="muted">No reading data available right now.</p>${g}</div>`;
    }
  }));
  $('#sheet-body').innerHTML = `<p class="muted small">Real reading counts, not engagement bait. Nobody ranked these for you.</p><div class="two">${parts.join('')}</div>`;
}

function openAbout() {
  openSheet('About Mala', `<div class="about">
    <div class="mala mala-lg" aria-hidden="true">${MALA_SVG}</div>
    <div>
      <p><b>Mala</b> is a small suitcase (<i>mala</i> is Portuguese for suitcase). She's covered in stickers, allergic to algorithms, and full of notes about your two places: tips, upcoming holidays, things that happened on this day, and facts about your cities. Tap her for the next one.</p>
      <p><b>MalaBridge</b> is for people who live between two places. Free and open source. No accounts, no ads, no analytics. Your settings live only on this device.</p>
      <h3>Where the data comes from</h3>
      <ul class="plain">
        <li>Time zones: your device's own time-zone database. Works offline.</li>
        <li>Exchange rates: European Central Bank via Frankfurter, fallback open.er-api.com.</li>
        <li>Weather and city search: Open-Meteo.</li>
        <li>Headlines: in the Android app, Google News RSS filtered to the outlets you chose (fetched without cookies or an account); on the web, the GDELT open news index. Plus any RSS feeds you add.</li>
        <li>Mala's facts: Wikipedia (on this day, and summaries of your cities and countries).</li>
        <li>Public holidays: Nager.Date.</li>
        <li>Trending: Wikimedia's public reading statistics.</li>
        <li>Flights: links to search sites. Nothing is sent until you tap.</li>
      </ul>
    </div></div>`);
}

// ---------------------------------------------------------------- settings
const CARD_NAMES = { time: 'Time zones', fx: 'Money', flights: 'Flights', news: 'Headlines' };
const TILE_NAMES = { weather: 'Weather', 'news-home': 'News from home', 'news-here': 'News here', trending: 'Trending', mala: 'About Mala' };

function openSettings(focus) {
  const a = { home: nearestAirport(S.home), here: nearestAirport(S.here) };
  openSheet('Customise', `
    <section class="set"><h3>Places</h3>
      <p>From <b>${esc(S.home.name)}</b>, ${esc(countryName(S.home.cc))} · Living in <b>${esc(S.here.name)}</b>, ${esc(countryName(S.here.cc))}</p>
      <button class="btn" type="button" id="set-places">Change places</button></section>
    <section class="set" id="set-news"><h3>News sources</h3>
      <p class="muted small">Headlines come only from the outlets you tick. Tick none to get every outlet in that country.</p>
      <div id="set-outlets">${outletsHTML(S.news, S)}</div></section>
    <section class="set"><h3>Top cards</h3><p class="muted small">Order and visibility. The top is what you see first.</p>
      <ul class="order" id="set-order">${S.order.map((k, i) => `<li>
        <label><input type="checkbox" data-card="${k}" ${S.hide.includes(k) ? '' : 'checked'}> ${CARD_NAMES[k]}</label>
        <span><button class="icon-btn" type="button" data-mv="${i}" data-d="-1" aria-label="Move ${CARD_NAMES[k]} up" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
        <button class="icon-btn" type="button" data-mv="${i}" data-d="1" aria-label="Move ${CARD_NAMES[k]} down" ${i === S.order.length - 1 ? 'disabled' : ''}>${I.down}</button></span></li>`).join('')}</ul></section>
    <section class="set"><h3>Bottom buttons</h3>
      <div class="checks">${Object.entries(TILE_NAMES).map(([k, n]) => `<label><input type="checkbox" data-tile-vis="${k}" ${S.hideTiles.includes(k) ? '' : 'checked'}> ${n}</label>`).join('')}</div></section>
    <section class="set"><h3>Display</h3>
      <div class="checks"><label><input type="checkbox" id="set-h24" ${S.h24 ? 'checked' : ''}> 24-hour clock</label></div>
      <label class="field">Theme <select id="set-theme">${['auto', 'dark', 'light'].map(t => `<option value="${t}" ${S.theme === t ? 'selected' : ''}>${{ auto: 'Match my device', dark: 'Dark', light: 'Light' }[t]}</option>`).join('')}</select></label></section>
    <section class="set"><h3>Airports</h3><p class="muted small">Three-letter codes. Leave empty to use the nearest big airport.</p>
      <div class="two-in">
        <label class="field">Home airport <input id="set-air-home" maxlength="3" autocapitalize="characters" value="${esc(S.air.home)}" placeholder="${esc(a.home)}"></label>
        <label class="field">Local airport <input id="set-air-here" maxlength="3" autocapitalize="characters" value="${esc(S.air.here)}" placeholder="${esc(a.here)}"></label></div></section>
    <section class="set" id="set-feeds"><details><summary><h3>Advanced: RSS feeds</h3></summary>
      <p class="muted small">RSS or Atom links, one per line. They show in the News panels. Some sites block apps from reading them.</p>
      <label class="field">From ${esc(countryName(S.home.cc))}<textarea id="set-feeds-home" rows="3" placeholder="https://…/rss">${esc(S.feeds.home.join('\n'))}</textarea></label>
      <label class="field">In ${esc(countryName(S.here.cc))}<textarea id="set-feeds-here" rows="3" placeholder="https://…/rss">${esc(S.feeds.here.join('\n'))}</textarea></label></details></section>
    <section class="set"><h3>Your data</h3><p class="muted small">Everything is stored in this browser only.</p>
      <button class="btn danger" type="button" id="set-wipe">Delete all saved data</button></section>`);

  const apply = () => { save(); applyTheme(); showMain(); };
  bindOutlets($('#set-outlets'), S.news, S, apply);
  $('#set-places').addEventListener('click', () => { sheet.close(); showSetup(true); });
  $('#set-order').addEventListener('click', e => {
    const b = e.target.closest('[data-mv]'); if (!b) return;
    const i = +b.dataset.mv, j = i + +b.dataset.d;
    [S.order[i], S.order[j]] = [S.order[j], S.order[i]]; apply(); openSettings();
    ($(`[data-mv="${j}"][data-d="${b.dataset.d}"]:not([disabled])`) || $(`[data-mv="${j}"]:not([disabled])`))?.focus();
  });
  // one delegated handler (replaced, not stacked, each time the sheet opens)
  $('#sheet-body').onchange = e => {
    const t = e.target;
    if (t.dataset.card) { S.hide = t.checked ? S.hide.filter(k => k !== t.dataset.card) : [...S.hide, t.dataset.card]; apply(); }
    if (t.dataset.tileVis) { S.hideTiles = t.checked ? S.hideTiles.filter(k => k !== t.dataset.tileVis) : [...S.hideTiles, t.dataset.tileVis]; apply(); }
    if (t.id === 'set-h24') { S.h24 = t.checked; apply(); }
    if (t.id === 'set-theme') { S.theme = t.value; apply(); }
    if (t.id.startsWith('set-air-')) {
      const v = t.value.trim().toUpperCase();
      if (v && !/^[A-Z]{3}$/.test(v)) { t.setCustomValidity('Use a three-letter code like DUB'); t.reportValidity(); return; }
      t.setCustomValidity(''); S.air[t.id.slice(8)] = v; apply();
    }
    if (t.id.startsWith('set-feeds-')) {
      S.feeds[t.id.slice(10)] = t.value.split(/\s+/).filter(u => /^https:\/\//.test(u)).slice(0, 8); save();
    }
  };
  const wipe = $('#set-wipe');
  wipe.addEventListener('click', () => {
    if (wipe.dataset.sure) {
      try { Object.keys(localStorage).filter(k => k.startsWith('bridge:')).forEach(k => localStorage.removeItem(k)); } catch {}
      S = structuredClone(DEF); sheet.close(); boot(); return;
    }
    wipe.dataset.sure = '1'; wipe.textContent = 'Tap again to delete everything';
  });
  if (focus === 'news') { $('#set-news').scrollIntoView({ block: 'start' }); $('#set-news .chip-t, #add-home')?.focus(); }
}

// ---------------------------------------------------------------- lifecycle
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; const b = $('#install'); if (b) b.hidden = false; });
addEventListener('online', () => { if (S.home && $('#main.grid')) { loadFx(true); loadNews(); sayNote(true); } });
addEventListener('offline', () => { if ($('#bubble')) sayNote(true); });
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt > 15 * 60e3 && $('#main.grid')) { loadFx(); loadWx(); loadNews(); loadLore(); lastMinute = lastHour = -1; }
});

if ('serviceWorker' in navigator && !API.DEMO && !globalThis.MALABRIDGE_APK && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
}

boot();
