// Imaginary visitors: they wander in, get comfortable, and now and then meet the hammer.
import { Character } from './character.js';
import { KX, W, LANE } from './layout.js';
import { rand, pick, clamp, step, smooth, rr, oval, poly, path, form, css, TAU } from './util.js';

export const SIZE = 0.84, IMPACT = 1.08, SHOW = 3.1;
const P = (name, color, hat, look, lines, crimes) => ({ name, look: { color, hat, ...look }, lines, crimes });
/** Everyone who might turn up. All invented. */
export const CAST = {
  gary: P('Couch Gary', 'honey', 'beanie', {}, ['is this seat free?', 'i live here now', 'nice sofa'], ['warmed the sofa without asking', 'brought his own cushion and left it']),
  sock: P('Sock Bandit', 'plum', 'none', { glasses: true }, ['got any spare socks?', 'just the left ones'], ['stole eleven left socks', 'was wearing the evidence']),
  crumb: P('Aunt Crumbs', 'peach', 'bow', { scarf: true }, ['only one biscuit...', 'you look thin'], ['ate a biscuit over the rug', 'rated the kitchen two stars']),
  wifi: P('WiFi Wizard', 'sky', 'beret', { glasses: true }, ["what's the password?", 'buffering...'], ['downloaded the entire internet', 'renamed the WiFi to FREE WIFI']),
  kevin: P('Loud Kevin', 'cocoa', 'headphones', {}, ['HELLO', 'CAN YOU HEAR ME', 'GOOD ACOUSTICS'], ['whispered at full volume', 'tested the echo at breakfast']),
  plant: P('Plant Critic', 'sage', 'sprout', {}, ['that one needs water', 'mm. thirsty'], ['called the big plant "basic"', 'over-watered the laptop']),
  lurk: P('Sir Lurksalot', 'cocoa', 'beret', { scarf: true }, ['do not mind me', '...'], ['stood in a corner for nine hours', 'said nothing, but loudly']),
  sales: P('Blanket Salesman', 'sky', 'none', { scarf: true }, ['two for one!', 'feel the quality'], ['tried to sell a blanket to a blanket', 'left forty leaflets in the fridge']),
  nap: P('Nap Inspector', 'honey', 'bow', {}, ['very good nap', 'i must check the bed'], ['inspected the bed for six hours', 'gave the nap a parking ticket']),
  ghost: P('Bob From Upstairs', 'sage', 'beanie', { glasses: true }, ['i heard music', 'do you have sugar?'], ['borrowed the sugar. And the bowl. And the shelf', 'knocked first, which was suspicious']),
};
const SPOTS = [340, 480, 590, 650, 985].map((x) => KX + x), DOOR = W + 90, FLOOR = LANE + 14;

export class Visitors {
  /** io: { state, emit, sfx, asleep(), onBan(guest), T() } */
  constructor(io) { this.io = io; this.list = []; this.hammer = null; this.next = rand(35, 70); for (const id of io.state.d.inside) if (CAST[id] && !io.state.banned(id)) this.bring(id, true); }
  find(id) { return this.list.find((g) => g.id === id); }
  here(id) { const g = this.find(id); return !!g && g.mode !== 'out' && g.mode !== 'hit'; }
  free() { return Object.keys(CAST).filter((id) => !this.find(id) && !this.io.state.banned(id)); }
  remember() { this.io.state.set('inside', this.list.filter((g) => g.mode === 'in' || g.mode === 'stay').map((g) => g.id)); }
  bring(id, already) {
    if (!CAST[id] || this.find(id) || this.io.state.banned(id)) return null;
    const open = SPOTS.filter((x) => !this.list.some((g) => g.spot === x)), c = new Character(), g = { id, c, spot: pick(open.length ? open : SPOTS), mode: already ? 'stay' : 'in', left: rand(70, 150), act: 0, talk: rand(2, 6), line: '', lineT: 0, sq: 1, spin: 0 };
    c.x = already ? g.spot : DOOR; c.y = c.ground = FLOOR + rand(-4, 8); this.list.push(g); if (!already) { this.io.sfx('pop'); this.remember(); } return g;
  }
  sendHome(id) { for (const g of this.list) if ((!id || g.id === id) && g.mode !== 'hit') { g.mode = 'out'; this.say(g, pick(['fine, fine', 'bye!', 'i know the way'])); } this.remember(); }
  say(g, text) { g.line = text; g.lineT = 2 + text.length * 0.07; }
  /** Everybody looks up and does the same thing for a moment. */
  all(anim, secs, lines) { for (const g of this.list) if (g.mode === 'stay') { g.c.replay(anim, this.t || 0); g.act = secs; if (lines) this.say(g, pick(lines)); } }

  update(dt, t) {
    this.t = t; const st = this.io.state;
    if (st.claimed && st.d.visitors && !this.io.asleep() && !this.hammer) { this.next -= dt; if (this.next < 0) { this.next = rand(200, 480); const f = this.free(); if (f.length && this.list.length < 2) this.bring(pick(f)); } }
    for (const g of this.list) {
      const c = g.c; g.lineT -= dt;
      if (g.mode === 'in' || g.mode === 'out') {
        const to = g.mode === 'in' ? g.spot : DOOR, d = to - c.x, v = Math.min(Math.abs(d), 84 * dt); c.x += Math.sign(d) * v; c.face = Math.sign(d) * 0.62; c.moving = true; c.speed = 84; c.play('walk', t);
        if (Math.abs(d) < 1) { c.moving = false; if (g.mode === 'out') g.gone = true; else { g.mode = 'stay'; c.face = 0; c.play('wave', t); g.act = 1.8; this.say(g, CAST[g.id].lines[0]); } }
      } else if (g.mode === 'stay') {
        g.left -= dt; g.act -= dt; g.talk -= dt; if (g.talk < 0) { g.talk = rand(12, 26); this.say(g, pick(CAST[g.id].lines)); }
        if (g.act < 0) { g.act = rand(3, 8); c.face = pick([-0.5, 0, 0, 0.5]); c.play(pick(['idle', 'idle', 'idle', 'hold', 'stretch', 'laugh', 'dance', 'yawn', 'shrug']), t); if (['stretch', 'yawn', 'laugh'].includes(c.anim)) g.act = 2.5; }
        if (g.left < 0 && !this.hammer) { g.mode = 'out'; this.say(g, 'time to go!'); this.remember(); }
      } else { // struck: squashed flat, then off through the ceiling
        g.since += dt; if (g.since < 0.55) g.sq += (0.14 - g.sq) * Math.min(1, dt * 40); else { g.sq += (1 - g.sq) * Math.min(1, dt * 18); g.vy += 420 * dt; c.x += g.vx * dt; c.y += g.vy * dt; c.ground = c.y; g.spin += dt * 13; if (g.since > 2.2) g.gone = true; }
      }
      c.update(dt, t);
    }
    this.list = this.list.filter((g) => !g.gone); const h = this.hammer;
    if (h) {
      h.t += dt; const g = this.find(h.id); if (g && !h.hit) { g.c.play(h.t < 0.3 ? 'idle' : 'startled', t); g.act = 9; }
      if (h.t >= IMPACT && !h.hit) { h.hit = true; if (g) Object.assign(g, { mode: 'hit', since: 0, vx: g.c.x > KX + 620 ? -330 : 330, vy: -560, lineT: 0 }); for (let i = 0; i < 16; i++) this.io.emit('spark', h.x + rand(-90, 90), h.y - rand(0, 70), { vx: rand(-130, 130), vy: rand(-170, -30), g: 220, life: rand(0.7, 1.4), size: rand(1, 2.1), color: pick(['#ffd34d', '#ffe9a0', '#ff9a4d']) }); for (let i = 0; i < 6; i++) this.io.emit('puff', h.x + rand(-110, 110), h.y, { vx: rand(-60, 60), vy: -12, life: 0.9, size: 1.2 }); this.io.onBan(h); }
      if (h.t > SHOW) this.hammer = null;
    }
  }
  /** Swing at someone. If they aren't here they are fetched for the occasion. */
  strike(id, ms) {
    if (this.hammer || !CAST[id]) return null; let g = this.find(id); if (!g) { g = this.bring(id, true); if (!g) return null; }
    g.mode = 'stay'; g.c.moving = false; g.c.x = clamp(g.c.x, KX + 200, W - 130); g.c.face = 0; this.say(g, pick(['wait', 'is that gold?', 'we can talk about this', 'not the hammer'])); return (this.hammer = { id, ms, x: g.c.x, y: g.c.y, t: 0, hit: false, why: pick(CAST[id].crimes) });
  }
  hit(x, y) { return this.list.find((g) => (g.mode === 'stay' || g.mode === 'in') && Math.abs(x - g.c.x) < 50 && y > g.c.y - 90 && y < g.c.y + 12); }

  /* ---------- drawing ---------- */
  draw(world, t) {
    for (const g of this.list) {
      const c = g.c, x = Math.max(0, c.x - 100), y = Math.max(0, c.y - 130), w = Math.min(200, W - x), h = Math.min(480, c.y + 24) - y; if (w < 4 || h < 4) continue;
      world.litDraw(x, y, w, h, (q) => {
        if (g.mode !== 'hit') { q.fillStyle = css('#2a120a', 0.28); q.fill(oval(c.x, c.y + 1, 44, 6)); }
        q.translate(c.x, c.y); if (g.spin) { q.translate(0, -30); q.rotate(g.spin); q.translate(0, 30); } q.scale(SIZE * (1 + (1 - g.sq) * 0.7), SIZE * g.sq); q.translate(-c.x, -c.y); c.draw(q, CAST[g.id].look, t);
      }, 0.08 + 0.1 * world.sky.dark);
    }
  }
  labels(c) {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const g of this.list) if (g.mode !== 'hit') {
      const x = g.c.x, top = g.c.y - 106; c.font = "700 13px 'Zen Maru', sans-serif"; const n = CAST[g.id].name, w = c.measureText(n).width + 16; c.fillStyle = 'rgba(38, 22, 16, .66)'; c.fill(rr(x - w / 2, top - 10, w, 20, 10)); c.fillStyle = '#f6e7cd'; c.fillText(n, x, top + 0.5);
      if (g.lineT > 0) { c.globalAlpha = Math.min(1, g.lineT * 3); c.font = "700 16px 'Zen Maru', sans-serif"; const b = c.measureText(g.line).width + 24, by = top - 34; c.fillStyle = '#fbf0dc'; c.fill(rr(x - b / 2, by - 15, b, 30, 14)); c.fill(poly([[x - 6, by + 14], [x + 6, by + 14], [x, by + 21]])); c.fillStyle = '#4b3125'; c.fillText(g.line, x, by + 1); c.globalAlpha = 1; }
    }
  }
  /** The ban hammer: far too big, and very gold. */
  drawHammer(c, world) {
    const h = this.hammer; if (!h) return; const t = h.t, inn = smooth(clamp(t / 0.3)), out = 1 - step(SHOW - 0.4, SHOW, t), L = 236;
    const ang = t < 0.95 ? 1.05 + 0.3 * smooth(clamp((t - 0.3) / 0.6)) + Math.sin(t * 26) * 0.02 * step(0.5, 0.9, t) : t < IMPACT ? 1.35 * (1 - ((t - 0.95) / (IMPACT - 0.95)) ** 2) : t < 1.7 ? Math.sin(clamp((t - IMPACT) * 9) * Math.PI) * 0.06 : 0.75 * smooth(clamp((t - 1.7) / 0.5));
    c.save(); c.globalCompositeOperation = 'lighter'; world.glow(h.x, h.y - 60, 250, '#ffc94d', 0.3 * inn * out); c.restore();
    const side = h.x > W - 420 ? -1 : 1; // near the right-hand wall it swings from the other side, to stay in view
    c.save(); c.globalAlpha = out; c.translate(h.x + L * side, h.y - 92); c.scale(side, 1); c.scale(inn * (1 + 0.12 * Math.sin(inn * Math.PI)), inn); c.rotate(ang);
    form(c, rr(-L + 40, -11, L + 6, 22, 9), [-L + 40, -11, L + 6, 22], '#8a4f2c', { rim: 0.4, hi: 0.3 }); for (let i = 0; i < 4; i++) { c.fillStyle = '#e9b93e'; c.fillRect(-34 - i * 15, -11, 6, 22); }
    form(c, oval(6, 0, 15), [-9, -15, 30, 30], '#f2c446', { hi: 0.5 });
    const gold = c.createLinearGradient(-L - 62, 0, -L + 62, 0); gold.addColorStop(0, '#b97a16'); gold.addColorStop(0.22, '#ffdf7a'); gold.addColorStop(0.45, '#f4bd35'); gold.addColorStop(0.7, '#ffe9a6'); gold.addColorStop(1, '#a96a10');
    c.fillStyle = gold; c.strokeStyle = '#7d4c0c'; c.lineWidth = 3; const head = rr(-L - 56, -88, 112, 176, 16); c.fill(head); c.stroke(head); for (const y of [-96, 70]) { const r = rr(-L - 66, y, 132, 28, 11); c.fill(r); c.stroke(r); }
    c.save(); c.translate(-L, 0); c.scale(side, 1); c.rotate(-side * Math.PI / 2); c.fillStyle = '#7d4c0c'; c.font = "700 46px 'Zen Maru', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BAN', 0, 2); c.restore();
    c.fillStyle = css('#fff', 0.55); c.fill(rr(-L - 42, -62, 9, 124, 5)); c.restore();
    if (h.hit && t < SHOW - 0.1) { const q = t - IMPACT, s = 1 + 1.6 * Math.exp(-q * 12); c.save(); c.globalAlpha = Math.min(1, q * 9) * (1 - step(SHOW - 0.6, SHOW - 0.1, t)); c.translate(Math.min(h.x, W - 150), h.y - 205); c.rotate(-0.14); c.scale(s, s); c.fillStyle = 'rgba(44, 14, 8, .82)'; c.strokeStyle = '#ff6a45'; c.lineWidth = 5; const r = rr(-112, -34, 224, 68, 12); c.fill(r); c.stroke(r); c.fillStyle = '#ffb199'; c.font = "700 46px 'Zen Maru', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BANNED', 0, 3); c.restore(); }
  }
}

/* ---------- objects the owner can put down. Drawn with their feet at 0,0 ---------- */
const eye = (g, x, y, r = 2.6) => { g.fillStyle = '#2a1613'; g.fill(oval(x, y, r)); };
const ART = {
  plush(g) { for (const s of [-1, 1]) { form(g, oval(s * 19, -76, 10), [s * 19 - 10, -86, 20, 20], '#b98254', {}); form(g, oval(s * 23, -8, 14, 9), [s * 23 - 14, -17, 28, 18], '#b98254', {}); } form(g, oval(0, -28, 27, 27), [-27, -55, 54, 54], '#b98254', { hi: 0.2 }); g.fillStyle = '#e6c49a'; g.fill(oval(0, -25, 16, 17)); form(g, oval(0, -62, 24, 21), [-24, -83, 48, 42], '#c08a5a', { hi: 0.2 }); g.fillStyle = '#ecd2ab'; g.fill(oval(0, -56, 11, 8)); eye(g, -9, -66); eye(g, 9, -66); eye(g, 0, -59, 3.2); g.fillStyle = '#d9543f'; g.fill(path('M0 -40 L-14 -47 L-14 -33z')); g.fill(path('M0 -40 L14 -47 L14 -33z')); },
  cactus(g) { form(g, path('M-19 -26 L19 -26 L14 0 L-14 0z'), [-19, -26, 38, 26], '#c86f4a', { hi: 0.2 }); form(g, rr(-22, -32, 44, 9, 3), [-22, -32, 44, 9], '#d98259', {}); for (const [x, y, w, h] of [[-34, -70, 12, 28], [-32, -52, 24, 11], [22, -84, 12, 34], [8, -60, 24, 11]]) form(g, rr(x, y, w, h, 6), [x, y, w, h], '#6f9a5a', {}); form(g, rr(-12, -100, 24, 70, 12), [-12, -100, 24, 70], '#7cab64', { hi: 0.25 }); g.strokeStyle = '#4f7a41'; g.lineWidth = 1.4; for (const x of [-5, 0, 5]) { g.beginPath(); g.moveTo(x, -92); g.lineTo(x, -36); g.stroke(); } g.fillStyle = '#f08aa0'; for (let i = 0; i < 5; i++) g.fill(oval(Math.cos(i * 1.26) * 6, -101 + Math.sin(i * 1.26) * 6, 4.5)); g.fillStyle = '#ffe08a'; g.fill(oval(0, -101, 3.4)); },
  duck(g) { form(g, path('M-44 -22 C-50 -46 -30 -46 -16 -40 C0 -44 34 -46 46 -58 C50 -24 34 0 0 0 C-26 0 -40 -6 -44 -22z'), [-48, -58, 98, 58], '#f6c93f', { hi: 0.3 }); form(g, oval(-22, -62, 24, 23), [-46, -85, 48, 46], '#f9d354', { hi: 0.3 }); form(g, path('M-44 -62 C-62 -66 -64 -54 -44 -52z'), [-62, -66, 20, 16], '#f0853a', {}); eye(g, -30, -68, 3.6); g.fillStyle = '#fff'; g.fill(oval(-31, -69.4, 1.2)); g.strokeStyle = '#c9951f'; g.lineWidth = 2.4; g.beginPath(); g.arc(12, -32, 15, 0.1, 2.6); g.stroke(); },
  cake(g, t) { form(g, rr(-40, -8, 80, 8, 4), [-40, -8, 80, 8], '#efe6d6', {}); form(g, rr(-33, -40, 66, 33, 6), [-33, -40, 66, 33], '#e7a6a0', { hi: 0.2 }); form(g, rr(-21, -64, 42, 26, 6), [-21, -64, 42, 26], '#f6e3c6', { hi: 0.2 }); g.fillStyle = '#fff4e2'; for (let i = 0; i < 6; i++) g.fill(oval(-27 + i * 11, -38, 6, 5)); for (const x of [-11, 0, 11]) { g.fillStyle = '#7fb0c9'; g.fillRect(x - 1.8, -78, 3.6, 15); g.fillStyle = '#ffd35c'; g.fill(oval(x + Math.sin(t * 7 + x), -82.5, 2.5, 5)); } },
  gift(g) { form(g, rr(-28, -42, 56, 42, 4), [-28, -42, 56, 42], '#c7503d', { hi: 0.2 }); form(g, rr(-32, -52, 64, 13, 4), [-32, -52, 64, 13], '#d9634b', {}); g.fillStyle = '#f5cf66'; g.fillRect(-5, -52, 10, 52); for (const s of [-1, 1]) form(g, path(`M0 -52 C${s * 4} -76 ${s * 28} -74 ${s * 24} -60 C${s * 20} -52 ${s * 8} -51 0 -52z`), [-26, -76, 52, 24], '#f5cf66', {}); },
  balloons(g, t) { const B = [[-26, -128, '#e0705a'], [22, -138, '#f2c14e'], [-2, -166, '#7fa8c4']]; form(g, rr(-9, -9, 18, 9, 3), [-9, -9, 18, 9], '#8a5b3c', {}); B.forEach(([x, y, col], i) => { const s = Math.sin(t * 1.1 + i * 2) * 4; g.strokeStyle = css('#f6e7cd', 0.8); g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(x * 0.2, y * 0.5, x + s, y + 23); g.stroke(); form(g, oval(x + s, y, 19, 23), [x + s - 19, y - 23, 38, 46], col, { hi: 0.4 }); g.fillStyle = css('#fff', 0.5); g.fill(oval(x + s - 7, y - 9, 3.6, 6)); }); },
  lava(g, t) { form(g, path('M-15 0 L-10 -24 L10 -24 L15 0z'), [-15, -24, 30, 24], '#9aa0a8', { hi: 0.4 }); const glass = path('M-11 -24 L-15 -52 L-8 -92 L8 -92 L15 -52 L11 -24z'); g.fillStyle = '#6a2f6a'; g.fill(glass); g.save(); g.clip(glass); g.fillStyle = '#ff8a4a'; for (let i = 0; i < 5; i++) g.fill(oval(Math.sin(t * 0.5 + i * 2) * 5, -58 + Math.sin(t * (0.35 + i * 0.07) + i * 1.9) * 30, 5 + (i % 3) * 2.4, 6 + (i % 2) * 3)); g.fill(oval(0, -22, 14, 9)); g.restore(); form(g, path('M-8 -92 L8 -92 L5 -108 L-5 -108z'), [-8, -108, 16, 16], '#9aa0a8', { hi: 0.4 }); },
  disco(g, t) { g.strokeStyle = '#6b5a52'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -80); g.lineTo(0, -28); g.stroke(); const b = oval(0, 0, 29); g.fillStyle = '#9fb0c4'; g.fill(b); g.save(); g.clip(b); for (let r = -4; r < 5; r++) for (let i = -5; i < 6; i++) { const w = Math.cos(r * 0.33), x = ((i + (t * 0.9) % 1) * 9) * w, k = Math.abs(Math.sin(i * 2.3 + r * 1.7 + Math.floor(t * 3) * 0.9)); g.fillStyle = css(k > 0.8 ? '#ffffff' : k > 0.5 ? '#dfe8f4' : '#7f90a8', 0.9); g.fillRect(x, r * 7, 7.5 * w, 5.6); } g.restore(); g.fillStyle = css('#fff', 0.35); g.fill(oval(-9, -11, 8, 6)); },
  trophy(g) { form(g, rr(-20, -15, 40, 15, 3), [-20, -15, 40, 15], '#5b3b2c', { hi: 0.2 }); form(g, rr(-5, -36, 10, 24, 3), [-5, -36, 10, 24], '#e5b233', { hi: 0.4 }); g.strokeStyle = '#e5b233'; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 25, -64, 10, 13, 0, 0, TAU); g.stroke(); } form(g, path('M-27 -86 L27 -86 C27 -52 14 -36 0 -34 C-14 -36 -27 -52 -27 -86z'), [-27, -86, 54, 52], '#f4c546', { hi: 0.5, rim: 0.5 }); g.fillStyle = '#9a6a12'; g.font = "700 26px 'Zen Maru', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', 0, -63); },
};
export const THING_KINDS = Object.keys(ART);
export const drawArt = (g, kind, t) => ART[kind](g, t);
export function drawThing(world, o, t, hop = 0) {
  const air = o.kind === 'disco', x = Math.max(0, o.x - 75), y = air ? 0 : Math.max(0, o.y - 200), w = Math.min(150, W - x), h = (air ? o.y + 40 : Math.min(480, o.y + 14)) - y, sq = 1 + Math.sin(hop * 16) * hop * 0.16;
  world.litDraw(x, y, w, h, (g) => { if (!air) { g.fillStyle = css('#2a120a', 0.26); g.fill(oval(o.x, o.y, 34, 5)); } g.translate(o.x, o.y); g.scale(2 - sq, sq); ART[o.kind](g, t); }, o.kind === 'lava' || o.kind === 'disco' ? 0.45 : 0.08 + 0.08 * world.sky.dark);
}
export const thingAt = (things, x, y) => { for (let i = things.length - 1; i >= 0; i--) { const o = things[i], air = o.kind === 'disco', tall = o.kind === 'balloons' ? 180 : 95; if (Math.abs(x - o.x) < 38 && (air ? Math.abs(y - o.y) < 36 : y < o.y + 6 && y > o.y - tall)) return i; } return -1; };
