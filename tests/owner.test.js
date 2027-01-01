import test from 'node:test';
import assert from 'node:assert/strict';
import { OwnerState, tidyOwner, scramble, spot, KEY, LIGHTS, THINGS } from '../js/owner-state.js';
import { LAMPS, BW } from '../js/layout.js';
import { blockAt, DEFAULT_SCHEDULE } from '../js/schedule.js';

const box = (start) => { const m = new Map(start ? [[KEY, start]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const make = (b = box(), t = { now: 1e12 }) => ({ b, t, s: new OwnerState(b, () => t.now) });
const at = (h, m = 0) => blockAt(DEFAULT_SCHEDULE, new Date(2026, 5, 3, h, m));

test('a PIN is needed, is never stored as typed, and survives a refresh', () => {
  const { b, s } = make(); assert.equal(s.claimed, false); for (const bad of ['123', '123456789', '12a4', '', null]) assert.equal(s.setPin(bad), false, String(bad));
  assert.ok(s.setPin('4821')); assert.ok(!b.getItem(KEY).includes('4821')); const again = new OwnerState(b); assert.ok(again.claimed); assert.equal(again.tryPin('4822'), 'wrong'); assert.equal(again.tryPin('4821'), 'ok'); assert.notEqual(scramble('4821', 'a'), scramble('4821', 'b'));
});
test('guessing gets slow, even across a refresh', () => {
  const { b, t, s } = make(); s.setPin('4821'); for (let i = 0; i < 4; i++) assert.equal(s.tryPin('0000'), 'wrong'); assert.equal(s.tryPin('0000'), 30);
  const s2 = new OwnerState(b, () => t.now); assert.equal(s2.tryPin('4821'), 30); t.now += 31000; assert.equal(s2.tryPin('4821'), 'ok');
});
test('every setting comes back after a refresh', () => {
  const { b, t, s } = make(); s.set('name', 'Captain'); s.set('mood', 'grumpy'); s.set('shift', 3600000); s.set('sky', 'night'); s.set('weather', 'storm'); s.light('desk', 1); s.light('floor', 0); s.add('duck', 300, 450); s.ban('kevin', 0, 'loud'); s.ban('gary', 3600000, 'sofa'); s.set('inside', ['crumb']); s.order('work', at(10), true); s.freeze(true, at(10), false);
  assert.deepEqual(new OwnerState(b, () => t.now).d, s.d); assert.equal(new OwnerState(b, () => t.now).active().length, 7);
});
test('an order ends at the next part of the day; a held one within a day', () => {
  const { t, s } = make(); s.order('sleep', at(10), false); s.freeze(true, at(10), true); assert.deepEqual(s.expire(at(11, 59)), []); assert.deepEqual(s.expire(at(12)), ['order']); assert.equal(s.d.order, null); assert.ok(s.d.frozen);
  t.now += 86400001; assert.deepEqual(s.expire(at(12)), ['frozen']); assert.deepEqual(s.expire(at(12)), []);
});
test('temporary bans run out, permanent ones stay until lifted', () => {
  const { t, s } = make(); s.set('inside', ['gary', 'kevin']); s.ban('gary', 300000, 'x'); s.ban('kevin', 0, 'y'); assert.deepEqual(s.d.inside, []); assert.ok(s.banned('gary') && s.banned('kevin'));
  t.now += 300001; assert.ok(!s.banned('gary')); assert.deepEqual(s.paroled(), ['gary']); assert.deepEqual(s.paroled(), []); t.now += 9e10; assert.ok(s.banned('kevin')); s.unban('kevin'); assert.ok(!s.banned('kevin'));
  s.ban('gary', 0, 'x'); s.ban('gary', 300000, 'z'); assert.equal(s.d.bans.length, 1);
});
test('reset to normal clears every override and nothing else', () => {
  const { s } = make(); s.setPin('1234'); s.set('name', 'Zed'); s.add('cake', 300, 440); s.ban('kevin', 0, 'y'); s.order('work', at(10), true); s.freeze(true, at(10), true); s.set('mood', 'happy'); s.set('shift', 5); s.set('sky', 'day'); s.set('weather', 'rain'); s.light('desk', 0);
  assert.equal(s.active().length, 7); s.normal(); assert.deepEqual(s.active(), []); assert.equal(s.d.name, 'Zed'); assert.ok(s.claimed); assert.equal(s.d.things.length, 1); assert.ok(s.banned('kevin'));
});
test('damaged storage never breaks the apartment', () => {
  for (const raw of ['{', 'null', '[]', '5', '{"things":[null,{"kind":"bomb","x":1,"y":1},{"kind":"duck","x":"a"}],"bans":[3],"lights":{"desk":7,"sun":1},"mood":"toString","order":{"id":"explode"},"shift":1e99,"name":[1],"pin":"1234"}']) { const s = new OwnerState(box(raw)); assert.equal(s.claimed, false); assert.deepEqual(s.d.things, []); assert.deepEqual(s.d.bans, []); assert.deepEqual(s.d.lights, {}); assert.equal(s.d.mood, 'normal'); assert.equal(s.d.order, null); assert.ok(Math.abs(s.d.shift) <= 86400000); assert.ok(s.d.name); }
  assert.doesNotThrow(() => new OwnerState({ getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } }).set('name', 'ok'));
});
test('objects land on the floor, outside the dividing wall, and there is a limit', () => {
  for (const k in THINGS) { const p = spot(k, BW - 13, -500); assert.ok(Math.abs(p.x - (BW - 13)) >= 49); assert.ok(k === 'disco' ? p.y < 200 : p.y >= 412 && p.y <= 468); }
  const { s } = make(); let n = 0; while (s.add('gift', 200, 440)) n++; assert.equal(n, 14); assert.deepEqual(tidyOwner(JSON.parse(JSON.stringify(s.d))), s.d); assert.deepEqual(Object.keys(LIGHTS).sort(), Object.keys(LAMPS).sort());
});
