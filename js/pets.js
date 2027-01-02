// Animals that share the flat. Each one is a small puppet with a mind of its own:
// it wanders, follows, naps, plays, and comes along to bed.
import { rr, oval, path, form, curve, strokeLine, css, tone, clamp, lerp, rand, pick, chance, shadow } from './util.js';
import { KX, BW } from './layout.js';

const INK = '#2a1613', CREAM = '#fbf1e2';
/* kind: label, size, ears, tail, walking speed, noise, and the coats they come in, one after another */
export const PETS = {
  cat: { label: 'Cat', size: 0.95, ears: 'point', tail: 'thin', speed: 62, noise: 'meow', whisk: 1, coats: [{ c: '#dd9550', m: '#b9692f', l: CREAM, p: 'stripe' }, { c: '#4a4450', m: '#332e38', l: '#4a4450' }, { c: '#a9a6a8', m: '#7d7a80', l: '#eeeae6', p: 'stripe' }, { c: '#f3e7d2', m: '#8a6650', l: '#f3e7d2', p: 'points' }, { c: '#f7efe2', m: '#d98a4a', l: '#f7efe2', p: 'patch' }] },
  dog: { label: 'Dog', size: 1.08, ears: 'flop', tail: 'wag', speed: 82, noise: 'woof', coats: [{ c: '#d8a765', m: '#b47f41', l: '#f6e6c8' }, { c: '#8a5f45', m: '#68432f', l: '#f3e4cf', p: 'blaze' }, { c: '#f4ecdf', m: '#a87750', l: '#f4ecdf', p: 'patch' }, { c: '#4d4447', m: '#37302f', l: '#d09a62' }, { c: '#b9b4b2', m: '#8c8784', l: '#f2ede6' }] },
  fox: { label: 'Fox', size: 1, ears: 'big', tail: 'bush', speed: 74, noise: 'yip', socks: '#4b3430', coats: [{ c: '#d9733a', m: '#4b3430', l: CREAM, p: 'mask' }, { c: '#f2f0ee', m: '#c9ced6', l: '#ffffff', p: 'mask' }, { c: '#8f8a92', m: '#4a454d', l: '#f1ece6', p: 'mask' }] },
  bunny: { label: 'Bunny', size: 0.8, ears: 'long', tail: 'puff', speed: 66, hop: 9, noise: 'squeak', coats: [{ c: '#f6efe6', m: '#e7b9b4', l: '#ffffff' }, { c: '#a97f60', m: '#8a6248', l: '#efdcc4' }, { c: '#a8a5a9', m: '#85828a', l: '#f0ece8' }, { c: '#f4ebdd', m: '#5a4a46', l: '#f4ebdd', p: 'patch' }] },
  redpanda: { label: 'Red panda', size: 1, ears: 'round', tail: 'ring', speed: 52, noise: 'chirp', socks: '#3d2a28', coats: [{ c: '#b9562f', m: '#7a3420', l: CREAM, p: 'panda' }, { c: '#c96f3c', m: '#8a4424', l: CREAM, p: 'panda' }] },
  hamster: { label: 'Hamster', size: 0.58, ears: 'tiny', tail: 'none', speed: 58, noise: 'squeak', coats: [{ c: '#dfa764', m: '#c08642', l: CREAM, p: 'bib' }, { c: '#b9b2ae', m: '#8f8884', l: '#f5f0ea', p: 'bib' }, { c: '#f5eee2', m: '#e0cdb0', l: '#ffffff' }] },
  hedgehog: { label: 'Hedgehog', size: 0.78, shape: 'hog', speed: 36, noise: 'snuffle', coats: [{ c: '#8a6a56', m: '#5f463a', l: '#f0dcc0' }, { c: '#b8a796', m: '#8d7c6d', l: '#f8ead6' }] },
  duck: { label: 'Duck', size: 0.8, shape: 'duck', speed: 44, noise: 'quack', coats: [{ c: '#f2cb57', m: '#dda838', l: '#f8dd8a' }, { c: '#f7f3ea', m: '#ded6c8', l: '#ffffff' }, { c: '#a98b70', m: '#7f6550', l: '#d9c3a8', head: '#3f7057' }] },
};
export const MAX_EACH = 5, MAX_PETS = 12;
/** Keep only real animals, whole numbers, and no more than fit in the flat. */
export function tidyPets(p) {
  const out = {}; let left = MAX_PETS;
  for (const k in PETS) { const n = Math.min(left, MAX_EACH, Math.max(0, Math.floor(Number(p?.[k]) || 0))); if (n) { out[k] = n; left -= n; } }
  return out;
}
export const countPets = (p) => Object.values(p || {}).reduce((a, b) => a + b, 0);

/* Comfortable places off the floor. Pets share them, but give way to the resident. */
const PERCH = [
  { room: 0, x: 762, y: 341, bed: 1 }, { room: 0, x: 822, y: 343, bed: 1 }, { room: 0, x: 546, y: 345 }, { room: 0, x: 655, y: 345 },
  { room: 1, x: KX + 868, y: 358 }, { room: 1, x: KX + 790, y: 358 },
];
const roomOf = (x) => (x < BW - 13 ? 0 : 1), EDGE = [[60, 1060], [KX + 70, KX + 1040]];

class Pet {
  constructor(kind, n) {
    this.kind = kind; this.k = PETS[kind]; this.coat = this.k.coats[n % this.k.coats.length]; this.n = n; this.x = 700; this.y = 446; this.lift = 0; this.dir = chance(0.5) ? 1 : -1; this.turn = this.dir;
    this.mode = 'sit'; this.left = rand(1, 4); this.p = { sit: 1, lie: 0, walk: 0, happy: 0 }; this.ph = rand(9); this.blink = rand(3); this.tx = null; this.perch = null; this.jump = null; this.joy = 0;
  }
  get asleep() { return this.mode === 'sleep'; }
}

export class Pets {
  constructor(emit, sfx) { this.list = []; this.emit = emit || (() => {}); this.sfx = sfx || (() => {}); this.t = 0; this.talk = 20; }
  /** Match the animals to the numbers chosen in settings; the ones already here stay put. */
  set(counts, C) {
    const want = tidyPets(counts), keep = [], have = {};
    for (const p of this.list) { const n = (have[p.kind] = (have[p.kind] || 0) + 1); if (n <= (want[p.kind] || 0)) keep.push(p); }
    for (const k in want) for (let n = have[k] || 0; n < want[k]; n++) { const p = new Pet(k, n); keep.push(p); this.list = keep; if (C) { this.put(p, C); p.joy = 1; if (this.ready) this.emit('heart', p.x, p.y - 40, { vy: -20, life: 1.5, size: 0.8 }); } }
    this.list = keep; this.ready = true;
  }
  /** Everyone is simply where they would be by now: used on opening and after a long absence. */
  settle(C, asleep) { for (const p of this.list) { this.free(p); p.jump = null; p.lift = 0; this.put(p, C); if (asleep) { const s = this.bedspot(p, C); if (s) { p.perch = s; s.by = p; p.x = s.x; p.y = s.y; } this.rest(p, 'sleep', rand(60, 200)); Object.assign(p.p, { lie: 1, sit: 0 }); } } }
  put(p, C) { const r = roomOf(C.x); p.y = rand(422, 464); p.x = this.spot(p, r, C.x, 330); p.tx = null; this.rest(p, 'sit', rand(1, 6)); }
  free(p) { if (p.perch) { p.perch.by = null; p.perch = null; } }
  rest(p, mode, secs) { p.mode = mode; p.left = secs; p.tx = null; }
  /** A bit of floor near x that nobody else has claimed, and that is not behind the coffee table. */
  spot(p, room, x, spread) {
    const [a, b] = EDGE[room]; let best = clamp(x, a, b), gap = -1;
    for (let i = 0; i < 10; i++) {
      const q = clamp(x + rand(-spread, spread), a, b); if (q > KX + 680 && q < KX + 920) continue;
      let d = Math.abs(q - (this.cx ?? -999)) * 0.8; for (const o of this.list) if (o !== p && !o.perch) d = Math.min(d, Math.abs(q - (o.tx ?? o.x)) + Math.abs((o.ty ?? o.y) - p.y) * 0.6);
      if (d > gap) { gap = d; best = q; } if (d > 62) break;
    }
    return best;
  }
  bedspot(p, C) { if (p.k.shape) return null; return PERCH.find((s) => s.room === roomOf(C.x) && s.bed && !s.by) || PERCH.find((s) => s.room === roomOf(C.x) && !s.bed && !s.by && chance(0.6)); }
  go(p, x, y, then, fast = 1) { p.tx = x; p.ty = y; p.then = then; p.fast = fast; p.mode = 'walk'; }
  leap(p, x, y, then) { p.jump = { x0: p.x, y0: p.y, x, y, q: 0, then }; p.mode = 'jump'; p.dir = Math.sign(x - p.x) || p.dir; }
  climb(p, s, mode, secs) { this.free(p); p.perch = s; s.by = p; this.go(p, s.x + (s.x > 700 && s.room === 0 ? -18 : 14), 418, () => this.leap(p, s.x, s.y, () => this.rest(p, mode, secs))); }
  down(p, then) { const x = clamp(p.x + rand(-26, 26), ...EDGE[roomOf(p.x)]); this.free(p); this.leap(p, x, rand(424, 440), then); }

  /** What next? Mostly near the resident, mostly calm, and asleep when he is. */
  decide(p, C, asleep) {
    const home = roomOf(C.x), here = roomOf(p.x), lively = p.kind === 'dog' ? 1.6 : p.kind === 'cat' ? 0.8 : 1;
    if (p.y < 400) { if (asleep && here === home) return this.rest(p, 'sleep', rand(60, 200)); return this.down(p, () => this.rest(p, 'sit', rand(0.4, 1.5))); }
    if (here !== home && (asleep || chance(0.75))) return this.go(p, this.spot(p, home, C.x, 190), rand(424, 464), () => this.rest(p, 'sit', rand(2, 6)), 1.25);
    if (asleep) { const s = this.bedspot(p, C); if (s) return this.climb(p, s, 'sleep', rand(80, 240)); if (Math.abs(p.x - C.x) > 420) return this.go(p, this.spot(p, home, clamp(C.x - 130, ...EDGE[home]), 300), rand(428, 464), () => this.rest(p, 'sleep', rand(80, 240))); return this.rest(p, 'sleep', rand(80, 240)); }
    const r = Math.random() * (5.4 + lively);
    if (r < 1.5) return this.go(p, this.spot(p, here, p.x, 300), rand(422, 466), () => this.rest(p, 'sit', rand(4, 14)));
    if (r < 2.6) return this.go(p, this.spot(p, here, C.x, 120), rand(426, 464), () => { p.dir = Math.sign(C.x - p.x) || 1; this.rest(p, 'sit', rand(6, 16)); });
    if (r < 3.5) return this.rest(p, 'sleep', rand(18, 50));
    if (r < 4.3 && !p.k.shape) { const s = PERCH.find((q) => q.room === here && !q.bed && !q.by && Math.abs(q.x - C.x) > 90); if (s) return this.climb(p, s, chance(0.6) ? 'sleep' : 'sit', rand(18, 50)); }
    if (r < 5.4) return this.rest(p, 'sit', rand(5, 14));
    let runs = 2 + Math.floor(rand(3)); const run = () => (runs-- ? this.go(p, this.spot(p, here, p.x + (p.dir < 0 ? 200 : -200), 160), rand(424, 464), run, 2.7) : this.rest(p, 'sit', rand(4, 9))); run(); // zoomies
  }

  update(dt, C, asleep, calm) {
    this.t += dt; this.cx = C.y > 400 ? C.x : -999; const up = C.hang !== 0;
    for (const p of this.list) {
      p.joy = Math.max(0, p.joy - dt * 0.4); p.blink -= dt; if (p.blink < 0) p.blink = rand(2, 5);
      // give up the seat if the resident wants it
      if (p.perch && p.y < 400 && !p.jump && C.y < 400 && !up && Math.abs(C.x - p.x) < 74 && !(asleep && p.perch.bed)) this.down(p, () => this.rest(p, 'sit', rand(1, 4)));
      if (p.jump) {
        const j = p.jump; j.q = Math.min(1, j.q + dt / 0.46); p.x = lerp(j.x0, j.x, j.q); p.y = lerp(j.y0, j.y, j.q); p.lift = Math.sin(j.q * Math.PI) * 34;
        if (j.q >= 1) { p.jump = null; p.lift = 0; p.mode = 'sit'; j.then?.(); }
      } else if (p.tx !== null && p.mode === 'walk') {
        const v = p.k.speed * (p.fast || 1), dx = p.tx - p.x, d = Math.abs(dx), s = Math.min(d, v * dt); p.dir = Math.sign(dx) || p.dir; p.y += clamp((p.ty - p.y) / Math.max(0.15, d / v), -v * 0.5, v * 0.5) * dt; p.x += Math.sign(dx) * s; p.ph += dt * (5 + v * 0.085); p.lift = p.k.hop ? Math.abs(Math.sin(p.ph * 0.5)) * p.k.hop : 0;
        if (d < 1.5) { p.tx = null; p.lift = 0; const go = p.then; p.then = null; p.mode = 'sit'; p.left = 1; go?.(); }
      } else if (!p.held && (p.left -= dt) < 0) this.decide(p, C, asleep);
      else if (asleep && p.mode === 'sit' && p.left > 12) p.left = rand(2, 12);
      else if (!asleep && p.asleep && p.left > 55) p.left = rand(3, 30); // he is up: so are they, by and by
      const ease = (k, to, r) => { p.p[k] += (to - p.p[k]) * (1 - Math.exp(-r * dt)); };
      ease('lie', p.mode === 'sleep' ? 1 : 0, 5); ease('sit', p.mode === 'sit' ? 1 : 0, 8); ease('walk', p.mode === 'walk' ? 1 : 0, 10); ease('happy', p.joy > 0.05 ? 1 : 0, 9); p.turn += (p.dir - p.turn) * (1 - Math.exp(-12 * dt));
      if (p.asleep && !calm && p.p.lie > 0.9 && this.t > (p.z || 0)) { p.z = this.t + rand(3, 5); this.emit('z', p.x + p.dir * 16 * p.k.size, p.y - 26 * p.k.size, { vx: 4, vy: -9, sway: 7, life: 2.6, size: 0.45 }); }
    }
    if (this.list.length && !asleep && this.t > this.talk) { this.talk = this.t + rand(35, 90); const p = pick(this.list); if (!p.asleep && roomOf(p.x) === roomOf(C.x)) this.sfx(p.k.noise); }
  }
  get moving() { return this.list.some((p) => p.tx !== null || p.jump); }
  hit(x, y) { let best = null; for (const p of this.list) { const s = p.k.size; if (Math.abs(x - p.x) < Math.max(26, 30 * s) && y < p.y + 8 && y > p.y - p.lift - Math.max(40, 58 * s * (1 - p.p.lie * 0.45)) && (!best || p.y > best.y)) best = p; } return best; }
  love(p, sound = true) { p.joy = 1; if (sound) this.sfx(p.k.noise); if (p.mode === 'walk' && !p.perch) this.rest(p, 'sit', rand(3, 6)); for (let i = 0; i < 3; i++) this.emit('heart', p.x + rand(-16, 16), p.y - 44 * p.k.size + rand(-6, 6), { vy: -20 - rand(10), sway: 12, life: 1.5, size: rand(0.5, 0.8) }); }
  /** Someone on the floor in this room, for a cuddle. */
  near(C) { return this.list.filter((p) => !p.perch && !p.jump && p.y > 400 && roomOf(p.x) === roomOf(C.x) && p.x > 150).sort((a, b) => Math.abs(a.x - C.x) - Math.abs(b.x - C.x))[0]; }

  draw(g, p, t) {
    const s = p.k.size, k = p.lift / 60; shadow(g, p.x, p.y + 1, 25 * s * (1 - k * 0.5), 4.4 * s, 0.42 * (1 - k));
    g.save(); g.translate(p.x, p.y - p.lift); g.scale(s * (Math.abs(p.turn) < 0.18 ? Math.sign(p.turn || 1) * 0.18 : p.turn), s); (p.k.shape === 'hog' ? hog : p.k.shape === 'duck' ? duck : beast)(g, p, t); g.restore();
  }
}

/* ---------- drawing, in each animal's own space: feet at 0, facing right ---------- */
const mix3 = (a, b, c, sit, lie) => a.map((v, i) => v * (1 - Math.min(1, sit + lie)) + b[i] * sit + c[i] * lie);
const o1 = { lw: 1.2, hi: 0.2, lo: 0.18, rim: 0.28 };
function eyes(g, p, x, y, gap, size = 1) {
  const shut = p.p.lie > 0.6 || p.blink < 0.12;
  for (const k of [-1, 1]) {
    const ex = x + k * gap;
    if (p.p.happy > 0.5) curve(g, `M${ex - 2.8 * size} ${y + 1.4 * size} Q${ex} ${y - 3.2 * size} ${ex + 2.8 * size} ${y + 1.4 * size}`, INK, 1.9 * size);
    else if (shut) curve(g, `M${ex - 2.8 * size} ${y} Q${ex} ${y + 2.8 * size} ${ex + 2.8 * size} ${y}`, INK, 1.7 * size);
    else { g.fillStyle = INK; g.fill(rr(ex - 2.4 * size, y - 3.5 * size, 4.8 * size, 7 * size, 2.3 * size)); g.fillStyle = css('#fff6e8', 0.95); g.fill(oval(ex - 0.7 * size, y - 1.5 * size, 1.05 * size)); }
  }
}
function plume(g, c, tip, rings, a) { // a fat, soft tail
  g.rotate(a); form(g, path('M2 -3 C-6 -13 -26 -17 -37 -6 C-33 7 -12 11 2 5z'), [-37, -15, 39, 24], c, { ...o1, tex: (q) => { if (rings) { q.fillStyle = rings; for (const x of [-9, -18, -27]) q.fillRect(x, -20, 4.4, 34); } if (tip) { q.fillStyle = tip; q.fill(path('M-26 -20 L-29 -9 L-25 -5 L-29 2 L-25 12 L-44 12 L-44 -20z')); } } });
}
function beast(g, p, t) {
  const { sit, lie, walk } = p.p, c = p.coat, K = p.k, br = Math.sin(t * (lie > 0.5 ? 1.3 : 2.2) + p.n) * (lie > 0.5 ? 0.8 : 0.45), happy = p.p.happy;
  const B = mix3([-20, -29, 38, 20], [-16, -30, 29, 30], [-24, -19, 45, 19], sit, lie), H = mix3([17, -36], [5, -42], [13, -15], sit, lie), bob = walk * Math.abs(Math.sin(p.ph)) * 1.4, hx = H[0], hy = H[1] - bob - br * 0.5, bx = B[0], by = B[1] - br - bob, bw = B[2], bh = B[3] + br;
  /* tail */
  g.save();
  if (K.tail === 'thin') { const w = Math.sin(t * 1.8 + p.n * 2) * 5, [a, b, d, e] = mix3([-33, -18, -29 + w, -46], [-34, -2, -32 + w * 0.5, -17], [-31, 1, 8, -2], sit, lie); for (const [col, lw] of [[tone(c.m, -0.35), 6.6], [c.p === 'points' ? c.m : c.c, 4.6]]) curve(g, `M${bx + 4} ${lerp(-20, -5, Math.min(1, sit + lie))} Q${a} ${b} ${d} ${e}`, col, lw); }
  else if (K.tail === 'wag') { g.translate(bx + 3, lerp(-23, -8, Math.min(1, sit + lie))); g.rotate(Math.sin(t * (happy > 0.4 || walk > 0.5 ? 15 : 5) + p.n) * (1 - lie) * 0.32 + 0.5 - lie * 0.9); form(g, path('M3 -4 Q-9 -6 -19 -1 Q-20 4 -15 5 Q-6 6 3 4z'), [-20, -6, 23, 12], c.c, o1); }
  else if (K.tail === 'bush' || K.tail === 'ring') { g.translate(bx + 5, lerp(-19, -7, Math.min(1, sit + lie))); plume(g, c.c, K.tail === 'bush' ? c.l : null, K.tail === 'ring' ? c.m : null, lerp(0.3, 0.12, Math.min(1, sit + lie)) + Math.sin(t * 1.6 + p.n) * 0.09 * (1 - lie)); }
  else if (K.tail === 'puff') form(g, oval(bx + 1, lerp(-20, -8, Math.min(1, sit + lie)), 6.5), [bx - 6, -26, 13, 13], c.l, o1);
  g.restore();
  /* legs, then body */
  const foot = K.socks || (c.p === 'points' ? c.m : c.c), lx = mix3([-15, -7, 8, 15], [-11, -7, 2, 10], [-16, -8, 8, 15], sit, lie);
  if (lie < 0.7) lx.forEach((x, i) => { const a = p.ph + [0, Math.PI, Math.PI, 0][i], sw = Math.cos(a) * 4.6 * walk, up = Math.max(0, Math.sin(a)) * 3.4 * walk; form(g, rr(x - 3.7 + sw, -13 + lie * 7, 7.4, 13 - up - lie * 7, [2, 2, 3.4, 3.4]), [x - 4, -13, 8, 13], i % 2 ? foot : tone(foot, -0.12), { lw: 1, rim: 0.14 }); });
  form(g, rr(bx, by, bw, bh, [lerp(9, 13, sit + lie), lerp(9, 13, sit + lie), lerp(7, 9, sit), lerp(7, 9, sit)]), [bx, by, bw, bh], c.c, { ...o1, tex: (q) => {
    if (c.p === 'stripe') for (const x of [-12, -4, 4]) curve(q, `M${x} ${by - 2} q-2.5 5 0.5 9`, c.m, 2.6);
    if (c.p === 'patch') { q.fillStyle = c.m; q.fill(oval(bx + 9, by + 5, 9, 7, 0.4)); }
    if (['mask', 'panda', 'bib', 'blaze'].includes(c.p)) { q.fillStyle = c.p === 'panda' ? c.m : c.l; q.fill(oval(bx + bw - 3, by + bh * 0.62, lerp(6, 9, sit), 11)); }
  } });
  if (sit > 0.4 && lie < 0.3) for (const x of [2, 10]) { form(g, rr(x - 3.6, -14, 7.2, 14, [3, 3, 3.6, 3.6]), [x - 4, -14, 8, 14], foot, { lw: 1, rim: 0.2 }); }
  if (lie > 0.5) form(g, rr(hx - 4, -5, 13, 5, 2.5), [hx - 4, -5, 13, 5], foot, { lw: 1 });
  /* head */
  g.save(); g.translate(hx, hy); g.rotate(walk * Math.sin(p.ph) * 0.04 + happy * Math.sin(t * 7) * 0.06 + lie * 0.06);
  const ec = c.p === 'points' || c.p === 'mask' ? c.m : c.c, pink = '#e9a69c', tw = Math.max(0, Math.sin(t * 0.8 + p.n * 1.7) * 9 - 8) * Math.sin(t * 28) * 0.16;
  const ear = (fn) => { for (const k of [-1, 1]) { g.save(); g.scale(k, 1); g.rotate(k > 0 ? tw : 0); fn(k); g.restore(); } };
  if (K.ears === 'point') ear(() => { form(g, path('M3 -9 L8 -22 Q10 -23.5 11.5 -21 L15.5 -6z'), [3, -23, 13, 16], ec, o1); g.fillStyle = pink; g.fill(path('M6.5 -11 L9.3 -18.5 L12.5 -9z')); });
  if (K.ears === 'big') ear(() => { form(g, path('M1 -9 L8 -27 Q10 -28.5 11.5 -26 L16.5 -5z'), [1, -28, 16, 22], c.c, { ...o1, tex: (q) => { q.fillStyle = c.m; q.fillRect(0, -30, 20, 9); } }); g.fillStyle = c.l; g.fill(path('M6 -11 L9.5 -21 L13 -9z')); });
  if (K.ears === 'round') ear(() => { form(g, oval(11, -11, 6.6), [4, -18, 14, 14], c.l, o1); g.fillStyle = c.m; g.fill(oval(11, -10.5, 3.6)); });
  if (K.ears === 'tiny') ear(() => { form(g, oval(10, -12, 5), [5, -17, 10, 10], c.c, o1); g.fillStyle = pink; g.fill(oval(10, -11.5, 2.7)); });
  if (K.ears === 'long') ear(() => { g.translate(6, -9); g.rotate(0.14 + lie * 1.35 + walk * 0.25 + Math.sin(t * 1.4 + p.n) * 0.04); form(g, rr(-4.6, -27, 9.2, 30, 4.6), [-5, -27, 10, 30], c.p === 'patch' ? c.m : c.c, o1); g.fillStyle = pink; g.fill(rr(-2, -23, 4, 21, 2)); });
  form(g, rr(-16, -13, 32, 26, 11), [-16, -13, 32, 26], c.c, { ...o1, tex: (q) => {
    if (c.p === 'stripe') for (const x of [-4.5, 0, 4.5]) strokeLine(q, [[x, -14], [x * 0.8, -8]], c.m, 2.2);
    if (c.p === 'patch') { q.fillStyle = c.m; q.fill(oval(9, -5, 10, 11, 0.3)); }
    if (c.p === 'points') { q.fillStyle = css(c.m, 0.85); q.fill(oval(1.5, 5, 10, 8)); }
    if (c.p === 'blaze') { q.fillStyle = c.l; q.fill(path('M-1 -14 L4 -14 L6 4 L-3 4z')); }
    if (c.p === 'mask') { q.fillStyle = c.l; for (const k of [-1, 1]) q.fill(oval(1 + k * 11, 7.5, 9, 7.5)); q.fill(oval(1, 10, 8, 6)); }
    if (c.p === 'panda') { q.fillStyle = c.l; for (const k of [-1, 1]) { q.fill(oval(1 + k * 12, 4, 6, 7)); q.fill(oval(1 + k * 7, -7, 3, 2)); } }
    if (c.p === 'bib') { q.fillStyle = c.l; for (const k of [-1, 1]) q.fill(oval(1 + k * 8, 8, 9, 7)); }
  } });
  if (K.ears === 'flop') ear(() => { g.translate(13, -10); g.rotate(-0.16 + Math.sin(p.ph) * walk * 0.12); form(g, rr(-4.5, -2, 9.5, 19, [3, 5, 5, 5]), [-5, -2, 10, 19], c.m, o1); });
  if (!['mask', 'points'].includes(c.p)) { g.fillStyle = css(c.l, 0.95); g.fill(oval(1.5, 6.4, K.ears === 'flop' ? 8 : 6.6, 5)); }
  eyes(g, p, 1.5, -1.5, 7.4); g.fillStyle = css('#ff6f5c', 0.16 + happy * 0.25); for (const k of [-1, 1]) g.fill(oval(1.5 + k * 11, 4.6, 3, 1.9));
  g.fillStyle = K.ears === 'flop' || c.p === 'mask' || c.p === 'panda' ? '#35211f' : '#b5635a'; g.fill(oval(1.5, 3.6, K.ears === 'flop' ? 3 : 2.1, K.ears === 'flop' ? 2.1 : 1.5));
  curve(g, 'M-1.6 6.6 Q0 8.6 1.5 6.6 Q3 8.6 4.6 6.6', c.c === '#4a4450' ? '#1c1518' : INK, 1.1);
  if (happy > 0.5 && K.ears === 'flop') { g.fillStyle = '#e8806e'; g.fill(rr(0, 7.6, 3.4, 4.6, 1.7)); }
  if (K.whisk) for (const k of [-1, 1]) for (const d of [0, 2.4]) strokeLine(g, [[1.5 + k * 9.5, 5 + d], [1.5 + k * 17, 4 + d * 1.7]], css(c.c === '#4a4450' ? '#d8d2d8' : '#5a4038', 0.5), 0.7);
  g.restore();
}
function hog(g, p, t) {
  const { lie, walk } = p.p, c = p.coat, br = Math.sin(t * 1.6 + p.n) * 0.5;
  if (lie < 0.7) [-9, -2, 8, 14].forEach((x, i) => { const a = p.ph + i * Math.PI; form(g, rr(x - 3 + Math.cos(a) * 2.6 * walk, -6, 6, 6 - Math.max(0, Math.sin(a)) * 2 * walk, 2.4), [x - 3, -6, 6, 6], c.l, { lw: 1 }); });
  form(g, path('M6 -22 Q20 -20 25 -9 Q26 -4 18 -3 L2 -2z'), [2, -22, 24, 20], c.l, o1); // face
  const n = 15, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI * (0.94 + (i / n) * 1.0), q = (r) => [-3 + Math.cos(a) * 24 * r, -4 + Math.sin(a) * (27 + br) * r]; pts.push(q(1)); if (i < n) { const a2 = a + Math.PI / n / 2; pts.push([-3 + Math.cos(a2) * 29, -4 + Math.sin(a2) * (32 + br)]); } }
  const d = new Path2D(); pts.forEach(([x, y], i) => (i ? d.lineTo(x, y) : d.moveTo(x, y))); d.quadraticCurveTo(8, -12, 9, -2); d.lineTo(-22, -2); d.closePath();
  form(g, d, [-32, -36, 50, 34], c.c, { ...o1, tex: (q) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = Math.PI * (1.03 + i * 0.1), R = 9 + r * 7; strokeLine(q, [[-3 + Math.cos(a) * R, -4 + Math.sin(a) * R * 1.1], [-3 + Math.cos(a) * (R + 5), -4 + Math.sin(a) * (R + 5) * 1.1]], r % 2 ? c.m : css(c.l, 0.6), 1.5); } } });
  eyes(g, p, 15.5, -12, 3.6, 0.72); g.fillStyle = '#2f1d1b'; g.fill(oval(25, -8, 2.4)); g.fillStyle = css('#ff6f5c', 0.22); g.fill(oval(17, -6.6, 2.6, 1.7)); form(g, oval(7, -19, 4), [3, -23, 8, 8], c.l, { lw: 1 });
}
function duck(g, p, t) {
  const { lie, sit, walk } = p.p, c = p.coat, low = Math.max(lie, sit * 0.55), waddle = walk * Math.sin(p.ph) * 0.1, drop = low * 8, head = c.head || c.c;
  if (low < 0.8) for (const [x, a] of [[-4, 0], [5, Math.PI]]) { const s = Math.cos(p.ph + a) * 4 * walk, u = Math.max(0, Math.sin(p.ph + a)) * 3 * walk; strokeLine(g, [[x, -10 + drop], [x + s, -2 - u]], '#d9822f', 2.6); g.fillStyle = '#e5923a'; g.fill(oval(x + s + 2, -1.4 - u, 4.6, 1.8)); }
  g.translate(0, drop); g.rotate(waddle);
  form(g, path('M-24 -25 Q-17 -22 -11 -25 Q4 -31 15 -23 Q20 -9 6 -7 L-8 -7 Q-21 -9 -24 -25z'), [-24, -29, 42, 23], c.c, o1);
  const hx = lerp(13, 6, lie), hy = lerp(-38, -27, lie) + Math.sin(t * 2 + p.n) * 0.4; if (lie < 0.5) form(g, path(`M6 -24 Q5 -32 ${hx - 7} ${hy} L${hx + 7} ${hy + 3} Q18 -28 16 -20z`), [4, -36, 15, 16], c.head ? c.l : c.c, { ...o1, lw: 0.8 });
  form(g, oval(hx, hy, 11.5, 10.8), [hx - 12, hy - 11, 24, 22], head, o1); curve(g, `M${hx - 2} ${hy - 10} q-2 -5 -6 -4`, tone(head, -0.2), 2);
  form(g, path(`M${hx + 7} ${hy + 0.5} Q${hx + 13} ${hy - 2} ${hx + 18.5} ${hy + 2.5} Q${hx + 14} ${hy + 7} ${hx + 6.5} ${hy + 5.5}z`), [hx + 7, hy - 1, 12, 8], '#e8953c', { lw: 1 }); curve(g, `M${hx + 8} ${hy + 3.2} L${hx + 16} ${hy + 3}`, '#a8601f', 0.8);
  eyes(g, p, hx + 2.5, hy - 2, 4.2, 0.8); g.fillStyle = css('#ff6f5c', 0.25); g.fill(oval(hx + 2, hy + 4.4, 2.8, 1.8));
  form(g, path('M-14 -21 Q-3 -26 7 -19 Q5 -10 -5 -11 Q-13 -12 -18 -20z'), [-18, -25, 25, 15], tone(c.m, 0.05), { ...o1, lw: 1 });
}
