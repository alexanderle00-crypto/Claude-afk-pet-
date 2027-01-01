// What the owner has changed, kept on this phone only. No drawing here, so the tests can cover it.
// Everything is an override on top of the normal day: clear it and the apartment carries on as if nothing happened.
import { LAMPS, BW, W } from './layout.js';

export const KEY = 'tinylife.owner.v1', DAY = 86400000;
export const MOODS = { normal: 'Normal', happy: 'Happy', excited: 'Excited', sleepy: 'Sleepy', grumpy: 'Grumpy', gloomy: 'Gloomy' };
export const TERMS = [[300000, '5 minutes'], [3600000, '1 hour'], [DAY, '1 day'], [0, 'For good']]; // 0 = permanent
export const THINGS = { plush: 'Plush bear', cactus: 'Cactus', duck: 'Giant duck', cake: 'Cake', gift: 'Gift', balloons: 'Balloons', lava: 'Lava lamp', disco: 'Disco ball', trophy: 'Gold trophy' };
export const LIGHTS = { desk: 'Desk lamp', bedside: 'Bedside lamp', fairy: 'Fairy lights', pendant: 'Kitchen light', floor: 'Floor lamp', shelf: 'Shelf lights' };
const ORDERS = ['sleep', 'awake', 'work'], SKIES = ['day', 'golden', 'night'], WEATHERS = ['clear', 'cloudy', 'rain', 'storm'], MAX_THINGS = 14;
const FRESH = () => ({ v: 1, pin: null, name: 'The Boss', tag: true, visitors: true, fails: 0, lockUntil: 0, order: null, frozen: null, mood: 'normal', shift: 0, sky: null, weather: null, lights: {}, things: [], inside: [], bans: [] });

/* The PIN keeps little brothers out, not hackers: everything here lives in the browser, where its real owner can always look. */
export const validPin = (p) => /^\d{4,8}$/.test(p);
export function scramble(pin, salt) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let n = 0, text = salt + pin; n < 4000; n++) { for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i) + n; h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 ^= h2 >>> 15; h2 ^= h1 >>> 13; }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
/** Anything odd in storage is dropped rather than trusted. */
export function tidyOwner(raw) {
  const d = FRESH(); if (!raw || typeof raw !== 'object') return d;
  if (raw.pin && typeof raw.pin.salt === 'string' && typeof raw.pin.hash === 'string') d.pin = { salt: raw.pin.salt, hash: raw.pin.hash };
  d.name = cleanName(raw.name) || d.name; d.tag = raw.tag !== false; d.visitors = raw.visitors !== false; d.fails = num(raw.fails, 0, 99, 0); d.lockUntil = num(raw.lockUntil, 0, 9e15, 0);
  const held = (h) => h && typeof h.key === 'string' && typeof h.at === 'number' ? { key: h.key, at: h.at, hold: !!h.hold } : null;
  if (raw.order && ORDERS.includes(raw.order.id) && held(raw.order)) d.order = { id: raw.order.id, ...held(raw.order) };
  d.frozen = held(raw.frozen); if (Object.hasOwn(MOODS, raw.mood)) d.mood = raw.mood; d.shift = num(raw.shift, -DAY, DAY, 0);
  if (SKIES.includes(raw.sky)) d.sky = raw.sky; if (WEATHERS.includes(raw.weather)) d.weather = raw.weather;
  for (const k in LAMPS) if (raw.lights?.[k] === 0 || raw.lights?.[k] === 1) d.lights[k] = raw.lights[k];
  const list = (x) => (Array.isArray(x) ? x : []);
  d.things = list(raw.things).filter((t) => t && Object.hasOwn(THINGS, t.kind) && Number.isFinite(t.x) && Number.isFinite(t.y)).slice(0, MAX_THINGS).map((t) => ({ kind: t.kind, ...spot(t.kind, t.x, t.y) }));
  d.inside = [...new Set(list(raw.inside).filter((i) => typeof i === 'string'))].slice(0, 3);
  d.bans = list(raw.bans).filter((b) => b && typeof b.id === 'string' && Number.isFinite(b.until) && Number.isFinite(b.at)).map((b) => ({ id: b.id, until: b.until, at: b.at, why: String(b.why || '').slice(0, 120) }));
  return d;
}
export const cleanName = (n) => (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 16) : '');
/** Where an object may stand: on the floor, or hanging from the ceiling, and never inside the dividing wall. */
export function spot(kind, x, y) {
  x = Math.min(W - 40, Math.max(40, x)); if (Math.abs(x - BW + 13) < 50) x = BW - 13 + (x < BW - 13 ? -50 : 50);
  return { x: Math.round(x), y: kind === 'disco' ? 74 : Math.round(Math.min(468, Math.max(412, y))) };
}

export class OwnerState {
  constructor(box = globalThis.localStorage, clock = Date.now) {
    this.box = box; this.clock = clock; let raw = null; try { raw = JSON.parse(box.getItem(KEY)); } catch { /* first time, or private browsing */ } this.d = tidyOwner(raw);
  }
  save() { try { this.box.setItem(KEY, JSON.stringify(this.d)); } catch { /* full or blocked: carry on */ } }
  set(k, v) { this.d[k] = v; this.save(); }

  /* ---------- who is the owner ---------- */
  get claimed() { return !!this.d.pin; }
  setPin(pin) { if (!validPin(pin)) return false; const salt = Array.from({ length: 12 }, () => ((Math.random() * 36) | 0).toString(36)).join(''); Object.assign(this.d, { pin: { salt, hash: scramble(pin, salt) }, fails: 0, lockUntil: 0 }); this.save(); return true; }
  /** 'ok', 'wrong', or how many seconds to wait. Five wrong tries cost half a minute, then longer. */
  tryPin(pin) {
    const d = this.d, left = d.lockUntil - this.clock(); if (left > 0) return Math.ceil(left / 1000); if (!d.pin) return 'wrong';
    if (validPin(pin) && scramble(pin, d.pin.salt) === d.pin.hash) { d.fails = 0; d.lockUntil = 0; this.save(); return 'ok'; }
    d.fails++; if (d.fails % 5 === 0) d.lockUntil = this.clock() + Math.min(600, 30 * 2 ** (d.fails / 5 - 1)) * 1000; this.save(); return d.lockUntil > this.clock() ? Math.ceil((d.lockUntil - this.clock()) / 1000) : 'wrong';
  }
  forget() { this.d = FRESH(); this.save(); }

  /* ---------- orders: they end by themselves ---------- */
  order(id, block, hold) { this.set('order', { id, key: block.key, at: this.clock(), hold: !!hold }); }
  freeze(on, block, hold) { this.set('frozen', on ? { key: block.key, at: this.clock(), hold: !!hold } : null); }
  /** An order lasts until the next part of the day, or a day at the very most if it is held. Returns what has just ended. */
  expire(block) {
    const over = (h) => h && ((!h.hold && h.key !== block.key) || this.clock() - h.at > DAY), out = [];
    for (const k of ['order', 'frozen']) if (over(this.d[k])) { this.d[k] = null; out.push(k); } if (out.length) this.save(); return out;
  }

  drop() { if (this.d.order || this.d.frozen) { Object.assign(this.d, { order: null, frozen: null }); this.save(); } }

  /* ---------- the rooms ---------- */
  light(id, v) { if (v == null) delete this.d.lights[id]; else this.d.lights[id] = v ? 1 : 0; this.save(); }
  add(kind, x, y) { if (this.d.things.length >= MAX_THINGS || !Object.hasOwn(THINGS, kind)) return false; this.d.things.push({ kind, ...spot(kind, x, y) }); this.save(); return true; }
  remove(i) { this.d.things.splice(i, 1); this.save(); }

  /* ---------- bans ---------- */
  ban(id, ms, why) { this.d.bans = this.d.bans.filter((b) => b.id !== id); this.d.bans.unshift({ id, at: this.clock(), until: ms ? this.clock() + ms : 0, why }); this.d.inside = this.d.inside.filter((i) => i !== id); this.save(); }
  unban(id) { this.d.bans = this.d.bans.filter((b) => b.id !== id); this.save(); }
  banned(id) { return this.d.bans.some((b) => b.id === id && (!b.until || b.until > this.clock())); }
  /** Temporary bans that have just run out. */
  paroled() { const done = this.d.bans.filter((b) => b.until && b.until <= this.clock()); if (done.length) { this.d.bans = this.d.bans.filter((b) => !done.includes(b)); this.save(); } return done.map((b) => b.id); }

  /* ---------- back to normal ---------- */
  active() {
    const d = this.d, out = []; if (d.frozen) out.push('Frozen'); if (d.order) out.push({ sleep: 'Ordered to sleep', awake: 'Ordered to stay up', work: 'Ordered to work' }[d.order.id]); if (d.mood !== 'normal') out.push(MOODS[d.mood]);
    if (d.shift) out.push('Clock changed'); if (d.sky) out.push({ day: 'Always day', golden: 'Golden hour', night: 'Always night' }[d.sky]); if (d.weather) out.push('Weather set'); const n = Object.keys(d.lights).length; if (n) out.push(n === 1 ? '1 light locked' : n + ' lights locked'); return out;
  }
  /** Undo every override. The name, PIN, bans and decorations stay. */
  normal() { Object.assign(this.d, { order: null, frozen: null, mood: 'normal', shift: 0, sky: null, weather: null, lights: {} }); this.save(); }
}
