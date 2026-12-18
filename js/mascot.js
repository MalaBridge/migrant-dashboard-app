// Mala — a small suitcase with a friendly face ("mala" is Portuguese for suitcase).
// Covered in stickers, allergic to algorithms. Delivers tips and facts about your two places.

export const MALA_SVG = `
<svg class="mala-svg" viewBox="0 0 120 120" role="img" aria-label="Mala, a small tan suitcase with a friendly face and stickers">
  <ellipse cx="60" cy="114" rx="36" ry="4.5" fill="currentColor" opacity=".18"/>
  <path d="M45 33V22a8 8 0 0 1 8-8h14a8 8 0 0 1 8 8v11" fill="none" stroke="#4a3622" stroke-width="6" stroke-linecap="round"/>
  <rect x="18" y="31" width="84" height="74" rx="16" fill="#e0af68" stroke="#4a3622" stroke-width="3"/>
  <path d="M19 44h82" stroke="#c48f45" stroke-width="2"/>
  <path d="M36 32v72M84 32v72" stroke="#b07a35" stroke-width="5"/>
  <rect x="55" y="38" width="10" height="6" rx="1.5" fill="#c0caf5" stroke="#4a3622" stroke-width="1.5"/>
  <g class="mala-wheels" fill="#1a1b26"><circle cx="32" cy="108" r="5"/><circle cx="88" cy="108" r="5"/></g>
  <g transform="rotate(-14 29 88)">
    <rect x="19" y="81" width="21" height="14" rx="3" fill="#24283b"/>
    <text x="29.5" y="91.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="#7dcfff">&gt;_</text>
  </g>
  <g transform="rotate(10 90 86)">
    <circle cx="90" cy="86" r="9" fill="#bb9af7" stroke="#24283b" stroke-width="1.5"/>
    <path d="M84 86q6-5 12 0q-6 5-12 0Z" fill="#fff"/><circle cx="90" cy="86" r="1.8" fill="#24283b"/>
    <path d="M84 92l12-12" stroke="#f7768e" stroke-width="2.4" stroke-linecap="round"/>
  </g>
  <path d="M44 52l10-3" stroke="#3a2a1a" stroke-width="3" stroke-linecap="round"/>
  <path d="M66 50l10 3" stroke="#3a2a1a" stroke-width="3" stroke-linecap="round"/>
  <g class="mala-eyes">
    <ellipse cx="49" cy="62" rx="5.5" ry="7" fill="#1a1b26"/><ellipse cx="71" cy="62" rx="5.5" ry="7" fill="#1a1b26"/>
    <circle cx="51" cy="59.5" r="1.9" fill="#fff"/><circle cx="73" cy="59.5" r="1.9" fill="#fff"/>
  </g>
  <circle cx="40" cy="73" r="4.5" fill="#f7768e" opacity=".5"/><circle cx="80" cy="73" r="4.5" fill="#f7768e" opacity=".5"/>
  <path d="M51 73q9 9 18 0" stroke="#1a1b26" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M57 77.5q3 3.5 6 0" fill="#f7768e"/>
</svg>`;

const ATTITUDE = [
  'no feed. no algorithm. just your two places.',
  "I don't track you. I'm a suitcase, I can barely track my own wheels.",
  'zero cookies. well, one packet. for the flight.',
  "rates come from the central bank, not from someone's vibes.",
  'everything you set lives in me. on this device. nowhere else.',
  'no ads allowed. see the sticker.',
];

const TIPS = [
  'The rate here is the mid-market rate. Banks and some apps add 2–4% on top. Compare the amount that actually arrives.',
  "The ECB doesn't publish rates at weekends or on its holidays. You'll see the last working day's rate.",
  'Flight prices often drop for midweek departures. Try moving your dates by a day or two.',
  'Keep photos of your passport and residence card somewhere offline. They help a lot if the originals get lost.',
  'Before a trip home, check both countries\' public holidays. Banks and offices close, and flights fill up.',
];

/**
 * Build the list of notes Mala can say.
 * Each note: { k: 'now'|'tip'|'holiday'|'day'|'fact'|'mala', t: text, url?: source link }
 */
export function buildNotes(ctx) {
  const now = [], tips = [], lore = [];
  if (ctx.offline) now.push({ k: 'now', t: "no internet right now. I'm showing what I saved last time." });
  if (ctx.homeState === 'asleep') now.push({ k: 'now', t: `shhh. it's ${ctx.homeTime} in ${ctx.homeName}. they're asleep.` });
  if (ctx.homeState === 'good') now.push({ k: 'now', t: `it's ${ctx.homeTime} in ${ctx.homeName}. good time to call home.` });
  if (ctx.homeState === 'edge') now.push({ k: 'now', t: `it's ${ctx.homeTime} in ${ctx.homeName}. a message might be kinder than a call.` });
  if (ctx.dstSoon) now.push({ k: 'tip', t: ctx.dstSoon });
  if (ctx.fxMove != null && Math.abs(ctx.fxMove) >= 0.5)
    now.push({ k: 'tip', t: ctx.fxMove > 0 ? `${ctx.fxFrom} is up ${ctx.fxMove.toFixed(1)}% this week. if you're sending money home, now isn't bad.` : `${ctx.fxFrom} is down ${Math.abs(ctx.fxMove).toFixed(1)}% this week. if the transfer can wait, maybe wait.` });
  for (const h of ctx.holidays || []) tips.push({ k: 'holiday', t: h });
  for (const t of TIPS) tips.push({ k: 'tip', t });
  for (const f of ctx.lore || []) lore.push(f);
  // interleave: situation first, then alternate facts / tips / attitude
  const out = [...now], pools = [shuffle(lore), tips, shuffle(ATTITUDE.map(t => ({ k: 'mala', t })))];
  for (let i = 0; pools.some(p => p.length); i++) { const p = pools[i % 3]; if (p.length) out.push(p.shift()); }
  return out;
}

export const NOTE_LABEL = { now: 'right now', tip: 'quick tip', holiday: 'holiday ahead', day: 'on this day', fact: 'did you know', mala: 'mala says' };

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
