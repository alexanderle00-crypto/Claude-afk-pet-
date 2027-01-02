// The wardrobe. Each outfit is a handful of small painters that the character
// calls at the right depth: behind the body, on each leg, on the body, on each
// arm, and on the head. Numbers are in body space: the body is 84 wide, its top
// is at -58 and its base at 0.
import { rr, poly, oval, path, form, box, curve, strokeLine, css, weave, lerp } from './util.js';

const L = -43.5, W = 87;
const INK = '#2b262c', BLACK = '#3a343c', WHITE = '#fbf6ef', SILVER = '#d5d2d6', PINK = '#ec9ab4', CREAM = '#fbf1f2';
const BOW = ['#ec6a84', '#eda35a', '#f0d368', '#86d98a', '#6cc9dd', '#8c9df0', '#c98bea'];

/* ---------- shared tailoring ---------- */
const stripes = (color, every, thick, from = 0) => (c, x, y, w, h) => { c.fillStyle = color; for (let d = from; d < h; d += every) c.fillRect(x - 2, y + d, w + 4, thick); };
const plaid = (c, x, y, w, h) => {
  for (let i = -2; i < w; i += 11) { c.fillStyle = css('#cfc6c0', 0.42); c.fillRect(x + i, y, 4, h); c.fillStyle = css('#17131a', 0.5); c.fillRect(x + i + 6.5, y, 1.4, h); }
  for (let i = 1; i < h; i += 10) { c.fillStyle = css('#cfc6c0', 0.42); c.fillRect(x, y + i, w, 3.6); c.fillStyle = css('#17131a', 0.5); c.fillRect(x, y + i + 6, w, 1.3); }
};
const rainbow = (vertical) => (c, x, y, w, h) => { const n = BOW.length, d = (vertical ? h : w) / n; BOW.forEach((k, i) => { c.fillStyle = k; if (vertical) c.fillRect(x - 1, y + i * d, w + 2, d + 0.6); else c.fillRect(x + i * d, y - 1, d + 0.6, h + 2); }); };
/** A rainbow line along points, one colour after another. */
const trim = (g, pts, w = 2.2, from = 0) => {
  strokeLine(g, pts, INK, w + 1.5); let k = from;
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7)); for (let j = 0; j < n; j++) strokeLine(g, [[lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)], [lerp(a[0], b[0], (j + 1) / n), lerp(a[1], b[1], (j + 1) / n)]], BOW[k++ % 7], w, 'butt'); }
};
const paw = (g, x, y, s, color = INK) => { g.fillStyle = color; g.fill(oval(x, y + s * 0.35, s * 0.62, s * 0.5)); for (const [a, b] of [[-0.75, -0.2], [-0.28, -0.62], [0.28, -0.62], [0.75, -0.2]]) g.fill(oval(x + a * s, y + b * s, s * 0.24, s * 0.3)); };
/** A little doodled cat, drawn from scratch. */
const catFace = (g, x, y, s, color = INK, w = 1, blush = true) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  curve(g, 'M-5 -2 L-5.6 -7 L-2 -4.8 Q0 -5.3 2 -4.8 L5.6 -7 L5 -2 Q6 3.5 0 4 Q-6 3.5 -5 -2', color, w / s);
  g.fillStyle = color; for (const k of [-1, 1]) g.fill(oval(k * 2.3, -1, 0.75, 1.15)); curve(g, 'M-1.4 1.2 Q-0.7 2.3 0 1.3 Q0.7 2.3 1.4 1.2', color, w / s * 0.9);
  if (blush) { g.fillStyle = css('#f08a98', 0.8); for (const k of [-1, 1]) g.fill(oval(k * 3.7, 1.2, 0.9, 0.5)); }
  g.restore();
};
/** Pleats that swing with each step. */
function skirt(g, c, { top = -10, hem = 2.5, color, fold, flare = 0.13, lines = [], belt }) {
  const n = 9, H = hem - top, x = (i, y) => (L + (W * i) / n) * (1 + ((y - top) / H) * flare) + c.sway * ((y - top) / H), pts = [[L, top]];
  for (let i = 0; i <= n; i++) { pts.push([x(i, hem), hem - (i % n ? 0 : 1.5)]); if (i < n) pts.push([x(i + 0.5, hem), hem + 2.6]); } pts.push([L + W, top]);
  form(g, poly(pts), [L - 6, top, W + 12, H + 3], color, { lw: 1.1, hi: 0.14, tex: (q) => {
    q.fillStyle = fold; for (let i = 0; i < n; i++) q.fill(poly([[x(i + 0.62, top), top], [x(i + 1, top), top], [x(i + 1, hem + 3), hem + 3], [x(i + 0.55, hem + 3), hem + 3]]));
    for (const [up, k, w] of lines) { q.strokeStyle = k; q.lineWidth = w; q.beginPath(); pts.slice(1, -1).forEach(([a, b], i) => (i ? q.lineTo(a, b - up) : q.moveTo(a, b - up))); q.stroke(); }
  } });
  if (belt) box(g, L + 0.5, top - 2, W - 1, 4, 2, belt, { lw: 0.8 });
}
const top = (g, color, y = -21, h = 14, tex = weave(21, 0.1)) => form(g, rr(L, y, W, h, [3, 3, 5, 5]), [L, y, W, h], color, { lw: 1.1, rim: 0.2, tex });
const sock = (g, x, y, h, color, tex, from = 0.2) => { const sy = y + h * from, sh = h * (1 - from); form(g, rr(x - 6.6, sy, 13.2, sh, [2, 2, 5, 5]), [x - 7, sy, 14, sh], color, { lw: 1, rim: 0.1, tex }); };
const sleeve = (g, l, color, tex, cuff, x = -8) => { form(g, rr(x, -9.4, l, 18.8, 7), [x, -9, l, 19], color, { lw: 1.1, rim: 0.22, line: 0.4, tex }); if (cuff) form(g, rr(x + l - 3, -10, 5.5, 20, 2.6), [x + l - 3, -10, 6, 20], cuff, { lw: 0.9 }); };
const tail = (g, c, color, tip, edge) => { const s = -c.dir, w = Math.sin(c.t * 1.9) * 7; for (const [k, lw] of [[edge, 9.5], [color, 7.3]]) curve(g, `M${s * 34} -9 C${s * 56} -4 ${s * (62 + w * 0.4)} -22 ${s * (55 + w)} -40`, k, lw); curve(g, `M${s * (58 + w * 0.9)} -33 L${s * (55 + w)} -40`, tip, 7.3); };
const ears = (g, c, color, inner, band) => {
  if (band && c.bare) curve(g, 'M-40 -46 C-38 -63 38 -63 40 -46', band, 3);
  const tw = Math.max(0, Math.sin(c.t * 0.9) * 8 - 7) * Math.sin(c.t * 30) * 0.12; // a twitch now and then
  for (const s of [-1, 1]) { g.save(); g.translate(s * 25, -55); g.rotate(s * 0.14 + (s > 0 ? tw : 0)); form(g, path('M-12 1 Q-9 -18 1 -25 Q10 -17 12 1z'), [-12, -25, 24, 26], color, { lw: 1.2, rim: 0.2 }); g.fillStyle = inner; g.fill(path('M-6 0 Q-5 -11 0.5 -17 Q6 -10 6.5 0z')); g.restore(); }
};
/** Black hair. The fringe always stops above the eyes; from behind it covers the head. */
function hair(g, c, kind) {
  const [l, r, low] = { bob: [-27, -25, -30], long: [-9, -9, -14], swept: [-21, -28, -26] }[kind];
  const fringe = { bob: 'L34 -45 L29 -48 L23 -46 L15 -50 L8 -46.5 L-2 -51 L-9 -46.5 L-17 -50 L-24 -46 L-30 -48 L-34 -44', long: 'L35 -40 Q31 -51 1 -55 Q-31 -51 -35 -40', swept: 'L35 -42 L33 -49 Q22 -54 10 -56 Q16 -51 20 -48 L8 -51 L10 -47.5 L-4 -50 L-6 -46.5 L-18 -48.5 L-21 -45.5 L-30 -46 L-34 -40' }[kind];
  const under = c.back ? `L34 ${low - 3} L27 ${low + 3} L19 ${low - 2} L10 ${low + 4} L1 ${low - 1} L-9 ${low + 4} L-18 ${low - 2} L-27 ${low + 3} L-34 ${low - 3}` : fringe;
  g.save(); g.translate(c.T * 2, 0);
  form(g, path(`M-47 ${l} Q-49 -46 -44 -56 Q-36 -66 -18 -66 L-14 -69 L-9 -66.5 Q6 -69 20 -66 L25 -68 L28 -64.5 Q42 -62 45 -52 Q49 -42 47 ${r} L42 ${r - 5} L38 ${r + 1} ${under} L-37 ${l + 1} L-42 ${l - 5}z`), [-48, -68, 96, 46], '#37313c', { lw: 1.2, hi: 0.1, lo: 0.14, rim: 0.16, tex: (q) => {
    for (let i = -6; i < 7; i++) curve(q, `M${i * 2} -68 Q${i * 6.5} -58 ${i * 7.4} ${c.back ? -24 : -40}`, css(i % 2 ? '#1c1820' : '#8d84a0', i % 2 ? 0.35 : 0.24), 1.1);
  } });
  g.restore();
}
/** Chunky black boots. */
const boot = (g, x, y, h, from) => {
  const sy = y + h * from, b = y + h; form(g, rr(x - 7.2, sy, 14.4, b - sy, [2, 2, 4, 4]), [x - 7, sy, 14, b - sy], BLACK, { lw: 1, hi: 0.28, rim: 0.34 });
  form(g, rr(x - 8.4, b - 3.4, 16.8, 4, 1.6), [x - 8, b - 3.4, 17, 4], '#211d22', { lw: 0.9, rim: 0.2 }); for (let i = 1; i < 3; i++) strokeLine(g, [[x - 2.5, sy + i * 3], [x + 2.5, sy + i * 3]], css('#b9b2bd', 0.75), 0.8);
};

/* ---------- everyday tailoring ---------- */
const DENIM = '#5f7f9f', rib = (c, x, y, w, h) => { for (let i = 1; i < w; i += 2.6) strokeLine(c, [[x + i, y], [x + i, y + h]], css('#2a211d', 0.2), 0.7); };
const denim = (c, x, y, w, h) => { for (let i = -h; i < w; i += 2.2) strokeLine(c, [[x + i, y + h], [x + i + h, y]], css(i % 4.4 < 2 ? '#dfeaf2' : '#22364a', 0.12), 0.6); };
/** Trousers and a shoe on one leg. */
const legwear = (cloth, shoe, { sole = '#f4efe6', tex, cuff, tall = 0.66, kind = 'sneaker' } = {}) => (g, x, y, h, back) => {
  const b = y + h, hem = y + h * tall, dark = css('#20161a', back ? 0.16 : 0);
  form(g, rr(x - 7, y, 14, hem - y + 1, [2, 2, 2.5, 2.5]), [x - 7, y, 14, hem - y], cloth, { lw: 1, rim: 0.16, tex: (q, ...r) => { tex?.(q, ...r); q.fillStyle = dark; q.fill(rr(x - 8, y - 1, 16, h + 2, 1)); } });
  if (cuff) form(g, rr(x - 7.5, hem - 2.6, 15, 3.6, 1.2), [x - 7.5, hem - 2.6, 15, 4], cuff, { lw: 0.8 });
  const t = hem + 0.6; form(g, rr(x - 7.8, t, 15.6, b - t, [4.5, 4.5, 2, 2]), [x - 8, t, 16, b - t], shoe, { lw: 1, hi: kind === 'dress' ? 0.34 : 0.18, rim: 0.3 });
  form(g, rr(x - 8.3, b - 2.3, 16.6, 2.8, 1.3), [x - 8, b - 2, 16, 3], sole, { lw: 0.8, rim: 0.1 });
  if (kind !== 'dress' && kind !== 'welly') strokeLine(g, [[x - 2.4, t + 1.7], [x + 2.4, t + 1.7]], css(kind === 'boot' ? '#f0d9a8' : '#6b6570', 0.8), 0.9);
};
const waist = (g, color, tex) => form(g, path(`M${L + 1} -7 L${-L - 1} -7 L${-L - 1.5} 1 Q${-L - 2} 3 ${-L - 5} 3 L3 3 L0 1 L-3 3 L${L + 5} 3 Q${L + 2} 3 ${L + 1.5} 1z`), [L, -7, W, 10], color, { lw: 1.1, hi: 0.08, rim: 0.1, tex });
/** A whole garment: soft shoulders, a slightly full body. */
const torso = (g, color, { y = -22, end = 0, tex, full = 1.5, lw = 1.2 } = {}) => form(g, path(`M${L} ${y + 4} Q${L} ${y} ${L + 5} ${y} L${-L - 5} ${y} Q${-L} ${y} ${-L} ${y + 4} Q${-L + full * 1.6} ${(y + end) / 2} ${-L + full * 0.5} ${end - 2} Q${-L} ${end} ${-L - 4} ${end} L${L + 4} ${end} Q${L} ${end} ${L - full * 0.5} ${end - 2} Q${L - full * 1.6} ${(y + end) / 2} ${L} ${y + 4}z`), [L - 2, y, W + 4, end - y], color, { lw, hi: 0.15, lo: 0.17, rim: 0.24, tex });
/** One side of an open jacket; k is -1 for the left, 1 for the right. */
const flap = (g, k, color, { at, low = at, y = -22, end = 0, tex, sway = 0 }) => form(g, path(`M${k * 39} ${y} Q${k * 43.5} ${y} ${k * 43.5} ${y + 4} Q${k * 46} ${(y + end) / 2} ${k * 45 + sway * 0.3} ${end - 2} Q${k * 44.5} ${end} ${k * 40} ${end} L${low + sway * 0.4} ${end} L${at} ${y}z`), [Math.min(at, k * 46), y, Math.abs(k * 46 - at), end - y], color, { lw: 1.2, hi: 0.15, lo: 0.17, rim: 0.24, tex });
const button = (g, x, y, color, r = 1.3) => { g.fillStyle = css('#241a18', 0.55); g.fill(oval(x + 0.3, y + 0.5, r + 0.3)); g.fillStyle = color; g.fill(oval(x, y, r)); };
const fold = (g, d, a = 0.24) => curve(g, d, css('#241a1e', a), 1);
const sleeveEnd = (g, len, color, tex, w = 5.5) => form(g, rr(len - 15.5, -9.8, w, 19.6, 2.4), [len - 15.5, -10, w, 20], color, { lw: 0.9, tex });
const long = (color, cuff, tex, cuffTex) => (g, len, front) => { sleeve(g, len - 5, color, tex, null); if (cuff) sleeveEnd(g, len, cuff, cuffTex); };
const acrossRib = (c, x, y, w, h) => { for (let i = 1; i < h; i += 2.6) strokeLine(c, [[x, y + i], [x + w, y + i]], css('#2a211d', 0.2), 0.7); };

/* ---------- the outfits ---------- */
export const OUTFITS = {
  hoodie: {
    hood: '#7d9479', label: 'Hoodie', lines: ['so soft', 'hood up, world off', 'pocket snacks', 'comfy mode'],
    leg: legwear('#4a4a52', '#f6f1e8', { cuff: '#3f3f47' }), sleeve: long('#7d9479', '#6c8369', null, acrossRib),
    body(g, c) {
      const o = c.T * 13; waist(g, '#4a4a52'); torso(g, '#7d9479', { tex: weave(31, 0.1) }); box(g, L + 1, -3.4, W - 2, 4.4, 2, '#6c8369', { lw: 0.9, tex: rib });
      if (c.back) { form(g, path('M-27 -24 Q-29 -8 0 -5 Q29 -8 27 -24z'), [-28, -24, 56, 19], '#748b70', { lw: 1.1, rim: 0.3 }); fold(g, 'M-18 -22 Q-16 -12 0 -10 Q16 -12 18 -22'); return; }
      form(g, path(`M${o - 17} -11 L${o + 17} -11 L${o + 22} -3.6 L${o - 22} -3.6z`), [o - 22, -11, 44, 8], '#748b70', { lw: 0.9, rim: 0.3 });
      form(g, path(`M${o - 33} -24 Q${o - 27} -12 ${o} -11.5 Q${o + 27} -12 ${o + 33} -24 Q${o + 20} -18.5 ${o} -18.5 Q${o - 20} -18.5 ${o - 33} -24z`), [o - 33, -24, 66, 13], '#889f84', { lw: 1.1, rim: 0.34 });
      for (const k of [-1, 1]) { const x = o + k * 7; strokeLine(g, [[x, -13], [x + c.sway * 0.25, -6.5]], '#f4ecdc', 1.5); strokeLine(g, [[x + c.sway * 0.25, -6.6], [x + c.sway * 0.28, -5]], '#b9a98c', 1.9); }
    },
  },

  blackhoodie: {
    hood: '#2f2d33', label: 'Black hoodie', lines: ['all black', 'keeping it simple', 'hood up, world off', 'no trousers needed'],
    sleeve: long('#2f2d33', '#232127', null, acrossRib),
    body(g, c) {
      const o = c.T * 13; torso(g, '#2f2d33', { tex: weave(31, 0.1) }); box(g, L + 1, -3.4, W - 2, 4.4, 2, '#232127', { lw: 0.9, tex: rib });
      if (c.back) { form(g, path('M-27 -24 Q-29 -8 0 -5 Q29 -8 27 -24z'), [-28, -24, 56, 19], '#29272d', { lw: 1.1, rim: 0.3 }); fold(g, 'M-18 -22 Q-16 -12 0 -10 Q16 -12 18 -22'); return; }
      form(g, path(`M${o - 17} -11 L${o + 17} -11 L${o + 22} -3.6 L${o - 22} -3.6z`), [o - 22, -11, 44, 8], '#29272d', { lw: 0.9, rim: 0.3 });
      form(g, path(`M${o - 33} -24 Q${o - 27} -12 ${o} -11.5 Q${o + 27} -12 ${o + 33} -24 Q${o + 20} -18.5 ${o} -18.5 Q${o - 20} -18.5 ${o - 33} -24z`), [o - 33, -24, 66, 13], '#3a373f', { lw: 1.1, rim: 0.34 });
      for (const k of [-1, 1]) { const x = o + k * 7; strokeLine(g, [[x, -13], [x + c.sway * 0.25, -6.5]], '#5d5964', 1.5); strokeLine(g, [[x + c.sway * 0.25, -6.6], [x + c.sway * 0.28, -5]], '#77727f', 1.9); }
    },
  },

  baggyhoodie: {
    hood: '#2f2d33', label: 'Baggy black hoodie', lines: ['all black', 'keeping it simple', 'low key', 'two sizes up'],
    sleeve(g, len) { // wide, slouchy, and a little too long
      form(g, path(`M-9 -10 Q${len * 0.3} -14.5 ${len - 11} -11.5 L${len - 9} 11.5 Q${len * 0.35} 16 -9 10z`), [-9, -14, len, 30], '#2f2d33', { lw: 1.2, rim: 0.24, line: 0.4 });
      fold(g, `M${len - 17} -9 q-3 5 1 9`, 0.5); fold(g, `M${len - 22} 11 q1 -6 5 -8`, 0.5); form(g, rr(len - 12, -9.4, 5.5, 18.8, 2.6), [len - 12, -10, 6, 20], '#232127', { lw: 0.9, tex: acrossRib });
    },
    body(g, c) {
      const o = c.T * 13, s = c.sway * 0.6, pale = (d, a = 0.2, w = 1.2) => curve(g, d, css('#8f8a98', a), w);
      box(g, L + 0.5 + s * 0.4, 2, W - 1, 6, 2.6, '#232127', { lw: 1, tex: rib });
      // the cloth is wider than they are, and bunches up over the hem
      form(g, path(`M-37 -23 L37 -23 Q44 -22 46 -14 Q${53 + s} -4 ${49 + s} 3 Q${46 + s} 7 ${38 + s} 4.5 Q${24 + s} 7.5 ${12 + s} 5 Q${s} 8 ${-12 + s} 5 Q${-24 + s} 7.5 ${-38 + s} 4.5 Q${-46 + s} 7 ${-49 + s} 3 Q${-53 + s} -4 -46 -14 Q-44 -22 -37 -23z`), [-52, -23, 104, 30], '#2f2d33', { lw: 1.3, hi: 0.16, lo: 0.16, rim: 0.26, tex: weave(61, 0.06) });
      for (const k of [-1, 1]) { pale(`M${k * 46 + s} -6 Q${k * 40 + s} -1 ${k * 41 + s} 3`, 0.3); pale(`M${k * 37} -14 Q${k * 42} -8 ${k * 37 + s} -2`, 0.22); fold(g, `M${k * 30 + s} 5 Q${k * 32 + s} 0 ${k * 28} -3`, 0.6); fold(g, `M${k * 44 + s} 4 Q${k * 42 + s} -2 ${k * 45} -8`, 0.6); }
      if (c.back) { form(g, path('M-29 -25 Q-32 -7 0 -3 Q32 -7 29 -25z'), [-31, -25, 62, 22], '#29272d', { lw: 1.2, rim: 0.34 }); pale('M-19 -22 Q-17 -11 0 -9 Q17 -11 19 -22', 0.3); return; }
      form(g, path(`M${o - 17} -9 L${o + 17} -9 Q${o + 21} -4 ${o + 25 + s} 2.5 Q${o + s} 5 ${o - 25 + s} 2.5 Q${o - 21} -4 ${o - 17} -9z`), [o - 25, -9, 50, 13], '#29272d', { lw: 1, rim: 0.34 }); pale(`M${o - 14} -7.5 L${o + 14} -7.5`, 0.25, 0.9);
      form(g, path(`M${o - 37} -25 Q${o - 32} -10 ${o} -9.5 Q${o + 32} -10 ${o + 37} -25 Q${o + 22} -18.5 ${o} -18.5 Q${o - 22} -18.5 ${o - 37} -25z`), [o - 37, -25, 74, 16], '#3a373f', { lw: 1.2, rim: 0.36 }); pale(`M${o - 27} -19 Q${o - 15} -13 ${o} -13`, 0.25); // a heavy hood
      for (const k of [-1, 1]) { const x = o + k * 7; strokeLine(g, [[x, -11.5], [x + s * 0.5, -3.5]], '#5d5964', 1.6); }
    },
  },

  varsity: {
    label: 'Varsity', lines: ['go team nap', 'number one fan', 'captain of snacks', 'nice jacket, right'],
    leg: legwear('#c9b28a', '#f6f1e8', { cuff: '#d8c49f' }), sleeve: long('#f1e6cf', '#2f4468', weave(33, 0.08), (c, x, y, w, h) => { c.fillStyle = '#e9b949'; c.fillRect(x + 1.8, y, 1.5, h); }),
    body(g, c) {
      const o = c.T * 13, navy = '#2f4468', hem = (q, x, y, w) => { q.fillStyle = '#e9b949'; q.fillRect(x, y + 1.5, w, 1.3); };
      waist(g, '#c9b28a');
      if (c.back) { torso(g, navy, { tex: weave(34, 0.08) }); box(g, L + 0.5, -3.6, W - 1, 4.4, 1.8, navy, { lw: 0.9, tex: hem }); box(g, -28, -24, 56, 4, 2, navy, { lw: 0.9, tex: hem }); g.save(); g.fillStyle = '#f1e6cf'; g.textAlign = 'center'; g.font = '900 11px Georgia, serif'; g.fillText("CLAW'D", 0, -8); g.restore(); return; }
      box(g, o - 16, -21, 32, 20, 2, '#f7f2e8', { lw: 0.8 }); fold(g, `M${o - 11} -21 Q${o} -15.5 ${o + 11} -21`, 0.3);
      for (const k of [-1, 1]) { flap(g, k, navy, { at: o + k * 15, low: o + k * 12, end: -1, tex: weave(34, 0.08), sway: c.sway }); form(g, path(`M${k * 43} -3.8 L${o + k * 12.4} -3.8 L${o + k * 12} 0.8 L${k * 42} 0.8z`), [Math.min(k * 43, o + k * 12), -4, 31, 5], navy, { lw: 0.9, tex: (q, x, y, w) => hem(q, x - 2, y, w + 6) }); form(g, path(`M${o + k * 31} -24 L${o + k * 14} -22.5 L${o + k * 13} -17.5 Q${o + k * 24} -18.5 ${o + k * 31} -24z`), [o + Math.min(k * 31, k * 13), -24, 18, 7], navy, { lw: 0.9, rim: 0.3 }); for (const y of [-14, -8]) button(g, o + k * 16.5, y, k > 0 ? '#f1e6cf' : navy, 1.2); }
      g.save(); g.textAlign = 'center'; g.font = '900 11.5px Georgia, serif'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.strokeStyle = '#e9b949'; g.strokeText('C', o * 0.5 + 29, -6.8); g.fillStyle = '#f7f2e8'; g.fillText('C', o * 0.5 + 29, -6.8); g.restore();
    },
    ears(g, c) { // a cap, when nothing else is on his head
      if (!c.bare) return; const o = c.T * 4, d = c.T * 10;
      form(g, path(`M${o - 35} -52 C${o - 36} -79 ${o + 36} -79 ${o + 35} -52z`), [o - 35, -74, 70, 22], '#2f4468', { lw: 1.2, rim: 0.28, tex: (q) => { for (const k of [-14, 0, 14]) curve(q, `M${o + k * 0.2} -73 Q${o + k} -66 ${o + k * 1.3} -52`, css('#16233a', 0.5), 1); } }); button(g, o, -72.5, '#e9b949', 2);
      if (c.back) { box(g, o - 12, -56, 24, 4, 2, '#e9b949', { lw: 0.8 }); return; }
      form(g, path(`M${o - 33} -54 Q${o + d} -60 ${o + 33} -54 Q${o + d * 1.6 + 30} -46.5 ${o + d * 1.5} -46.5 Q${o + d * 1.6 - 30} -46.5 ${o - 33} -54z`), [o - 33, -58, 66, 11], '#3a527a', { lw: 1.2, rim: 0.34 });
      g.save(); g.fillStyle = '#f7f2e8'; g.textAlign = 'center'; g.font = '900 11px Georgia, serif'; g.fillText('C', o + d * 0.7, -59.5); g.restore();
    },
  },

  denim: {
    label: 'Denim', lines: ['classic', 'goes with everything', 'feeling good today', 'got a pocket for that'],
    leg: legwear('#3b3a42', '#b07a45', { sole: '#e9dcc0', kind: 'boot', cuff: '#4a4952' }), sleeve: long(DENIM, '#6f90b0', denim),
    body(g, c) {
      const o = c.T * 13, seam = (d) => { g.save(); g.setLineDash([2, 1.5]); curve(g, d, '#e2b36a', 0.8); g.restore(); };
      waist(g, '#3b3a42');
      if (c.back) { torso(g, DENIM, { tex: denim }); seam('M-43 -13 L43 -13'); seam('M-18 -12 L-13 -3'); seam('M18 -12 L13 -3'); box(g, L + 0.5, -3.4, W - 1, 4, 1.6, '#6f90b0', { lw: 0.9, tex: denim }); box(g, -29, -24.5, 58, 5, 2, '#6f90b0', { lw: 0.9, tex: denim }); return; }
      box(g, o - 18, -21, 36, 21, 2, '#f7f2e8', { lw: 0.8, tex: stripes('#4d5d78', 4.4, 1.3, 5) });
      for (const k of [-1, 1]) {
        flap(g, k, DENIM, { at: o + k * 16, low: o + k * 14, end: 0.5, tex: denim, sway: c.sway }); const px = o * 0.5 + k * 29;
        seam(`M${o + k * 18} -20 L${o + k * 16.5} -0.5`); seam(`M${k * 43} -3 L${o + k * 15} -3`);
        form(g, path(`M${px - 6} -14 L${px + 6} -14 L${px + 6} -11 L${px} -9 L${px - 6} -11z`), [px - 6, -14, 12, 5], '#6f90b0', { lw: 0.8 }); button(g, px, -11.3, '#dca95c', 1);
        form(g, path(`M${o + k * 9} -23.5 L${o + k * 33} -24 L${o + k * 29} -16.5 L${o + k * 17} -15z`), [o + Math.min(k * 9, k * 33), -24, 24, 9], '#6f90b0', { lw: 1, rim: 0.34, tex: denim });
      }
    },
  },

  knit: {
    label: 'Knit jumper', lines: ['gran made this', 'warm and toasty', 'tea weather', 'hug me, im wool'],
    leg: legwear('#7a5640', '#4d3a34', { sole: '#2e2422', kind: 'boot', tex: rib }), sleeve: long('#efe3cb', '#e2d3b6', (c, x, y, w, h) => { for (let i = 2; i < w; i += 5) for (let j = 0; j < h; j += 4) curve(c, `M${x + i} ${y + j} q2.5 2 0 4`, css('#9a8360', 0.4), 1); }, acrossRib),
    body(g, c) {
      const o = c.T * 13; waist(g, '#7a5640', rib);
      torso(g, '#efe3cb', { full: 2.2, tex: (q) => { // cables, twisting
        for (const x of [-34, -17, 0, 17, 34]) { const X = x + (c.back ? 0 : o * 0.6); for (let y = -23; y < 2; y += 6) { curve(q, `M${X - 3} ${y} C${X - 3} ${y + 3} ${X + 3} ${y + 3} ${X + 3} ${y + 6}`, css('#8f7650', 0.55), 1.4); curve(q, `M${X + 3} ${y} C${X + 3} ${y + 3} ${X - 3} ${y + 3} ${X - 3} ${y + 6}`, css('#8f7650', 0.3), 1.2); } for (const d of [-6, 6]) strokeLine(q, [[X + d, -23], [X + d, 2]], css('#8f7650', 0.28), 0.9); }
      } });
      box(g, L + 1, -3.6, W - 2, 4.8, 2, '#e2d3b6', { lw: 0.9, tex: rib });
      const n = c.back ? 0 : o; form(g, path(`M${n - 30} -24 Q${n} ${c.back ? -20 : -17} ${n + 30} -24 L${n + 29} -20 Q${n} ${c.back ? -15 : -11.5} ${n - 29} -20z`), [n - 30, -24, 60, 13], '#e2d3b6', { lw: 1, rim: 0.4, tex: rib });
      if (!c.back) for (const k of [-1, 1]) form(g, path(`M${n + k * 2} -19.5 L${n + k * 23} -23.5 L${n + k * 15} -14.5z`), [n + Math.min(k * 2, k * 23), -24, 21, 9], '#a9c0d4', { lw: 0.9, rim: 0.4 }); // shirt collar
    },
  },

  puffer: {
    label: 'Puffer', lines: ['im a marshmallow', 'not cold at all', '*squish*', 'snow? bring it'],
    leg: legwear('#8b8a8c', '#f6f1e8', { cuff: '#7c7b7e' }),
    sleeve(g, len) { for (let i = 0; i < 3; i++) form(g, rr(-8 + i * (len - 6) / 3.1, -10.6, (len - 6) / 3 + 1.6, 21.2, 5), [-8 + i * 7, -10.6, 9, 21], '#2f6d72', { lw: 1, hi: 0.26, rim: 0.34 }); sleeveEnd(g, len, '#234f54', null, 3.4); },
    body(g, c) {
      const o = c.T * 13; waist(g, '#8b8a8c');
      for (let i = 2; i >= 0; i--) box(g, L - 2.5, -22 + i * 7.3, W + 5, 8.6, 4.2, ['#398187', '#2f6d72', '#2f6d72'][i], { lw: 1.1, hi: 0.26, lo: 0.24, rim: 0.36 });
      if (c.back) { box(g, -30, -27, 60, 8, 4, '#398187', { lw: 1.1, hi: 0.26 }); return; }
      for (let i = 0; i < 3; i++) for (const k of [-1, 1]) fold(g, `M${o + k * 14} ${-17 + i * 7.3} q${k * 4} 2 ${k * 8} 1`);
      strokeLine(g, [[o, -20], [o, 0.5]], '#1d3f43', 2.6); g.save(); g.setLineDash([1, 1]); strokeLine(g, [[o, -20], [o, 0.5]], '#d8c79a', 1.5, 'butt'); g.restore();
      form(g, path(`M${o - 33} -25 Q${o} -19.5 ${o + 33} -25 Q${o + 36} -18 ${o + 30} -16.5 Q${o} -11.5 ${o - 30} -16.5 Q${o - 36} -18 ${o - 33} -25z`), [o - 35, -25, 70, 12], '#398187', { lw: 1.1, hi: 0.28, rim: 0.4 }); strokeLine(g, [[o, -20], [o, -14.5]], '#d8c79a', 1.5); form(g, rr(o - 1.5, -14, 3, 4.5, 1.2), [o - 2, -14, 3, 5], '#e9a13c', { lw: 0.7 });
      box(g, o * 0.5 + 22, -13, 9, 4.4, 1, '#f1e6cf', { lw: 0.6 });
    },
  },

  suit: {
    label: 'Suit', lines: ['ahem. business', 'i have a meeting', 'looking sharp', 'sign here please'],
    leg: legwear('#39415a', '#4a2f26', { sole: '#241815', kind: 'dress', tall: 0.7 }), sleeve: (g, len) => { sleeve(g, len - 6, '#39415a', null, null); sleeveEnd(g, len, '#f8f5ee', null, 2.8); button(g, len - 18, 6, '#c9a25a', 0.9); },
    body(g, c) {
      const o = c.T * 13, wool = '#39415a', s = c.sway * 0.4; waist(g, wool);
      if (c.back) { torso(g, wool, { end: 1, tex: weave(41, 0.05) }); fold(g, 'M0 -20 L0 -5', 0.35); strokeLine(g, [[0, -5], [0, 1]], '#232a3e', 1.4); box(g, -28, -24, 56, 4, 2, '#434c68', { lw: 0.9 }); return; }
      form(g, path(`M${o - 21} -22 L${o + 21} -22 L${o + 3} -2 L${o - 3} -2z`), [o - 21, -22, 42, 20], '#f8f5ee', { lw: 0.8, lo: 0.08 });
      form(g, path(`M${o - 3.4} -19 L${o + 3.4} -19 L${o + 2} -15.5 L${o + 4.4 + s * 0.4} -6 L${o + s * 0.4} -2.5 L${o - 4.4 + s * 0.4} -6 L${o - 2} -15.5z`), [o - 5, -19, 10, 17], '#a63f45', { lw: 0.9, hi: 0.25, tex: (q) => { for (let i = 0; i < 6; i++) strokeLine(q, [[o - 6, -14 + i * 4], [o + 6, -19 + i * 4]], css('#f0d0a0', 0.55), 1); } });
      for (const k of [-1, 1]) form(g, path(`M${o + k * 1.5} -19.5 L${o + k * 20} -24 L${o + k * 11} -14.5z`), [o + Math.min(k * 1.5, k * 20), -24, 19, 10], '#fffdf8', { lw: 0.9, lo: 0.05 });
      for (const k of [-1, 1]) {
        form(g, path(`M${k * 39} -22 Q${k * 43.5} -22 ${k * 43.5} -18 Q${k * 45.5} -10 ${k * 44.5} 0 Q${k * 44} 2 ${k * 40} 2 L${o + k * 7} 2 Q${o + k * 1} 0 ${o - k * 1.5} -5 L${o + k * 21} -22z`), [Math.min(k * 45, o), -22, 45, 24], wool, { lw: 1.2, hi: 0.15, rim: 0.2, tex: weave(41, 0.05) });
        form(g, path(`M${o + k * 20} -23.5 L${o + k * 30} -22 L${o + k * 26} -15 L${o + k * 21.5} -14 L${o + k * 23} -11.5 L${o - k * 0.5} -5 L${o + k * 13} -16z`), [o + Math.min(0, k * 30), -23.5, 30, 19], '#454e6b', { lw: 0.9, rim: 0.34 });
        strokeLine(g, [[o * 0.5 + k * 25, -4.5], [o * 0.5 + k * 36, -5]], '#232a3e', 1.3);
      }
      button(g, o + 2.5, -2.4, '#c9a25a', 1.3); form(g, path(`M${o * 0.5 + 30} -13 l2 -4 l2 2.5 l2.5 -2.5 l1.5 4z`), [o * 0.5 + 30, -17, 8, 4], '#f8f5ee', { lw: 0.7 });
    },
  },

  pyjamas: {
    label: 'Pyjamas', lines: ['so sleepy', 'jammies on', 'five more minutes', 'bedtime story?'],
    leg: legwear('#a9bcd6', '#e9dcc4', { sole: '#b98d68', kind: 'welly', tall: 0.7, tex: stripes('#f4efe4', 4.4, 1.5, 1) }), sleeve: long('#a9bcd6', '#f4efe4', (c, x, y, w, h) => { c.fillStyle = '#f4efe4'; for (let i = 3; i < w; i += 6) c.fillRect(x + i, y, 1.8, h); }),
    body(g, c) {
      const o = c.T * 13, pin = (q) => { q.fillStyle = '#f4efe4'; for (let x = -42; x < 48; x += 7) q.fillRect(x, -24, 2, 30); };
      waist(g, '#a9bcd6', pin); torso(g, '#a9bcd6', { end: 1.5, tex: pin }); strokeLine(g, [[L + 3, -0.6], [-L - 3, -0.6]], '#f4efe4', 1.6);
      if (c.back) { box(g, -28, -24, 56, 4.4, 2, '#f4efe4', { lw: 0.9 }); return; }
      strokeLine(g, [[o, -18], [o, 1]], css('#3f5372', 0.45), 1); for (const y of [-12, -6, -0.5]) button(g, o + 2.6, y, '#f8f3e8', 1.4);
      for (const k of [-1, 1]) form(g, path(`M${o + k * 0.5} -15 L${o + k * 12} -24 L${o + k * 29} -24 Q${o + k * 27} -17 ${o + k * 15} -14z`), [o + Math.min(k * 0.5, k * 29), -24, 29, 10], '#f4efe4', { lw: 0.9, rim: 0.3 });
      box(g, o * 0.5 + 21, -12.5, 12, 9, 2, '#b9c9df', { lw: 0.8 }); g.save(); g.translate(o * 0.5 + 27, -8); g.fillStyle = '#f0cf7a'; g.fill(path('M1.5 -3 A3 3 0 1 0 2.8 1.8 A2.4 2.4 0 1 1 1.5 -3z')); g.restore(); // a moon on the pocket
    },
  },

  raincoat: {
    label: 'Raincoat', lines: ['puddle time', 'drip drop', 'splash!', 'where are the ducks'],
    leg: legwear('#4b5a70', '#3d6a8c', { sole: '#274a66', kind: 'welly', tall: 0.34 }), sleeve: long('#edbb3c', '#dca92c'),
    body(g, c) {
      const o = c.T * 13, s = c.sway * 0.6;
      form(g, path(`M${L + 4} -22 L${-L - 4} -22 Q${-L} -22 ${-L} -18 L${-L + 5 + s} 1 Q${s} 7.5 ${L - 5 + s} 1 L${L} -18 Q${L} -22 ${L + 4} -22z`), [L - 5, -22, W + 10, 28], '#edbb3c', { lw: 1.2, hi: 0.26, rim: 0.42 });
      fold(g, `M-34 -14 Q-36 -6 ${-37 + s} 1`, 0.16); fold(g, `M33 -14 Q36 -6 ${36 + s} 1`, 0.16); if (c.back) return;
      strokeLine(g, [[o + 5, -20], [o + 5 + s, 4]], css('#8a6010', 0.5), 1.1); for (const y of [-13, -6, 1]) { strokeLine(g, [[o - 1.5, y], [o + 7, y]], '#8a5a34', 1.7); button(g, o - 1.5, y, '#f4ead2', 1.7); }
      for (const k of [-1, 1]) box(g, o * 0.5 + k * 27 - 7, -8.5, 14, 3.4, 1.4, '#dca92c', { lw: 0.8 });
    },
    hair(g, c) { // the hood frames the face
      if (!c.bare && c.hat !== 'headphones') return; const o = c.T * 5, hole = c.back ? '' : ` M${o - 35} -23 Q${o - 39} -52 ${o - 22} -54 Q${o} -57 ${o + 22} -54 Q${o + 39} -52 ${o + 35} -23 Q${o} -18 ${o - 35} -23z`, out = 'M-46 -20 Q-52 -60 -24 -67 Q0 -74 24 -67 Q52 -60 46 -20 Q0 -12 -46 -20z';
      g.save(); g.beginPath(); const p = path(out + hole); g.clip(p, 'evenodd'); form(g, path(out), [-50, -72, 100, 56], '#edbb3c', { lw: 1.4, hi: 0.26, rim: 0.42 }); g.restore(); if (c.back) { curve(g, 'M0 -69 Q2 -45 0 -17', css('#8a6010', 0.4), 1.1); return; }
      curve(g, hole, '#8a6010', 2.4); curve(g, hole, '#f8d778', 1.2); curve(g, out, css('#6e4a10', 0.55), 1.1);
    },
  },

  barista: {
    label: 'Barista', lines: ['one flat white!', 'name for the cup?', 'extra foam', 'its a good roast'],
    leg: legwear('#4a5d78', '#f6f1e8', { cuff: '#8ea5bd', tex: denim }), sleeve: (g, len) => { sleeve(g, (len - 4) * 0.58, '#f4eee2', null, '#e6dcc9'); },
    body(g, c) {
      const o = c.T * 13, tan = '#4a6354'; waist(g, '#4a5d78', denim); torso(g, '#f4eee2', { end: -1, tex: weave(51, 0.06) });
      if (c.back) { for (const k of [-1, 1]) strokeLine(g, [[k * 27, -22], [-k * 20, -6]], '#8a5a3c', 3); strokeLine(g, [[L + 1, -6], [-L - 1, -6]], tan, 3.4); curve(g, 'M0 -6 q-9 -6 -10 0 q2 4 10 0 q9 -6 10 0 q-2 4 -10 0 M0 -6 l-4 7 M0 -6 l4 7', '#3b5044', 2); return; }
      for (const k of [-1, 1]) { form(g, path(`M${o + k * 1.5} -18.5 L${o + k * 21} -23.5 L${o + k * 13} -13.5z`), [o + Math.min(k * 1.5, k * 21), -24, 20, 10], '#fffaf0', { lw: 0.9 }); strokeLine(g, [[o + k * 24, -22], [o + k * 21, -13]], '#8a5a3c', 3); }
      form(g, path(`M${o - 23} -14.5 L${o + 23} -14.5 L${o + 25} -9 L${o * 0.4 + 38} -7 L${o * 0.4 + 38 + c.sway * 0.4} 4.5 L${o * 0.4 - 38 + c.sway * 0.4} 4.5 L${o * 0.4 - 38} -7 L${o - 25} -9z`), [o - 38, -14.5, 76, 19], tan, { lw: 1.2, hi: 0.16, rim: 0.28, tex: weave(52, 0.1) });
      for (const k of [-1, 1]) button(g, o + k * 21, -12.6, '#dca95c', 1.4);
      form(g, rr(o - 17, -5, 34, 8, [1, 1, 3, 3]), [o - 17, -5, 34, 8], '#547060', { lw: 0.9, rim: 0.3 }); strokeLine(g, [[o + 1, -5], [o + 1, 3]], css('#22322a', 0.5), 0.9); strokeLine(g, [[o + 11, -8], [o + 11, -3]], '#e9b949', 2); // a pencil in the pocket
      g.save(); g.translate(o, -9.8); curve(g, 'M-4 -1.5 L-3.2 2.5 L3.2 2.5 L4 -1.5z M4 -0.8 q3 0.2 -0.6 2.4', '#f4eee2', 1.1); g.restore();
    },
  },

  femboy: {
    label: 'Femboy', dressUp: true, lines: ['nya~', 'hehe :3', 'skirt go spinny', 'do i look cute', 'mrrp'], blush: 0.55,
    behind: (g, c) => tail(g, c, PINK, CREAM, '#8a4560'),
    leg: (g, x, y, h, back) => sock(g, x, y, h, back ? '#e2d3d8' : CREAM, stripes(back ? '#c97f98' : PINK, 4.3, 2.1, 2.2)),
    sleeve: (g, len, front) => sleeve(g, len - 5, front ? '#f6b6c9' : '#eda3b9', null, CREAM), // a size too big
    body(g, c) {
      top(g, '#f6b6c9'); skirt(g, c, { color: '#5b4a63', fold: css('#2c1f38', 0.34), lines: [[3, '#f3c6d4', 1.5]], belt: '#463850' });
      if (c.back) return; const bx = c.T * 15; g.save(); g.translate(bx, -2);
      form(g, path('M0 -16 c-6 -8 -14 -5 -12 1 c-1 5 6 5 12 -1 c6 6 13 6 12 1 c2 -6 -6 -9 -12 -1z'), [-13, -23, 26, 14], '#5b4a63', { lw: 0.9, hi: 0.25 }); form(g, oval(0, -14.5, 3.2), [-3, -18, 7, 7], '#eebf5a', { lw: 0.8 }); strokeLine(g, [[0, -14], [0, -12.4]], '#7a4f1f', 1); g.restore();
    },
    ears: (g, c) => ears(g, c, '#f6b6c9', '#fdeef1', '#5b4a63'),
  },

  flannel: {
    label: 'Flannel', dressUp: true, lines: ['it was my dad\'s', 'pockets!!', 'so cosy', 'big shirt, tiny me', 'grr. im grunge'],
    leg(g, x, y, h) { g.fillStyle = css('#2b262c', 0.72); g.fill(rr(x - 6.2, y, 12.4, h * 0.6, 3)); boot(g, x, y, h, 0.42); },
    sleeve(g, len) { sleeve(g, len - 4, '#55505a', plaid, '#77707a'); },
    body(g, c) {
      const o = c.T * 13, s = c.sway * 0.7;
      if (!c.back) {
        form(g, path(`M${L} -14 Q0 -19 ${-L} -14 L${-L - 1} 1 Q0 4 ${L + 1} 1z`), [L, -17, W, 20], BLACK, { lw: 1, hi: 0.1, rim: 0.12 });
        box(g, o - 27, -22.4, 54, 3.4, 1.6, INK, { lw: 0.7, hi: 0.2 }); curve(g, `M${o - 14} -19 Q${o} -8 ${o + 14} -19`, SILVER, 1.1); form(g, oval(o, -11.5, 2.5, 2.9), [o - 3, -15, 6, 7], '#c8b8d8', { lw: 0.7, hi: 0.4 });
      }
      // the shirt hangs open, longer and wider than they are
      const side = (k, inner) => form(g, path(`M${k * 44} -22 L${inner + k * 4} -21 Q${inner - k} -8 ${inner + s} 5.5 L${k * 30 + s} 8 L${k * 50 + s} 5 Q${k * 47} -8 ${k * 44} -22z`), [Math.min(inner, k * 50), -22, 40, 30], '#55505a', { lw: 1.2, rim: 0.2, tex: plaid });
      if (c.back) form(g, path(`M-44 -22 L44 -22 Q47 -8 ${50 + s} 5 Q${s} 10 ${-50 + s} 5 Q-47 -8 -44 -22z`), [-50, -22, 100, 31], '#55505a', { lw: 1.2, tex: plaid });
      else { side(-1, o - 17); side(1, o + 17); for (const y of [-14, -6, 2]) { g.fillStyle = '#e8e0d8'; g.fill(oval(o + 20.5 + s * 0.5, y, 1.1)); } }
    },
    hair: (g, c) => hair(g, c, 'bob'),
  },

  goth: {
    label: 'Goth', dressUp: true, lines: ['the void says hi', 'black is a colour', 'so dark. so cosy', '*dramatic sigh*', 'i love the rain'],
    leg(g, x, y, h) { // fishnets and little black shoes
      const p = rr(x - 6.2, y, 12.4, h, [3, 3, 5, 5]); g.save(); g.clip(p); g.fillStyle = css(INK, 0.22); g.fill(p);
      for (let i = -9; i < 12; i++) { strokeLine(g, [[x - 8, y + i * 3], [x + 8, y + i * 3 + 14]], css(INK, 0.82), 0.65); strokeLine(g, [[x + 8, y + i * 3], [x - 8, y + i * 3 + 14]], css(INK, 0.82), 0.65); } g.restore();
      form(g, rr(x - 7.2, y + h - 5, 14.4, 5.4, [3, 3, 2, 2]), [x - 7, y + h - 5, 14, 5], BLACK, { lw: 0.9, hi: 0.3 });
    },
    sleeve(g, len) { sleeve(g, (len - 4) * 0.62, BLACK, null, null); box(g, len - 9, -8.8, 3.6, 17.6, 1.4, INK, { lw: 0.7 }); for (const y of [-5, 0, 5]) { g.fillStyle = SILVER; g.fill(oval(len - 7.2, y, 1)); } },
    body(g, c) {
      const o = c.T * 13; top(g, BLACK, -21, 15, weave(4, 0.06));
      skirt(g, c, { top: -7, hem: 2.8, color: '#38323b', fold: css('#151118', 0.5), flare: 0.17 });
      if (c.back) { box(g, L + 0.5, -10, W - 1, 4.4, 1.6, INK, { lw: 0.8 }); return; }
      for (const k of [-1, 1]) for (const d of ['M10 -15 q6 -4 11 -1 q-5 1 -4 3 q5 -2 11 0', 'M13 -18 l2 6 l4 -6 l2 6']) { g.save(); g.translate(o, 0); g.scale(k, 1); curve(g, d, css(SILVER, 0.85), 1); g.restore(); } // a band nobody can read
      form(g, path(`M${o - 22} -10 L${o + 22} -10 L${o + 19} -5 L${o} 0 L${o - 19} -5z`), [o - 22, -10, 44, 10], INK, { lw: 0.9, hi: 0.3 }); // laced belt
      for (let i = -2; i < 3; i++) { strokeLine(g, [[o + i * 5 - 2.2, -8.6], [o + i * 5 + 2.2, -4.6]], SILVER, 0.8); strokeLine(g, [[o + i * 5 + 2.2, -8.6], [o + i * 5 - 2.2, -4.6]], SILVER, 0.8); }
      for (let i = 0; i <= 10; i++) { const u = i / 10, x = o - 9 + 18 * u, y = -19 + Math.sin(u * Math.PI) * 6; g.fillStyle = SILVER; g.fill(oval(x, y, 0.95)); }
      strokeLine(g, [[o, -13], [o, -7.4]], SILVER, 1.3); strokeLine(g, [[o - 1.9, -11], [o + 1.9, -11]], SILVER, 1.3);
      box(g, o - 29, -24, 58, 4, 1.8, INK, { lw: 0.8, hi: 0.25 }); for (let i = -3; i < 4; i++) { g.fillStyle = SILVER; g.fill(poly([[o + i * 7.4 - 1.7, -22], [o + i * 7.4, -23.7], [o + i * 7.4 + 1.7, -22], [o + i * 7.4, -20.3]])); }
    },
    hair: (g, c) => hair(g, c, 'long'),
  },

  kitty: {
    label: 'Kitty', dressUp: true, lines: ['mrow?', 'paws off', 'you like naps, dont you', ':3', 'i knocked it over'], blush: 0.5,
    behind: (g, c) => tail(g, c, WHITE, INK, '#5a5058'),
    leg(g, x, y, h, back) { sock(g, x, y, h, back ? '#dcd5d2' : WHITE, (q, a, b) => { q.fillStyle = INK; q.fillRect(a - 2, b + 4, 20, 1.3); q.fillRect(a - 2, b + 6.4, 20, 1.3); }, 0.14); paw(g, x, y + h - 4, 2.6); },
    sleeve(g, len) { sleeve(g, len - 9, WHITE, null, null, -4); box(g, -5, -9.8, 3, 19.6, 1.3, INK, { lw: 0.6 }); box(g, len - 14, -9.8, 3, 19.6, 1.3, INK, { lw: 0.6 }); paw(g, 2.5, -3.5, 2.2); paw(g, 7, 3.6, 2.2); },
    body(g, c) {
      const o = c.T * 14; top(g, WHITE, -21, 12, weave(8, 0.06)); skirt(g, c, { color: WHITE, fold: css('#8a7f88', 0.26), lines: [[1.8, INK, 1.1], [4.2, INK, 1.1]], belt: '#ece5e0' });
      if (c.back) return; catFace(g, o, -14, 0.98, INK, 1); catFace(g, 30 + o * 0.4 + c.sway * 0.4, -4.6, 0.4, INK, 0.6, false); paw(g, -29 + o * 0.4 + c.sway * 0.4, -4.6, 1.8);
    },
    ears: (g, c) => ears(g, c, WHITE, '#f5b9c4', INK),
  },

  scene: {
    label: 'Scene', dressUp: true, lines: ['rawr', 'this song gets me', 'xD', 'its not a phase', 'my fringe did this'],
    leg(g, x, y, h) { // long black socks, then big striped leg warmers
      g.fillStyle = css(INK, 0.9); g.fill(rr(x - 6.2, y, 12.4, h * 0.6, 3)); const sy = y + h * 0.4, sh = h * 0.6;
      form(g, path(`M${x - 6.4} ${sy} L${x + 6.4} ${sy} Q${x + 7} ${sy + sh * 0.6} ${x + 8.6} ${sy + sh} L${x - 8.6} ${sy + sh} Q${x - 7} ${sy + sh * 0.6} ${x - 6.4} ${sy}z`), [x - 9, sy, 18, sh], WHITE, { lw: 1, tex: stripes(INK, 4.2, 2.1, 1.2) });
    },
    sleeve(g, len) { sleeve(g, len - 10, WHITE, null, null); form(g, rr(len - 17, -9, 11, 18, 3), [len - 17, -9, 11, 18], WHITE, { lw: 1, tex: (q, x, y, w, h) => { q.fillStyle = INK; for (let i = 0; i < w; i += 4) q.fillRect(x + i, y, 2.1, h); } }); },
    body(g, c) {
      const o = c.T * 13, s = c.sway;
      form(g, path(`M${L} -9 L${-L} -9 L${-L + 1} 1.5 L4 3 L0 -1 L-4 3 L${L - 1} 1.500z`), [L, -9, W, 12], BLACK, { lw: 1.1, hi: 0.14 }); top(g, WHITE, -21, 14, weave(12, 0.06));
      for (const k of [-1, 1]) { curve(g, `M${k * 37} -5 Q${k * 41 + s} 2 ${k * 39 + s * 1.6} 10`, INK, 1.2); }
      box(g, L - 0.5, -8.4, W + 1, 4.6, 1.8, '#efe8e2', { lw: 0.9 }); for (let i = -7; i < 8; i++) { g.fillStyle = INK; g.fill(oval(i * 5.8, -6.1, 1.15)); g.fillStyle = SILVER; g.fill(oval(i * 5.8 - 0.3, -6.4, 0.55)); }
      if (c.back) return;
      g.save(); g.fillStyle = INK; g.textAlign = 'center'; g.font = '900 7.4px "Arial Black", Arial, sans-serif'; g.fillText('NAP CLUB', o, -12.2); g.restore();
      const kx = 24 + o * 0.5; strokeLine(g, [[kx, -4], [kx + s * 0.4, 0]], SILVER, 1); catCharm(g, kx + s * 0.6, 3.4);
    },
    hair: (g, c) => { hair(g, c, 'swept'); if (!c.back) { for (const d of [0, 4]) strokeLine(g, [[27 + d + c.T * 2, -58], [31 + d + c.T * 2, -52]], ['#ec6a84', '#6cc9dd'][d / 4], 2.2); } },
  },

  bat: {
    label: 'Rainbow bat', dressUp: true, lines: ['i vant to hug you', '*flap flap*', 'spooky but nice', 'rainbows are goth too', 'eep!'],
    behind(g, c) {
      if (c.abed) return; // wings fold away under the blanket
      const f = Math.sin(c.t * 2.2) * 0.09 + c.walk * Math.sin(c.t * 16) * 0.16;
      for (const s of [-1, 1]) { g.save(); g.translate(s * 34, -26); g.scale(s, 1); g.rotate(-f); form(g, path('M0 2 L6 -12 Q20 -26 41 -33 Q35 -20 39 -8 Q29 -11 26 1 Q17 -3 11 10z'), [0, -33, 41, 43], '#4d4656', { lw: 1.3, rim: 0.22 }); for (const [a, b] of [[39, -8], [26, 1], [41, -33]]) curve(g, `M6 -12 Q${a * 0.55} ${b * 0.5 - 9} ${a} ${b}`, css(INK, 0.55), 1); g.restore(); }
      if (c.bare || c.hat === 'headphones') for (const [y, k, d] of [[-50, 0, 0], [-47, 3, 1.3]]) { const s = -c.dir, w = (u) => Math.sin(c.t * 2.4 + d + u * 3) * 4 * u, pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([s * (38 + u * 34), y + u * (d ? 17 : 7) + w(u)]); } trim(g, pts, 3.6, k); } // the headband's loose ends
    },
    leg(g, x, y, h, back) { sock(g, x, y, h, back ? '#4a4450' : '#5b5563', null, 0); boot(g, x, y, h, 0.7); },
    sleeve(g, len) { sleeve(g, len - 6, '#433c4c', null, WHITE); trim(g, [[len - 18, -8.6], [len - 18, 8.6]], 1.6, 3); },
    body(g, c) {
      const o = c.T * 13, s = c.sway * 0.6;
      form(g, path(`M${L} -9 L${-L} -9 L${-L + 2} 1.5 L4 2.5 L0 -2 L-4 2.5 L${L - 2} 1.500z`), [L, -9, W, 12], '#38323f', { lw: 1.1, hi: 0.12 }); trim(g, [[L - 1, 0.4], [-4, 1.4]], 2); trim(g, [[4, 1.4], [-L + 1, 0.4]], 2, 3);
      const coat = '#433c4c', opt = { lw: 1.2, hi: 0.14, rim: 0.2 };
      if (c.back) { form(g, path(`M-44 -22 L44 -22 L${47 + s} -3 L${s} 3 L${-47 + s} -3z`), [-47, -22, 94, 25], coat, opt); trim(g, [[-46 + s, -4], [s, 1.6], [46 + s, -4]], 2); return; }
      box(g, o - 20, -21, 40, 13, 2, '#4f4758', { lw: 0.8 });
      form(g, path(`M${o - 8} -22 L${o + 8} -22 Q${o + 10} -14 ${o + 6} -7 L${o} -10 L${o - 6} -6 Q${o - 10} -14 ${o - 8} -22z`), [o - 10, -22, 20, 16], WHITE, { lw: 0.9 }); for (const x of [-3, 2]) curve(g, `M${o + x} -20 Q${o + x * 1.5} -14 ${o + x} -10`, css('#8a8290', 0.5), 1);
      for (const k of [-1, 1]) { form(g, path(`M${k * 44} -22 L${o + k * 10} -22 L${o + k * 17} -12 L${o + k * 13 + s} -1 L${k * 47 + s} -3z`), [Math.min(k * 47, o), -22, 38, 21], coat, opt); trim(g, [[o + k * 10, -21.5], [o + k * 17, -12], [o + k * 13 + s, -1.6], [k * 46 + s, -3.6]], 2, k > 0 ? 4 : 0); }
      g.save(); g.translate(o * 0.5 + 31, -14); g.fillStyle = '#e5566a'; g.fill(path('M0 3 Q-3.6 0 -2.6 -2 Q0 -3.2 2.6 -2 Q3.6 0 0 3z')); curve(g, 'M-1.8 -2.4 L0 -1.6 L1.8 -2.4', '#86d98a', 1.2); g.restore(); // a strawberry pin
    },
    ears(g, c) {
      if (c.bare || c.hat === 'headphones') {
        form(g, rr(-43, -55.5, 86, 7, 2.5), [-43, -55.5, 86, 7], BOW[2], { lw: 1.1, hi: 0, lo: 0.1, tex: rainbow(false) });
      }
      const w = Math.sin(c.t * 1.3) * 0.03;
      for (const s of [-1, 1]) { g.save(); g.translate(s * 21, -56); g.rotate(s * (0.13 + w)); form(g, path('M-10 1 Q-13 -22 0 -41 Q12 -23 10 1z'), [-12, -41, 24, 42], '#4d4656', { lw: 1.3, rim: 0.22 }); g.fillStyle = '#7d7488'; g.fill(path('M-5 0 Q-7 -19 0 -32 Q6.5 -19 5 0z')); for (const y of [-9, -18]) curve(g, `M-5.5 ${y} Q0 ${y - 5} 5.5 ${y}`, css(INK, 0.3), 1); g.restore(); }
      if (!c.back && c.bare) { const x = 34 + c.T * 3; form(g, path(`M${x - 5} -53 Q${x - 5} -59.5 ${x} -59.5 Q${x + 5} -59.5 ${x + 5} -53 L${x + 2.8} -51 L${x + 2.6} -48.5 L${x - 2.6} -48.5 L${x - 2.8} -51z`), [x - 5, -60, 10, 12], WHITE, { lw: 0.9 }); g.fillStyle = INK; for (const k of [-1, 1]) g.fill(oval(x + k * 2, -54, 1.35, 1.6)); }
    },
  },
};
/** What he would pick himself: for the weather first, then for what he is doing, then by the day. */
export function autoOutfit({ wet, cooking, act, date }) {
  if (wet) return 'raincoat'; if (cooking) return 'barista'; if (act === 'work' && date.getDay() === 1) return 'suit';
  const week = ['knit', 'blackhoodie', 'varsity', 'denim', 'hoodie', 'puffer', 'baggyhoodie']; return week[date.getDay()];
}
/** A fluffy little charm for the belt. */
function catCharm(g, x, y) { form(g, oval(x, y, 4, 3.6), [x - 4, y - 4, 8, 8], WHITE, { lw: 0.8 }); for (const k of [-1, 1]) { form(g, oval(x + k * 2.8, y - 3, 1.6), [x + k * 2.8 - 2, y - 5, 4, 4], WHITE, { lw: 0.7 }); g.fillStyle = INK; g.fill(oval(x + k * 1.3, y - 0.2, 0.55)); } }
