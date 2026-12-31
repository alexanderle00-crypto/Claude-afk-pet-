// The kitchen and living room. Everything is drawn relative to KX (the room's left edge).
import { seeded, rr, poly, oval, path, lin, rad, form, box, grain, weave, shadow, hung, strokeLine, curve, leaf, tone, css, mix } from './util.js';
import { F, W, KX, WINDOWS, WALLS, RUGS, FAIRY } from './layout.js';
import { wall, beadboard, floor, windowFrame, books, pot, trailing, bushy, picture, scenes, rug, lampShade, fairyWire } from './art-bedroom.js';

export function paintLiving(g, k, o) {
  const X = KX, w = W - KX, wc = WALLS[o.wall][1], wood = '#a8714a';
  wall(g, X, w, wc, 12);
  beadboard(g, X + 440, w - 440, 292, mix(wc, '#f5e6c9', 0.55), 6);
  floor(g, X, w, '#ab7850', 22);
  g.save(); g.translate(X, 0);
  g.fillStyle = lin(g, 0, 0, 40, 0, css('#2a120c', 0.24), css('#2a120c', 0)); g.fillRect(0, 0, 40, F);

  kitchen(g, k, o, wood);
  dining(g, k, o, wood);
  living(g, k, o, wood);
  g.restore();
  if (o.fairy) fairyWire(g, FAIRY[1]);
}

function kitchen(g, k, o, wood) {
  const cab = '#94977a', top = '#d8b48a';
  /* tiled splashback */
  const r = seeded(14);
  g.fillStyle = '#cbb798'; g.fillRect(112, 250, 328, 74);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 15; x++) {
    const tx = 112 + x * 23 - (y % 2) * 11.5, a = Math.max(tx, 112), b = Math.min(tx + 22, 440);
    if (b - a < 2) continue;
    box(g, a, 250.6 + y * 14.6, b - a, 13.6, 1.4, mix('#f0e4ca', r() < 0.14 ? '#d9a988' : '#e0cfae', r()), { lw: 0.5, line: 0.2, hi: 0.3, lo: 0.06 });
  }
  g.fillStyle = lin(g, 0, 250, 0, 266, css('#3a1c12', 0.2), css('#3a1c12', 0)); g.fillRect(112, 250, 328, 16);

  /* open shelf with the crockery */
  hung(g, k, () => box(g, 118, 228, 212, 8, 1.5, '#b07c51', { tex: grain(22, 'h', 0.22) }), 0.4, 7);
  for (const x of [136, 306]) form(g, path(`M${x} 236 h5 v13 q-5 0 -5 -5z`), [x, 236, 5, 13], '#6b4330', { lw: 0.7 });
  const mug = (x, c, n = 1) => { for (let i = 0; i < n; i++) { const y = 228 - 12 * (i + 1); curve(g, `M${x + 12} ${y + 3} q6 0 5 4 q-1 4 -6 3`, tone(c, -0.2), 2); box(g, x, y, 13, 12, 2.4, c, { lw: 0.8 }); } };
  mug(126, '#e9d8b6'); mug(146, '#c4714d', 2); mug(166, '#8c8a5e');
  for (let i = 0; i < 5; i++) box(g, 189, 225 - i * 3.2, 30, 3, 1.5, ['#f3e8d2', '#e4cfa9', '#f3e8d2', '#d49b78', '#f3e8d2'][i], { lw: 0.6 });
  for (const [x, c, h] of [[228, '#a5673f', 22], [246, '#cba06c', 18], [263, '#6e5140', 20]]) { g.fillStyle = css('#e2e8dc', 0.4); g.fill(rr(x, 228 - h, 14, h, 3)); g.fillStyle = tone(c, 0); g.fill(rr(x + 1.2, 228 - h * 0.66, 11.6, h * 0.64, 2)); g.strokeStyle = css('#fff', 0.55); g.lineWidth = 0.8; g.stroke(rr(x, 228 - h, 14, h, 3)); box(g, x + 0.5, 228 - h - 3.5, 13, 4.5, 1.2, '#b98a58', { lw: 0.6 }); g.fillStyle = css('#f6ebd2', 0.9); g.fillRect(x + 3, 228 - h * 0.5, 8, 5); }
  pot(g, 302, 228, 19, 14, '#c98a63'); if (o.plants) trailing(g, 302, 213, 25, 6, 34);
  // mugs on hooks under the shelf
  for (const [x, c] of [[158, '#d9a066'], [178, '#f0e2c6'], [198, '#a4583d']]) { strokeLine(g, [[x, 236], [x, 239]], '#5b3b2c', 1.2); curve(g, `M${x - 3} 242 q3 -5 5 0`, tone(c, -0.2), 1.8); box(g, x - 6, 241, 11, 9, 2, c, { lw: 0.7 }); }

  /* wall cabinet + hood above the stove */
  hung(g, k, () => box(g, 344, 178, 92, 70, 2.5, cab, { lo: 0.1 }), 0.36, 8);
  for (const x of [348, 392]) { box(g, x, 182, 40, 62, 2, cab, { lw: 0.8, hi: 0.2 }); box(g, x + 6, 188, 28, 50, 1.5, cab, { lw: 0.7, hi: 0.02, lo: 0.05 }); }
  for (const x of [383, 397]) form(g, oval(x, 230, 2.2), [x - 2, 228, 4, 4], '#dcae6c', { lw: 0.6 });

  /* fridge */
  shadow(g, 72, 399, 56, 8, 0.55);
  for (const x of [38, 98]) box(g, x, 390, 9, 9, 2, '#6b5548', {});
  hung(g, k, () => box(g, 30, 196, 84, 198, 13, '#ecdcbd', { hi: 0.36, lo: 0.17 }), 0.32, 9);
  g.fillStyle = css('#fff8e8', 0.35); g.fill(rr(36, 206, 4, 176, 2));
  strokeLine(g, [[31, 256], [113, 256]], css('#6b4a36', 0.6), 1.6);
  for (const [y, h] of [[230, 18], [268, 36]]) box(g, 101, y, 4.6, h, 2.2, '#c9b08a', { hi: 0.4 });
  box(g, 58, 207, 28, 8, 2, '#c9824f', { lw: 0.6 });
  // magnets and a drawing
  g.save(); g.translate(52, 274); g.rotate(-0.05); box(g, 0, 0, 34, 40, 0.8, '#f8efdc', { lw: 0.5, rim: 0 }); g.fillStyle = '#d97a55'; g.fill(rr(8, 14, 18, 12, 2)); for (const x of [9, 13, 19, 23]) g.fillRect(x, 25, 2, 5); g.fillStyle = '#3a241d'; g.fillRect(12, 18, 1.8, 3); g.fillRect(20, 18, 1.8, 3); curve(g, 'M4 33 q8 -3 26 0', '#8f9a72', 1.6); curve(g, 'M25 5 l4 4 M29 5 l-4 4', '#e0b04f', 1.2); g.restore();
  for (const [x, y, c] of [[68, 272, '#7f8160'], [46, 224, '#c4714d'], [58, 238, '#6a7a86'], [84, 236, '#e0b04f']]) form(g, oval(x, y, 2.6), [x - 3, y - 3, 6, 6], c, { lw: 0.5 });
  box(g, 44, 190, 46, 6.5, 1.2, '#7f8160', { lw: 0.7 }); box(g, 48, 184.6, 38, 5.6, 1.2, '#d9a066', { lw: 0.7 }); // cookery books on top

  /* base units */
  shadow(g, 280, 398, 172, 8, 0.5);
  box(g, 118, 326, 322, 66, 1.5, cab, { lo: 0.12 });
  g.fillStyle = '#4d4336'; g.fillRect(122, 387, 314, 8);
  const door = (x, w, knob) => { box(g, x, 332, w, 53, 1.8, cab, { lw: 0.8, hi: 0.22, lo: 0.12 }); box(g, x + 6, 338, w - 12, 41, 1.4, cab, { lw: 0.7, hi: 0.03, lo: 0.04 }); form(g, oval(knob, 344, 2.3), [knob - 2, 342, 5, 5], '#dcae6c', { lw: 0.6 }); };
  door(122, 44, 161); door(168, 44, 173);
  for (let i = 0; i < 3; i++) { box(g, 215, 332 + i * 18, 62, 16.5, 1.6, cab, { lw: 0.8, hi: 0.22 }); box(g, 237, 338.5 + i * 18, 18, 2.8, 1.4, '#dcae6c', { lw: 0.6 }); }
  // oven
  box(g, 282, 330, 82, 58, 3, '#e6d5b4', { hi: 0.3 });
  box(g, 290, 347, 66, 34, 3, '#4a3831', { hi: 0.12 }); g.fillStyle = lin(g, 290, 347, 356, 381, css('#ffdba6', 0.24), css('#ffdba6', 0)); g.fill(rr(292, 349, 62, 30, 2));
  box(g, 290, 341, 66, 3.6, 1.8, '#c9b08a', { hi: 0.4 }); for (let i = 0; i < 4; i++) form(g, oval(299 + i * 16, 335.4, 2.5), [297 + i * 16, 333, 5, 5], '#a4583d', { lw: 0.6 });
  door(369, 66, 428);
  // worktop
  form(g, poly([[118, 314], [440, 314], [444, 320], [114, 320]]), [114, 314, 330, 6], top, { hi: 0.32, lo: 0, tex: grain(62, 'h', 0.2, 1.7) });
  box(g, 113, 319, 332, 8, 1.6, '#b98a5e', { tex: grain(63, 'h', 0.22) });
  g.fillStyle = css('#2c130c', 0.25); g.fillRect(118, 327, 322, 4);
  // hob
  box(g, 288, 313, 70, 5, 1.5, '#3d3330', { lw: 0.7 }); for (const x of [306, 340]) { form(g, oval(x, 314, 12, 2.4), [x - 12, 311, 24, 5], '#5a4a43', { lw: 0.6 }); }
  // sink and tap
  form(g, oval(405, 317, 23, 3.4), [382, 313, 46, 7], '#a99a86', { hi: -0.1, lo: -0.2 }); curve(g, 'M405 313 v-20 q0 -9 -9 -9 q-7 0 -7 8', '#8a5a34', 4.2); curve(g, 'M405 313 v-20 q0 -9 -9 -9 q-7 0 -7 8', '#d9ab6a', 2.6); box(g, 401, 308, 8, 6, 1.5, '#d9ab6a', { lw: 0.7 });
  box(g, 422, 300, 9, 15, 2.5, '#d7b07a', { lw: 0.7 }); box(g, 424.6, 294, 3.6, 7, 1, '#5b4238', { lw: 0.5 });
  // clutter
  form(g, rr(217, 295, 15, 20, 3), [217, 295, 15, 20], '#cf8a64', {}); strokeLine(g, [[220, 296], [217, 277]], '#a97345', 2); strokeLine(g, [[225, 296], [226, 273]], '#c08a58', 2); strokeLine(g, [[229, 296], [234, 279]], '#8a5a3c', 2); form(g, oval(226, 271, 3.4, 5), [222, 266, 7, 10], '#c08a58', { lw: 0.6 }); form(g, oval(216, 275, 3, 4.4), [213, 271, 6, 9], '#a97345', { lw: 0.6 });
  box(g, 246, 288, 5, 27, 1.5, '#b07c51', { tex: grain(3, 'v', 0.2), lw: 0.7 }); box(g, 252, 294, 4, 21, 1.5, '#8a5a3c', { lw: 0.7 });
  coffeeMachine(g, 150);
  // tea towel on the oven
  form(g, path('M322 342 h20 v25 q-10 3 -20 0z'), [322, 342, 20, 26], '#efe1c6', { tex: weave(66, 0.15) }); g.fillStyle = css('#c4714d', 0.75); g.fillRect(322.6, 358, 18.8, 2); g.fillRect(322.6, 361.6, 18.8, 1);
  // step stool: the counter is a little too tall
  shadow(g, 252, 410, 52, 7, 0.55);
  strokeLine(g, [[222, 384], [216, 409]], '#7b4c33', 6, 'butt'); strokeLine(g, [[282, 384], [288, 409]], '#7b4c33', 6, 'butt'); strokeLine(g, [[219, 398], [285, 398]], '#8a5638', 4, 'butt');
  form(g, poly([[210, 377], [294, 377], [299, 383], [205, 383]]), [205, 377, 94, 6], '#c9905f', { hi: 0.3, lo: 0, tex: grain(67, 'h', 0.2, 1.6) }); box(g, 204, 382.5, 96, 6, 1.6, '#a96f47', { tex: grain(68, 'h', 0.2) });
}

function coffeeMachine(g, x) {
  shadow(g, x + 26, 316, 34, 3.5, 0.45);
  box(g, x, 306, 52, 10, 3, '#8a4a34', {});
  box(g, x, 262, 17, 48, [7, 2, 2, 3], '#c25e3f', { hi: 0.24 });
  box(g, x, 260, 52, 20, [8, 8, 4, 2], '#c25e3f', { hi: 0.3 });
  box(g, x + 26, 279, 14, 7, [1, 1, 3, 3], '#4a3831', { lw: 0.7 }); strokeLine(g, [[x + 40, 282], [x + 50, 284]], '#4a3831', 3);
  g.fillStyle = '#5b3026'; g.fillRect(x + 17.5, 286, 3, 20);
  form(g, oval(x + 38, 269, 4.4), [x + 33, 264, 9, 9], '#f3e3c2', { lw: 0.7 }); strokeLine(g, [[x + 38, 269], [x + 40.4, 266.6]], '#a4442e', 1);
  for (const [bx, c] of [[8, '#f3e3c2'], [17, '#e0b04f']]) form(g, oval(x + bx, 269, 2.4), [x + bx - 2, 267, 5, 5], c, { lw: 0.6 });
  g.fillStyle = '#3d2a25'; g.fillRect(x + 21, 305, 28, 2); 
  box(g, x + 6, 252, 12, 9, 2, '#f0e2c6', { lw: 0.7 }); box(g, x + 22, 253, 12, 8, 2, '#d9a066', { lw: 0.7 });
}

function dining(g, k, o, wood) {
  const win = { ...WINDOWS[1], x: WINDOWS[1].x - KX };
  windowFrame(g, k, win, '#ead8b6');
  box(g, win.x - 38, win.y - 20, win.w + 76, 4, 2, '#7d4e34', {}); for (const x of [win.x - 40, win.x + win.w + 40]) form(g, oval(x, win.y - 18, 4), [x - 4, win.y - 22, 8, 8], '#b98a52', {});
  if (o.plants) { pot(g, 498, 269, 16, 12, '#d9c3a0'); bushy(g, 498, 257, 33, 9, 17, '#85935f', 1.3, 0.34); pot(g, 588, 269, 13, 10, '#c98a63'); bushy(g, 588, 259, 35, 5, 20, '#7a8a62', 0.7, 0.16); }
  form(g, path('M536 269 q-7 -8 1 -13 q-1 -5 3 -8 h4 q4 4 3 8 q8 5 1 13z'), [530, 248, 20, 21], '#8fa0a0', { hi: 0.25 });
  /* chairs */
  stool(g, 492);
  /* round table */
  shadow(g, 578, 403, 74, 8, 0.55);
  form(g, path('M572 350 h12 l3 36 q16 6 22 15 h-62 q6 -9 22 -15z'), [547, 350, 62, 51], '#8f5b3c', { tex: grain(70, 'v', 0.2) });
  form(g, oval(578, 338, 69, 8.5), [509, 329, 138, 17], '#c9905f', { hi: 0.32, lo: 0.02, tex: grain(71, 'h', 0.22, 1.8) });
  form(g, path('M509 338 q0 9 69 9 q69 0 69 -9 v5 q-4 9 -69 9 q-65 0 -69 -9z'), [509, 338, 138, 15], '#a46943', { hi: 0.05 });
  // runner and a little vase
  form(g, path('M596 331 q24 1 38 4 l-3 9 q-18 2 -34 2z'), [596, 331, 38, 15], '#e9dabb', { lw: 0.6, tex: weave(72, 0.18) });
  form(g, path('M611 337 q-7 -9 0 -15 v-5 h7 v5 q7 6 0 15z'), [606, 317, 17, 20], '#d6e0d6', { hi: 0.3 });
  for (const [x, y, c] of [[606, 297, '#e8b04f'], [616, 292, '#e9876a'], [624, 300, '#f1dfb0']]) { strokeLine(g, [[614.5, 318], [x, y]], '#7a8558', 1); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.fillStyle = tone(c, 0.05); g.fill(oval(x + Math.cos(a) * 2.8, y + Math.sin(a) * 2.8, 2.1)); } g.fillStyle = '#8a5230'; g.fill(oval(x, y, 1.6)); }
  /* pendant */
  strokeLine(g, [[543, 0], [543, 52]], '#4a3226', 1.6); box(g, 538, 48, 10, 8, 2, '#7d4e34', {});
  form(g, path('M543 54 C560 54 574 68 577 86 H509 C512 68 526 54 543 54z'), [509, 54, 68, 32], '#cf7a52', { hi: 0.3, lo: 0.2 }); g.fillStyle = '#ffeccb'; g.fill(oval(543, 86, 33, 3.6)); g.strokeStyle = css('#6b2f1c', 0.6); g.lineWidth = 0.9; g.stroke(oval(543, 86, 33, 3.6));
}
function stool(g, x) {
  shadow(g, x, 408, 32, 6, 0.5);
  for (const [a, b] of [[-15, -21], [15, 21], [-5, -8], [5, 8]]) strokeLine(g, [[x + a, 362], [x + b, Math.abs(b) > 10 ? 407 : 400]], Math.abs(b) > 10 ? '#8f5b3c' : '#6b4330', 4.4, 'butt');
  strokeLine(g, [[x - 18, 388], [x + 18, 388]], '#7b4c33', 3);
  box(g, x - 27, 357, 54, 8, 4, '#b57d54', { tex: grain(x, 'h', 0.2) }); box(g, x - 25, 351, 50, 9, 5, '#d9c09a', { hi: 0.24, tex: weave(x, 0.14) });
}

function living(g, k, o, wood) {
  const sofa = '#d3b78f';
  if (o.posters) {
    picture(g, k, 700, 122, 58, 74, '#8a5a3c', scenes.arches, 0.006);
    picture(g, k, 770, 108, 78, 56, '#c79a68', scenes.hills, -0.008);
    picture(g, k, 772, 174, 34, 40, '#e8d7b8', scenes.spark, 0.01);
    picture(g, k, 814, 172, 36, 44, '#8a5a3c', scenes.sprig, -0.01);
  }
  // wall clock, the old-fashioned kind
  hung(g, k, () => form(g, oval(905, 150, 21), [884, 129, 42, 42], '#a9693f', { hi: 0.25 }), 0.4, 6); form(g, oval(905, 150, 17), [888, 133, 34, 34], '#f6ebd3', { hi: 0.2, lo: 0.06 });
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; strokeLine(g, [[905 + Math.sin(a) * 14, 150 - Math.cos(a) * 14], [905 + Math.sin(a) * (i % 3 ? 15.4 : 12), 150 - Math.cos(a) * (i % 3 ? 15.4 : 12)]], '#6b4330', i % 3 ? 0.8 : 1.5); }
  hung(g, k, () => box(g, 946, 176, 128, 6.5, 1.5, '#b07c51', { tex: grain(73, 'h', 0.22) }), 0.4, 6);
  books(g, 954, 176, 38, 27, 201); pot(g, 1008, 176, 18, 14, '#efe1c6'); if (o.plants) trailing(g, 1008, 161, 27, 5, 34); books(g, 1026, 176, 22, 24, 202); form(g, oval(1060, 168, 8), [1052, 160, 16, 16], '#c4714d', { hi: 0.3 });

  /* rug first, furniture on top of it */
  rug(g, 806, 436, 196, 31, RUGS[o.rug === 'cream' ? 'rust' : 'cream'], 62);

  /* floor lamp */
  shadow(g, 672, 403, 26, 5, 0.5);
  form(g, oval(672, 400, 17, 4), [655, 396, 34, 8], '#6b4330', {}); strokeLine(g, [[672, 399], [672, 200]], '#5c3a2a', 3.4); strokeLine(g, [[671.4, 399], [671.4, 200]], css('#e8b98a', 0.4), 0.9);
  lampShade(g, 672, 168, 36, 58, 40, '#f0d8ac'); strokeLine(g, [[684, 208], [684, 224]], '#c79a68', 0.9); g.fillStyle = '#c79a68'; g.fill(oval(684, 225, 1.8));

  /* sofa */
  shadow(g, 792, 402, 128, 10, 0.55);
  for (const x of [698, 878]) box(g, x, 388, 9, 14, 1.5, '#7b4c33', {});
  box(g, 692, 286, 200, 84, 13, sofa, { hi: 0.2, lo: 0.2, tex: weave(75, 0.09) });
  for (const x of [708, 792]) { box(g, x, 294, 84, 60, 11, sofa, { hi: 0.26, lo: 0.13, lw: 0.9, tex: weave(x, 0.09) }); curve(g, `M${x + 12} 306 q30 -6 60 0`, css('#fff4dd', 0.35), 1.5); }
  // a crocheted throw over the back
  form(g, path('M842 284 h37 l3 56 q-20 6 -40 0z'), [842, 284, 40, 60], '#c4714d', { tex: (c, x, y, w, h) => { for (let i = 0; i < 7; i++) { c.fillStyle = css(['#f0dcb4', '#8c8a5e', '#e2a77c'][i % 3], 0.7); c.fillRect(x, y + 4 + i * 8.4, w, 2.8); } weave(5, 0.2)(c, x, y, w, h); } });
  for (let i = 0; i < 10; i++) strokeLine(g, [[844 + i * 4, 342], [843.6 + i * 4, 348]], '#e9cfa4', 1);
  box(g, 696, 370, 192, 22, 6, sofa, { hi: 0.02, lo: 0.2, tex: weave(76, 0.09) });
  for (const x of [708, 792]) box(g, x, 349, 84, 24, 8, sofa, { hi: 0.3, lo: 0.12, lw: 0.9, tex: weave(x + 9, 0.09) });
  g.save(); g.translate(724, 335); g.rotate(-0.2); box(g, -18, -17, 36, 33, 9, '#8c8a5e', { tex: weave(78, 0.13) }); curve(g, 'M-9 0 H9 M0 -9 V9', css('#ece0bb', 0.5), 1.2); g.restore();
  sofaArm(g, 682); sofaArm(g, 880);

  /* side table with a book and a candle on the TV side */
  shadow(g, 1024, 402, 82, 9, 0.55);
  box(g, 952, 338, 134, 56, 2.5, wood, { tex: grain(85, 'h', 0.18) });
  for (const x of [958, 1022]) { box(g, x, 345, 58, 42, 2, '#b57d54', { lw: 0.8 }); for (let i = 0; i < 10; i++) box(g, x + 4 + i * 5.1, 349, 3.4, 34, 0.8, '#c48f62', { lw: 0.5 }); }
  box(g, 947, 333, 144, 7, 2, wood, { hi: 0.32, tex: grain(86, 'h', 0.22) });
  for (const x of [960, 1070]) box(g, x, 393, 7, 9, 1, '#6b4330', {});
  tvBody(g);
  /* monstera in the corner */
  if (o.plants) monstera(g);
}
function sofaArm(g, x) { box(g, x, 318, 24, 76, [11, 11, 4, 4], '#d3b78f', { hi: 0.26, lo: 0.2, tex: weave(x, 0.09) }); curve(g, `M${x + 5} 328 q7 -5 14 0`, css('#fff4dd', 0.4), 1.4); }

const SCREEN = [[964, 246], [1048, 256], [1048, 322], [964, 328]];
function tvBody(g) {
  shadow(g, 1006, 334, 40, 3.6, 0.5);
  form(g, poly([[988, 326], [1022, 325], [1028, 333], [984, 334]]), [984, 325, 44, 9], '#4a3831', {});
  form(g, poly([[957, 239], [1054, 250], [1054, 328], [957, 335]]), [957, 239, 97, 96], '#4a3831', { hi: 0.12 });
  form(g, poly([[1054, 250], [1061, 254], [1061, 325], [1054, 328]]), [1054, 250, 7, 78], '#2f2320', {});
  g.fillStyle = lin(g, 964, 246, 1048, 328, '#3b3a44', '#24222b', '#1e1c24'); g.fill(poly(SCREEN));
  g.fillStyle = css('#fff', 0.06); g.fill(poly([[972, 247], [1000, 250], [976, 327], [964, 328], [964, 270]]));
}
/** What's on tonight. Drawn after lighting, so the screen really glows. */
export function tvPicture(g, t, a) {
  g.save(); g.translate(KX, 0); g.clip(poly(SCREEN)); g.globalAlpha = a;
  const show = ((t / 14) | 0) % 4, s = t % 14;
  if (show === 0) { // a slow train through the hills
    g.fillStyle = lin(g, 0, 246, 0, 328, '#7fb3c8', '#f3d9a8'); g.fillRect(960, 240, 92, 92);
    [['#8fae86', 300, 0.03, 9], ['#64865f', 311, 0.05, 6]].forEach(([c, y, f, m], i) => { g.fillStyle = c; g.beginPath(); g.moveTo(960, 332); for (let x = 960; x <= 1052; x += 4) g.lineTo(x, y + Math.sin((x + s * (14 + i * 16)) * f) * m); g.lineTo(1052, 332); g.fill(); });
    g.fillStyle = '#d9694a'; g.fill(rr(976, 306, 60, 11, 3)); g.fillStyle = '#fff1cd'; for (let i = 0; i < 6; i++) g.fillRect(981 + i * 9, 309, 5, 3.6);
  } else if (show === 1) { // fish
    g.fillStyle = lin(g, 0, 246, 0, 328, '#3d9bb0', '#1b4a6e'); g.fillRect(960, 240, 92, 92);
    for (let i = 0; i < 5; i++) { const x = 955 + ((s * (7 + i * 3) + i * 31) % 104), y = 262 + i * 12 + Math.sin(s * 2 + i) * 3; g.fillStyle = ['#ffb45c', '#ff8a6b', '#ffe08a', '#c8f0e0', '#ff9d9d'][i]; g.fill(oval(x, y, 6, 3.4)); g.fill(poly([[x - 5, y], [x - 10, y - 3.6], [x - 10, y + 3.6]])); }
  } else if (show === 2) { // cooking programme
    g.fillStyle = '#f0c988'; g.fillRect(960, 240, 92, 92); g.fillStyle = '#a45f3c'; g.fillRect(960, 308, 92, 30); g.fillStyle = '#4a3a3a'; g.fill(rr(984, 296, 40, 13, 5)); g.fillRect(1022, 299, 18, 3.6);
    g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const q = (s * 0.7 + i * 0.33) % 1; g.globalAlpha = a * (1 - q) * 0.7; g.fill(oval(996 + i * 8 + Math.sin(q * 6) * 3, 292 - q * 30, 3 + q * 4)); }
  } else { // fireplace channel
    g.fillStyle = '#2b1512'; g.fillRect(960, 240, 92, 92);
    for (let i = 0; i < 9; i++) { const h = 24 + Math.sin(s * 7 + i * 2.1) * 9; g.fillStyle = ['#ff7a3c', '#ffb14a', '#ffe08a'][i % 3]; g.fill(path(`M${976 + i * 7} 322 q-7 ${-h * 0.5} 0 ${-h} q7 ${h * 0.5} 0 ${h}z`)); }
    g.fillStyle = '#6b3b26'; g.fill(rr(972, 317, 68, 6, 3));
  }
  g.globalAlpha = a * 0.1; g.fillStyle = '#fff'; g.fill(poly([[972, 247], [1000, 250], [976, 327], [964, 328], [964, 270]]));
  g.restore();
}

function monstera(g) {
  shadow(g, 1080, 440, 32, 8, 0.5);
  const st = [[1080, 402, 1072, 322, 1066, 304], [1080, 402, 1084, 310, 1092, 276], [1080, 402, 1070, 340, 1076, 318], [1080, 402, 1096, 350, 1112, 326], [1080, 402, 1058, 370, 1040, 356]];
  for (const [a, b, c, d, e, f] of st) curve(g, `M${a} ${b} Q${c} ${d} ${e} ${f}`, '#66704a', 2.6);
  const m = (x, y, rot, s) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    const p = path('M0 8 C-20 6 -26 -10 -20 -22 L-13 -17 L-16 -27 C-13 -34 -8 -38 0 -42 C8 -38 13 -34 16 -27 L12 -18 L21 -20 C26 -8 20 6 0 8z');
    form(g, p, [-25, -42, 50, 50], '#6d8055', { hi: 0.22, lo: 0.24 }); curve(g, 'M0 6 V-36 M0 -4 L-15 -12 M0 -4 L15 -11 M0 -16 L-11 -25 M0 -16 L11 -25', tone('#6d8055', 0.34), 0.9); g.restore(); };
  m(1066, 306, -0.5, 0.8); m(1092, 280, 0.2, 0.95); m(1110, 330, 0.9, 0.8); m(1040, 358, -1.1, 0.72); m(1076, 324, -0.1, 0.8);
  form(g, poly([[1054, 396], [1108, 396], [1101, 440], [1061, 440]]), [1054, 396, 54, 44], '#c98a63', { hi: 0.2 }); box(g, 1050, 391, 62, 9, 3, '#d59a73', {}); g.fillStyle = css('#f0dcb4', 0.5); for (let i = 0; i < 6; i++) g.fill(poly([[1059 + i * 7.6, 414], [1063 + i * 7.6, 407], [1067 + i * 7.6, 414]]));
}

/** The coffee table stands nearer to us than the walking lane, so it is its own sprite. */
export function paintCoffeeTable(g) {
  g.save(); g.translate(KX, 0);
  shadow(g, 800, 474, 92, 7, 0.5);
  for (const x of [730, 862]) box(g, x, 452, 7, 22, 1.5, '#6b4330', {});
  form(g, poly([[722, 441], [878, 441], [888, 449], [712, 449]]), [712, 441, 176, 8], '#c08657', { hi: 0.3, lo: 0, tex: grain(88, 'h', 0.22, 1.7) }); box(g, 711, 448.5, 178, 7, 2, '#97613f', { tex: grain(89, 'h', 0.22) });
  box(g, 734, 438, 33, 5, 1, '#7f8160', { lw: 0.7 }); box(g, 736, 433.4, 29, 5, 1, '#c4714d', { lw: 0.7 });
  form(g, rr(842, 429, 15, 15, 3), [842, 429, 15, 15], '#efe1c6', { hi: 0.24 }); strokeLine(g, [[849.5, 429], [849.5, 425.6]], '#3a241d', 1);
  form(g, path('M786 436 h32 q-3 9 -16 9 q-13 0 -16 -9z'), [786, 436, 32, 9], '#8fa0a0', {}); for (const [x, c] of [[794, '#d98d4f'], [803, '#c96a48'], [811, '#dba84f']]) form(g, oval(x, 434.6, 4.6), [x - 5, 430, 9, 9], c, { lw: 0.6 });
  g.restore();
}
