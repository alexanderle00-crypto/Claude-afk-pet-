// Lives through whole days without a browser, checking the resident never breaks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockAt, tidySchedule, DEFAULT_SCHEDULE, BLOCK_NAMES } from '../js/schedule.js';
import { skyAt, solarHour, sunTimes } from '../js/daylight.js';
import { Brain, ZONES } from '../js/brain.js';
import { Character, ANIMS } from '../js/character.js';
import { LAMPS, BW, SPOTS } from '../js/layout.js';

const at = (h, m = 0, s = 0) => new Date(2026, 5, 10, h, m, s);
function life(h, m = 0, schedule = DEFAULT_SCHEDULE) {
  const clock = { d: at(h, m) }, said = [];
  const W = { s: { laptop: 0, laptopT: 0, tv: 0, tvT: 0, fridge: 0, fridgeT: 0, blanket: 0, blanketT: 0, brewing: null, cup: null, deskCup: 0, pan: null, chop: false, meal: null }, sky: skyAt(h), lamps: Object.fromEntries(Object.keys(LAMPS).map((k) => [k, { v: 0, on: 0, override: null }])), emit() {} };
  const C = new Character(), io = { now: () => clock.d, schedule: () => schedule, auto: () => true, say: (t) => said.push(t), sfx() {} };
  const B = new Brain(C, W, io); B.sync();
  const run = (secs, dt = 0.05, each) => { for (let i = 0; i < secs / dt; i++) { const x = C.x, y = C.y; clock.d = new Date(+clock.d + dt * 1000); B.update(dt); C.update(dt, B.t); for (const k of ['blanket', 'laptop', 'tv']) W.s[k] += (W.s[k + 'T'] - W.s[k]) * 0.2;
    assert.ok(Number.isFinite(C.x) && Number.isFinite(C.y), 'position is a number'); assert.ok(C.x > 0 && C.x < 2220 && C.y > 280 && C.y < 470, `in the apartment: ${C.x},${C.y}`);
    assert.ok(Math.abs(C.x - x) < 720 * dt && Math.abs(C.y - y) < 720 * dt, `no teleporting during "${B.status}" (${C.anim}): ${x | 0},${y | 0} -> ${C.x | 0},${C.y | 0}`); assert.ok(ANIMS[C.anim], 'known animation ' + C.anim); each?.(); } };
  return { B, C, W, run, clock, said };
}

test('the right block for the time, including after midnight', () => {
  const act = (h, m) => blockAt(DEFAULT_SCHEDULE, at(h, m)).act;
  assert.deepEqual([[2, 0], [6, 29], [6, 30], [7, 0], [10, 0], [12, 30], [15, 0], [17, 5], [20, 0], [22, 30], [23, 59]].map((a) => act(...a)), ['sleep', 'sleep', 'wake', 'coffee', 'work', 'lunch', 'work', 'finish', 'relax', 'winddown', 'sleep']);
  assert.equal(blockAt(DEFAULT_SCHEDULE, at(2, 0)).since, 180); assert.equal(blockAt(DEFAULT_SCHEDULE, at(2, 0)).until, 270);
});
test('a damaged or edited schedule is cleaned up', () => {
  assert.deepEqual(tidySchedule([{ t: '20:00', a: 'relax' }, { t: '25:00', a: 'work' }, { t: '08:00', a: 'juggle' }, null, { t: '07:00', a: 'wake' }]), [{ t: '07:00', a: 'wake' }, { t: '20:00', a: 'relax' }]);
  assert.equal(tidySchedule('nonsense').length, DEFAULT_SCHEDULE.length); assert.equal(tidySchedule([]).length, DEFAULT_SCHEDULE.length);
});
test('daylight follows the sun', () => {
  assert.ok(skyAt(12).dark === 0 && skyAt(23).dark === 1); assert.equal(solarHour(7, 7, 17), 6); assert.equal(solarHour(12, 7, 17), 12);
  const n = sunTimes(new Date(2026, 5, 21), 'Europe/London'), s = sunTimes(new Date(2026, 5, 21), 'Australia/Sydney'); assert.ok(n.set - n.rise > 14 && s.set - s.rise < 11);
});
test('opening at 2am finds it already asleep, not replaying the day', () => {
  const L = life(2); assert.equal(L.C.at, 'bed'); assert.equal(L.C.anim, 'sleep'); assert.equal(L.W.s.blanket, 1); L.run(600); assert.equal(L.C.at, 'bed');
});
test('opening mid-block starts in the middle of it', () => {
  for (const [h, m, spot] of [[10, 0, 'desk'], [20, 0, 'sofa'], [7, 40, 'table'], [22, 20, 'bedSit']]) assert.equal(life(h, m).C.at, spot);
});
test('lives through 24 hours, on foot, and is in the right place', () => {
  const L = life(5, 50), seen = new Set(), rooms = {}; 
  for (let h = 0; h < 24 * 6; h++) { L.W.sky = skyAt(L.clock.d.getHours()); L.run(600, 0.1, () => { seen.add(L.B.status); const k = L.B.block.act; (rooms[k] ??= [0, 0])[L.C.x < BW ? 0 : 1]++; }); }
  const share = (k, r) => rooms[k][r] / (rooms[k][0] + rooms[k][1]);
  assert.ok(share('work', 0) > 0.75, 'works in the bedroom'); assert.ok(share('relax', 1) > 0.75, 'relaxes in the living room'); assert.ok(share('coffee', 1) > 0.8); assert.ok(share('sleep', 0) > 0.98);
  for (const s of ['sleeping', 'waking up', 'making coffee', 'drinking coffee', 'having breakfast', 'getting ready', 'working', 'having lunch', 'cooking', 'having dinner', 'watching tv', 'reading', 'turning off the lights']) assert.ok(seen.has(s), 'saw: ' + s);
});
test('every activity can be chosen, from anywhere, and ended half way', () => {
  for (const from of [2, 10, 20]) for (const id of Object.keys(life(12).B.acts)) { const L = life(from); L.B.setManual(id); L.run(45); L.B.setManual(null); L.run(12); }
});
test('everything can be tapped, at any moment', () => {
  for (const from of [2, 7, 10, 20]) for (const z of ZONES) if (!z.radio) { const L = life(from); L.B.tapThing(z, z.r[0] + 5, z.r[1] + 5); L.run(2.5); L.B.tapThing(z, z.r[0] + 5, z.r[1] + 5); L.run(25); L.B.tapResident(); L.run(8); }
});
test('asleep: the first tap is a grumble, the second gets it up', () => {
  const L = life(2), z = ZONES.find((q) => q.act === 'work'); L.B.tapThing(z, 1, 1); L.run(3); assert.equal(L.C.at, 'bed'); L.B.tapThing(z, 1, 1); L.run(40); assert.equal(L.C.at, 'desk');
});
test('a nap in the afternoon ends, and the day carries on', () => {
  const L = life(14); L.B.suggest('sleep'); L.run(40); assert.equal(L.C.at, 'bed'); let up = false; L.run(400, 0.05, () => { up ||= L.C.at === 'desk'; }); assert.ok(up);
});
test('any order of blocks works', () => {
  const kinds = Object.keys(BLOCK_NAMES); const sched = tidySchedule(kinds.flatMap((a, i) => [{ t: `10:${String(i * 4).padStart(2, '0')}`, a }, { t: `11:${String(i * 4).padStart(2, '0')}`, a: kinds[(i * 5 + 3) % kinds.length] }]));
  life(9, 58, sched).run(2.1 * 3600);
});
test('a hand-picked activity resumes in place after reopening', () => {
  for (const [id, spot] of [['tv', 'sofa'], ['sleep', 'bed'], ['work', 'desk']]) { const L = life(15); L.B.manual = id; L.B.sync(); assert.equal(L.C.at, spot); L.run(20); assert.equal(L.C.at, spot); }
});
