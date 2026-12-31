// The bedroom, painted once into a canvas. g is already scaled to art units.
import { seeded, rr, poly, oval, path, lin, rad, form, box, grain, weave, shadow, hung, strokeLine, curve, leaf, tone, css, mix, TAU } from './util.js';
import { F, H, BW, WINDOWS, WALLS, RUGS, BLANKETS, FAIRY } from './layout.js';

/* ---------- shared architecture (the kitchen uses these too) ---------- */
export function wall(g, x, w, color, seed) {
  const r = seeded(seed);
  g.fillStyle = lin(g, 0, 0, 0, F, tone(color, -0.05), tone(color, 0.08), tone(color, 0));
  g.fillRect(x, 0, w, F);
  // Uneven plaster: large, very faint blooms of lighter and darker paint.
  g.save(); g.beginPath(); g.rect(x, 0, w, F); g.clip();
  for (let i = 0; i < 70; i++) {
    const cx = x + r(w), cy = r(F), s = r(30, 120), up = r() < 0.5;
    g.fillStyle = rad(g, cx, cy, s, css(up ? '#fff0d6' : '#8a5638', up ? 0.07 : 0.045), css(up ? '#fff0d6' : '#8a5638', 0));
    g.fillRect(cx - s, cy - s, s * 2, s * 2);
  }
  // paper tooth: fine speckle that also hides banding in soft light
  for (let i = 0; i < w * 9; i++) { g.fillStyle = css(r() < 0.5 ? '#6d432c' : '#fff6e2', r(0.03, 0.1)); g.fillRect(x + r(w), r(F), r(0.4, 1.1), r(0.4, 0.9)); }
  g.restore();
}
export function beadboard(g, x, w, y, color, seed) {
  const h = F - y;
  g.fillStyle = lin(g, 0, y, 0, F, tone(color, 0.12), tone(color, -0.06));
  g.fillRect(x, y, w, h);
  const r = seeded(seed);
  for (let i = 0; i * 13 < w; i++) {
    const px = x + i * 13;
    g.fillStyle = css(r() < 0.5 ? '#fff3dc' : '#80503a', r(0.02, 0.06)); g.fillRect(px, y, 13, h);
    g.fillStyle = css('#6f432f', 0.2); g.fillRect(px, y + 5, 0.9, h);
    g.fillStyle = css('#fff6e4', 0.3); g.fillRect(px + 1, y + 5, 0.8, h);
  }
  g.fillStyle = css('#4a2618', 0.16); g.fillRect(x, y + 5, w, 4);
  g.fillStyle = lin(g, 0, y - 3, 0, y + 5, tone(color, 0.4), tone(color, -0.08)); g.fillRect(x, y - 3, w, 8);
  g.fillStyle = css('#5b3322', 0.35); g.fillRect(x, y + 4.4, w, 0.9);
  // skirting
  g.fillStyle = lin(g, 0, F - 13, 0, F, tone(color, 0.3), tone(color, -0.1)); g.fillRect(x, F - 13, w, 13);
  g.fillStyle = css('#5b3322', 0.3); g.fillRect(x, F - 13.6, w, 0.9);
}
export function floor(g, x, w, color, seed) {
  const r = seeded(seed);
  let y = F;
  for (let row = 0; y < H; row++) {
    const h = 9 + row * 3.1;
    let px = x - r(120);
    while (px < x + w) {
      const len = r(110, 230), a = Math.max(px, x), b = Math.min(px + len, x + w);
      if (b > a) {
        const c = tone(color, r(-0.13, 0.12));
        g.fillStyle = c; g.fillRect(a, y, b - a, h + 0.5);
        g.save(); g.beginPath(); g.rect(a, y, b - a, h); g.clip();
        grain(r(1e6) | 0, 'h', 0.17, 2.6 + row * 0.3)(g, a, y, b - a, h);
        if (r() < 0.3) { // a knot
          const kx = r(a, b), ky = y + r(h * 0.3, h * 0.7);
          g.strokeStyle = css('#4a2618', 0.2); g.lineWidth = 0.6;
          for (let q = 1; q < 4; q++) { g.beginPath(); g.ellipse(kx, ky, q * 2.6, q * 0.9, 0, 0, TAU); g.stroke(); }
        }
        g.restore();
        g.fillStyle = css('#3a1c12', 0.36); g.fillRect(b - 0.8, y, 1, h);
      }
      px += len;
    }
    g.fillStyle = css('#3a1c12', 0.33); g.fillRect(x, y, w, 1);
    g.fillStyle = css('#ffe7c4', 0.16); g.fillRect(x, y + 1, w, 0.9);
    y += h;
  }
  g.fillStyle = lin(g, 0, F, 0, F + 26, css('#2c130c', 0.42), css('#2c130c', 0)); g.fillRect(x, F, w, 26);
  g.fillStyle = lin(g, 0, H - 46, 0, H, css('#2c130c', 0), css('#2c130c', 0.28)); g.fillRect(x, H - 46, w, 46);
}

export function windowFrame(g, k, win, color) {
  const { x, y, w, h, cols, rows } = win;
  hung(g, k, () => box(g, x - 11, y - 11, w + 22, h + 20, 3, color, { hi: 0.3, lo: 0.06 }), 0.3, 9);
  // reveal
  g.fillStyle = tone(color, -0.32); g.fillRect(x - 3, y - 3, w + 6, h + 6);
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(x, y, w, h); g.restore();
  // glass: a breath of haze and two slanted reflections
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = css('#fff4e2', 0.05); g.fillRect(x, y, w, h);
  for (const [a, b, o] of [[0.12, 0.2, 0.09], [0.36, 0.06, 0.07], [0.72, 0.12, 0.05]]) {
    g.fillStyle = css('#fff8ea', o);
    g.fill(poly([[x + w * a + 50, y], [x + w * (a + b) + 50, y], [x + w * (a + b) - 60, y + h], [x + w * a - 60, y + h]]));
  }
  g.restore();
  // glazing bars
  const bar = (bx, by, bw, bh) => {
    g.fillStyle = tone(color, 0.06); g.fillRect(bx, by, bw, bh);
    g.fillStyle = css('#fff6e2', 0.5); bw > bh ? g.fillRect(bx, by, bw, 1) : g.fillRect(bx, by, 1, bh);
    g.fillStyle = css('#4a2618', 0.4); bw > bh ? g.fillRect(bx, by + bh - 1, bw, 1) : g.fillRect(bx + bw - 1, by, 1, bh);
  };
  for (let i = 1; i < rows; i++) bar(x, y + (h / rows) * i - 1.8, w, 3.6);
  for (let i = 1; i < cols; i++) bar(x + (w / cols) * i - 3, y, 6, h);
  // sill
  box(g, x - 18, y + h + 6, w + 36, 9, 2.5, color, { hi: 0.4, lo: 0.1 });
  g.fillStyle = css('#3a1c12', 0.2); g.fillRect(x - 12, y + h + 15, w + 24, 5);
}

/** Half a curtain, drawn into its own sprite so it can stir in the draught. */
export function curtain(g, x, y, w, h, side, color) {
  const folds = 5, p = new Path2D(), out = side < 0 ? x : x + w, inn = side < 0 ? x + w : x;
  p.moveTo(out, y); p.lineTo(inn, y);
  // tied back at two thirds, then relaxing outwards
  const waist = lerpX(out, inn, 0.52);
  p.bezierCurveTo(inn, y + h * 0.35, waist, y + h * 0.45, waist, y + h * 0.62);
  p.bezierCurveTo(waist, y + h * 0.72, lerpX(out, inn, 0.8), y + h * 0.84, lerpX(out, inn, 0.8), y + h);
  for (let i = 0; i <= 8; i++) p.lineTo(lerpX(lerpX(out, inn, 0.8), out, i / 8), y + h + (i % 2 ? 2.4 : -0.5));
  p.closePath();
  form(g, p, [x, y, w, h], color, { hi: 0.12, lo: 0.14, tex: (c) => {
    for (let i = 0; i < folds; i++) {
      const t0 = (i + 0.3) / folds, X = (v) => lerpX(out, inn, v);
      const d = `M${X(t0)} ${y} C${X(t0)} ${y + h * 0.35} ${X(t0 * 0.52)} ${y + h * 0.45} ${X(t0 * 0.52)} ${y + h * 0.62} S${X(t0 * 0.8)} ${y + h * 0.84} ${X(t0 * 0.8)} ${y + h + 3}`;
      curve(c, d, css('#5a2f20', 0.17), w * 0.075);
      c.save(); c.translate(side * w * 0.055, 0); curve(c, d, css('#fff5e0', 0.24), w * 0.05); c.restore();
    }
    weave(77, 0.05)(c, x, y, w, h);
  } });
  const tx = Math.min(out, waist) - 2, tw = Math.abs(waist - out) + 4;
  box(g, tx, y + h * 0.6, tw, 7, 3, '#b5714c', { hi: 0.2 });
}
const lerpX = (a, b, t) => a + (b - a) * t;

export function fairyWire(g, s) {
  for (let i = 0; i < s.pts.length - 1; i++) {
    const [ax, ay] = s.pts[i], [bx, by] = s.pts[i + 1];
    curve(g, `M${ax} ${ay} Q${(ax + bx) / 2} ${(ay + by) / 2 + s.sag * 2} ${bx} ${by}`, css('#4d3a2a', 0.85), 1.1);
    g.fillStyle = tone('#7a5a3c', 0.3); g.fill(oval(ax, ay, 1.8));
    for (let n = 0; n < 7; n++) {
      const t = (n + 0.5) / 7, x = ax + (bx - ax) * t, y = ay + (by - ay) * t + s.sag * 4 * t * (1 - t);
      g.fillStyle = '#5b4631'; g.fill(rr(x - 1.2, y - 0.6, 2.4, 3.2, 0.8));
      g.fillStyle = '#f4d9a6'; g.fill(oval(x, y + 5, 1.9, 2.7));
    }
  }
}

/* ---------- small belongings ---------- */
export const SPINES = ['#a4583d', '#d9a066', '#7f8160', '#e7d3ab', '#6a5260', '#c47f5a', '#56665f', '#b9975f', '#8a4a3c', '#dcbf90', '#66718a'];
export function books(g, x, base, w, hmax, seed) {
  const r = seeded(seed); let px = x;
  while (px < x + w - 4) {
    const bw = Math.min(r(4.5, 9), x + w - px), h = hmax * r(0.68, 1), c = SPINES[r(SPINES.length) | 0];
    const lean = r() < 0.1 && px > x + 6;
    g.save(); g.translate(px, base); if (lean) g.rotate(-0.13);
    box(g, 0, -h, bw - 0.5, h, 0.9, c, { hi: 0.12, lo: 0.2, lw: 0.7, rim: 0.2 });
    g.fillStyle = css(r() < 0.6 ? '#f3deb2' : '#3b211a', 0.6);
    const m = r(3) | 0;
    if (m === 0) { g.fillRect(0.8, -h + 4, bw - 2.2, 1); g.fillRect(0.8, -h + 6.4, bw - 2.2, 0.7); }
    if (m === 1) g.fillRect(bw / 2 - 0.8, -h * 0.75, 1.3, h * 0.36);
    if (m === 2) { g.fillRect(0.8, -5, bw - 2.2, 1); g.fill(oval(bw / 2 - 0.3, -h + 6, 1.2)); }
    g.restore();
    px += bw + (lean ? 2 : 0);
  }
}
export function pot(g, cx, base, w, h, color) {
  form(g, poly([[cx - w / 2, base - h], [cx + w / 2, base - h], [cx + w * 0.36, base], [cx - w * 0.36, base]]), [cx - w / 2, base - h, w, h], color, {});
  box(g, cx - w / 2 - 1, base - h - 1, w + 2, h * 0.24, 1.2, color, { hi: 0.25 });
}
export function trailing(g, x, y, seed, n = 5, len = 44, color = '#77835a') {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const dx = r(-15, 15), l = len * r(0.5, 1.1);
    const X = (t) => x + dx * Math.sin(t * 1.5) + Math.sin(t * 5 + i) * 1.6, Y = (t) => y - 5 * Math.sin(t * 3.1) + l * t * t;
    const pts = []; for (let t = 0; t <= 1; t += 0.1) pts.push([X(t), Y(t)]);
    strokeLine(g, pts, tone(color, -0.3), 0.8);
    for (let t = 0.12; t <= 1; t += 0.13) leaf(g, X(t), Y(t), r(0.2, 1.2) + (r() < 0.5 ? 1.7 : 0), r(6, 9), r(2.6, 3.8), mix(color, r() < 0.5 ? '#a9a76c' : '#55694c', r(0.6)), false);
  }
}
export function bushy(g, x, y, seed, n, len, color, spread = 1.25, wid = 0.26) {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 2 * spread + r(-0.15, 0.15), l = len * r(0.65, 1.05);
    leaf(g, x + r(-2, 2), y, a, l, l * wid, mix(color, r() < 0.5 ? '#a9a76c' : '#4c6048', r(0.55)));
  }
}
export function picture(g, k, x, y, w, h, frame, draw, rot = 0) {
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.translate(-w / 2, -h / 2);
  hung(g, k, () => box(g, 0, 0, w, h, 1.5, frame, { hi: 0.22 }), 0.34, 5);
  const m = Math.min(w, h) * 0.09 + 1.4;
  g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip(); g.translate(m, m); draw(g, w - 2 * m, h - 2 * m); g.restore();
  g.strokeStyle = css('#3a1c12', 0.4); g.lineWidth = 0.7; g.strokeRect(m, m, w - 2 * m, h - 2 * m);
  g.restore();
}
export const scenes = {
  hills(g, w, h) {
    g.fillStyle = lin(g, 0, 0, 0, h, '#f0c79a', '#f6e2bb'); g.fillRect(0, 0, w, h);
    g.fillStyle = '#f8edd2'; g.fill(oval(w * 0.68, h * 0.36, h * 0.13));
    [['#c98f6d', 0.55], ['#a86d54', 0.68], ['#6f5a4c', 0.82]].forEach(([c, t], i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 2) g.lineTo(x, h * t + Math.sin(x / w * (5 + i * 2) + i * 2) * h * 0.07); g.lineTo(w, h); g.fill(); });
  },
  sprig(g, w, h) {
    g.fillStyle = '#f1e5ca'; g.fillRect(0, 0, w, h);
    curve(g, `M${w / 2} ${h * 0.92} Q${w * 0.46} ${h * 0.5} ${w * 0.54} ${h * 0.12}`, '#6d6a48', 0.9);
    for (let i = 0; i < 6; i++) leaf(g, w * 0.5, h * (0.82 - i * 0.12), i % 2 ? -0.6 : Math.PI + 0.6, w * 0.34, w * 0.09, '#7f8160', false);
  },
  moon(g, w, h) {
    g.fillStyle = lin(g, 0, 0, 0, h, '#3b3f5c', '#7c6277'); g.fillRect(0, 0, w, h);
    g.fillStyle = '#f5e2b6'; g.fill(oval(w * 0.5, h * 0.38, w * 0.2)); g.fillStyle = '#4c4a66'; g.fill(oval(w * 0.59, h * 0.34, w * 0.17));
    const r = seeded(4); g.fillStyle = '#f5e2b6'; for (let i = 0; i < 12; i++) g.fill(oval(r(w), r(h * 0.7), 0.5));
    g.fillStyle = '#4b3b4c'; g.fill(poly([[0, h], [0, h * 0.78], [w * 0.3, h * 0.62], [w * 0.55, h * 0.8], [w * 0.8, h * 0.68], [w, h * 0.84], [w, h]]));
  },
  arches(g, w, h) {
    g.fillStyle = '#efe0c2'; g.fillRect(0, 0, w, h);
    ['#b8694a', '#d9a066', '#e9c99a', '#7f8160'].forEach((c, i) => { const s = 1 - i * 0.23; g.fillStyle = c; g.fill(rr(w / 2 - w * 0.36 * s, h * 0.9 - h * 0.7 * s, w * 0.72 * s, h * 0.7 * s, [w * 0.36 * s, w * 0.36 * s, 0, 0])); });
  },
  spark(g, w, h) { // a hand-painted starburst
    g.fillStyle = '#f0e2c6'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2);
    for (let i = 0; i < 11; i++) { g.rotate(TAU / 11); g.fillStyle = '#cf6f4c'; g.fill(rr(-1.3, 1.5, 2.6, Math.min(w, h) * (0.3 + (i % 3) * 0.035), 1.3)); }
    g.restore();
  },
  cat(g, w, h) {
    g.fillStyle = '#dcb98c'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a3530';
    g.fill(oval(w / 2, h * 0.78, w * 0.26, h * 0.3)); g.fill(oval(w / 2, h * 0.44, w * 0.2, h * 0.15));
    g.fill(poly([[w * 0.32, h * 0.42], [w * 0.34, h * 0.2], [w * 0.48, h * 0.33]])); g.fill(poly([[w * 0.68, h * 0.42], [w * 0.66, h * 0.2], [w * 0.52, h * 0.33]]));
  },
};
export function rug(g, cx, cy, rx, ry, [a, b], seed) {
  shadow(g, cx, cy + 3, rx * 1.04, ry * 1.12, 0.3);
  form(g, oval(cx, cy, rx, ry), [cx - rx, cy - ry, rx * 2, ry * 2], a, { hi: 0.1, lo: 0.1, tex: weave(seed, 0.12) });
  g.save(); g.lineWidth = 3; g.strokeStyle = css(b, 0.75); g.stroke(oval(cx, cy, rx * 0.9, ry * 0.86));
  g.lineWidth = 1; g.strokeStyle = css(b, 0.6); g.stroke(oval(cx, cy, rx * 0.83, ry * 0.76));
  for (let i = 0; i < 40; i++) { const t = (i / 40) * TAU, x = cx + Math.cos(t) * rx * 0.7, y = cy + Math.sin(t) * ry * 0.6; g.fillStyle = css(b, 0.6); g.fill(oval(x, y, 3.2, 1.5, t)); }
  g.lineWidth = 1.6; g.strokeStyle = css(b, 0.5); g.stroke(oval(cx, cy, rx * 0.46, ry * 0.4)); g.fillStyle = css(b, 0.35); g.fill(oval(cx, cy, rx * 0.2, ry * 0.18));
  for (let i = 0; i < 110; i++) { const t = (i / 110) * TAU; strokeLine(g, [[cx + Math.cos(t) * rx, cy + Math.sin(t) * ry], [cx + Math.cos(t) * (rx + 4), cy + Math.sin(t) * (ry + 2)]], css(a, 0.8), 0.9); }
  g.restore();
}
export function lampShade(g, cx, y, wt, wb, h, color) {
  form(g, poly([[cx - wt / 2, y], [cx + wt / 2, y], [cx + wb / 2, y + h], [cx - wb / 2, y + h]]), [cx - wb / 2, y, wb, h], color, { hi: 0.2, lo: 0.14, tex: (c) => {
    for (let i = -6; i <= 6; i++) strokeLine(c, [[cx + (i / 6) * wt / 2, y], [cx + (i / 6) * wb / 2, y + h]], css('#7a4a2e', 0.13), 0.7);
  } });
  g.fillStyle = tone(color, -0.16); g.fillRect(cx - wb / 2 + 0.5, y + h - 2.4, wb - 1, 2.2);
}

/* ---------- the room ---------- */
export function paintBedroom(g, k, o) {
  const wc = WALLS[o.wall][0], wood = '#a8714a', dark = '#7d4e34';
  wall(g, 0, BW, wc, 11);
  beadboard(g, 0, BW, 292, mix(wc, '#f5e6c9', 0.55), 5);
  floor(g, 0, BW, '#b07b51', 21);

  /* window and its seat */
  const win = WINDOWS[0];
  windowFrame(g, k, win, '#e9d6b4');
  box(g, win.x - 30, win.y - 24, win.w + 60, 4.5, 2, dark, {}); // rail
  for (const s of [win.x - 32, win.x + win.w + 32]) form(g, oval(s, win.y - 21.7, 4.6), [s - 5, win.y - 27, 10, 10], '#b98a52', {});
  shadow(g, 611, 396, 118, 9, 0.5);
  box(g, 510, 344, 202, 50, 3, '#d8bd94', { hi: 0.2, lo: 0.16, tex: grain(8, 'h', 0.08) });
  for (const dx of [518, 584, 650]) { box(g, dx, 355, 54, 32, 2, '#d0b288', { lo: 0.12, lw: 0.8 }); form(g, oval(dx + 27, 362, 2.4), [dx + 24, 359, 6, 6], '#7d4e34', { lw: 0.6 }); }
  g.fillStyle = css('#3a1c12', 0.25); g.fillRect(512, 350, 198, 4);
  box(g, 506, 333, 210, 17, 7, '#c7a07a', { hi: 0.24, lo: 0.2, tex: weave(31, 0.12) });
  strokeLine(g, [[512, 342.5], [710, 342.5]], css('#7a4a32', 0.35), 0.9);
  // cushions on the seat
  g.save(); g.translate(531, 321); g.rotate(-0.13); box(g, -17, -16, 34, 31, 8, '#8c8a5e', { tex: weave(3, 0.13) }); curve(g, 'M-10 -9 Q0 -4 10 -9 M-10 8 Q0 4 10 8', css('#ece0bb', 0.55), 1.1); g.restore();
  g.save(); g.translate(694, 322); g.rotate(0.16); box(g, -15, -15, 30, 29, 8, '#c4714d', { tex: weave(4, 0.13) }); g.fillStyle = css('#f4dcb4', 0.7); for (let i = 0; i < 9; i++) g.fill(oval(-8 + (i % 3) * 8, -7 + ((i / 3) | 0) * 7, 1.3)); g.restore();
  if (o.plants) { // sill
    pot(g, 541, 283, 17, 13, '#c98a63'); bushy(g, 541, 270, 9, 8, 21, '#7d8a5c', 1.2, 0.3);
    pot(g, 566, 283, 11, 8, '#efe1c6'); bushy(g, 566, 275, 12, 6, 9, '#8f9a72', 1.4, 0.45);
  }
  form(g, rr(664, 271, 10, 12, 2), [664, 271, 10, 12], '#d8c5a0', {}); g.fillStyle = '#5b3b2c'; g.fillRect(668.4, 267.6, 1.1, 4);

  deskCorner(g, k, o, wood, dark);
  bookcase(g, k, o, dark);
  bed(g, k, o, wood);

  /* wall over the bed */
  hung(g, k, () => box(g, 778, 196, 156, 7, 1.5, '#b98354', { tex: grain(6, 'h', 0.2) }), 0.35, 6);
  for (const x of [796, 912]) form(g, path(`M${x} 203 h5 v13 q-5 0 -5 -5z`), [x, 203, 5, 13], dark, { lw: 0.8 });
  books(g, 786, 196, 34, 27, 44);
  camera(g, 828, 196);
  pot(g, 868, 196, 20, 15, '#e6d5b6'); if (o.plants) trailing(g, 868, 180, 5, 6, 40);
  jarOfStars(g, 896, 196); form(g, oval(918, 188, 8), [910, 180, 16, 16], '#8fa0a0', {}); curve(g, 'M912 184 q4 3 5 8 M920 181 q-1 5 4 8', css('#c9b67e', 0.9), 1.8); box(g, 914, 195, 8, 2, 1, dark, { lw: 0.6 });
  if (o.posters) {
    picture(g, k, 966, 128, 52, 68, '#8a5a3c', scenes.moon, -0.012);
    picture(g, k, 1028, 116, 42, 42, '#c79a68', scenes.spark, 0.02);
    picture(g, k, 1030, 168, 38, 48, '#e8d7b8', scenes.sprig, -0.015);
    // string of photos, pegged up
    curve(g, 'M752 118 Q850 140 948 112', css('#6b4a36', 0.9), 0.9);
    const ph = [[772, 122, scenes.hills], [806, 127, scenes.cat], [840, 128, scenes.arches], [876, 125, scenes.hills], [912, 119, scenes.moon]];
    ph.forEach(([x, y, s], i) => { const a = [-0.05, 0.04, -0.03, 0.06, -0.04][i]; picture(g, k, x - 13, y, 25, 31, '#f5ead5', (c, w, h) => s(c, w, h * 0.82), a); box(g, x - 2, y - 3, 3, 7, 0.8, '#c99b63', { lw: 0.5 }); });
  }
  if (o.fairy) fairyWire(g, FAIRY[0]);

  /* nightstand and lamp */
  shadow(g, 1056, 396, 38, 7, 0.5);
  box(g, 1030, 322, 53, 72, 2.5, wood, { tex: grain(15, 'h', 0.17) });
  box(g, 1026, 317, 61, 7, 2, wood, { hi: 0.32, tex: grain(16, 'h', 0.2) });
  for (const y of [330, 353]) { box(g, 1035, y, 43, 19, 1.5, '#b57d54', { lw: 0.8, tex: grain(y, 'h', 0.15) }); form(g, oval(1056.5, y + 9.5, 2.6), [1054, y + 7, 5, 5], '#e0b777', { lw: 0.6 }); }
  form(g, path('M1050 317 q-6 -10 3 -18 h6 q9 8 3 18z'), [1046, 299, 18, 18], '#c98562', {});
  lampShade(g, 1056, 268, 24, 42, 31, '#f0d6a8');
  box(g, 1032, 311, 13, 6, 1, '#a4583d', { lw: 0.7 }); box(g, 1070, 307, 11, 10, 2, '#e9dabb', { lw: 0.8 });

  /* rugs */
  rug(g, 770, 437, 192, 29, RUGS[o.rug], 61);
  // slippers, waiting by the bed
  for (const [x, a] of [[985, 0.1], [1007, -0.12]]) { shadow(g, x, 418, 13, 4, 0.4); g.save(); g.translate(x, 414); g.rotate(a); form(g, rr(-10, -4, 20, 8, 4), [-10, -4, 20, 8], '#8c6a56', {}); form(g, path('M-1 -5 q12 -3 12 5 q0 5 -12 5z'), [-1, -5, 12, 10], '#c98f6d', {}); g.restore(); }

  partition(g, k, o);
}

function deskCorner(g, k, o, wood, dark) {
  /* pin board */
  hung(g, k, () => box(g, 184, 188, 112, 74, 2.5, '#94623f', { tex: grain(71, 'h', 0.2) }), 0.35, 6);
  box(g, 189, 193, 102, 64, 1, '#cfa377', { hi: 0.05, lo: 0.08, tex: (c, x, y, w, h) => { const r = seeded(9); for (let i = 0; i < 380; i++) { c.fillStyle = css(r() < 0.5 ? '#7d4e30' : '#f2d3a5', 0.25); c.fillRect(x + r(w), y + r(h), r(0.6, 1.6), r(0.6, 1.2)); } } });
  const note = (x, y, w, h, c, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = css('#3a1c12', 0.2); g.fillRect(1.4, 1.8, w, h); box(g, 0, 0, w, h, 0.6, c, { lw: 0.5, rim: 0.1, lo: 0.06 }); g.fillStyle = css('#5a3a2c', 0.5); for (let i = 0; i < s; i++) g.fillRect(3, 6 + i * 3.6, w * (0.72 - (i % 2) * 0.22), 0.9); g.fillStyle = '#b5503a'; g.fill(oval(w / 2, 1.8, 1.6)); g.restore(); };
  note(195, 199, 22, 25, '#f3e2a9', -0.06, 4); note(222, 197, 26, 19, '#f3e9d6', 0.04, 3); note(254, 201, 18, 20, '#e9b795', -0.03, 3); note(225, 222, 20, 27, '#dfe0bf', 0.05, 5); note(252, 226, 32, 24, '#f3e9d6', -0.04, 4); note(197, 230, 21, 20, '#e8cfa4', 0.07, 3);
  if (o.posters) { picture(g, k, 112, 186, 50, 64, '#8a5a3c', scenes.hills, 0.012); picture(g, k, 62, 206, 36, 40, '#d4b083', scenes.cat, -0.02); }
  /* tall plant in the corner */
  if (o.plants) {
    shadow(g, 42, 400, 34, 8, 0.5);
    curve(g, 'M42 362 Q40 300 34 262 M42 362 Q48 310 56 284 M41 362 Q34 320 18 300', '#7b6a48', 2.2);
    for (const [x, y, a, l] of [[34, 264, -1.9, 44], [34, 264, -1.1, 40], [35, 274, -2.7, 40], [36, 282, -0.35, 34], [56, 286, -1.2, 34], [56, 288, -0.25, 34], [54, 298, 0.35, 28], [18, 302, -2.5, 30], [19, 304, -1.7, 32], [22, 310, 2.8, 26], [38, 300, -0.8, 30]]) leaf(g, x, y, a, l, l * 0.27, mix('#6f7f55', '#9ba06a', ((x * 7) % 10) / 14));
    form(g, poly([[20, 358], [64, 358], [58, 398], [26, 398]]), [20, 358, 44, 40], '#d9c3a0', { tex: weave(12, 0.22) }); box(g, 17, 354, 50, 8, 3, '#e4d1ae', { tex: weave(13, 0.2) });
  }
  /* desk: its back edge touches the wall, so we look over a shoulder at the screen */
  shadow(g, 258, 400, 142, 9, 0.5);
  box(g, 140, 340, 9, 52, 1.5, dark, { tex: grain(51, 'v', 0.2) }); box(g, 126, 340, 10, 60, 1.5, wood, { tex: grain(52, 'v', 0.2) });
  g.fillStyle = css('#2c130c', 0.16); g.fillRect(150, 343, 154, 50);
  box(g, 304, 340, 78, 58, 2, wood, { tex: grain(53, 'h', 0.18) });
  for (const y of [346, 363, 380]) { box(g, 309, y, 68, 15, 1.5, '#b88058', { lw: 0.8, tex: grain(y + 1, 'h', 0.16) }); box(g, 337, y + 6, 12, 3, 1.4, '#e0b777', { lw: 0.6 }); }
  g.fillStyle = css('#2c130c', 0.28); g.fillRect(136, 343, 250, 5);
  form(g, poly([[134, 316], [382, 316], [392, 337], [122, 337]]), [122, 316, 270, 21], '#c48f62', { hi: 0.3, lo: 0, tex: grain(54, 'h', 0.22, 2.2) });
  box(g, 120, 336.5, 274, 7.5, 1.5, '#a96f47', { tex: grain(55, 'h', 0.22) });
  // a mat under the laptop
  form(g, poly([[170, 322], [294, 322], [303, 335], [161, 335]]), [161, 322, 142, 13], '#7f8160', { hi: 0.12, lw: 0.7, tex: weave(56, 0.14) });
  /* things on the desk */
  picture(g, k, 139, 297, 21, 25, '#c79a68', scenes.spark, -0.05); 
  box(g, 356, 318, 28, 5, 1, '#7f8160', { lw: 0.7 }); box(g, 358, 312.5, 25, 5.5, 1, '#d9a066', { lw: 0.7 }); box(g, 357, 308, 22, 4.5, 1, '#6a5260', { lw: 0.7 });
  form(g, rr(312, 311, 12, 16, 2), [312, 311, 12, 16], '#cf8a64', {});
  strokeLine(g, [[315, 311], [312, 297]], '#d9b25f', 1.7); strokeLine(g, [[318, 311], [319, 294]], '#6a5260', 1.7); strokeLine(g, [[321, 311], [326, 299]], '#7f8160', 1.7);
  if (o.plants) { pot(g, 369, 308, 11, 8, '#efe1c6'); bushy(g, 369, 300, 21, 7, 12, '#8f9a72', 1.3, 0.4); }
  chairBase(g);
  /* desk lamp */
  form(g, oval(340, 326, 12, 3.4), [328, 322, 24, 7], '#8a5a3c', {});
  strokeLine(g, [[340, 324], [350, 290], [334, 264]], '#6b4330', 3); strokeLine(g, [[340, 323], [349.4, 290], [334, 264]], css('#e8b98a', 0.5), 0.9);
  form(g, oval(350, 290, 3), [347, 287, 6, 6], '#c79a68', {});
  g.save(); g.translate(333, 262); g.rotate(0.5); form(g, path('M-7 -9 q7 -5 14 0 l8 19 q-15 6 -30 0z'), [-15, -14, 30, 30], '#c96f49', { hi: 0.22 }); g.restore();
}

/** The chair is pulled out towards us: base and seat behind the sitter, backrest in front. */
function chairBase(g) {
  const x = 232;
  shadow(g, x, 432, 52, 8, 0.5);
  strokeLine(g, [[x, 404], [x, 424]], '#5c3b2c', 5.5); strokeLine(g, [[x, 422], [x - 32, 431]], '#5c3b2c', 4.6); strokeLine(g, [[x, 422], [x + 32, 431]], '#5c3b2c', 4.6); strokeLine(g, [[x, 420], [x, 435]], '#4c3025', 4.6);
  for (const [cx, cy] of [[x - 33, 433], [x + 33, 433], [x, 436]]) form(g, oval(cx, cy, 4.2), [cx - 4, cy - 4, 8, 8], '#4a2f26', {});
  box(g, x - 48, 397, 96, 14, 7, '#a68560', { hi: 0.24, tex: weave(42, 0.13) });
}
export function paintChairBack(g) {
  const x = 232;
  for (const s of [-1, 1]) box(g, x + s * 17 - 2.5, 388, 5, 16, 1.5, '#6b4330', { lw: 0.8 });
  box(g, x - 34, 361, 68, 32, 13, '#9a7a56', { hi: 0.26, lo: 0.2, tex: weave(41, 0.13) });
  curve(g, `M${x - 24} 368 q24 -4 48 0`, css('#fff1d8', 0.35), 1.4); curve(g, `M${x - 25} 386 q25 4 50 0`, css('#4a2618', 0.25), 1.2);
  for (const dx of [-12, 12]) { g.fillStyle = css('#4a2618', 0.4); g.fill(oval(x + dx, 377, 1.6)); }
}

function camera(g, x, base) {
  box(g, x, base - 16, 26, 16, 3, '#5b4238', {}); box(g, x, base - 16, 26, 5, 2, '#c9a479', { lw: 0.7 }); box(g, x + 5, base - 19, 8, 4, 1, '#5b4238', { lw: 0.7 });
  form(g, oval(x + 14, base - 6.6, 5.8), [x + 8, base - 13, 12, 12], '#8b6a56', {}); form(g, oval(x + 14, base - 6.6, 3.4), [x + 10, base - 10, 7, 7], '#33323e', { lw: 0.6 }); g.fillStyle = css('#fff', 0.7); g.fill(oval(x + 12.8, base - 7.9, 0.9));
}
function jarOfStars(g, x, base) {
  g.fillStyle = css('#dbe3d6', 0.45); g.fill(rr(x - 7, base - 18, 14, 18, 3)); const r = seeded(2);
  for (let i = 0; i < 20; i++) { g.fillStyle = ['#f0c46f', '#e89a72', '#f3e2b5', '#a9b184'][r(4) | 0]; g.fill(oval(x + r(-5, 5), base - r(1.6, 12), 1.5)); }
  g.strokeStyle = css('#fff', 0.6); g.lineWidth = 0.8; g.stroke(rr(x - 7, base - 18, 14, 18, 3)); box(g, x - 6, base - 21, 12, 4, 1, '#b98a58', { lw: 0.6 });
}

function bookcase(g, k, o, dark) {
  const x = 397, y = 178, w = 92, h = 216, c = '#a06a44';
  shadow(g, x + w / 2, 397, 58, 8, 0.5);
  g.fillStyle = lin(g, x + w, 0, x + w + 12, 0, css('#2a120c', 0.3), css('#2a120c', 0)); g.fillRect(x + w, y + 6, 12, F - y - 6);
  box(g, x, y, w, h, 2.5, c, { tex: grain(33, 'v', 0.2) });
  const rows = [184, 226, 268, 310, 352], rh = 36;
  rows.forEach((ry) => { g.fillStyle = lin(g, 0, ry, 0, ry + rh, '#4e2d20', '#6e442f'); g.fillRect(x + 6, ry, w - 12, rh); g.fillStyle = css('#1d0b07', 0.3); g.fillRect(x + 6, ry, 5, rh); g.fillStyle = css('#ffe7c4', 0.3); g.fillRect(x + 5, ry + rh, w - 10, 1.2); });
  const b = (i) => rows[i] + rh;
  books(g, x + 9, b(0), 40, 31, 101); form(g, path(`M${x + 58} ${b(0)} q-6 -12 3 -16 v-6 h7 v6 q9 4 3 16z`), [x + 55, b(0) - 22, 20, 22], '#c4714d', {}); if (o.plants) bushy(g, x + 64.5, b(0) - 21, 8, 4, 12, '#a99a62', 0.6, 0.12);
  // the little radio
  box(g, x + 10, b(1) - 22, 36, 22, 4, '#d9b27f', {}); box(g, x + 13, b(1) - 18, 16, 14, 2, '#8a5a3c', { lw: 0.6 }); g.fillStyle = css('#ecd0a0', 0.7); for (let i = 0; i < 12; i++) g.fill(oval(x + 16 + (i % 4) * 3.4, b(1) - 15 + ((i / 4) | 0) * 3.8, 0.8)); form(g, oval(x + 38, b(1) - 8, 4), [x + 34, b(1) - 12, 8, 8], '#f0e0c0', { lw: 0.6 }); g.fillStyle = '#f3e6c8'; g.fillRect(x + 32, b(1) - 18, 11, 3); strokeLine(g, [[x + 40, b(1) - 22], [x + 47, b(1) - 32]], '#6b4a3a', 1);
  books(g, x + 52, b(1), 33, 30, 102);
  books(g, x + 9, b(2), 24, 30, 103); pot(g, x + 47, b(2), 16, 13, '#efe1c6'); if (o.plants) trailing(g, x + 47, b(2) - 14, 15, 5, 30); books(g, x + 62, b(2), 22, 28, 104);
  books(g, x + 9, b(3), 50, 31, 105); for (let i = 0; i < 3; i++) box(g, x + 61, b(3) - 6 - i * 6, 23 - i * 2, 5.6, 1, ['#6a5260', '#d9a066', '#7f8160'][i], { lw: 0.6 });
  for (const [bx, bw] of [[x + 10, 34], [x + 48, 36]]) { box(g, bx, b(4) - 26, bw, 26, 2, '#c9a479', { tex: weave(bx, 0.28) }); box(g, bx + bw / 2 - 6, b(4) - 20, 12, 5, 2.4, '#6e442f', { lw: 0.5 }); }
  box(g, x - 4, y - 5, w + 8, 7, 2, c, { hi: 0.3, tex: grain(34, 'h', 0.2) });
}

function bed(g, k, o, wood) {
  const [bc, bs] = BLANKETS[o.blanket];
  shadow(g, 868, 400, 172, 12, 0.55);
  /* headboard at the right, footboard at the left */
  hung(g, k, () => box(g, 994, 262, 24, 134, [9, 9, 2, 2], wood, { tex: grain(81, 'v', 0.2) }), 0.3, 8);
  box(g, 736, 362, 268, 27, 2, wood, { tex: grain(82, 'h', 0.2) });
  for (const x of [742, 986]) box(g, x, 384, 10, 14, 1.5, '#8a5638', {});
  /* mattress */
  box(g, 740, 326, 258, 42, 9, '#f0e4cd', { hi: 0.2, lo: 0.14 }); curve(g, 'M744 356 H994', css('#a98a6a', 0.5), 1);
  form(g, path('M752 316 H990 Q998 316 998 328 V332 H740 V328 Q742 317 752 316z'), [740, 316, 258, 16], '#f7eedb', { hi: 0.2, lo: 0.02 });
  /* pillows */
  g.save(); g.translate(972, 309); g.rotate(-0.24); box(g, -22, -25, 44, 45, 13, '#e6cfa8', { tex: weave(17, 0.1) }); g.restore();
  g.save(); g.translate(957, 316); g.rotate(-0.12); box(g, -28, -20, 56, 34, 13, '#f8f0df', { hi: 0.2, lo: 0.12 }); curve(g, 'M-20 -10 q8 6 4 16 M18 -12 q-9 5 -7 14 M-4 -16 q2 5 9 4', css('#b99c7a', 0.4), 1); g.restore();
  paintBlanket(g, bc, bs, 0);
  box(g, 730, 318, 14, 80, [6, 6, 2, 2], wood, { tex: grain(83, 'v', 0.2) });
}
/**
 * The blanket. up = 0 lies flat on a made bed; up = 1 is pulled to the chin over
 * whoever is in there, breathing with b.
 */
export function paintBlanket(g, bc, bs, up, b = 0) {
  const end = 908 + up * 74, lump = up * (19 + b * 2.4), top = 313;
  const p = new Path2D();
  p.moveTo(742, 326); p.quadraticCurveTo(744, top, 760, top);
  if (up > 0.02) {
    p.bezierCurveTo(822, top - 2, 846, top - lump * 0.55, 884, top - lump * 0.62);
    p.bezierCurveTo(902, top - lump * 0.68, 926, top - lump * 0.2, 948, top - lump * 0.1);
    p.bezierCurveTo(966, top - lump * 0.12, 978, top + 1, end, top + 9);
  } else p.lineTo(end - 6, top);
  p.quadraticCurveTo(end + 5, top + 6, end + 3, 330);
  p.lineTo(end - 2, 372);
  for (let i = 0; i <= 16; i++) { const t = i / 16; p.lineTo(lerpX(end - 4, 744, t), 374 + Math.sin(t * 21) * 2.2 + Math.sin(t * 5) * 1.6); }
  p.closePath();
  form(g, p, [740, top - lump, end - 740, 64 + lump], bc, { hi: 0.16, lo: 0.2, tex: (c, x, y, w, h) => {
    c.save(); c.globalAlpha = 0.45;
    for (let sx = 756; sx < end + 20; sx += 30) { c.fillStyle = css(bs, 0.5); c.fill(path(`M${sx} ${top - 26} q-3 40 -6 90 h8 q2 -50 5 -90z`)); c.fillStyle = css(bs, 0.35); c.fill(path(`M${sx + 11} ${top - 26} q-3 40 -6 90 h2.4 q2 -50 5 -90z`)); }
    for (const sy of [338, 357]) { c.fillStyle = css(bs, 0.42); c.fillRect(x, sy, w + 10, 6); }
    c.restore();
    c.fillStyle = lin(c, 0, 327, 0, 342, css('#4a2618', 0), css('#4a2618', 0.14)); c.fillRect(x, 327, w + 10, 60);
    curve(c, `M790 330 q6 20 2 44 M838 331 q-5 18 1 42 M${end - 34} 332 q7 18 1 40`, css('#4a2618', 0.24), 2.6);
    curve(c, `M793 330 q6 20 2 44 M835 331 q-5 18 1 42 M${end - 31} 332 q7 18 1 40`, css('#fff6e2', 0.35), 1.6);
    if (up > 0.1) curve(c, `M${end - 78} ${top - lump * 0.2} q20 12 26 30 M${end - 118} ${top - lump * 0.3} q8 14 -4 30`, css('#4a2618', 0.18 * up), 2.4);
  } });
  /* turned-down edge */
  const e = new Path2D(), ey = top + (up > 0.02 ? up * 8 : 0);
  e.moveTo(end - 20, ey - up * 7); e.quadraticCurveTo(end - 2, ey - 3 + up * 2, end + 5, 331); e.lineTo(end + 1, 373); e.quadraticCurveTo(end - 9, 377, end - 19, 373); e.quadraticCurveTo(end - 13, 344, end - 20, ey - up * 7);
  form(g, e, [end - 20, top, 26, 62], '#f7ecd6', { hi: 0.14, lo: 0.14 });
}

/** The wall between the rooms, seen edge-on, with an open doorway below. */
function partition(g, k, o) {
  const x = 1100, w = 26, y = 214;
  g.fillStyle = lin(g, x - 44, 0, x, 0, css('#2a120c', 0), css('#2a120c', 0.3)); g.fillRect(x - 44, 0, 44, F);
  // far jamb and threshold
  g.fillStyle = lin(g, x, 0, x + w, 0, '#8f6a4c', '#a67e5b'); g.fillRect(x, y, w, F - y);
  g.fillStyle = css('#2a120c', 0.3); g.fillRect(x, y, w, 30);
  box(g, x + 3, y, 4, F - y, 0.5, '#d9bf98', { lw: 0.6 }); box(g, x + w - 7, y, 4, F - y, 0.5, '#d9bf98', { lw: 0.6 });
  g.fillStyle = lin(g, x, 0, x + w, 0, '#8a5a3a', '#a06e48', '#7d4f33'); g.fillRect(x - 2, F, w + 4, H - F);
  g.save(); g.beginPath(); g.rect(x - 2, F, w + 4, H - F); g.clip(); grain(91, 'v', 0.25)(g, x - 2, F, w + 4, H - F); g.restore();
  g.fillStyle = css('#2c130c', 0.4); g.fillRect(x - 2, F, 1, H - F); g.fillRect(x + w + 1, F, 1, H - F);
}
/** The lintel sits in front of anyone walking through. */
export function paintLintel(g) {
  const x = 1100, w = 26, y = 214;
  g.fillStyle = lin(g, x, 0, x + w, 0, '#6f4a36', '#8d6147', '#6a4532'); g.fillRect(x, 0, w, y);
  g.save(); g.beginPath(); g.rect(x, 0, w, y); g.clip(); grain(93, 'v', 0.2)(g, x, 0, w, y); g.restore();
  g.fillStyle = css('#ffe7c4', 0.25); g.fillRect(x, 0, 1.2, y); g.fillStyle = css('#2c130c', 0.5); g.fillRect(x + w - 1, 0, 1, y);
  form(g, path(`M${x - 5} ${y - 9} h${w + 10} v9 q0 4 -4 4 h-${w + 2} q-4 0 -4 -4z`), [x - 5, y - 9, w + 10, 13], '#c79a6c', { hi: 0.25, tex: grain(94, 'h', 0.2) });
  for (const [s, bx] of [[-1, x], [1, x + w]]) form(g, path(`M${bx} ${y + 4} h${s * 0.1} v0 q${-s * 1} 14 ${-s * 9} 0z`), [bx - 9, y, 18, 16], '#a9794f', { lw: 0.6 });
}
