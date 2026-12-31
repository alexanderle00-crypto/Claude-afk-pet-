// Maths, colour and hand-drawing helpers shared by every painter.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const step = (a, b, v) => smooth((v - a) / (b - a));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const chance = (p) => Math.random() < p;

/** Repeatable random numbers, so the apartment is painted the same way every time. */
export function seeded(seed) {
  let a = seed >>> 0;
  return (lo = 1, hi) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return hi === undefined ? r * lo : lo + r * (hi - lo);
  };
}

/* ---------- colour ---------- */
const cache = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) {
    if (c[0] !== '#') v = c.match(/[\d.]+/g).slice(0, 3).map(Number);
    else {
      const n = parseInt(c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16);
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    if (cache.size > 4000) cache.clear();
    cache.set(c, v);
  }
  return v;
}
export const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return [0, 1, 2].map((i) => lerp(a[i], b[i], t)); };
export const css = (c, a = 1) => { c = rgb(c); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };
/** Lighten towards cream, darken towards warm brown: keeps the palette from going grey. */
export const tone = (c, k) => css(k >= 0 ? mix(c, '#fff3dd', k) : mix(c, '#3a1f1a', -k));

/* ---------- canvases ---------- */
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/* ---------- drawing ---------- */
export function rr(x, y, w, h, r = 4) {
  const p = new Path2D();
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
  const m = Math.min(w, h) / 2;
  const [A, B, C, D] = [a, b, c, d].map((v) => Math.min(v, m));
  p.moveTo(x + A, y);
  p.lineTo(x + w - B, y); p.quadraticCurveTo(x + w, y, x + w, y + B);
  p.lineTo(x + w, y + h - C); p.quadraticCurveTo(x + w, y + h, x + w - C, y + h);
  p.lineTo(x + D, y + h); p.quadraticCurveTo(x, y + h, x, y + h - D);
  p.lineTo(x, y + A); p.quadraticCurveTo(x, y, x + A, y);
  p.closePath();
  return p;
}
export function poly(pts) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}
export function oval(cx, cy, rx, ry = rx, rot = 0) {
  const p = new Path2D();
  p.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot, 0, TAU);
  return p;
}
export const path = (d) => new Path2D(d);

export function lin(g, x0, y0, x1, y1, ...stops) {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => (Array.isArray(s) && typeof s[0] === 'number' && s.length === 2
    ? q.addColorStop(s[0], s[1]) : q.addColorStop(i / (stops.length - 1), s)));
  return q;
}
export function rad(g, x, y, r, ...stops) {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((s, i) => (Array.isArray(s) ? q.addColorStop(s[0], s[1]) : q.addColorStop(i / (stops.length - 1), s)));
  return q;
}

/**
 * The house style: a soft shape lit from the top left, shaded underneath, with a
 * thin outline in a darker tone of its own colour. Everything goes through here,
 * which is what keeps the furniture looking like one hand drew it.
 */
export function form(g, p, [x, y, w, h], color, o = {}) {
  const { hi = 0.16, lo = 0.2, line = 0.42, lw = 1.1, rim = 0.3, tex } = o;
  g.save();
  g.fillStyle = lin(g, x, y, x + w * 0.25, y + h, tone(color, hi), tone(color, 0), tone(color, -lo));
  g.fill(p);
  g.clip(p);
  if (tex) tex(g, x, y, w, h);
  if (rim) {
    g.translate(0.9, 1.3);
    g.strokeStyle = css('#fff1d8', rim);
    g.lineWidth = 1.5;
    g.stroke(p);
  }
  g.restore();
  if (line) {
    g.strokeStyle = css(mix(color, '#2c1512', line + 0.12), 0.85);
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.stroke(p);
  }
}
export const box = (g, x, y, w, h, r, color, o) => form(g, rr(x, y, w, h, r), [x, y, w, h], color, o);

/** Wood grain, clipped by whoever calls it. */
export function grain(seed, dir = 'h', a = 0.13, gap = 3.4) {
  return (g, x, y, w, h) => {
    const r = seeded(seed);
    const horiz = dir === 'h';
    const len = horiz ? w : h, wide = horiz ? h : w;
    for (let d = r(2); d < wide; d += gap * r(0.5, 1.6)) {
      g.beginPath();
      const amp = r(0.3, 1.5), f = r(0.012, 0.035), ph = r(9);
      for (let s = -4; s <= len + 8; s += 8) {
        const o = d + Math.sin(s * f + ph) * amp;
        horiz ? g.lineTo(x + s, y + o) : g.lineTo(x + o, y + s);
      }
      g.strokeStyle = r() < 0.7 ? css('#4a2618', a * r(0.4, 1)) : css('#ffe6c4', a * r(0.4, 1));
      g.lineWidth = r(0.35, 1);
      g.stroke();
    }
  };
}
/** Soft cross-hatched weave for cushions, blankets and rugs. */
export function weave(seed, a = 0.1) {
  return (g, x, y, w, h) => {
    const r = seeded(seed);
    g.lineWidth = 0.5;
    for (let i = 0; i < (w * h) / 26; i++) {
      const px = x + r(w), py = y + r(h), l = r(1.5, 4);
      g.strokeStyle = r() < 0.5 ? css('#3c1f18', a) : css('#fff4e0', a * 1.3);
      g.beginPath(); g.moveTo(px, py);
      r() < 0.5 ? g.lineTo(px + l, py + r(-0.5, 0.5)) : g.lineTo(px + r(-0.5, 0.5), py + l);
      g.stroke();
    }
  };
}

/** Contact shadow. */
export function shadow(g, cx, cy, rx, ry, a = 0.35) {
  g.save();
  g.translate(cx, cy); g.scale(rx, ry);
  g.fillStyle = rad(g, 0, 0, 1, [0, css('#23100c', a)], [0.55, css('#23100c', a * 0.62)], [1, css('#23100c', 0)]);
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}
/** Something hung on a wall throws a soft shadow down and to the right. */
export function hung(g, k, fn, a = 0.35, blur = 7) {
  g.save();
  g.shadowColor = css('#2a120c', a);
  g.shadowBlur = blur * k; g.shadowOffsetX = 2.5 * k; g.shadowOffsetY = 4 * k;
  fn();
  g.restore();
}
export function strokeLine(g, pts, color, w = 1, cap = 'round') {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke();
}
export function curve(g, d, color, w = 1) {
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(path(d));
}

/** One leaf from base (x,y), pointing along angle a. */
export function leaf(g, x, y, a, len, wid, color, vein = true) {
  g.save(); g.translate(x, y); g.rotate(a);
  const p = new Path2D();
  p.moveTo(0, 0);
  p.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid * 0.85, len, 0);
  p.bezierCurveTo(len * 0.75, wid * 0.7, len * 0.25, wid * 0.8, 0, 0);
  g.fillStyle = lin(g, 0, -wid, 0, wid, tone(color, 0.2), tone(color, 0), tone(color, -0.24));
  g.fill(p);
  g.strokeStyle = css(mix(color, '#1c1a12', 0.5), 0.55); g.lineWidth = 0.6; g.stroke(p);
  if (vein) {
    g.beginPath(); g.moveTo(1, 0); g.quadraticCurveTo(len * 0.5, -wid * 0.1, len * 0.94, 0);
    g.strokeStyle = tone(color, 0.36); g.lineWidth = 0.55; g.stroke();
  }
  g.restore();
}
