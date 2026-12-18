// Time-zone logic. Pure functions, no DOM: shared by the app and by tests/time.test.mjs.
// Uses the IANA database that ships inside every browser / Node (Intl), so it works offline
// and follows DST rules automatically.

const dtfCache = new Map();
function dtf(tz) {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    dtfCache.set(tz, f);
  }
  return f;
}

/** Wall-clock parts of `date` in zone `tz`. */
export function localParts(tz, date = new Date()) {
  const p = {};
  for (const { type, value } of dtf(tz).formatToParts(date)) p[type] = +value;
  if (p.hour === 24) p.hour = 0;
  return p; // {year, month, day, hour, minute, second}
}

/** UTC offset of `tz` at `date`, in minutes (e.g. São Paulo = -180). */
export function offsetMinutes(tz, date = new Date()) {
  const p = localParts(tz, date);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const t = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUTC - t) / 60000);
}

/** How many minutes `b` is ahead of `a` (negative = behind). */
export function diffMinutes(a, b, date = new Date()) {
  return offsetMinutes(b, date) - offsetMinutes(a, date);
}

/** 180 -> "3h", -270 -> "4h 30m" (sign handled by caller). */
export function fmtDuration(min) {
  const m = Math.abs(min), h = Math.floor(m / 60), r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

/** Next moment within ~13 months when `tz` changes its UTC offset, or null. */
export function nextTransition(tz, from = new Date()) {
  const DAY = 864e5;
  const start = offsetMinutes(tz, from);
  let lo = from.getTime();
  for (let i = 1; i <= 400; i++) {
    const t = from.getTime() + i * DAY;
    if (offsetMinutes(tz, new Date(t)) !== start) {
      let hi = t;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (offsetMinutes(tz, new Date(mid)) === start) lo = mid; else hi = mid;
      }
      const at = new Date(hi);
      return { at, before: start, after: offsetMinutes(tz, at) };
    }
    lo = t;
  }
  return null;
}

/** -1, 0 or 1: is `tz`'s calendar day before, same as or after `ref`'s? */
export function dayRelation(tz, refTz, date = new Date()) {
  const a = localParts(tz, date), b = localParts(refTz, date);
  const ka = a.year * 1e4 + a.month * 100 + a.day, kb = b.year * 1e4 + b.month * 100 + b.day;
  return Math.sign(ka - kb);
}

/** Is a local hour a reasonable time to phone someone? */
export function callState(hour) {
  if (hour >= 9 && hour < 21) return 'good';
  if ((hour >= 7 && hour < 9) || (hour >= 21 && hour < 23)) return 'edge';
  return 'asleep';
}

/** For each hour 0..23 of `hereTz`'s current day: the matching hour back home. */
export function hourMap(hereTz, homeTz, date = new Date()) {
  const out = [];
  const p = localParts(hereTz, date);
  // midnight "here", as a UTC instant
  const guess = Date.UTC(p.year, p.month - 1, p.day) - offsetMinutes(hereTz, date) * 60000;
  for (let h = 0; h < 24; h++) {
    const t = new Date(guess + h * 3600e3);
    out.push({ here: localParts(hereTz, t).hour, home: localParts(homeTz, t).hour });
  }
  return out;
}
