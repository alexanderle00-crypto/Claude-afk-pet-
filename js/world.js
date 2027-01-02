// The apartment as a place: painted layers, light, camera, and everything that glows.
import { Pets } from './pets.js';
import { canvas, clamp, lerp, css, mix, rgb, rad, poly, oval, rr, path, rand, curve, shadow, smooth, step, TAU } from './util.js';
import { H, F, W, BW, KX, ROOMS, WINDOWS, LAMPS, BLANKETS, fairyBulbs } from './layout.js';
import { paintBedroom, paintBlanket, paintLintel, paintChairBack, curtain } from './art-bedroom.js';
import { paintLiving, paintCoffeeTable, tvPicture } from './art-kitchen.js';
import { Weather } from './weather.js';
import * as props from './props.js';
import { City } from './city.js';
import { SCALE } from './character.js';

const LM = 4; // the lightmap is a quarter of art resolution: soft light needs no detail
const MAX_K = 2.5; // art pixels per unit, enough for an iPhone 14 and kind to its memory

/** A painted layer that keeps an untouched copy and a copy with the current light on it. */
class Sprite {
  constructor(k, x, y, w, h, paint) {
    Object.assign(this, { k, x, y, w, h });
    this.raw = canvas(w * k, h * k); this.lit = canvas(w * k, h * k);
    const g = this.raw.getContext('2d'); g.scale(k, k); g.translate(-x, -y); paint(g);
    this.g = this.lit.getContext('2d');
  }
  relight(lm) {
    const { g, raw, lit } = this, w = lit.width, h = lit.height; this.bandOld = true;
    g.globalCompositeOperation = 'copy'; g.drawImage(raw, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.drawImage(lm, this.x / LM, this.y / LM, this.w / LM, this.h / LM, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(raw, 0, 0);
  }
  draw(c) { c.drawImage(this.lit, this.x, this.y, this.w, this.h); }
  /** Carry the wall on up above the scene, for tall screens. */
  extend(c, up) {
    if (!this.band) { this.band = canvas(this.w / 8, 1); }
    const b = this.band.getContext('2d'); b.imageSmoothingQuality = 'high';
    if (this.bandOld) { b.globalCompositeOperation = 'copy'; b.drawImage(this.lit, 0, 0, this.lit.width, 10 * this.k, 0, 0, this.band.width, 1); this.bandOld = false; }
    c.drawImage(this.band, this.x, -up - 1, this.w, up + 1.6);
  }
}

const glows = new Map();
function glowSprite(color) {
  if (!glows.has(color)) {
    const c = canvas(128, 128), g = c.getContext('2d');
    g.fillStyle = rad(g, 64, 64, 64, [0, css(color, 1)], [0.18, css(color, 0.55)], [0.45, css(color, 0.17)], [0.75, css(color, 0.04)], [1, css(color, 0)]); g.fillRect(0, 0, 128, 128); glows.set(color, c);
  }
  return glows.get(color);
}

export class World {
  constructor(cv) {
    this.cv = cv; this.c = cv.getContext('2d', { alpha: false });
    this.lm = canvas(W / LM, H / LM); this.l = this.lm.getContext('2d', { willReadFrequently: true });
    this.pets = new Pets((...a) => this.emit(...a));
    this.cam = { x: 0, pan: 0, panUntil: 0, room: 0, ready: false };
    this.lamps = Object.fromEntries(Object.keys(LAMPS).map((k) => [k, { v: 0, on: 0, override: null }]));
    this.s = { // props and their eased values
      laptop: 0, laptopT: 0, tv: 0, tvT: 0, fridge: 0, fridgeT: 0, blanket: 0, blanketT: 0,
      brewing: null, cup: null, deskCup: 0, pan: null, chop: false, meal: null, wiggle: {},
    };
    this.parts = []; this.bulbs = fairyBulbs(); this.dirty = [true, true]; this.lastLight = 0; this.motion = true;
    this.motes = Array.from({ length: 34 }, () => ({ x: rand(), y: rand(), s: rand(0.5, 1.5), p: rand(TAU), v: rand(0.3, 1) }));
    this.scratch = [canvas(8, 8), canvas(8, 8)]; this.wx = new Weather();
  }

  /* ---------- size and paint ---------- */
  resize(w, h, dpr) {
    this.vw = w; this.vh = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    // Fill the height; on tall or squarish screens let the room sit below the clock.
    let s = Math.min(h / H, w / 860); this.tall = false; this.wide = false;
    if (s * H < h * 0.98) { this.tall = true; if (s * H < h * 0.56) s = (h * 0.6) / H; }
    if (w / s > 1094 && w / h < 3) { s = w / 1094; this.wide = true; } // very wide: trim a little floor and ceiling instead of showing next door
    this.scale = s; this.top = (h - s * H) * (this.wide ? 0.3 : 1); this.viewW = w / s;
    const k = Math.min(MAX_K, s * dpr);
    if (!this.k || Math.abs(k - this.k) > 0.12) { this.k = k; this.stale = true; }
    this.cam.ready = false; this.view = { s, x: this.cam.x, top: this.top, w: this.viewW };
  }
  paint(look) {
    const k = this.k, o = { ...look }; this.look = o; this.stale = false;
    this.rooms = [new Sprite(k, 0, 0, BW, H, (g) => paintBedroom(g, k, o)), new Sprite(k, KX, 0, W - KX, H, (g) => paintLiving(g, k, o))];
    this.lintel = new Sprite(k, 1092, 0, 42, 236, paintLintel);
    this.chair = new Sprite(k, 190, 354, 84, 54, paintChairBack);
    this.table = new Sprite(k, KX + 700, 424, 200, 56, paintCoffeeTable);
    const [a, b] = WINDOWS, cc = { cream: '#e8d3ae', sage: '#ead9b8', clay: '#ecd6b0', dusk: '#e4d3b4' }[o.wall];
    const cur = (room, x, y, w, h, side) => Object.assign(new Sprite(k, x - 6, y - 2, w + 12, h + 8, (g) => curtain(g, x, y, w, h, side, cc)), { room, side });
    this.curtains = [cur(0, a.x - 24, a.y - 21, 50, 268, -1), cur(0, a.x + a.w - 26, a.y - 21, 50, 268, 1), cur(1, b.x - 34, b.y - 16, 46, 182, -1), cur(1, b.x + b.w - 16, b.y - 16, 44, 182, 1)];
    if (!this.city || this.city.k !== Math.min(k, 2.2)) this.city = new City(Math.min(k, 2.2));
    this.dirty = [true, true]; this.tinted = 0;
  }

  /* ---------- light ---------- */
  setSky(sky) { this.sky = sky; }
  lampLevel(id) { return this.lamps[id].v; }

  renderLight() {
    const g = this.l, s = this.sky, st = this.s;
    g.setTransform(1 / LM, 0, 0, 1 / LM, 0, 0);
    // Everything is added up at half strength, so bright spots have headroom; see expose().
    const ball = (x, y, r, col, a) => { a *= 0.5; if (a < 0.002) return; g.fillStyle = rad(g, x, y, r, [0, css(col, a)], [0.22, css(col, a * 0.66)], [0.55, css(col, a * 0.22)], [1, css(col, 0)]); g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const room of [0, 1]) {
      const x0 = room ? 1113 : 0, x1 = room ? W : 1113;
      g.save(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.rect(x0, 0, x1 - x0, H); g.clip();
      g.fillStyle = css(mix(s.amb, '#000000', 0.5)); g.fillRect(x0, 0, x1 - x0, H);
      g.globalCompositeOperation = 'lighter';
      // daylight or moonlight: a wash round the window, and its panes on the floor
      const w = WINDOWS[room], cx = w.x + w.w / 2, cy = w.y + w.h / 2;
      ball(cx, cy + 40, 470, s.sun, s.beam * 0.42);
      const lean = (0.5 - s.arc) * 300, skew = lean * 0.75, pw = w.w / w.cols;
      for (let i = 0; i < w.cols; i++) for (let j = 0; j < 2; j++) {
        const a = w.x + pw * i + 7, b = w.x + pw * (i + 1) - 7, y0 = 366 + j * 56, y1 = y0 + 48, sh = (y) => lean * 0.5 + skew * ((y - 360) / 120), sp = (y) => 1 + ((y - 360) / 120) * 0.22;
        const X = (v, y) => cx + (v - cx) * sp(y) + sh(y);
        g.fillStyle = css(s.sun, s.beam * 0.28); g.fill(poly([[X(a, y0), y0], [X(b, y0), y0], [X(b, y1), y1], [X(a, y1), y1]]));
      }
      for (const id in LAMPS) {
        const L = LAMPS[id], v = this.lamps[id].v * L.p; if (L.room !== room || v < 0.004) continue;
        if (id === 'fairy') { if (this.look.fairy) for (const b of this.bulbs) if (b.i % 3 === 1 && b.room === 0) ball(b.x, b.y + 14, L.r, L.c, v); continue; }
        if (id === 'shelf') { for (let i = 0; i < 4; i++) ball(KX + 140 + i * 60, 250, 120, L.c, v * 0.5); continue; }
        ball(L.x, L.y + (id === 'pendant' ? 30 : 0), L.r, L.c, v);
        if (id === 'pendant') ball(L.x, 336, 120, L.c, v * 0.45);
        if (id === 'desk') ball(300, 326, 110, L.c, v * 0.5);
      }
      if (room === 1 && this.look.fairy) { const v = this.lamps.fairy.v * 0.2; for (const b of this.bulbs) if (b.i % 3 === 1 && b.room === 1) ball(b.x, b.y + 14, 150, '#ffbe78', v); }
      if (room === 0 && st.laptop > 0.3) ball(232, 300, 150, '#cdbdf0', 0.5 * st.laptop * (0.35 + s.dark * 0.65));
      if (room === 1) { ball(KX + 960, 300, 270, '#9fc0ea', 0.46 * st.tv * (0.3 + s.dark * 0.7)); ball(KX + 80, 320, 170, '#fff3d0', 0.75 * st.fridge * (0.3 + s.dark * 0.7)); if (st.pan) ball(KX + 306, 306, 90, '#ffb066', 0.3); }
      // light from next door spills through the doorway
      const o = room ? ['desk', 'bedside'] : ['pendant', 'floor']; const spill = Math.max(...o.map((i) => this.lamps[i].v)) * 0.34; ball(1113, 380, 190, '#ffb870', spill);
      // corners stay a little darker
      g.globalCompositeOperation = 'multiply'; g.fillStyle = (() => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, this.tall ? '#fff' : '#d9cfd0'); q.addColorStop(0.3, '#fff'); q.addColorStop(0.86, '#fff'); q.addColorStop(1, '#dccfcc'); return q; })(); g.fillRect(x0, 0, x1 - x0, H);
      g.restore();
    }
    this.expose();
  }
  /**
   * Film-like exposure. Where lamps overlap, the light rolls off gently and keeps
   * its colour instead of clipping to a sickly yellow; a pinch of noise hides banding.
   */
  expose() {
    const { width: w, height: h } = this.lm, img = this.l.getImageData(0, 0, w, h), d = img.data, knee = 204, room = 255 - knee;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] * 2, g = d[i + 1] * 2, b = d[i + 2] * 2, m = Math.max(r, g, b), n = Math.random() * 1.6 - 0.3;
      let k = 1, white = 0; if (m > knee) { const f = knee + room * (1 - Math.exp(-(m - knee) / (room * 1.15))); k = f / m; white = (m - f) * 0.1; }
      d[i] = r * k + n; d[i + 1] = g * k + white + n; d[i + 2] = b * k + white * 0.8 + n;
    }
    this.l.putImageData(img, 0, 0);
  }
  relight(now) {
    const vis = this.visible();
    if (!vis.some((r) => this.dirty[r])) return;
    this.renderLight();
    for (const r of vis) if (this.dirty[r]) {
      this.rooms[r].relight(this.lm); this.curtains.filter((c) => c.room === r).forEach((c) => c.relight(this.lm)); this.lintel.relight(this.lm); if (!r) this.chair.relight(this.lm); if (r) this.table.relight(this.lm);
      this.dirty[r] = false;
    }
    this.lastLight = now;
  }
  visible() { const a = this.view.x, b = a + this.view.w, v = []; if (a < BW) v.push(0); if (b > KX) v.push(1); return v; }

  /* ---------- per-frame state ---------- */
  update(dt, now, C) {
    const st = this.s; let ch = false;
    for (const id in this.lamps) { const L = this.lamps[id], to = L.override ?? L.on; if (Math.abs(to - L.v) > 0.002) { L.v += (to - L.v) * (1 - Math.exp(-4.2 * dt)); if (Math.abs(to - L.v) < 0.004) L.v = to; ch = true; } }
    for (const k of ['laptop', 'tv', 'fridge', 'blanket']) { const to = st[k + 'T']; if (Math.abs(to - st[k]) > 0.002) { st[k] += (to - st[k]) * (1 - Math.exp(-(k === 'blanket' ? 2.6 : 6) * dt)); if (Math.abs(to - st[k]) < 0.004) st[k] = to; if (k !== 'blanket') ch = true; } }
    if (!!st.pan !== this.hadPan) { this.hadPan = !!st.pan; ch = true; }
    if (ch) this.dirty = [true, true];
    if (now - (this.tinted || 0) > (this.wx.moving ? 1.4 : 12) || !this.tinted) { this.tinted = now || 0.001; this.city.tint(this.sky); this.dirty = [true, true]; }

    this.pets.update(dt, C, C.anim === 'sleep' || C.anim === 'dreaming' || (this.night > 0.5 && C.at === 'bed'), !this.motion);

    /* camera: settle on the room, lean towards the resident, follow through doors */
    const cam = this.cam, vw = this.viewW, room = C.x < BW - 13 ? 0 : 1, R = ROOMS[room];
    const n = smooth(this.night); // at night the camera stays in his room, with him as near the middle as the walls allow
    let to;
    if (vw > R.w * 0.86) to = R.x + (R.w - vw) / 2 + (C.x - R.x - R.w / 2) * 0.09;
    else to = C.x - vw / 2 + C.p.turn * vw * 0.07;
    if (n < 0.5 && (now < cam.panUntil || cam.dragging)) to = cam.panTo; else cam.pan = 0;
    to = lerp(to, vw > R.w ? R.x + (R.w - vw) / 2 : clamp(C.x - vw / 2, R.x, R.x + R.w - vw), n); to = clamp(to, 0, Math.max(0, W - vw)); if (vw > W) to = (W - vw) / 2;
    if (!cam.ready) { cam.x = to; cam.v = 0; cam.ready = true; }
    const kf = cam.dragging ? 160 : lerp(5.2, lerp(70, 24, clamp(Math.abs(to - cam.x) / 300)), n), damp = 2 * Math.sqrt(kf); cam.v += ((to - cam.x) * kf - cam.v * damp) * Math.min(dt, 0.04); cam.x += cam.v * Math.min(dt, 0.04); cam.room = room;
    if (cam.x < 0 || cam.x > W - vw) cam.x = clamp(cam.x, 0, Math.max(0, W - vw));
    this.view.x = cam.x;
    this.veil = [0, 1].map((i) => lerp(this.veil?.[i] ?? 0, i === room ? 0 : n, 1 - Math.exp(-6 * dt)));

    for (const p of this.parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx += Math.sin(p.age * 3 + p.seed) * dt * (p.sway || 0); if (p.g) p.vy += p.g * dt; }
    this.parts = this.parts.filter((p) => p.age < p.life);
  }
  emit(kind, x, y, o = {}) { if (this.parts.length < 90) this.parts.push({ kind, x, y, vx: 0, vy: -14, age: 0, life: 2, size: 1, seed: rand(9), ...o }); }

  /** Draw something live, with the room's light falling on it. */
  litDraw(x, y, w, h, fn, lift = 0) {
    const c = this.c, k = this.k, [A, B] = this.scratch, pw = Math.ceil(w * k), ph = Math.ceil(h * k);
    for (const s of [A, B]) if (s.width < pw || s.height < ph) { s.width = Math.max(s.width, pw); s.height = Math.max(s.height, ph); }
    const a = A.getContext('2d'), b = B.getContext('2d');
    a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, pw, ph);
    a.setTransform(k, 0, 0, k, -x * k, -y * k); fn(a);
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, pw, ph); b.drawImage(A, 0, 0, pw, ph, 0, 0, pw, ph);
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.globalCompositeOperation = 'multiply'; a.drawImage(this.lm, x / LM, y / LM, w / LM, h / LM, 0, 0, pw, ph);
    if (lift) { a.globalCompositeOperation = 'lighter'; a.globalAlpha = lift; a.drawImage(B, 0, 0, pw, ph, 0, 0, pw, ph); a.globalAlpha = 1; }
    a.globalCompositeOperation = 'destination-in'; a.save(); a.beginPath(); a.rect(0, 0, pw, ph); a.clip(); a.drawImage(B, 0, 0); a.restore(); a.globalCompositeOperation = 'source-over';
    c.drawImage(A, 0, 0, pw, ph, x, y, pw / k, ph / k);
  }
  glow(x, y, r, color, a) { if (a < 0.01) return; const c = this.c; c.globalAlpha = clamp(a); c.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2); }

  /* ---------- drawing ---------- */
  draw(C, t, date) {
    const c = this.c, V = this.view, S = V.s * this.dpr, cam = this.cam, st = this.s, sky = this.sky, vis = this.visible(), now = t;
    this.relight(now);
    const still = Math.abs(cam.v || 0) < 0.4, ox = still ? Math.round(V.x * S) : V.x * S, oy = Math.round(V.top * this.dpr);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#1a1210'; c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(S, 0, 0, S, -ox, oy);

    for (const r of vis) this.city.draw(c, WINDOWS[r], sky, this.motion ? t : 0, V.x - (r ? KX : 0), this.wx);
    for (const r of vis) {
      const sp = this.rooms[r];
      if (V.top > 0) sp.extend(c, V.top / V.s);
      sp.draw(c);
    }
    for (const q of this.curtains) if (vis.includes(q.room)) this.drawCurtain(q, t);
    this.shades(vis, t);

    /* furniture that moves */
    if (vis.includes(0)) {
      this.litDraw(158, 256, 154, 86, (g) => { props.laptop(g, st.laptop); if (st.deskCup) props.mug(g, 302, 332, 0.95); });
      const on = step(0.9, 1, st.laptop);
      if (on > 0.01) { st.ok = Math.max(0, (st.ok || 0) - 0.016); props.codeScreen(c, t, on, st.typed || 0, st.ok); c.globalCompositeOperation = 'lighter'; this.glow(232, 297, 92, '#c9b2d8', on * (0.05 + sky.dark * 0.16)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
    if (vis.includes(1)) {
      const X = KX;
      if (st.fridge > 0.02) { this.litDraw(X, 250, 116, 150, (g) => props.fridgeOpen(g, st.fridge)); }
      this.litDraw(X + 880, 125, 50, 50, (g) => props.wallClockHands(g, date));
      if (st.brewing != null || st.cup) this.litDraw(X + 168, 284, 32, 26, (g) => props.brewing(g, t, st.brewing ?? 1, st.cup));
      if (st.pan) this.litDraw(X + 280, 282, 66, 36, (g) => props.pan(g, t, true, st.pan));
      if (st.chop) this.litDraw(X + 208, 298, 42, 22, (g) => props.chopping(g, t));
      if (st.meal) this.litDraw(X + 520, 306, 70, 40, (g) => { props.plate(g, X + 547, 337, st.meal.food, st.meal.left); if (st.meal.cup) props.mug(g, X + 579, 338, 0.9); });
      if (st.tv > 0.02) { tvPicture(c, t, st.tv); c.globalCompositeOperation = 'lighter'; this.glow(X + 1006, 290, 150, '#8fb4e8', st.tv * (0.12 + sky.dark * 0.16) * (0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.1))); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }

    // Turned to his screen, the backrest is between us and him; when he swivels round it is behind.
    const seated = vis.includes(0) && C.sit > 0.5 && Math.abs(C.x - 232) < 50 && C.y < 430, over = seated && C.p.back > 0.5;
    if (vis.includes(0) && !over) this.chair.draw(c);
    const line = C.hang ? C.ground : C.y, up = C.y < 400 && !C.hang, back = (p) => (p.y < 400 ? !(up && C.at === 'bed') : !up && p.y < line), zoo = [...this.pets.list].sort((a, b) => a.y - b.y);
    for (const p of zoo) if (back(p)) this.animal(p, t);
    this.actor(C, t);
    if (over) this.chair.draw(c);
    for (const p of zoo) if (!back(p)) this.animal(p, t);
    if (vis.length > 1 || V.x + V.w > 1092) { this.lintel.draw(c); if (V.top > 0) { c.save(); c.beginPath(); c.rect(1100, -V.top / V.s - 2, 26, V.top / V.s + 4); c.clip(); this.lintel.extend(c, V.top / V.s); c.restore(); } }
    if (vis.includes(1)) this.table.draw(c);
    this.air(vis, t, C);
    if (V.w > ROOMS[cam.room].w) for (const i of vis) if (this.veil[i] > 0.01) { c.globalAlpha = this.veil[i]; c.fillStyle = '#0b0708'; c.fillRect(i ? KX : V.x - 2, -V.top / V.s - 2, i ? V.x + V.w - KX + 2 : BW - V.x + 2, this.cv.height / S + 4); c.globalAlpha = 1; } // a very wide screen would show next door
    if (this.night > 0.01) { c.globalCompositeOperation = 'multiply'; c.fillStyle = css(mix('#ffffff', '#ff4a30', this.night)); c.setTransform(1, 0, 0, 1, 0, 0); c.fillRect(0, 0, this.cv.width, this.cv.height); c.globalCompositeOperation = 'source-over'; } // red light is easiest on sleepy eyes
    if (this.wx.flash > 0.01) { c.globalCompositeOperation = 'lighter'; for (const r of vis) { const w = WINDOWS[r]; this.glow(w.x + w.w / 2, w.y + w.h / 2 + 60, 620, '#b9c6f5', this.wx.flash * (0.16 + sky.dark * 0.3)); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  }

  drawCurtain(q, t) {
    const c = this.c, n = 9, sh = q.h / n, ph = q.lit.height / n;
    for (let i = 0; i < n; i++) { const d = this.motion ? Math.sin(t * 0.8 + q.x + i * 0.35) * (i / n) ** 1.6 * 2.6 : 0; c.drawImage(q.lit, 0, i * ph, q.lit.width, Math.min(ph + 1, q.lit.height - i * ph), q.x + d, q.y + i * sh, q.w, Math.min(sh + 1 / this.k, q.h - i * sh)); }
  }

  /** Lampshades and bulbs light up from the inside. */
  shades(vis, t) {
    const c = this.c, L = this.lamps, X = KX;
    const shade = (id, pts, col) => { const v = L[id].v; if (v < 0.01) return; const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, y1 = Math.max(...ys); c.globalAlpha = v; c.fillStyle = rad(c, cx, y1 - 8, 48, css('#fff3cf', 0.98), css(col, 0.92), css('#f0a35a', 0.75)); c.fill(poly(pts)); };
    if (vis.includes(0)) {
      shade('bedside', [[1044, 269], [1068, 269], [1076.4, 298], [1035.6, 298]], '#ffd894');
      const v = L.desk.v; if (v > 0.01) { c.save(); c.translate(333, 262); c.rotate(0.5); c.globalAlpha = v; c.fillStyle = '#fff0c4'; c.fill(oval(0, 10.6, 13.6, 4)); c.restore(); }
    }
    if (vis.includes(1)) {
      shade('floor', [[X + 654.6, 169], [X + 689.4, 169], [X + 700.4, 207], [X + 643.6, 207]], '#ffd894');
      const v = L.pendant.v; if (v > 0.01) { c.globalAlpha = v; c.fillStyle = '#fff2cc'; c.fill(oval(X + 543, 86, 32, 3.4)); c.fillStyle = '#fffaf0'; c.fill(oval(X + 543, 88, 8, 5)); }
      const s = L.shelf.v; if (s > 0.01) { c.globalAlpha = s; c.fillStyle = '#fff0c6'; c.fillRect(X + 124, 235.4, 200, 1.6); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
    const G = (id, x, y, r, a) => this.glow(x, y, r, '#ffb56a', L[id].v * a);
    if (vis.includes(0)) { G('bedside', 1056, 288, 120, 0.42); G('desk', 328, 274, 95, 0.44); }
    if (vis.includes(1)) { G('floor', X + 672, 194, 150, 0.4); G('pendant', X + 543, 94, 135, 0.42); G('shelf', X + 224, 240, 110, 0.16); }
    if (this.look.fairy && L.fairy.v > 0.01) for (const b of this.bulbs) if (vis.includes(b.room)) {
      const f = L.fairy.v * (this.motion ? 0.72 + 0.28 * Math.sin(t * (0.7 + (b.i % 5) * 0.16) + b.i * 1.7) : 0.86);
      this.glow(b.x, b.y, 17, '#ffb866', f * 0.75); c.globalAlpha = f; c.fillStyle = '#fff0c8'; c.fill(oval(b.x, b.y, 1.8, 2.6));
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }

  actor(C, t) {
    const st = this.s, inBed = st.blanket > 0.03, h = C.head();
    const up = C.hang !== 0, r = up ? 165 : 105, x = Math.max(0, C.x - r), y = Math.max(0, Math.min(h.y - 62, C.y - 170)), w = r * 2, hh = Math.min(H, (up ? C.ground : C.y) + 26) - y;
    this.litDraw(x, y, w, hh, (g) => {
      const lift = C.p.lift + Math.max(0, C.ground - C.y);
      if (!inBed && !C.p.sit) shadow(g, C.x + C.p.ox, C.ground, 56 * (1 - lift / 160), 7, 0.5 * (1 - lift / 90));
      else if (!inBed) shadow(g, C.x, C.y + 3, 50, 5, 0.32 * C.p.sit);
      C.draw(g, this.look, t);
    }, 0.06 + 0.1 * this.sky.dark);
    if (inBed) { const [a, b] = BLANKETS[this.look.blanket]; this.litDraw(734, 276, 268, 106, (g) => paintBlanket(g, a, b, st.blanket, Math.sin((t - C.t0) * 1.15))); }
  }

  animal(p, t) { const s = p.k.size, v = this.view; if (p.x < v.x - 60 || p.x > v.x + v.w + 60) return; const y = p.y - p.lift - 74 * s, h = Math.min(H, p.y + 8) - y; this.litDraw(p.x - 62 * s, y, 124 * s, h, (g) => this.pets.draw(g, p, t), 0.06 + 0.1 * this.sky.dark); }

  /** Dust in the sunbeam, steam, hearts, snores: everything in the air. */
  air(vis, t, C) {
    const c = this.c, s = this.sky;
    c.globalCompositeOperation = 'lighter';
    for (const r of vis) {
      const w = WINDOWS[r], lean = (0.5 - s.arc) * 300, a = s.beam * (s.day ? 0.13 : 0.1);
      // a faint shaft from the glass down to the floor
      c.globalAlpha = 1; const q = c.createLinearGradient(0, w.y, 0, 470); q.addColorStop(0, css(s.sun, a)); q.addColorStop(1, css(s.sun, 0)); c.fillStyle = q;
      for (let i = 0; i < w.cols; i++) { const p = w.w / w.cols, a0 = w.x + p * i + 4, b0 = a0 + p - 8; c.fill(poly([[a0, w.y], [b0, w.y], [b0 + lean + 22, 470], [a0 + lean - 22, 470]])); }
      if (this.motion && s.day) for (const m of this.motes) { const yy = (m.y + t * 0.006 * m.v) % 1, xx = m.x + Math.sin(t * 0.22 * m.v + m.p) * 0.12, y = lerp(w.y + 20, 440, yy); this.glow(w.x + xx * w.w + lean * yy, y, 3.2 * m.s, '#ffe9bd', s.beam * 0.75 * Math.sin(yy * Math.PI) * (0.6 + 0.4 * Math.sin(t + m.p))); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (this.motion) this.steam(t, C, vis);
    for (const p of this.parts) {
      const q = p.age / p.life, a = Math.min(1, p.age * 5) * (1 - q ** 2); c.save(); c.translate(p.x, p.y); c.globalAlpha = a; c.scale(p.size, p.size);
      if (p.kind === 'z') { c.rotate(Math.sin(p.age * 1.4 + p.seed) * 0.18); const k = 4 + q * 5; c.strokeStyle = '#efe6ff'; c.lineWidth = 1.9; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-k, -k); c.lineTo(k, -k); c.lineTo(-k, k); c.lineTo(k, k); c.stroke(); }
      else if (p.kind === 'heart') { c.fillStyle = '#e8604f'; c.fill(path('M0 6 C-11 -1 -7 -9 0 -4 C7 -9 11 -1 0 6z')); c.fillStyle = css('#fff', 0.5); c.fill(oval(-3, -3, 1.4)); }
      else if (p.kind === 'note') { c.rotate(0.15); c.fillStyle = '#f3dcae'; c.fill(oval(-2, 5, 3.4, 2.6, -0.3)); c.fillRect(0.6, -8, 1.7, 13); c.fill(path('M0.6 -8 q7 2 6 8 q-1 -4 -6 -4z')); }
      else if (p.kind === 'spark') { c.fillStyle = p.color || '#ffd98c'; c.rotate(p.age * 2); c.fill(path('M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6z')); }
      else if (p.kind === 'puff') { c.globalAlpha = a * 0.5; c.fillStyle = '#e8dac0'; c.fill(oval(0, 0, 3 + q * 7)); }
      else if (p.kind === 'plane') { c.scale(p.dir || 1, 1); c.rotate(Math.atan2(p.vy, Math.abs(p.vx))); c.fillStyle = '#f8efdc'; c.fill(poly([[-11, 3], [14, 0], [-7, -6]])); c.fillStyle = '#cdbb9c'; c.fill(poly([[-11, 3], [14, 0], [-6, 0]])); }
      else if (p.kind === 'drop') { c.fillStyle = '#a9cfe0'; c.fill(oval(0, 0, 1.3, 2.4)); }
      else if (p.kind === '!') { c.fillStyle = '#ffe3a8'; c.fill(rr(-1.8, -11, 3.6, 10, 1.8)); c.fill(oval(0, 2.6, 2)); }
      c.restore();
    }
    c.globalAlpha = 1;
  }
  steam(t, C, vis) {
    const st = this.s, at = [];
    if (vis.includes(1)) { if (st.cup && (st.brewing ?? 1) > 0.4) at.push([KX + 183, 292, 0.8]); if (st.pan) at.push([KX + 306, 302, 1.5]); if (st.meal?.cup) at.push([KX + 579, 324, 0.8]); if (st.meal && st.meal.left > 0.3) at.push([KX + 547, 326, 0.9]); }
    if (vis.includes(0) && st.deskCup) at.push([302, 318, 0.7]);
    if (C.held === 'mug' && C.steamAt) { const s = SCALE, p = C.p; at.push([C.x + p.ox + C.steamAt.x * s, C.y - p.lift + (C.steamAt.y - 12 - lerp(15, 3, p.sit)) * s, 0.9]); }
    const c = this.c;
    for (const [x, y, k] of at) for (let i = 0; i < 3; i++) {
      const q = (t * 0.32 + i / 3 + x) % 1, a = Math.sin(q * Math.PI) * 0.3 * k, sx = x + (i - 1) * 3 * k;
      curve(c, `M${sx + Math.sin(q * 5 + i) * 2} ${y - q * 22 * k} q${3 * Math.sin(t * 1.4 + i)} -4 0 -8 q${-3 * Math.sin(t * 1.4 + i)} -4 0 -7`, css('#fff8ec', a), 2.2);
    }
  }
  /** Screen point to room point, and back. */
  toRoom(x, y) { return { x: x / this.view.s + this.view.x, y: (y - this.view.top) / this.view.s }; }
  toScreen(x, y) { return { x: (x - this.view.x) * this.view.s, y: y * this.view.s + this.view.top }; }
}
