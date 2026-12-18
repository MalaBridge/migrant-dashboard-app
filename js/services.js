// Network services. Every call goes straight from the device to a public, key-less API.
// No accounts, no analytics, no proxy. Each result is cached in localStorage so the
// app shows the last known data when offline.

import { wikiLang, countryName } from './data.js';

export const DEMO = !!globalThis.BRIDGE_DEMO; // set only by the sample-data preview build

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('bridge:c:' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('bridge:c:' + k, JSON.stringify(v)); } catch {} },
};

async function getJSON(url, ms = 9000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

/** Run `fn`, cache its result under `key`; on failure return the cache marked stale. */
async function cached(key, fn, { maxAge = 0, force = false } = {}) {
  const old = store.get(key);
  if (!force && old && Date.now() - old.at < maxAge) return { ...old.v, fetchedAt: old.at, stale: false };
  try {
    const v = DEMO ? demo(key) : await fn();
    store.set(key, { at: Date.now(), v });
    return { ...v, fetchedAt: Date.now(), stale: false };
  } catch (e) {
    if (old) return { ...old.v, fetchedAt: old.at, stale: true, error: String(e.message || e) };
    throw e;
  }
}

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- Currency (ECB reference rates via Frankfurter; fallback open.er-api.com)
export function getRate(from, to, opts) {
  return cached(`fx:${from}:${to}`, async () => {
    if (from === to) return { rate: 1, date: ymd(new Date()), source: 'same currency', series: [] };
    try {
      const start = ymd(new Date(Date.now() - 35 * 864e5));
      const j = await getJSON(`https://api.frankfurter.app/${start}..?from=${from}&to=${to}`);
      const series = Object.entries(j.rates || {}).map(([d, r]) => [d, r[to]]).filter(x => x[1] != null).sort();
      if (!series.length) throw new Error('no data');
      const [date, rate] = series[series.length - 1];
      return { rate, date, source: 'European Central Bank (Frankfurter)', series };
    } catch (e) {
      // Currencies the ECB doesn't publish (e.g. ARS, NGN) — community feed, daily
      const j = await getJSON(`https://open.er-api.com/v6/latest/${from}`);
      if (j.result !== 'success' || j.rates?.[to] == null) throw e;
      return { rate: j.rates[to], date: ymd(new Date(j.time_last_update_unix * 1000)), source: 'open.er-api.com', series: [] };
    }
  }, { maxAge: 30 * 60e3, ...opts });
}

// ---------- Weather (Open-Meteo, no key)
export function getWeather(places, opts) {
  const ok = places.filter(p => p?.lat != null);
  const key = 'wx:' + ok.map(p => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`).join(';');
  return cached(key, async () => {
    const u = new URL('https://api.open-meteo.com/v1/forecast');
    u.search = new URLSearchParams({
      latitude: ok.map(p => p.lat).join(','), longitude: ok.map(p => p.lon).join(','),
      current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto', forecast_days: '5',
    });
    let j = await getJSON(u);
    if (!Array.isArray(j)) j = [j];
    return { list: j.map(x => ({ current: x.current, daily: x.daily })) };
  }, { maxAge: 20 * 60e3, ...opts });
}

// ---------- City search (Open-Meteo geocoding)
export async function geocode(q) {
  if (DEMO) return [];
  const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`, 6000);
  return (j.results || []).filter(r => r.timezone).map(r => ({
    name: r.name, admin1: r.admin1 || '', cc: r.country_code, lat: r.latitude, lon: r.longitude, tz: r.timezone,
  }));
}

// ---------- News
// Android app: Google News RSS per side (your outlets via site:, or the country's top stories),
//   fetched by the native shell (no browser CORS limits, no cookies).
// Web: GDELT open news index (slow and rate-limited, so a long timeout and one retry).
// sides: { home: {cc, domains:[...]}, here: {cc, domains:[...]} }
export const NATIVE = !!globalThis.MALABRIDGE_APK;
const gdeltName = cc => ({ GB: 'uk', US: 'us', CZ: 'czechrepublic', KR: 'southkorea' }[cc] || countryName(cc).toLowerCase().replace(/[^a-z]/g, ''));
const sideKey = s => s.domains?.length ? s.domains.join('+') : s.cc;

/** Fetch text through the Android shell (same-origin path served by AssetClient). */
async function nativeText(url, ms = 15000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch('/__fetch?url=' + encodeURIComponent(url), { signal: ac.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(t); }
}

/** Google News edition for a country: hl, gl, ceid. */
export function gnEdition(cc) {
  const lang = wikiLang(cc);
  const ce = lang === 'pt' ? (cc === 'BR' ? 'pt-419' : 'pt-150') : lang === 'es' ? (cc === 'ES' ? 'es' : 'es-419') : lang;
  return `hl=${lang}-${cc}&gl=${cc}&ceid=${cc}:${ce}`;
}
/** One feed URL per outlet (Google News only honours the first site: in an OR query),
 *  or the country's top stories when no outlets are chosen. */
export function gnUrls(side) {
  const ed = gnEdition(side.cc);
  if (!side.domains?.length) return [`https://news.google.com/rss?${ed}`];
  return side.domains.map(d => `https://news.google.com/rss/search?q=${encodeURIComponent(`site:${d} when:2d`)}&${ed}`);
}
/** Parse Google News (or any RSS) XML into news items. */
export function parseGoogleNews(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('not a feed');
  const items = [...doc.querySelectorAll('item')].map(n => {
    const src = n.querySelector('source');
    const source = src?.textContent?.trim() || '';
    let title = n.querySelector('title')?.textContent?.trim() || '';
    while (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3)).trim();
    title = title.replace(/^[-–—|·\s]+/, '').trim();
    let host = '';
    try { host = new URL(src?.getAttribute('url') || '').hostname.replace(/^www\./, ''); } catch {}
    return { title, url: n.querySelector('link')?.textContent?.trim() || '', source: source || host, host, time: Date.parse(n.querySelector('pubDate')?.textContent || '') || null };
  }).filter(x => x.title.length >= 12 && x.title !== x.source && /^https:\/\//.test(x.url));
  return items.sort((a, b) => (b.time || 0) - (a.time || 0));
}

/** Newest first, but take turns between outlets so one busy site doesn't fill the list. */
export function mixSources(items) {
  const groups = new Map();
  for (const it of items) { const k = it.source || it.host; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  const queues = [...groups.values()], out = [];
  while (queues.some(q => q.length)) for (const q of queues) if (q.length) out.push(q.shift());
  return out;
}

async function newsGoogle(sides) {
  const ks = Object.keys(sides), by = {};
  let ok = 0, err;
  await Promise.all(ks.map(async k => {
    const res = await Promise.allSettled(gnUrls(sides[k]).map(u => nativeText(u)));
    const items = [];
    for (const r of res) {
      if (r.status !== 'fulfilled') { err = r.reason; continue; }
      try { items.push(...parseGoogleNews(r.value)); ok++; } catch (e) { err = e; }
    }
    by[k] = mixSources(items.sort((a, b) => (b.time || 0) - (a.time || 0))).slice(0, 15);
  }));
  if (!ok) throw err || new Error('no feeds');
  return { by, via: 'Google News' };
}

async function newsGdelt(sides) {
  const ks = Object.keys(sides);
  const terms = [...new Set(ks.flatMap(k => sides[k].domains?.length ? sides[k].domains.map(d => 'domain:' + d) : ['sourcecountry:' + gdeltName(sides[k].cc)]))];
  const q = terms.length > 1 ? `(${terms.join(' OR ')})` : terms[0];
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=artlist&maxrecords=100&timespan=2d&sort=datedesc&format=json`;
  let j;
  try { j = await getJSON(url, 25000); }
  catch (e) { // GDELT allows one request every 5 s and often throttles: wait, try once more
    await new Promise(r => setTimeout(r, 6000));
    j = await getJSON(url, 25000);
  }
  const by = Object.fromEntries(ks.map(k => [k, []]));
  for (const a of j.articles || []) {
    const dom = String(a.domain || '').toLowerCase(), country = String(a.sourcecountry || '').toLowerCase().replace(/[^a-z]/g, '');
    const k = ks.find(k => sides[k].domains?.some(d => dom === d || dom.endsWith('.' + d) || d.endsWith('.' + dom)))
      || ks.find(k => !sides[k].domains?.length && gdeltName(sides[k].cc) === country);
    if (!k || by[k].length >= 15 || by[k].some(x => x.title === a.title)) continue;
    const s = a.seendate || ''; // 20261217T143000Z
    const t = s ? Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(9, 11), +s.slice(11, 13)) : null;
    by[k].push({ title: a.title, url: a.url, source: dom, host: dom, time: t });
  }
  return { by, via: 'GDELT open news index' };
}

export function getNews(sides, opts) {
  const ks = Object.keys(sides);
  return cached('news:' + ks.map(k => sideKey(sides[k])).join(','), async () => {
    if (NATIVE) { try { return await newsGoogle(sides); } catch { /* fall back to GDELT */ } }
    return newsGdelt(sides);
  }, { maxAge: 30 * 60e3, ...opts });
}

/** Optional user RSS/Atom feeds. Only works for feeds that allow browser access (CORS). */
export async function getFeed(url) {
  if (DEMO) throw new Error('preview');
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 9000);
  try {
    let text;
    if (NATIVE) text = await nativeText(url);
    else {
      const r = await fetch(url, { signal: ac.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      text = await r.text();
    }
    const doc = new DOMParser().parseFromString(text, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('not a feed');
    const items = [...doc.querySelectorAll('item, entry')].slice(0, 10).map(n => ({
      title: n.querySelector('title')?.textContent?.trim() || '(untitled)',
      url: n.querySelector('link')?.getAttribute('href') || n.querySelector('link')?.textContent?.trim() || '',
      time: Date.parse(n.querySelector('pubDate, published, updated')?.textContent || '') || null,
      source: new URL(url).hostname.replace(/^www\./, ''),
    }));
    return items;
  } finally { clearTimeout(t); }
}

// ---------- Trending: what each country is reading on Wikipedia (Wikimedia pageviews)
export function getTrending(cc, opts) {
  return cached('trend:' + cc, async () => {
    const lang = wikiLang(cc);
    for (const back of [1, 2, 3]) {
      const d = new Date(Date.now() - back * 864e5);
      const path = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
      try {
        const j = await getJSON(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top-per-country/${cc}/all-access/${path}`);
        const arts = (j.items?.[0]?.articles || [])
          .filter(a => a.article && !a.article.includes(':') && a.article !== 'Main_Page' && !/^-$|Wikipédia|Wikipedia|Página_principal/.test(a.article))
          .filter(a => a.project === `${lang}.wikipedia`)
          .slice(0, 12)
          .map(a => ({ title: a.article.replace(/_/g, ' '), url: `https://${a.project}.org/wiki/${encodeURIComponent(a.article)}`, views: a.views_ceil }));
        if (arts.length) return { date: path.replace(/\//g, '-'), lang, items: arts };
      } catch (e) { if (back === 3) throw e; }
    }
    throw new Error('no data yet');
  }, { maxAge: 3 * 3600e3, ...opts });
}


// ---------- Mala's notes: Wikipedia "on this day" + place summaries, public holidays
const sentences = t => String(t || '').replace(/\s+/g, ' ').match(/[^.!?]+(?:\([^)]*\)[^.!?]*)*[.!?]+(?=\s+[A-Z(“"]|$)/g) || [];

/** places: [{name, cc, words:[...]}] */
export function getLore(places, opts) {
  const d = new Date(), mm = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return cached(`lore:${mm}${dd}:` + places.map(p => p.name + p.cc).join(','), async () => {
    const out = [];
    const [otd, ...sums] = await Promise.allSettled([
      getJSON(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`),
      ...places.flatMap(p => [summary(p.name, p.country), summary(p.country)]),
    ]);
    if (otd.status === 'fulfilled') {
      for (const p of places) {
        const re = new RegExp(`\\b(${p.words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
        const hits = (otd.value.events || []).filter(e => re.test(e.text) || (e.pages || []).some(pg => re.test(pg.titles?.normalized || pg.title || '')));
        for (const e of hits.slice(0, 4)) {
          const pg = (e.pages || []).find(pg => re.test(pg.titles?.normalized || '')) || e.pages?.[0];
          out.push({ k: 'day', t: `${e.year}: ${e.text}`, url: pg?.content_urls?.desktop?.page || '', place: p.country });
        }
      }
    }
    for (const r of sums) {
      if (r.status !== 'fulfilled' || !r.value) continue;
      const { title, extract, url } = r.value;
      for (const s of sentences(extract).slice(1, 5)) if (s.length > 40 && s.length < 260) out.push({ k: 'fact', t: s.trim(), url, place: title });
    }
    if (!out.length) throw new Error('nothing found');
    return { items: out };
  }, { maxAge: 12 * 3600e3, ...opts });
}

async function summary(title, country) {
  const get = async t => {
    const j = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`, 7000);
    return j.type === 'standard' && j.extract ? { title: j.title, extract: j.extract, url: j.content_urls?.desktop?.page } : null;
  };
  if (!country) return get(title).catch(() => null);
  // A city: accept only an article that mentions its country ("Cork" alone could be the material)
  const ok = r => r && r.extract.toLowerCase().includes(country.toLowerCase()) ? r : null;
  return ok(await get(`${title}, ${country}`).catch(() => null)) || ok(await get(title).catch(() => null));
}

/** Upcoming national public holidays (Nager.Date). */
export function getHolidays(cc, opts) {
  return cached('hol:' + cc + ':' + new Date().toISOString().slice(0, 10), async () => {
    const j = await getJSON(`https://date.nager.at/api/v3/NextPublicHolidays/${cc}`, 7000);
    return { items: (Array.isArray(j) ? j : []).filter(h => h.global !== false).slice(0, 3).map(h => ({ date: h.date, name: h.name, local: h.localName })) };
  }, { maxAge: 24 * 3600e3, ...opts });
}

// ---------- Sample data for the in-chat preview build only (BRIDGE_DEMO)
function demo(key) {
  const [kind, a, b] = key.split(':');
  if (kind === 'fx') {
    const base = { 'EUR:BRL': 6.31, 'BRL:EUR': 0.1585 }[`${a}:${b}`] ?? 1.2;
    const series = [];
    for (let i = 30; i >= 0; i--) {
      const d = new Date(Date.now() - i * 864e5); if (d.getDay() % 6 === 0) continue;
      series.push([ymd(d), +(base * (1 + Math.sin(i / 4) * 0.012 + (30 - i) * 0.0004)).toFixed(4)]);
    }
    return { rate: series.at(-1)[1], date: series.at(-1)[0], source: 'sample data', series };
  }
  if (kind === 'wx') {
    const mk = (t, code, hi, lo) => ({ current: { temperature_2m: t, apparent_temperature: t - 1, weather_code: code, is_day: 1, wind_speed_10m: 14 },
      daily: { time: [0, 1, 2, 3, 4].map(i => ymd(new Date(Date.now() + i * 864e5))), weather_code: [code, 3, 61, 2, code], temperature_2m_max: hi, temperature_2m_min: lo, precipitation_probability_max: [10, 30, 80, 20, 5] } });
    return { list: [mk(29, 1, [31, 30, 26, 28, 32], [21, 20, 19, 20, 22]), mk(7, 3, [8, 9, 7, 6, 8], [3, 4, 2, 1, 3])] };
  }
  if (kind === 'news') {
    const now = Date.now();
    const S = { home: ['Sample headline: central bank holds interest rate steady', 'Sample headline: heatwave alert for the southeast', 'Sample headline: new metro line opens in the capital', 'Sample headline: football league final set for Sunday', 'Sample headline: record year for coffee exports', 'Sample headline: city council approves new cycle lanes'],
      here: ['Sample headline: housing plan published for public comment', 'Sample headline: storm warning issued for western counties', 'Sample headline: new bus routes start next month', 'Sample headline: rugby squad named for spring series', 'Sample headline: ferry timetable changes for winter', 'Sample headline: library opening hours extended'] };
    const by = {};
    a.split(',').forEach((src, i) => { const k = i ? 'here' : 'home', doms = src.includes('.') ? src.split('+') : ['example.org'];
      by[k] = S[k].map((t, j) => ({ title: t, url: 'https://' + doms[j % doms.length] + '/', source: doms[j % doms.length], time: now - (j + 1) * 47 * 60e3 })); });
    return { by, via: 'sample data' };
  }
  if (kind === 'lore') return { items: [
    { k: 'day', t: 'Sample: on this date, something notable happened in your home country. The live app shows real events from Wikipedia.', url: 'https://en.wikipedia.org/wiki/Main_Page' },
    { k: 'fact', t: 'Sample: a fact about your city appears here, taken from its Wikipedia summary.', url: 'https://en.wikipedia.org/wiki/Main_Page' },
  ] };
  if (kind === 'hol') return { items: [{ date: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), name: 'Sample holiday', local: 'Sample holiday' }] };
  if (kind === 'trend') {
    const items = ['Sample topic one', 'Sample topic two', 'Sample topic three', 'Sample topic four', 'Sample topic five'].map((t, i) => ({ title: t, url: 'https://wikipedia.org/', views: 90000 - i * 13000 }));
    return { date: ymd(new Date(Date.now() - 864e5)), lang: 'en', items };
  }
  throw new Error('no demo');
}
