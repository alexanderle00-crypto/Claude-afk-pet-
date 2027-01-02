// Lives through whole days without a browser, checking the resident never breaks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OUTFITS, autoOutfit } from '../js/outfits.js';
import { Pets, MAX_PETS, tidyPets, countPets } from '../js/pets.js';
import { within, blockAt, tidySchedule, DEFAULT_SCHEDULE, BLOCK_NAMES } from '../js/schedule.js';
import { skyAt, solarHour, sunTimes } from '../js/daylight.js';
import { Weather, forecast, weathered } from '../js/weather.js';
import { load, save } from '../js/store.js';
import { LEVEL_KEYS } from '../js/audio.js';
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
test('the invented forecast holds still, varies, and dims the light', () => {
  assert.equal(forecast(at(9, 1)), forecast(at(11, 59))); const seen = {}; for (let d = 1; d < 200; d++) for (let h = 0; h < 24; h += 3) { const k = forecast(new Date(2026, 0, d, h)); seen[k] = (seen[k] || 0) + 1; }
  assert.ok(seen.clear > seen.rain && seen.rain > seen.storm && seen.storm > 40);
  const w = new Weather(), noon = skyAt(12); w.update(0, 'clear', true); assert.equal(weathered(noon, w).dark, 0);
  w.update(1, 'storm'); assert.ok(w.rain > 0 && w.rain < 0.5, 'eases in'); for (let i = 0; i < 400; i++) w.update(0.1, 'storm'); const s = weathered(noon, w); assert.ok(s.dark > 0.42, 'lamps come on'); assert.ok(s.beam < noon.beam / 4);
});
test('lightning always brings thunder, but never a flash in calm mode or a strobe', () => {
  for (const calm of [false, true]) { const w = new Weather(); let bolts = 0, last = -99, t = 0; w.onBolt = (near, delay) => { bolts++; assert.ok(delay > 0 && near <= 1 && t - last > 10); last = t; }; for (; t < 600; t += 0.05) { w.update(0.05, 'storm', calm); assert.ok(w.flash <= 1 && (!calm || w.flash === 0)); } assert.ok(bolts > 12); }
});
test('thunder makes it jump, but never wakes it or knocks it off its feet', () => {
  for (const h of [2, 10, 20]) { const L = life(h), was = L.C.at; for (let i = 0; i < 12; i++) { L.B.thunder(1); L.run(3); } if (h === 2) { assert.equal(L.C.at, was); assert.equal(L.said.length, 0); } }
});
test('older settings are carried over, and nonsense is ignored', () => {
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => (box[k] = v) };
  box['tinylife.v1'] = JSON.stringify({ name: 'Pip', sound: false, music: false, hat: 'beanie' }); let s = load(); assert.deepEqual([s.name, s.sound, s.music, s.hat], ["Claw'd", true, true, 'beanie']);
  s.music = false; s.muted = true; s.vMus = 0.25; save(s); s = load(); assert.deepEqual([s.music, s.muted, s.vMus], [false, true, 0.25]);
  box['tinylife.v1'] = JSON.stringify({ v: 2, vFx: 'loud', vAmb: 9, weather: 'frogs', tape: 3 }); s = load(); assert.deepEqual([s.vFx, s.vAmb, s.weather, s.tape], [0.8, 1, 'auto', 'auto']);
});
test('each sound keeps its own volume', () => {
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => (box[k] = v) };
  let s = load(); assert.ok(LEVEL_KEYS.length === 12 && LEVEL_KEYS.every((k) => s[k] === 0.7)); LEVEL_KEYS.forEach((k, i) => { s[k] = i / 20; }); save(s); s = load(); LEVEL_KEYS.forEach((k, i) => assert.equal(s[k], i / 20));
});
test('pyjamas in bed are on unless switched off', () => {
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => (box[k] = v) };
  assert.equal(load().bedWear, true); assert.equal(load().bedHat, true); assert.equal(load().hoodUp, false); box['tinylife.v1'] = '{"v":2,"outfit":"suit"}'; assert.equal(load().bedWear, true); box['tinylife.v1'] = '{"v":2,"bedWear":false}'; assert.equal(load().bedWear, false); assert.ok(OUTFITS.pyjamas.body);
});
test('night hours can cross midnight', () => {
  const w = (h, m) => within(h * 60 + m, '22:30', '07:00'); assert.deepEqual([w(22, 29), w(22, 30), w(2, 0), w(6, 59), w(7, 0)], [false, true, true, true, false]); assert.ok(within(800, '13:00', '14:00') && !within(900, '13:00', '14:00'));
});
test('an outfit is remembered, and an unknown one is dropped', () => {
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => (box[k] = v) };
  let s = load(); assert.equal(s.outfit, 'none'); for (const [k, o] of Object.entries(OUTFITS)) { s.outfit = k; save(s); assert.equal(load().outfit, k); assert.ok(o.label && o.body && o.lines.length > 3); } box['tinylife.v1'] = '{"v":2,"outfit":"cape"}'; assert.equal(load().outfit, 'none');
});
test('picked up from anything, swung about and dropped, and the day goes on', () => {
  for (const from of [2, 7, 10, 13, 20]) for (const fast of [0, 1]) {
    const L = life(from), { B, C } = L; L.run(3); const h = C.head(); B.grab(h.x, h.y); let t = 0, far = 0, rush = 0, high = 999; const x0 = clamp01(h.x);
    for (let i = 0; i < 240; i++) { t += 0.02; B.drag(x0 + Math.sin(t * (fast ? 9 : 0.8)) * (fast ? 190 : 40), 200); B.update(0.02); C.update(0.02, B.t); if (i > 90) { far = Math.max(far, Math.abs(C.hang)); rush = Math.max(rush, C.rush); } // once the first lift is over
      high = Math.min(high, C.y); assert.ok(Number.isFinite(C.x + C.y + C.hang) && C.y <= 441.01); }
    assert.ok(high < 330, 'off the floor'); assert.ok(fast ? far > 0.6 && rush > 0.6 : far < 0.3 && rush < 0.3, `swings with speed: ${far} ${rush}`);
    B.drop(); for (let i = 0; i < 150 && B.carry; i++) { B.update(0.02); C.update(0.02, B.t); } assert.equal(B.carry, null); assert.equal(C.y, 441); assert.equal(C.hang, 0); L.run(40); assert.notEqual(B.status, 'up in the air');
  }
});
const clamp01 = (x) => Math.min(1900, Math.max(300, x));

test('pets: none by default, silly numbers tidied, and a full house behaves day and night', () => {
  assert.deepEqual(tidyPets({}), {}); assert.deepEqual(tidyPets({ cat: 2, dog: '1', dragon: 4, fox: -3, duck: 1.9 }), { cat: 2, dog: 1, duck: 1 }); assert.equal(countPets(tidyPets({ cat: 99, dog: 99, fox: 99, bunny: 99 })), MAX_PETS);
  const P = new Pets(), C = { x: 620, y: 441, hang: 0, at: null }; P.set({ cat: 2, dog: 2, fox: 1, bunny: 1, redpanda: 1, hamster: 1, hedgehog: 1, duck: 1 }, C); P.settle(C, false); assert.equal(P.list.length, 10);
  const modes = new Set();
  for (let i = 0; i < 60000; i++) {
    const t = i * 0.05, asleep = t > 1500 && t < 2400; if (i % 2400 === 0) C.x = C.x < 1100 ? 1700 : 620; if (asleep) { C.x = 938; C.y = 343; C.at = 'bed'; } else { C.y = 441; C.at = null; }
    P.update(0.05, C, asleep, false); for (const p of P.list) { modes.add(p.mode); assert.ok(p.x > 30 && p.x < 2190 && p.y > 300 && p.y < 472 && Number.isFinite(p.turn), `${p.kind} at ${p.x},${p.y}`); }
    if (i === 46000) { assert.ok(P.list.filter((p) => p.asleep).length >= 8, 'asleep when he is'); assert.ok(P.list.filter((p) => p.x < 1113).length >= 9, 'in his room'); }
  }
  for (const m of ['sit', 'walk', 'sleep', 'jump']) assert.ok(modes.has(m), m);
  const seats = P.list.filter((p) => p.perch).map((p) => p.perch); assert.equal(new Set(seats).size, seats.length, 'one to a seat');
  const first = P.list[0]; P.set({ cat: 1 }, C); assert.deepEqual(P.list, [first]); assert.equal(P.hit(first.x, first.y - 15), first); P.set({}, C); assert.equal(P.list.length, 0);
});
test('what he would wear', () => {
  const mon = new Date(2027, 0, 4, 10), d = { wet: false, cooking: false, act: 'free', date: mon };
  assert.equal(autoOutfit({ ...d, wet: true, cooking: true }), 'raincoat'); assert.equal(autoOutfit({ ...d, cooking: true }), 'barista'); assert.equal(autoOutfit({ ...d, act: 'work' }), 'suit');
  for (let i = 0; i < 7; i++) assert.ok(OUTFITS[autoOutfit({ ...d, date: new Date(2027, 0, 4 + i) })]);
});
