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

/* ---------- the outfits ---------- */
export const OUTFITS = {
  femboy: {
    label: 'Femboy', lines: ['nya~', 'hehe :3', 'skirt go spinny', 'do i look cute', 'mrrp'], blush: 0.55,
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
    label: 'Flannel', lines: ['it was my dad\'s', 'pockets!!', 'so cosy', 'big shirt, tiny me', 'grr. im grunge'],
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
    label: 'Goth', lines: ['the void says hi', 'black is a colour', 'so dark. so cosy', '*dramatic sigh*', 'i love the rain'],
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
    label: 'Kitty', lines: ['mrow?', 'paws off', 'you like naps, dont you', ':3', 'i knocked it over'], blush: 0.5,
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
    label: 'Scene', lines: ['rawr', 'this song gets me', 'xD', 'its not a phase', 'my fringe did this'],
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
    label: 'Rainbow bat', lines: ['i vant to hug you', '*flap flap*', 'spooky but nice', 'rainbows are goth too', 'eep!'],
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
/** A fluffy little charm for the belt. */
function catCharm(g, x, y) { form(g, oval(x, y, 4, 3.6), [x - 4, y - 4, 8, 8], WHITE, { lw: 0.8 }); for (const k of [-1, 1]) { form(g, oval(x + k * 2.8, y - 3, 1.6), [x + k * 2.8 - 2, y - 5, 4, 4], WHITE, { lw: 0.7 }); g.fillStyle = INK; g.fill(oval(x + k * 1.3, y - 0.2, 0.55)); } }
