// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { offsetMinutes, diffMinutes, fmtDuration, nextTransition, dayRelation, callState, hourMap } from '../js/time.js';

const SP = 'America/Sao_Paulo', DUB = 'Europe/Dublin', MAO = 'America/Manaus';

test('São Paulo is UTC-3 all year (Brazil dropped DST in 2019)', () => {
  assert.equal(offsetMinutes(SP, new Date('2026-01-15T12:00:00Z')), -180);
  assert.equal(offsetMinutes(SP, new Date('2026-07-15T12:00:00Z')), -180);
});

test('Dublin: GMT in January, IST (UTC+1) in July', () => {
  assert.equal(offsetMinutes(DUB, new Date('2026-01-15T12:00:00Z')), 0);
  assert.equal(offsetMinutes(DUB, new Date('2026-07-15T12:00:00Z')), 60);
});

test('Brazil ↔ Ireland difference: 3h in January, 4h in July', () => {
  assert.equal(diffMinutes(SP, DUB, new Date('2026-01-15T12:00:00Z')), 180);
  assert.equal(diffMinutes(SP, DUB, new Date('2026-07-15T12:00:00Z')), 240);
});

test('Manaus ↔ Ireland: 4h in January, 5h in July', () => {
  assert.equal(diffMinutes(MAO, DUB, new Date('2026-01-15T12:00:00Z')), 240);
  assert.equal(diffMinutes(MAO, DUB, new Date('2026-07-15T12:00:00Z')), 300);
});

test('historic: when Brazil still had DST (Jan 2018) the gap was 2h', () => {
  assert.equal(diffMinutes(SP, DUB, new Date('2018-01-15T12:00:00Z')), 120);
});

test('non-hour offsets (India, Nepal)', () => {
  assert.equal(diffMinutes(DUB, 'Asia/Kolkata', new Date('2026-01-15T12:00:00Z')), 330);
  assert.equal(diffMinutes(DUB, 'Asia/Kathmandu', new Date('2026-01-15T12:00:00Z')), 345);
  assert.equal(fmtDuration(345), '5h 45m');
  assert.equal(fmtDuration(-180), '3h');
});

test('next Irish clock change after Dec 2026 is 28 Mar 2027 01:00 UTC', () => {
  const t = nextTransition(DUB, new Date('2026-12-18T12:00:00Z'));
  assert.equal(t.at.toISOString(), '2027-03-28T01:00:00.000Z');
  assert.equal(t.before, 0);
  assert.equal(t.after, 60);
});

test('São Paulo has no upcoming clock change', () => {
  assert.equal(nextTransition(SP, new Date('2026-12-18T12:00:00Z')), null);
});

test('day relation across midnight', () => {
  // 01:30 in Dublin = 22:30 previous day in São Paulo
  const d = new Date('2026-01-15T01:30:00Z');
  assert.equal(dayRelation(SP, DUB, d), -1);
  assert.equal(dayRelation(DUB, SP, d), 1);
});

test('call states', () => {
  assert.equal(callState(3), 'asleep');
  assert.equal(callState(8), 'edge');
  assert.equal(callState(14), 'good');
  assert.equal(callState(22), 'edge');
});

test('hour map lines up both days', () => {
  const m = hourMap(DUB, SP, new Date('2026-07-15T12:00:00Z'));
  assert.equal(m.length, 24);
  assert.deepEqual(m[0], { here: 0, home: 20 });
  assert.deepEqual(m[12], { here: 12, home: 8 });
});
