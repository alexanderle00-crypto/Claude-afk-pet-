// The view from the window: sky, sun and moon, clouds, and a city whose windows light up at dusk.
import { canvas, seeded, css, mix, lin, rad, clamp, tone, oval, rr, TAU, step } from './util.js';

const CW = 560, CH = 230, TOP = 60; // panorama size, and where it starts in room units
const TONES = [['#c4a596', '#b3a3a5', '#cbb19c', '#a99a9f'], ['#b58a76', '#a07f78', '#c39a7c', '#8f7f86'], ['#8a5f50', '#9d705a', '#75584f', '#a67b5f']];

export class City {
  constructor(k) {
    this.k = k;
    this.layers = [0, 1, 2].map((i) => this.paint(i));
    const r = seeded(77);
    this.stars = Array.from({ length: 70 }, () => [r(CW), r(150), r(0.35, 1), r(TAU)]);
    this.clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 120 + r(60), y: 18 + r(80), s: r(0.6, 1.25), v: r(1.1, 2.4), c: this.cloud(i) }));
    this.beads = Array.from({ length: 46 }, (_, i) => ({ x: r(1), y: r(1), s: r(0.7, 1.9), v: i < 13 ? r(0.03, 0.12) : 0, p: r(TAU) }));
    this.streaks = Array.from({ length: 150 }, () => [r(1), r(1), r(0.7, 1.3)]);
    this.tint(null);
  }
  cloud(seed) {
    const c = canvas(120 * this.k, 46 * this.k), g = c.getContext('2d'), r = seeded(seed + 300);
    g.scale(this.k, this.k);
    for (let i = 0; i < 16; i++) { const x = r(26, 94), y = 28 - Math.abs(60 - x) * -0.12 - r(12), s = r(9, 20); g.fillStyle = rad(g, x, y, s, css('#fff', 0.5), css('#fff', 0.34), css('#fff', 0)); g.fillRect(x - s, y - s, s * 2, s * 2); }
    return c;
  }
  paint(depth) {
    const k = this.k, a = canvas(CW * k, CH * k), l = canvas(CW * k, CH * k), g = a.getContext('2d'), e = l.getContext('2d'), r = seeded(500 + depth * 13);
    g.scale(k, k); e.scale(k, k);
    const base = [105, 132, 168][depth], vary = [52, 50, 26][depth], wide = [18, 28, 58][depth];
    let x = -10;
    while (x < CW) {
      const w = r(wide, wide * 1.7), h0 = base + r(-vary * 0.6, vary * 0.55), col = TONES[depth][r(4) | 0];
      g.fillStyle = lin(g, x, 0, x + w, 0, tone(col, 0.1), tone(col, -0.12)); g.fillRect(x, h0, w, CH);
      g.fillStyle = css('#2a1a1a', 0.2); g.fillRect(x + w - 2.5, h0, 2.5, CH);
      g.fillStyle = tone(col, 0.24); g.fillRect(x - 0.6, h0 - 1.6, w + 1.2, 2.2);
      const kind = r();
      if (kind < 0.25) { g.fillStyle = tone(col, -0.2); g.fillRect(x + w * 0.45, h0 - 15, 1.1, 15); g.fillRect(x + w * 0.45 - 3, h0 - 10, 7, 0.8); }
      else if (kind < 0.45 && depth > 0) { const tx = x + w * 0.3; g.fillStyle = '#7d5a48'; g.fill(rr(tx, h0 - 13, 10, 9, 1)); g.beginPath(); g.moveTo(tx - 1, h0 - 13); g.lineTo(tx + 5, h0 - 18); g.lineTo(tx + 11, h0 - 13); g.fill(); g.fillRect(tx + 1, h0 - 4, 1, 4); g.fillRect(tx + 8, h0 - 4, 1, 4); }
      else if (kind < 0.62) { g.fillStyle = tone(col, -0.06); g.fillRect(x + w * 0.2, h0 - 8, w * 0.5, 8); }
      const gx = [3.4, 5.4, 9.5][depth], gy = [4.6, 7.4, 12][depth], ww = [1.5, 2.8, 5][depth], wh = [2.2, 3.8, 6.6][depth];
      for (let wx = x + gx * 0.6; wx < x + w - gx * 0.6; wx += gx) for (let wy = h0 + gy * 0.8; wy < CH; wy += gy) {
        g.fillStyle = css('#2b2430', 0.42); g.fillRect(wx, wy, ww, wh); g.fillStyle = css('#fff', 0.12); g.fillRect(wx, wy, ww, wh * 0.35);
        if (r() < 0.4) { const c = ['#ffcf83', '#ffb961', '#ffe3ae', '#ffd29a', '#cfe0ff'][r(5) | 0]; e.fillStyle = css(c, r(0.45, 1)); e.fillRect(wx, wy, ww, wh); if (depth === 2 && r() < 0.4) { e.fillStyle = css('#6b3b26', 0.5); e.fillRect(wx, wy, ww * 0.4, wh); } }
      }
      if (depth === 2 && r() < 0.6) { for (let i = 0; i < 4; i++) { g.fillStyle = '#70805a'; g.fill(oval(x + 8 + i * 5, h0 - 3, 4, 4.4)); } g.fillStyle = '#8a5638'; g.fillRect(x + 4, h0 - 2, 24, 3); for (let i = 0; i < 9; i++) { e.fillStyle = '#ffcf83'; e.fill(oval(x + 32 + i * 3.6, h0 - 9 + Math.sin(i / 8 * Math.PI) * 4, 0.8)); } }
      x += w + (depth === 2 && r() < 0.35 ? r(6, 16) : 0);
    }
    return { a, l, lit: canvas(CW * k, CH * k) };
  }
  /** Repaint the buildings in the current light. Called every few seconds, not every frame. */
  tint(sky) {
    if (!sky) return;
    this.layers.forEach(({ a, lit }, i) => {
      const g = lit.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(a, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1;
      // multiply needs an opaque source; source-atop alpha is restored after
      g.globalCompositeOperation = 'multiply'; g.fillStyle = css(sky.out); g.fillRect(0, 0, lit.width, lit.height);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(a, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = lin(g, 0, 60 * this.k, 0, lit.height, css(mix(sky.mid, sky.low, 0.6), [0.5, 0.26, 0.06][i]), css(sky.low, [0.72, 0.4, 0.12][i])); g.fillRect(0, 0, lit.width, lit.height);
    });
  }
  draw(g, win, sky, t, shift, wx) {
    const { x, y, w, h } = win, k = this.k, cloud = sky.cloud || 0, clear = 1 - cloud * 0.96, flash = wx?.flash || 0;
    g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip();
    g.fillStyle = lin(g, 0, TOP, 0, TOP + 190, css(sky.top), css(sky.mid), css(sky.low)); g.fillRect(x - 1, y - 1, w + 2, h + 2);
    const ox = win.room ? 250 : 40;
    if (sky.star > 0.02) for (const [sx, sy, sz, p] of this.stars) {
      const px = x + ((sx + ox) % CW) * 0.55; if (px > x + w) continue;
      g.fillStyle = css('#fff3d8', sky.star * sz * (0.6 + 0.4 * Math.sin(t * 1.3 + p))); g.fill(oval(px, y + sy, 0.35 + sz * 0.5));
    }
    // sun or moon crosses the panes from left to right
    const bx = x + w * (0.02 + sky.arc * 0.96), by = y + h * (0.62 - Math.sin(sky.arc * Math.PI) * 0.5);
    if (sky.day) {
      g.fillStyle = rad(g, bx, by, 90, css(sky.sun, 0.75 * clear), css(sky.sun, 0.2 * clear), css(sky.sun, 0)); g.fillRect(bx - 90, by - 90, 180, 180);
      g.fillStyle = css('#fff6dd', 0.96 * clear); g.fill(oval(bx, by, 9.5));
    } else {
      const a = step(0.02, 0.12, sky.arc) * step(0.99, 0.9, sky.arc) * clear;
      g.fillStyle = rad(g, bx, by, 60, css('#cdd8ff', 0.34 * a), css('#cdd8ff', 0)); g.fillRect(bx - 60, by - 60, 120, 120);
      g.fillStyle = css('#f6edd2', a); g.fill(oval(bx, by, 9)); g.fillStyle = css('#d9cdb2', a * 0.6); for (const [cx, cy, s] of [[-3, -2, 2], [2.6, 2, 2.6], [3, -4, 1.3]]) g.fill(oval(bx + cx, by + cy, s));
    }
    for (const c of this.clouds) {
      const px = ((c.x + t * c.v + ox) % (CW + 160)) - 140;
      g.globalAlpha = (sky.star > 0.5 || sky.dark > 0.9 ? 0.12 : 0.75 - sky.star) * (1 - cloud * 0.72); g.drawImage(c.c, x + px * 0.8, y + c.y, 120 * c.s, 46 * c.s);
    }
    g.globalAlpha = 1;
    if (flash > 0.01) { g.fillStyle = lin(g, 0, y, 0, y + h, css('#e8ecff', flash * 0.85), css('#c3cdf5', flash * 0.35)); g.fillRect(x, y, w, h); if (wx.bolt) this.bolt(g, win, wx.bolt, Math.min(1, flash * 1.6)); }
    this.layers.forEach((L, i) => {
      const dx = x - ox - shift * [0.02, 0.045, 0.08][i];
      g.drawImage(L.lit, dx, TOP, CW, CH);
      if (sky.win > 0.02) { g.globalAlpha = clamp(sky.win * [0.75, 0.95, 1][i]); g.drawImage(L.l, dx, TOP, CW, CH); g.globalAlpha = 1; }
      if (i === 1) this.train(g, x, w, t, sky);
      if (sky.rain > 0.02) { g.fillStyle = css(mix(sky.mid, sky.low, 0.5), sky.rain * [0.34, 0.2, 0.08][i]); g.fillRect(x, y, w, h); } // far things fade into the rain
    });
    if (flash > 0.01) { g.fillStyle = css('#dfe6ff', flash * 0.2); g.fillRect(x, y, w, h); }
    if (sky.rain > 0.02) this.rain(g, win, sky, t);
    // aircraft beacon
    const p = (t % 95) / 40; if (p < 1 && sky.star > 0.3) { const ax = x + w * p, ay = y + 40 - p * 14; g.fillStyle = css('#fff', 0.7); g.fill(oval(ax, ay, 0.8)); if (t % 1.2 < 0.16) { g.fillStyle = '#ff8a6b'; g.fill(oval(ax - 2, ay, 1.4)); } }
    // slow roof beacon
    if (sky.star > 0.2) { const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.6)); g.fillStyle = css('#ff6a4e', a); g.fill(oval(x + w * 0.31, TOP + 103, 1.2)); }
    g.restore();
  }
  bolt(g, { x, y, w }, { pts, fork, dir }, a) {
    const P = ([px, py]) => [x + px * w, y + py * 118], line = (ps, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); };
    const main = pts.map(P), f = main[fork], side = [f, [f[0] + dir * 9, f[1] + 12], [f[0] + dir * 13, f[1] + 27], [f[0] + dir * 22, f[1] + 38]];
    line(main, 6, css('#aebcff', a * 0.28)); line(side, 1, css('#eef1ff', a * 0.7)); line(main, 1.8, css('#fbfbff', a));
  }
  /** Rain falling past the glass, and drops gathering and sliding down it. */
  rain(g, { x, y, w, h }, sky, t) {
    const lean = 4 + sky.wind * 26, still = t === 0;
    if (!still) for (const [from, to, len, speed, a, lw] of [[0, 90, 11, 1.5, 0.2, 0.55], [90, 150, 21, 2.3, 0.3, 0.9]]) {
      g.strokeStyle = css('#e6edf6', a * (0.55 + sky.rain * 0.45)); g.lineWidth = lw; g.beginPath();
      for (let i = from; i < from + (to - from) * sky.rain; i++) { const [sx, sy, v] = this.streaks[i], q = (sy + t * speed * v) % 1, px = x + sx * (w + lean * 3) - lean * 3 * q, py = y - len + q * (h + len * 2); g.moveTo(px, py); g.lineTo(px - lean * len / 60, py + len * v); }
      g.stroke();
    }
    for (const b of this.beads) {
      const slide = b.v && !still, q = slide ? (b.y + t * b.v * (0.5 + sky.rain * 0.6)) % 1 : b.y, a = clamp(sky.rain * 1.6) * (slide ? Math.min(1, (1 - q) * 6) : 1), px = x + b.x * w + (slide ? Math.sin(q * 17 + b.p) * 1.6 : 0), py = y + q * h, s = b.s;
      if (slide) { g.strokeStyle = css('#eef3f8', a * 0.13); g.lineWidth = s * 1.1; g.beginPath(); for (let n = 0; n < 6; n++) { const yy = Math.max(y, py - n * 6), qq = (yy - y) / h; g.lineTo(x + b.x * w + Math.sin(qq * 17 + b.p) * 1.6, yy); } g.stroke(); }
      g.fillStyle = css('#26304a', a * 0.28); g.fill(oval(px, py + 0.3, s, s * 1.25)); g.fillStyle = css('#f4f7fb', a * 0.62); g.fill(oval(px - s * 0.25, py - s * 0.35, s * 0.42, s * 0.5)); g.fillStyle = css('#dfe8f2', a * 0.3); g.fill(oval(px + s * 0.15, py + s * 0.6, s * 0.6, s * 0.3));
    }
  }
  /** Every couple of minutes an elevated train slides past between the buildings. */
  train(g, x, w, t, sky) {
    const y = TOP + 172, q = (t % 110) / 16; g.fillStyle = css(mix(sky.out, '#3b2a2a', 0.55)); g.fillRect(x, y + 7, w, 2.2); for (let i = 0; i < 8; i++) g.fillRect(x + 8 + i * 28, y + 9, 2, 40);
    if (q > 1) return; const tx = x + w + 20 - q * (w + 170);
    for (let c = 0; c < 4; c++) { g.fillStyle = css(mix(sky.out, '#d9835c', 0.6)); g.fill(rr(tx + c * 31, y - 3, 30, 10, 2.4)); g.fillStyle = sky.win > 0.15 ? '#ffe2a6' : css('#dfeaf0', 0.8); for (let n = 0; n < 4; n++) g.fillRect(tx + 3.4 + c * 31 + n * 6.4, y - 0.6, 4.2, 3.6); }
  }
}
