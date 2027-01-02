// The resident. A small jointed puppet: every number in the pose eases towards
// its target, so any movement can flow into any other without a cut.
import { rr, poly, oval, path, form, box, curve, strokeLine, tone, css, mix, clamp, lerp, weave, rad, leaf, smooth, step, TAU } from './util.js';
import { held as drawHeld, mug, openBook } from './props.js';

export const SCALE = 1.13;
export const COLORS = { coral: '#d97757', peach: '#e6a57e', honey: '#d9a24e', sage: '#94a57a', sky: '#7f9fb8', plum: '#a07a98', cocoa: '#8f6552' };
const BW = 84, BH = 58, EYE = '#2a1613';

export const REST = {
  turn: 0, back: 0, rot: 0, sx: 1, sy: 1, sit: 0, lift: 0, ox: 0, oy: 0, walk: 0,
  aL: -0.12, aR: -0.12, eL: 0, eR: 0, fL: 0, fR: 0,
  open: 1, happy: 0, tuck: 0, lids: 0, lookX: 0, lookY: 0, smile: 0, mouth: 0, blush: 0.25, cross: 0,
};
const FAST = { open: 34, mouth: 18, aL: 20, aR: 20, lift: 40, oy: 26, sy: 24, sx: 24, back: 9, turn: 9, walk: 14, sit: 16 };

/** Target pose for each animation, given seconds since it began. */
const wave = (t, s, a = 1, p = 0) => Math.sin(t * s + p) * a;
export const ANIMS = {
  idle: (t) => ({ sy: 1 + wave(t, 2, 0.012), aL: -0.14 + wave(t, 2, 0.05), aR: -0.14 + wave(t, 2, 0.05, 0.4) }),
  walk: () => ({ walk: 1 }),
  tiptoe: () => ({ walk: 0.6, aL: 0.5, aR: 0.5, eL: 2, eR: 2, lookX: 1 }),
  sit: (t) => ({ sy: 1 + wave(t, 1.8, 0.012), aL: -0.42, aR: -0.42 }),
  sleep: (t) => ({ open: 0, sy: 1 + wave(t, 1.15, 0.022), sx: 1 - wave(t, 1.15, 0.008), rot: 0.13, aL: -0.7, aR: -0.7, lookY: 0.3, blush: 0.5 }),
  dreaming: (t) => ({ open: 0, sy: 1 + wave(t, 1.15, 0.022), rot: 0.13, aL: -0.7, aR: -0.7, smile: 0.9, blush: 0.9, ox: wave(t, 9, 0.5) }),
  groggy: (t) => ({ open: 0.28 + 0.16 * Math.max(0, wave(t, 1.4)), lids: 0.7, rot: wave(t, 1.1, 0.05), aL: -0.55, aR: -0.55, sy: 0.97 + wave(t, 1.6, 0.015) }),
  rub: (t) => ({ open: 0.1, lids: 0.5, fR: 1, aR: 1.15 + wave(t, 11, 0.12), eR: 5, rot: -0.04 }),
  stretch: (t) => { const u = smooth(t / 0.7) * (1 - step(2.1, 2.7, t)); return { aL: lerp(-0.1, 1.25, u), aR: lerp(-0.1, 1.25, u), eL: 13 * u, eR: 13 * u, sy: 1 + 0.13 * u, sx: 1 - 0.06 * u, open: 1 - u, mouth: 0.4 * u, rot: wave(t, 3.4, 0.05) * u, oy: -2 * u }; },
  yawn: (t) => { const u = step(0, 0.7, t) * (1 - step(1.7, 2.3, t)); return { open: 1 - u * 0.96, mouth: u, sy: 1 + 0.06 * u, aR: -0.1 + 1.1 * u, fR: u, eR: 4 * u, rot: -0.05 * u, lids: 0.4 }; },
  // From behind: two small hands reach up over the shoulders to the keyboard.
  type: (t) => ({ back: 1, turn: 0, tuck: 1, aL: 1.42, aR: 1.42, eL: 1 + Math.max(0, wave(t, 19)) * 5, eR: 1 + Math.max(0, wave(t, 19, 1, 2.4)) * 5, rot: wave(t, 0.9, 0.02), oy: wave(t, 9.5, 0.35), sy: 1 + wave(t, 1.8, 0.01) }),
  ponder: (t) => ({ back: 1, turn: 0, rot: 0.07 + wave(t, 0.8, 0.02), aL: -0.4, aR: 1.15 + wave(t, 6, 0.08), eR: 5, tuck: 0.5 }),
  glance: (t) => ({ turn: 0.85, lookX: 0.6, lookY: 0.1, aL: -0.4, aR: -0.4, smile: 0.7, rot: 0.02 + wave(t, 2, 0.015) }),
  think: (t) => ({ turn: 0.45, fR: 1, aR: 0.75, eR: 5, aL: -0.4, lookX: wave(t, 0.8, 0.8), lookY: -0.9, rot: -0.05 }),
  read: (t) => ({ fL: 1, fR: 1, aL: 0.1, aR: 0.1, eL: -2, eR: -2, lookX: wave(t, 1.3, 0.55), lookY: 0.9, open: 0.8, rot: wave(t, 0.7, 0.02) }),
  hold: (t) => ({ fR: 0.8, aR: 0.02, eR: 3, sy: 1 + wave(t, 2, 0.012) }),
  drink: (t) => { const u = step(0, 0.45, t) * (1 - step(1.7, 2.2, t)); return { turn: 0, fR: 0.8 + u * 0.2, aR: 0.02 + u * 0.4, eR: 3 + u * 2, open: 1 - u * 0.95, happy: u > 0.6 ? 1 : 0, rot: -0.07 * u, blush: 0.25 + u * 0.7 }; },
  aah: () => ({ turn: 0, fR: 0.8, aR: 0.02, eR: 3, happy: 1, smile: 1, blush: 1, sy: 0.97 }),
  eat: (t) => { const u = Math.max(0, wave(t, 3.1)); return { turn: 0.28, fR: 1, aR: -0.3 + u * 1.05, eR: 4, aL: -0.35, mouth: u > 0.85 ? 0.5 : 0.1 + 0.12 * Math.abs(wave(t, 12)), sy: 1 + wave(t, 12, 0.012), lookY: u > 0.5 ? 0 : 0.8, lookX: 0.4, blush: 0.6 }; },
  reach: (t) => ({ turn: -0.8, fL: 0.4, aL: 0.18 + wave(t, 5, 0.06), eL: 13, rot: -0.04, lookX: -0.9 }),
  waitCup: (t) => ({ turn: -0.6, lookX: -0.9, lookY: 0.3, oy: -Math.abs(wave(t, 4, 1.6)), rot: wave(t, 2, 0.03) }),
  cook: (t) => ({ turn: 0.75, fR: 0.5, aR: -0.05 + wave(t, 6.4, 0.14), eR: 13, aL: -0.3, lookX: 0.9, lookY: 0.5, oy: wave(t, 3.2, 0.7) }),
  chop: (t) => ({ turn: -0.55, fL: 0.7, fR: 1, aL: -0.2 + Math.max(0, wave(t, 13)) * 0.34, aR: -0.35, eL: 6, eR: 1, lookX: -0.6, lookY: 0.7 }),
  look: (t) => ({ back: 1, rot: wave(t, 0.55, 0.03), sy: 1 + wave(t, 1.7, 0.014), aL: -0.3, aR: -0.3 }),
  wash: (t) => ({ back: 0.9, aL: 0.05 + wave(t, 8, 0.12), aR: 0.05 + wave(t, 8, 0.12, 2), rot: wave(t, 4, 0.02) }),
  tv: (t) => ({ turn: 0.55, lookX: 0.8, aL: -0.45, aR: -0.45, sy: 1 + wave(t, 1.6, 0.012) }),
  laugh: (t) => ({ turn: 0.4, happy: 1, mouth: 0.45, oy: -Math.abs(wave(t, 9, 2.4)), blush: 1, aL: 0.1, aR: 0.1 }),
  wave: (t) => ({ aR: 0.85 + wave(t, 9, 0.4), eR: 7, happy: 1, smile: 1, rot: -0.04, blush: 0.8 }),
  jump: (t) => { const p = (t % 0.62) / 0.62, a = Math.sin(p * Math.PI); return { lift: a * 21, sy: 0.93 + a * 0.13, sx: 1.05 - a * 0.08, aL: 0.9 * a, aR: 0.9 * a, eL: 5, eR: 5, happy: 1, smile: 1, blush: 1 }; },
  petted: (t) => ({ happy: 1, blush: 1.2, smile: 0.8, sy: 0.93 + wave(t, 7, 0.025), sx: 1.04, rot: wave(t, 3.5, 0.05), aL: -0.3, aR: -0.3 }),
  dance: (t) => { const b = t * 7.4; return { rot: Math.sin(b / 2) * 0.13, oy: -Math.abs(Math.sin(b / 2)) * 7, aL: Math.sin(b / 2) > 0 ? 1 : -0.2, aR: Math.sin(b / 2) > 0 ? -0.2 : 1, eL: 4, eR: 4, happy: 1, smile: 1, turn: Math.sin(b / 4) * 0.7, walk: 0.35, blush: 0.8 }; },
  spin: (t) => ({ turn: Math.cos(t * 7), back: Math.sin(t * 7) > 0.2 ? 1 : 0, aL: 0.4, aR: 0.4, oy: -Math.abs(Math.sin(t * 7)) * 4 }),
  dizzy: (t) => ({ cross: 1, rot: wave(t, 5, 0.12), ox: wave(t, 5, 3, 1), aL: 0.2, aR: -0.3 }),
  sneeze: (t) => { const a = step(0, 0.9, t) * (t < 1.1 ? 1 : 0), b = t > 1.1 ? Math.exp(-(t - 1.1) * 4) : 0; return { rot: -0.1 * a + 0.2 * b, open: t < 1.1 ? 0.35 : b > 0.2 ? 0 : 1, mouth: a * 0.5 + b * 0.3, sy: 1 + 0.07 * a - 0.18 * b, sx: 1 + 0.1 * b, lift: 7 * b, aR: 0.4 * a, fR: a }; },
  shrug: (t) => ({ aL: 0.65, aR: 0.65, fL: 0, eL: 2, eR: 2, sy: 0.95, rot: 0.06, lookY: -0.3 }),
  startled: (t) => ({ lift: Math.max(0, Math.sin(Math.min(t, 0.4) / 0.4 * Math.PI)) * 14, open: 1.3, aL: 0.8, aR: 0.8, mouth: 0.3, sy: 1.06 }),
  sweep: (t) => ({ turn: 0.4 * Math.sign(wave(t, 2.6)), fL: 0.7, fR: 0.9, aL: 0.1 + wave(t, 5.2, 0.2), aR: wave(t, 5.2, 0.2), eR: 4, eL: 3, rot: wave(t, 5.2, 0.06), lookY: 0.8, ox: wave(t, 2.6, 5) }),
  brush: (t) => ({ turn: 0.2, fR: 1, aR: 0.62 + wave(t, 17, 0.09), eR: 2, mouth: 0.22, open: 0.75, lids: 0.2, sy: 1 + wave(t, 8.5, 0.01), aL: -0.3 }),
  water: () => ({ turn: 0.5, fR: 0.4, aR: 0.35, eR: 8, rot: 0.06, lookX: 0.8, smile: 0.6 }),
  throw: (t) => ({ turn: 0.7, aR: t < 0.7 ? 1.25 : -0.1, eR: 6, rot: t < 0.7 ? -0.12 : 0.12, smile: 0.7 }),
  nod: (t) => ({ open: clamp(0.5 - (t % 4) * 0.2), lids: 0.6, turn: 0.6, rot: 0.03 + ((t % 4) / 4) ** 2 * 0.17, aL: -0.4, aR: -0.4 }),
  pose: (t) => ({ aL: 0.95, aR: -0.35, fR: 0, eL: 7, turn: 0.3, happy: 1, smile: 1, rot: -0.08 }),
  sip: () => ({}),
};

export class Character {
  constructor() {
    this.x = 700; this.y = 441; this.p = { ...REST }; this.anim = 'idle'; this.t0 = 0; this.phase = 0;
    this.sit = 0; this.face = 0; this.held = null; this.mood = 0; this.sleepy = 0; this.zoom = 1;
    this.blink = 2; this.gaze = { x: 0, y: 0, next: 1 }; this.speed = 0; this.moving = false; this.hatT = 0; this.flip = 0; this.cap = 0;
  }
  play(name, now) { if (this.anim !== name) { this.anim = name; this.t0 = now; } }
  replay(name, now) { this.anim = name; this.t0 = now; }

  update(dt, now) {
    const q = { ...REST, turn: this.face, sit: this.sit, ...(ANIMS[this.anim] || ANIMS.idle)(now - this.t0) };
    if (this.anim === 'walk') q.turn = this.face;
    // eyes wander, and blink, on their own clock
    this.gaze.next -= dt;
    if (this.gaze.next < 0) { const c = Math.random(); this.gaze = { x: c < 0.45 ? 0 : (Math.random() * 2 - 1) * 0.95, y: c < 0.45 ? 0 : (Math.random() - 0.5) * 0.9, next: 0.9 + Math.random() * 3.2 }; }
    if (!q.lookX && !q.lookY) { q.lookX = this.gaze.x; q.lookY = this.gaze.y; }
    this.blink -= dt;
    if (this.blink < 0) this.blink = Math.random() < 0.16 ? 0.24 : 2 + Math.random() * 3.6;
    if (this.blink < 0.12 && q.open > 0.3) q.open = 0;
    q.lids = Math.max(q.lids, this.sleepy * 0.42);
    for (const k in REST) {
      const rate = FAST[k] || 11, a = 1 - Math.exp(-rate * dt);
      this.p[k] += ((q[k] ?? REST[k]) - this.p[k]) * a;
    }
    if (this.moving) this.phase += dt * (6 + this.speed * 0.055);
    this.cap += ((this.capOn ? 1 : 0) - this.cap) * (1 - Math.exp(-7 * dt));
  }

  /** Top-of-head position in room units, for speech bubbles and hearts. */
  head() { const p = this.p; return { x: this.x + p.ox + p.rot * 70, y: this.y - p.lift - ((lerp(15, 4, p.sit) + BH * p.sy) * SCALE) }; }

  draw(g, look, t) {
    const p = this.p, col = COLORS[look.color] || COLORS.coral, T = clamp(p.turn, -1, 1), dir = Math.sign(T) || 1;
    g.save();
    g.translate(this.x + p.ox, this.y - p.lift + p.oy); g.scale(SCALE, SCALE);
    const bob = p.walk * Math.abs(Math.sin(this.phase)) * 2.6;

    /* legs */
    const legs = [[-35, 0], [-15, Math.PI], [15, 0.35], [35, Math.PI + 0.35]];
    const leg = (i) => {
      const [lx, ph] = legs[i], a = this.phase + ph, back = i % 2 === (T > 0 ? 1 : 0) && Math.abs(T) > 0.25;
      const swing = Math.cos(a) * 6.5 * p.walk * dir, up = Math.max(0, Math.sin(a)) * 6 * p.walk;
      const x = lx * (1 - Math.abs(T) * 0.12) + T * 2 + swing, sitDrop = p.sit * 5;
      const y0 = lerp(-19, -9, p.sit), h = lerp(19, 14, p.sit);
      form(g, rr(x - 6.2, y0 + sitDrop - up * 0.6, 12.4, h - up * 0.4, [3, 3, 5, 5]), [x - 7, y0, 14, h], back ? tone2(col, -0.2) : tone2(col, -0.07), { lw: 1, rim: 0.12, hi: 0.02 });
      if (fem) { // long striped socks
        const top = y0 + sitDrop - up * 0.6, hh = h - up * 0.4, sy = top + hh * 0.2, sh = hh * 0.8;
        form(g, rr(x - 6.6, sy, 13.2, sh, [2, 2, 5, 5]), [x - 7, sy, 14, sh], back ? '#e2d3d8' : '#fbf1f2', { lw: 1, rim: 0.1, tex: (c) => { c.fillStyle = back ? '#c97f98' : '#ec9ab4'; for (let k = 0; k < 4; k++) c.fillRect(x - 8, sy + 2.2 + k * 4.3, 16, 2.1); } });
      }
    };
    const fem = look.outfit === 'femboy', sway = Math.sin(t * 2.1) * 1.2 + p.walk * Math.sin(this.phase) * 3.2;
    const hideLegs = p.back > 0.5; // seated and facing away, the seat hides the legs
    if (p.sit < 0.5) [0, 1, 2, 3].forEach(leg);

    g.translate(0, lerp(-15, -3, p.sit) - bob);
    g.rotate(p.rot + p.walk * (Math.sin(this.phase) * 0.028 + dir * 0.03));
    g.scale(p.sx, p.sy);

    if (fem) { // a cat tail, swishing behind
      const s = -dir, w = Math.sin(t * 1.9) * 7; for (const [c, lw] of [['#8a4560', 9.5], ['#ec9ab4', 7.3]]) curve(g, `M${s * 34} -9 C${s * 56} -4 ${s * (62 + w * 0.4)} -22 ${s * (55 + w)} -40`, c, lw); curve(g, `M${s * (58 + w * 0.9)} -33 L${s * (55 + w)} -40`, '#fbf1f2', 7.3);
    }
    /* arms that belong behind the body */
    const swingA = p.walk * Math.sin(this.phase) * 0.45;
    const armL = { s: -1, a: p.aL + swingA, e: p.eL, f: p.fL }, armR = { s: 1, a: p.aR - swingA, e: p.eR, f: p.fR };
    const behind = (m) => m.f <= 0.45 || this.far(m, T);
    for (const m of [armL, armR]) if (behind(m)) this.arm(g, m, T, col, fem);

    /* body: a side plane peeks out as it turns, then the front face over it */
    const side = Math.abs(T) * 14;
    const whole = rr(-BW / 2, -BH, BW, BH, 12);
    form(g, whole, [-BW / 2, -BH, BW, BH], tone2(col, side > 1 ? -0.24 : 0), { rim: 0.14, hi: side > 1 ? 0 : 0.14, lw: 1.3 });
    const fx = -BW / 2 + (T > 0 ? side : 0), fw = BW - side, face = rr(fx, -BH, fw, BH, 12);
    form(g, face, [fx, -BH, fw, BH], col, { hi: 0.2, lo: 0.17, line: 0.3, lw: 0.9, rim: 0.42, tex: (c) => {
      c.fillStyle = rad(c, fx + fw * 0.32, -BH + 8, 40, css('#ffe3c0', 0.24), css('#ffe3c0', 0)); c.fillRect(-60, -80, 120, 90);
      for (let i = 0; i < 26; i++) { c.fillStyle = css(i % 2 ? '#7a2f1c' : '#ffe0c0', 0.1); c.fill(oval(fx + ((i * 37) % fw), -BH + ((i * 23) % BH), 0.8)); }
    } });

    /* the face slides round the head as it turns away */
    g.save(); g.clip(face);
    const cx = fx + fw / 2 + T * 5 + p.back * dir * 74, ey = -BH + 20;
    if (fem) p.blush = Math.max(p.blush, 0.55);
    if (p.back < 0.96) this.face_(g, p, cx, ey, look, col, T);
    g.restore();

    if (p.sit >= 0.5 && !hideLegs) [0, 1, 2, 3].forEach((i) => { g.save(); g.translate(0, 3); leg(i); g.restore(); });

    if (fem) this.femboy(g, T, t, sway);
    this.hat(g, look, T, t);

    /* arms in front, with whatever they hold */
    const f = [armL, armR].filter((m) => !behind(m));
    if (this.held === 'book') openBook(g, T * 8, -17, 1.12, this.flip, '#a4583d');
    for (const m of f) this.arm(g, m, T, col, fem);
    if (this.held && this.held !== 'book') {
      const h = this.hand(this.held === 'spatula' || this.held === 'can' || this.held === 'plane' ? armR : armR, T);
      if (this.held === 'mug') { g.save(); g.translate(h.x, h.y + 6); g.rotate(p.rot * 2 - Math.max(0, armR.a - 0.25) * 0.9); mug(g, 0, 0, 1.04); g.restore(); this.steamAt = h; }
      else drawHeld(g, this.held, h.x, h.y, armR.f > 0.45 && Math.abs(T) <= 0.3 ? -1 : dir, t);
    }
    g.restore();
  }

  /** Turned sideways, the arm on the far side reaches past the body from behind. */
  far(m, T) { return Math.abs(T) > 0.3 && m.s !== Math.sign(T); }
  armBase(m, T) {
    const f = smooth(m.f);
    if (m.f > 0.45 && this.far(m, T)) return { x: Math.sign(T) * (BW / 2 - 7), y: -23, dir: Math.sign(T) };
    const up = Math.max(0, m.a); // shoulders ride up with a raised arm, so it clears the head
    return { x: lerp(m.s * (BW / 2 - 4 + up * 3 - this.p.tuck * 19), m.s * 23 + T * 15, f), y: lerp(-27 - up * 15, -16, f), dir: m.f > 0.45 && Math.abs(T) > 0.3 ? Math.sign(T) : m.s };
  }
  hand(m, T) {
    const b = this.armBase(m, T), l = 17 + m.e;
    if (m.f > 0.45 && Math.abs(T) <= 0.3) { const a = m.a; return { x: b.x - m.s * Math.cos(a) * 6, y: b.y - Math.sin(a) * l }; }
    return { x: b.x + b.dir * Math.cos(m.a) * l, y: b.y - Math.sin(m.a) * l };
  }
  arm(g, m, T, col, sleeve) {
    const b = this.armBase(m, T), len = 20 + m.e, front = m.f > 0.45;
    g.save(); g.translate(b.x, b.y);
    // Facing us with a hand up front, the arm folds inwards across the body.
    const inward = front && Math.abs(T) <= 0.3 ? -1 : 1;
    g.scale(b.dir * inward, 1); g.rotate(-m.a);
    form(g, rr(-7, -8.2, len + 5, 16.4, 6.5), [-7, -8, len + 5, 16], tone2(col, front ? 0.04 : -0.1), { lw: 1.1, rim: 0.28, line: front ? 0.45 : 0.4 });
    if (sleeve) { const l = len - 5; form(g, rr(-8, -9.4, l, 18.8, 7), [-8, -9, l, 19], front ? '#f6b6c9' : '#eda3b9', { lw: 1.1, rim: 0.25, line: 0.4 }); form(g, rr(l - 11, -10, 5.5, 20, 2.6), [l - 11, -10, 6, 20], '#fbf1f2', { lw: 0.9 }); } // sleeves a size too big
    g.restore();
  }

  /** Cropped pink jumper, pleated skirt, choker with a bell, and cat ears. */
  femboy(g, T, t, sway) {
    const L = -BW / 2 - 1.5, W = BW + 3, back = this.p.back > 0.5;
    form(g, rr(L, -21, W, 14, [3, 3, 5, 5]), [L, -21, W, 14], '#f6b6c9', { lw: 1.1, rim: 0.2, tex: weave(21, 0.1) });
    // skirt: pleats that swing with each step
    const n = 9, top = -10, hem = 2.5, x = (i, y) => (L + (W * i) / n) * (1 + ((y - top) / (hem - top)) * 0.13) + sway * ((y - top) / (hem - top)), pts = [[L, top]];
    for (let i = 0; i <= n; i++) { pts.push([x(i, hem), hem - (i % n ? 0 : 1.5)]); if (i < n) pts.push([x(i + 0.5, hem), hem + 2.6]); } pts.push([L + W, top]);
    form(g, poly(pts), [L - 6, top, W + 12, 18], '#5b4a63', { lw: 1.1, hi: 0.18, tex: (c) => {
      for (let i = 0; i < n; i++) { c.fillStyle = css('#2c1f38', 0.34); c.fill(poly([[x(i + 0.62, top), top], [x(i + 1, top), top], [x(i + 1, hem + 3), hem + 3], [x(i + 0.55, hem + 3), hem + 3]])); }
      c.strokeStyle = '#f3c6d4'; c.lineWidth = 1.5; c.beginPath(); pts.slice(1, -1).forEach(([a, b], i) => (i ? c.lineTo(a, b - 3) : c.moveTo(a, b - 3))); c.stroke();
    } });
    box(g, L + 0.5, top - 2, W - 1, 4, 2, '#463850', { lw: 0.8 });
    if (!back) { g.translate(0, -2); const bx = T * 15; form(g, path(`M${bx} -16 c-6 -8 -14 -5 -12 1 c-1 5 6 5 12 -1 c6 6 13 6 12 1 c2 -6 -6 -9 -12 -1z`), [bx - 13, -23, 26, 14], '#5b4a63', { lw: 0.9, hi: 0.25 }); form(g, oval(bx, -14.5, 3.2), [bx - 3, -18, 7, 7], '#eebf5a', { lw: 0.8 }); strokeLine(g, [[bx, -14], [bx, -12.4]], '#7a4f1f', 1); g.translate(0, 2); }
  }
  ears(g, t) {
    const tw = Math.max(0, Math.sin(t * 0.9) * 8 - 7) * Math.sin(t * 30) * 0.12; // a twitch now and then
    for (const s of [-1, 1]) { g.save(); g.translate(s * 25, 3); g.rotate(s * 0.14 + (s > 0 ? tw : 0)); form(g, path('M-12 1 Q-9 -18 1 -25 Q10 -17 12 1z'), [-12, -25, 24, 26], '#f6b6c9', { lw: 1.2, rim: 0.2 }); g.fillStyle = '#fdeef1'; g.fill(path('M-6 0 Q-5 -11 0.5 -17 Q6 -10 6.5 0z')); g.restore(); }
  }

  face_(g, p, cx, ey, look, col, T) {
    const gap = 22 * (1 - Math.abs(T) * 0.1), lx = p.lookX * 2.6, ly = p.lookY * 2.4;
    for (const s of [-1, 1]) {
      const x = cx + s * gap + lx, y = ey + ly, near = s === Math.sign(T) ? 1 - Math.abs(T) * 0.12 : 1;
      if (p.blush > 0.02) { g.fillStyle = css('#ff6f5c', clamp(p.blush) * 0.34); g.fill(oval(cx + s * (gap + 5) + lx * 0.5, ey + 14 + ly * 0.5, 6.5, 3.8)); }
      if (p.cross > 0.5) { strokeLine(g, [[x - 4, y - 4], [x + 4, y + 4]], EYE, 2.6); strokeLine(g, [[x + 4, y - 4], [x - 4, y + 4]], EYE, 2.6); continue; }
      if (p.happy > 0.5) { curve(g, `M${x - 5} ${y + 3} Q${x} ${y - 6} ${x + 5} ${y + 3}`, EYE, 3); continue; }
      const open = clamp(p.open, 0, 1.35);
      if (open < 0.16) { curve(g, `M${x - 5} ${y + 0.6} Q${x} ${y + 4.6} ${x + 5} ${y + 0.6}`, EYE, 2.6); continue; }
      const w = 8.8 * near, h = 12.4 * open;
      const e = rr(x - w / 2, y - h / 2, w, h, Math.min(3.6, h / 2));
      g.fillStyle = EYE; g.fill(e);
      g.save(); g.clip(e);
      g.fillStyle = css('#8a4a38', 0.55); g.fill(oval(x, y + h / 2, w * 0.6, h * 0.24));
      g.fillStyle = css('#fff6e8', 0.95); g.fill(oval(x - 1.7 + p.lookX * 0.9, y - h * 0.24, 1.75, 1.75 * Math.min(1, open + 0.1))); g.fillStyle = css('#fff6e8', 0.55); g.fill(oval(x + 1.9, y + h * 0.17, 0.9));
      g.restore();
      if (p.lids > 0.08) { const d = h * clamp(p.lids) * 0.75; g.save(); g.clip(e); g.fillStyle = tone2(col, -0.08); g.fillRect(x - w, y - h / 2 - 2, w * 2, d + 2); g.restore(); strokeLine(g, [[x - w / 2 - 0.6, y - h / 2 + d], [x + w / 2 + 0.6, y - h / 2 + d]], EYE, 1.7); }
    }
    const my = ey + 14 + ly * 0.7, mx = cx + lx * 0.8;
    if (p.mouth > 0.06) { const m = clamp(p.mouth), o = oval(mx, my + m * 3, 2.4 + m * 4, 1.2 + m * 7.4); g.fillStyle = '#5a1f1a'; g.fill(o); g.save(); g.clip(o); g.fillStyle = '#e8806e'; g.fill(oval(mx, my + m * 9.4, 4 * m + 1, 4 * m + 0.6)); g.restore(); }
    else if (p.smile > 0.15) curve(g, `M${mx - 4.6 * p.smile} ${my - 1} Q${mx} ${my + 4.4 * p.smile} ${mx + 4.6 * p.smile} ${my - 1}`, EYE, 1.9);
    if (look.glasses || this.held === 'book') for (const s of [-1, 1]) { const x = cx + s * gap + lx * 0.4, y = ey + ly * 0.4; g.strokeStyle = '#5b3b2c'; g.lineWidth = 1.8; const l = rr(x - 9.5, y - 9.5, 19, 19, 8); g.fillStyle = css('#fff7e6', 0.14); g.fill(l); g.stroke(l); if (s < 0) curve(g, `M${x + 9.5} ${y - 1} Q${cx + lx * 0.4} ${y - 5} ${x + 2 * gap - 9.5} ${y - 1}`, '#5b3b2c', 1.8); }
  }

  hat(g, look, T, t) {
    const top = -BH, x = T * 4;
    if (this.cap > 0.03) { // nightcap goes on at bedtime
      const s = this.cap, sway = Math.sin(t * 1.4) * 2; g.save(); g.translate(x, top + 4); g.scale(s, s);
      form(g, path(`M-33 0 C-30 -26 -6 -34 12 -30 C32 -26 ${46 + sway} -12 ${47 + sway} 5 C36 -7 32 -5 32 0z`), [-33, -34, 80, 40], '#7f8fae', { tex: (c) => { c.strokeStyle = css('#efe3c8', 0.8); c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-2 + i * 5, 8, 42 - i * 4, 19 + i * 8, 0.12, Math.PI, TAU); c.stroke(); } } });
      box(g, -36, -5, 71, 10, 5, '#f3e8d0', { tex: weave(1, 0.14) }); form(g, oval(47 + sway, 8, 6.4), [40 + sway, 2, 13, 13], '#f8efdc', {}); g.restore(); return;
    }
    const h = this.headphones ? 'headphones' : look.hat;
    g.save(); g.translate(x, top);
    if (look.outfit === 'femboy' && ['none', 'bow', 'headphones'].includes(h)) { if (h === 'none') curve(g, 'M-40 12 C-38 -5 38 -5 40 12', '#5b4a63', 3); this.ears(g, t); }
    if (h === 'headphones') { curve(g, 'M-42 24 C-46 -20 46 -20 42 24', '#4a3831', 6); curve(g, 'M-41 22 C-44 -17 44 -17 41 22', '#8a6a56', 2); for (const s of [-1, 1]) box(g, s * 43 - 6.5, 12, 13, 24, 6, '#5b4238', { hi: 0.26 }); }
    else if (h === 'beanie') { form(g, path('M-34 5 C-34 -27 34 -27 34 5z'), [-34, -20, 68, 26], '#8c8a5e', { tex: (c) => { for (let i = -6; i < 7; i++) curve(c, `M${i * 5} 5 Q${i * 4.4} -14 ${i * 1.4} -20`, css('#4b4a2c', 0.28), 1.4); } }); box(g, -37, -2, 74, 10, 5, '#a09d6e', { tex: weave(3, 0.2) }); form(g, oval(0, -22, 7), [-7, -29, 14, 14], '#ece0bb', { tex: weave(6, 0.3) }); }
    else if (h === 'sprout') { curve(g, 'M0 1 q-2 -9 1 -15', '#6d7a4c', 2.6); const w = Math.sin(t * 1.7) * 0.12; leaf(g, 1, -14, -0.5 + w, 17, 6, '#8aa05c'); leaf(g, 1, -14, -2.6 - w, 15, 5.4, '#7a9455'); }
    else if (h === 'beret') { form(g, path('M-34 3 C-46 -16 -8 -24 14 -19 C40 -15 40 -1 30 3z'), [-40, -22, 78, 25], '#8a4a3c', { hi: 0.24 }); strokeLine(g, [[2, -20], [5, -26]], '#5d2f27', 2.8); }
    else if (h === 'bow') { form(g, path('M0 -3 C-10 -17 -21 -12 -19 -1 C-20 6 -10 5 0 -3 C10 -17 21 -12 19 -1 C20 6 10 5 0 -3z'), [-20, -14, 40, 20], '#c4553a', {}); form(g, oval(0, -3, 4.4), [-4, -7, 9, 9], '#d9694a', {}); }
    g.restore();
    if (look.scarf) { g.save(); g.translate(0, -13); box(g, -BW / 2 - 2, 0, BW + 4, 11, 5, '#c9a45c', { tex: weave(9, 0.24) }); box(g, 14 + T * 10, 6, 13, 21, 3, '#c9a45c', { tex: weave(10, 0.24) }); g.restore(); }
  }
}
/** Body tones stay saturated when they darken, instead of drifting to brown. */
const tone2 = (c, k) => (k < 0 ? css(mix(c, '#7d2f1f', -k * 1.25)) : tone(c, k));
