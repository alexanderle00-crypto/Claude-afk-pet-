// Things that move or get picked up. Drawn live every frame, lit like everything else.
import { rr, poly, oval, path, lin, form, box, shadow, strokeLine, curve, tone, css, weave, leaf, TAU } from './util.js';
import { KX, F } from './layout.js';

const LX = 232, LW = 112, LH = 62; // laptop centre, lid width and height
/** The laptop, screen towards us. open 0..1 swings the lid up. */
export function laptop(g, open) {
  g.save(); g.translate(LX, 325);
  shadow(g, 0, 7, 74, 5, 0.35);
  // keyboard deck, seen from slightly above
  form(g, poly([[-56, 0], [56, 0], [62, 9], [-62, 9]]), [-62, 0, 124, 9], '#cfc3b4', { hi: 0.3, lw: 0.8 });
  box(g, -62, 8.4, 124, 2.6, 1.2, '#a99c8c', { lw: 0.6 });
  if (open > 0.2) { g.fillStyle = css('#4a3f3c', 0.85); g.fill(poly([[-50, 1.2], [50, 1.2], [53, 6], [-53, 6]])); g.fillStyle = css('#8a7c74', 0.8); for (let r = 0; r < 3; r++) for (let i = 0; i < 15; i++) g.fillRect(-49.4 - r * 0.8 + i * (6.66 + r * 0.1), 1.7 + r * 1.45, 5.4, 0.9); g.fillStyle = css('#b5a898', 0.9); g.fillRect(-9, 6.7, 18, 1.6); }
  const h = LH * Math.sin(open * Math.PI / 2);
  if (h > 2) { box(g, -LW / 2, -h, LW, h + 0.5, [4, 4, 1, 1], '#4a4044', { hi: 0.16, lw: 1 }); g.fillStyle = '#211d27'; g.fill(rr(-LW / 2 + 3, -h + 3, LW - 6, Math.max(0, h - 6), 1.5)); }
  else form(g, poly([[-56, -1.5], [56, -1.5], [62, 7], [-62, 7]]), [-62, -2, 124, 9], '#b9ab9b', { hi: 0.26, lw: 0.8 });
  g.restore();
}

/* The code on the screen: made-up lines, but always the same ones in the same order. */
const INK = { k: '#e58a66', f: '#e9c178', s: '#a9bd84', v: '#e9dcc6', c: '#85798a', n: '#8fb3d6' };
const CODE = [
  'c:// tiny life', 'k:import |v:{ coffee } |k:from |s:"kitchen"', 'k:import |v:{ nap } |k:from |s:"bed"', '',
  'k:const |v:mood = |s:"cozy"', 'k:let |v:cups = |n:0', '', 'k:async function |f:morning|v:() {', '  k:await |f:stretch|v:()', '  k:while |v:(cups < |n:2|v:) {', '    k:await |f:brew|v:(coffee)', '    v:cups++', '  v:}', '  k:return |s:"ok, ready"', 'v:}', '',
  'c:// do not touch. it works', 'k:function |f:fixBug|v:(bug) {', '  k:if |v:(bug.tiny) |k:return', '  v:bug.|f:hug|v:()', '  k:return |f:fixBug|v:(bug.next)', 'v:}', '', 'k:for |v:(|k:const |v:day |k:of |v:week) {', '  k:await |f:morning|v:()', '  f:work|v:(day, { snacks: |n:3 |v:})', '  k:if |v:(day.rainy) |f:nap|v:(|n:20|v:)', '  f:water|v:(plants)', 'v:}', '',
  'c:// just one more thing', 'k:export default |v:{', '  v:name: |s:"claw\'d"|v:,', '  v:hugs: |n:Infinity|v:,', 'v:}', '',
].map((l) => { const pad = l.length - l.trimStart().length; const parts = l.trim() ? l.trim().split('|').map((p) => [INK[p[0]], p.slice(2)]) : []; return { pad, parts, len: pad + parts.reduce((n, [, t]) => n + t.length, 0) + 1 }; });
/** typed = characters written so far. Drawn after lighting, because a screen makes its own light. */
export function codeScreen(g, t, a, typed, ok) {
  const x = LX - LW / 2 + 3, w = LW - 6, h = LH - 6, y = 325 - LH + 3, row = 6, rows = 8;
  g.save(); g.clip(rr(x, y, w, h, 1.5)); g.globalAlpha = a;
  g.fillStyle = '#2a2530'; g.fillRect(x, y, w, h);
  g.fillStyle = '#38313d'; g.fillRect(x, y, w, 4.6); ['#e58a66', '#e9c178', '#a9bd84'].forEach((c, i) => { g.fillStyle = c; g.fill(oval(x + 3 + i * 3.2, y + 2.3, 0.95)); });
  g.fillStyle = css('#e9dcc6', 0.16); g.fillRect(x + 15, y + 1, 21, 3.6); g.fillStyle = '#231f29'; g.fillRect(x, y + 4.6, 7, h);
  // find the line being written
  const total = CODE.reduce((n, l) => n + l.len, 0), base = Math.floor(typed / total) * CODE.length; let left = typed % total, line = 0; while (left >= CODE[line].len) left -= CODE[line++].len;
  const cur = base + line, first = Math.max(0, cur - rows + 1);
  g.font = '500 5px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle';
  for (let i = first; i <= cur; i++) {
    const L = CODE[i % CODE.length], ly = y + 8.6 + (i - first) * row; let n = i === cur ? Math.floor(left) : 1e9, cx = x + 9.5 + L.pad * 2.9;
    if (i === cur) { g.fillStyle = css('#fff', 0.06); g.fillRect(x + 7, ly - row / 2, w, row); }
    g.fillStyle = css('#85798a', 0.8); g.fillRect(x + 2.4, ly - 0.5, i % 10 ? 2 : 3, 1);
    n -= L.pad; for (const [c, s] of L.parts) { if (n <= 0) break; const q = s.slice(0, n); g.fillStyle = c; g.fillText(q, cx, ly); cx += g.measureText(q).width; n -= s.length; }
    if (i === cur && t % 1 < 0.6) { g.fillStyle = '#f6e7cd'; g.fillRect(cx + 0.3, ly - 2.1, 1.1, 4.2); }
  }
  if (ok > 0) { g.globalAlpha = a * Math.min(1, ok * 3); g.fillStyle = '#5f7a4c'; g.fill(rr(x + w - 37, y + h - 10, 34, 7.4, 2)); g.fillStyle = '#f3ecd6'; g.fillText('tests pass', x + w - 34, y + h - 6.2); }
  g.globalAlpha = a * 0.07; g.fillStyle = '#fff'; g.fill(poly([[x + 52, y], [x + 70, y], [x + 40, y + h], [x + 22, y + h]]));
  g.restore();
}

export function mug(g, x, y, s = 1, c = '#efe1c6', fill = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  curve(g, 'M6 -9 q7 -1 6 4 q-1 5 -7 4', tone(c, -0.26), 2.6); curve(g, 'M6 -9 q7 -1 6 4 q-1 5 -7 4', tone(c, 0.05), 1.3);
  box(g, -7, -13, 14, 13, [1.5, 1.5, 4, 4], c, { lw: 0.9 });
  form(g, oval(0, -13, 7, 2), [-7, -15, 14, 4], fill > 0.1 ? '#5a3524' : c, { hi: 0.1, lw: 0.7 });
  g.fillStyle = '#cf6f4c'; g.save(); g.translate(-0.4, -6.2); for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fill(rr(-0.6, 0.6, 1.2, 2.7, 0.6)); } g.restore();
  g.restore();
}
export function plate(g, x, y, food, left = 1) {
  g.save(); g.translate(x, y);
  form(g, oval(0, 0, 18, 4), [-18, -4, 36, 8], '#f3e8d2', { hi: 0.3 }); g.strokeStyle = css('#c4714d', 0.6); g.lineWidth = 0.8; g.stroke(oval(0, -0.3, 14, 2.7));
  g.scale(0.4 + left * 0.6, 0.4 + left * 0.6);
  if (left > 0.05) dish(g, food);
  g.restore();
}
function dish(g, food) {
  if (food === 'eggs') { form(g, oval(-3, -2, 10, 3), [-13, -5, 20, 6], '#fff6e4', { lo: 0.05, lw: 0.6 }); form(g, oval(-4, -3.6, 4, 2.5), [-8, -6, 8, 5], '#f0a83c', { lw: 0.5 }); box(g, 5, -9, 9, 8, 2.5, '#d99a55', { lw: 0.7 }); }
  else if (food === 'pasta') { form(g, path('M-12 -1 q-1 -10 12 -11 q13 1 12 11z'), [-12, -12, 24, 11], '#e9bd6a', { lw: 0.7 }); for (let i = 0; i < 5; i++) curve(g, `M${-9 + i * 4} -2 q3 -7 6 -2`, css('#a86a2e', 0.6), 0.8); form(g, oval(0, -11, 5, 2.6), [-5, -14, 10, 5], '#b9452f', { lw: 0.5 }); leaf(g, 1, -13, -0.5, 5, 1.8, '#7a9455', false); }
  else { form(g, path('M-13 -1 q0 -7 13 -7 q13 0 13 7z'), [-13, -8, 26, 7], '#e2b071', { lw: 0.7 }); for (let i = 0; i < 6; i++) leaf(g, -10 + i * 4, -6, -1.2 + i * 0.2, 6, 2.3, '#8aa05c', false); form(g, path('M-12 -9 q0 -8 12 -8 q12 0 12 8z'), [-12, -17, 24, 8], '#d99a55', { lw: 0.7 }); }
}
export function openBook(g, x, y, s = 1, flip = 0, c = '#a4583d') {
  g.save(); g.translate(x, y); g.scale(s, s);
  form(g, path('M-20 -12 Q-9 -16 0 -11 Q9 -16 20 -12 V9 Q9 5 0 10 Q-9 5 -20 9z'), [-20, -16, 40, 26], c, { hi: 0.16 });
  curve(g, 'M0 -11 V10', css('#2c130c', 0.4), 1.4);
  box(g, -14, -5, 8, 1.6, 0.6, '#f0dcb4', { line: 0 }); g.fillStyle = css('#f0dcb4', 0.8); g.fill(oval(10, -2, 3.2)); 
  if (flip > 0.02 && flip < 0.98) { const q = Math.cos(flip * Math.PI) * 18; form(g, poly([[0, -12], [q, -19 + Math.abs(q) * 0.3], [q, 1 + Math.abs(q) * 0.3], [0, 8]]), [-18, -18, 36, 26], '#f8efdc', { lw: 0.6 }); }
  g.fillStyle = '#f8efdc'; g.fill(path('M-19 -13 Q-9 -17 0 -12.4 Q9 -17 19 -13 L18 -11.6 Q9 -15 0 -10.6 Q-9 -15 -18 -11.6z'));
  g.restore();
}
export function held(g, what, x, y, dir, t) {
  g.save(); g.translate(x, y);
  switch (what) {
    case 'cookie': form(g, oval(0, -3, 6), [-6, -9, 12, 12], '#c98d50', {}); g.fillStyle = '#5a3524'; for (const [a, b] of [[-2, -5], [2, -3], [-1, -0.6], [3, -6]]) g.fill(oval(a, b, 1.1)); break;
    case 'brush': g.rotate(-0.25 * dir); strokeLine(g, [[0, 0], [18 * dir, -3]], '#8fa0a0', 2.6); box(g, dir > 0 ? 12 : -18, -7.4, 6, 4, 1, '#fff6e6', { lw: 0.6 }); break;
    case 'broom': g.rotate(0.22 * dir); strokeLine(g, [[0, -36], [0, 26]], '#a9764c', 3.2); form(g, path('M-9 24 h18 l4 17 h-26z'), [-13, 24, 26, 17], '#dcb469', { tex: weave(3, 0.35) }); box(g, -9, 22, 18, 4, 1, '#c4714d', { lw: 0.6 }); break;
    case 'spatula': g.rotate(0.9 * dir); strokeLine(g, [[0, 4], [0, -18]], '#a9764c', 2.6); box(g, -4, -28, 8, 11, 2, '#c9a479', { lw: 0.7 }); break;
    case 'fork': g.rotate(0.35 * dir); strokeLine(g, [[0, 3], [0, -13]], '#cfc3b4', 1.8); strokeLine(g, [[-2.4, -18], [-2.4, -13], [2.4, -13], [2.4, -18]], '#cfc3b4', 1.2); break;
    case 'cloth': form(g, path(`M-8 -4 q8 -5 16 0 l${Math.sin(t * 9) * 2} 9 q-8 4 -17 0z`), [-9, -7, 18, 14], '#e9c39a', { tex: weave(2, 0.2) }); break;
    case 'can': box(g, -8, -10, 14, 13, 2.5, '#8fa0a0', {}); strokeLine(g, [[5 * dir, -2], [15 * dir, -9]], '#8fa0a0', 2.6); curve(g, 'M-7 -9 q6 -9 12 0', '#6f8080', 2); break;
    case 'remote': box(g, -2.6, -12, 5.2, 14, 1.6, '#4a3831', { lw: 0.7 }); g.fillStyle = '#d9694a'; g.fill(oval(0, -9, 1)); break;
    case 'plane': g.rotate(-0.2 * dir); g.scale(dir, 1); form(g, poly([[-10, 2], [14, -4], [-6, -7]]), [-10, -7, 24, 9], '#f8efdc', { lw: 0.6 }); break;
  }
  g.restore();
}

/** Fridge with its door swung open; a = 0..1 */
export function fridgeOpen(g, a) {
  if (a < 0.02) return;
  g.save(); g.translate(KX, 0);
  const w = 76 * a;
  g.save(); g.beginPath(); g.rect(34 + 76 - w, 258, w, 128); g.clip();
  g.fillStyle = lin(g, 0, 258, 0, 386, '#fffbea', '#e9e6d6'); g.fill(rr(34, 258, 76, 128, 8));
  g.fillStyle = css('#b8b4a4', 0.6); for (const y of [292, 326, 358]) g.fillRect(36, y, 72, 2.4);
  const it = (x, y, w2, h, c, r = 2) => box(g, x, y - h, w2, h, r, c, { lw: 0.7 });
  it(42, 292, 11, 22, '#f8f4ea'); it(43.5, 272, 8, 4, '#6a86a8'); it(58, 292, 9, 16, '#c96a48'); it(72, 292, 26, 10, '#e3c37a');
  it(41, 326, 28, 12, '#c9b9a0', 5); for (let i = 0; i < 3; i++) form(g, oval(78 + i * 9, 321, 4.8), [73 + i * 9, 316, 10, 10], ['#c4432f', '#d98d4f', '#c4432f'][i], { lw: 0.6 });
  it(41, 358, 14, 20, '#e9a84f'); for (let i = 0; i < 5; i++) leaf(g, 70 + i * 6, 357, -1.9 + i * 0.25, 17, 5, '#7f9a58'); it(40, 384, 64, 20, '#d9d6c4', 3);
  g.restore();
  // the door, foreshortened, hinged on the left
  const d = 34 - 26 * a;
  form(g, poly([[34, 257], [d, 262 + 3 * a], [d, 390 + 4 * a], [34, 387]]), [d, 257, 34 - d + 0.1, 137], '#e4d3b2', { hi: 0.2 });
  g.restore();
}

export function pan(g, t, on, food) {
  g.save(); g.translate(KX + 306, 312);
  if (on) for (let i = 0; i < 5; i++) { g.fillStyle = css(i % 2 ? '#ffd27a' : '#6fa3e8', 0.85); g.fill(path(`M${-9 + i * 4.4} 1.6 q-2 -${3 + Math.sin(t * 13 + i) * 1.4} 0 -5 q2 2 0 5z`)); }
  g.translate(0, -3);
  strokeLine(g, [[14, -5], [34, -8]], '#3d2f2b', 3.4);
  const hop = on ? Math.max(0, Math.sin(t * 3.2)) ** 3 * 8 : 0;
  if (food) for (let i = 0; i < 5; i++) form(g, oval(-9 + i * 4.6, -7.4 - hop * (0.6 + (i % 3) * 0.3), 3, 2.2, i + hop * 0.2), [-12 + i * 4.6, -10 - hop, 6, 5], food === 'eggs' ? (i === 2 ? '#f0a83c' : '#fff6e4') : ['#c4583a', '#e9bd6a', '#8aa05c'][i % 3], { lw: 0.5 });
  form(g, path('M-17 -8 h34 q-1 9 -9 9 h-16 q-8 0 -9 -9z'), [-17, -8, 34, 9], '#4a3a36', { hi: 0.2 });
  g.restore();
}
/** Coffee falling into the cup under the machine. p = 0..1 */
export function brewing(g, t, p, cup) {
  g.save(); g.translate(KX + 183, 306);
  if (cup) mug(g, 0, 0, 0.9, '#efe1c6', p);
  if (p > 0.08 && p < 0.92) { g.fillStyle = '#5a3524'; g.fillRect(-0.9 + Math.sin(t * 30) * 0.2, -20, 1.8, 9); }
  g.restore();
}
export function chopping(g, t) {
  g.save(); g.translate(KX + 228, 314); box(g, -18, -3, 36, 4, 1, '#c9905f', { lw: 0.6 }); for (let i = 0; i < 5; i++) form(g, oval(-10 + i * 5, -5, 2.4), [-13 + i * 5, -8, 5, 5], i % 2 ? '#c4583a' : '#8aa05c', { lw: 0.4 }); g.restore();
}
export function wallClockHands(g, d) {
  const h = (d.getHours() % 12) + d.getMinutes() / 60, m = d.getMinutes() + d.getSeconds() / 60, s = d.getSeconds();
  const hand = (a, l, w, c) => strokeLine(g, [[KX + 905 - Math.sin(a) * 2, 150 + Math.cos(a) * 2], [KX + 905 + Math.sin(a) * l, 150 - Math.cos(a) * l]], c, w);
  hand((h / 12) * TAU, 8, 2, '#4a2f26'); hand((m / 60) * TAU, 12.4, 1.4, '#4a2f26'); hand((s / 60) * TAU, 12.6, 0.6, '#c4553a'); g.fillStyle = '#4a2f26'; g.fill(oval(KX + 905, 150, 1.6));
}
