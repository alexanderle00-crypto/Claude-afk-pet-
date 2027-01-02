// What the resident does, and why. Behaviours are generators: each `yield` either
// waits a number of seconds or waits until a function returns true.
import { OUTFITS } from './outfits.js';
import { SPOTS, LANE, KX, BW, LAMPS } from './layout.js';
import { blockAt } from './schedule.js';
import { rand, pick, chance, clamp, lerp } from './util.js';

const WALK = 88;
const LINES = {
  lifted: ['woah!', 'up i go', 'hey!', 'im flying', 'put me down? no wait'], lifted2: ['huh?! what', 'i was asleep...', 'mmh?!'], gentle: ['this is nice', 'hehe', 'nice view', 'again', 'left a bit'], fast: ['WHEEE', 'aaaaa', 'too fast!!', 'my tummy', 'slow dooown'], dropped: ['oof', 'again!', 'phew. floor', 'that was fun'], shaken: ['everything is spinning', 'i see stars', 'never again. ok maybe'],
  wake: ['morning...', 'five more minutes', 'mmh. hello'], coffee: ['need coffee', 'coffee first', 'the good beans'], sip: ['ahh', 'perfect', 'so warm'],
  work: ['back to work', 'ok. focus', 'where was i'], working: ['just one more thing...', 'it compiles!', 'hmm', 'who wrote this. oh', 'one tiny fix'],
  done: ['done for today!', 'ok, closing the laptop'], lunch: ['lunch time', 'hungry'], dinner: ['what shall i cook', 'smells good'], tired: ['im tired', 'getting sleepy...'], night: ['goodnight', 'night night'],
  tv: ['i love this one', 'ooh', 'just one episode'], read: ['good chapter', 'one more page'], window: ['pretty out there', 'the city is so quiet', 'hello, train'], nothing: ['...', 'hm', 'what was i doing'],
  rain: ['love the rain', 'cozy in here', 'listen to that'], storm: ['whoa', 'that was close', 'eep'], drizzle: ['oh, it is raining', 'rain! nice'],
  plants: ['drink up', 'you grew!'], tidy: ['much better', 'where does all this dust come from'], tap: ['hehe', 'hi!', 'oh, hello', 'boop'], asleep: ['zz... mm?', 'five more minutes...', 'shh...'],
};

export class Brain {
  constructor(C, W, io) {
    Object.assign(this, { C, W, io }); // io: { now(), schedule(), say(text), sfx(name), auto() }
    this.gen = null; this.wait = 0; this.block = null; this.manual = null; this.status = ''; this.lastSay = -99; this.t = 0;
    this.off = {}; this.busy = 'bedroom'; this.taps = []; this.nudge = -99; C.at = null; C.ground = C.y; this.last = null;
  }

  /* ================= running ================= */
  /** Start (or restart) from the real time of day, already in the middle of whatever it is. */
  sync() {
    const b = blockAt(this.io.schedule(), this.io.now()); this.block = b; this.react = null; this.off = {};
    this.reset(); this.clearOverrides();
    if (this.manual) { // picked by hand earlier: carry on in the right spot
      const like = { sleep: 'sleep', work: 'work', tv: 'relax', sofa: 'relax', read: 'winddown', cook: 'dinner', lunch: 'lunch', breakfast: 'lunch', coffee: 'coffee', drink: 'coffee', snack: 'dinner', wash: 'dinner' }[this.manual] || 'free', B = this.blocks[like];
      this.place(B.at, ['sleep', 'work', 'tv'].includes(this.manual) ? B : null); return this.run(this.forever(this.manual), true);
    }
    this.begin(b.act, b.since < 1.5 && b.act !== 'sleep', true);
  }
  begin(act, fresh, jump) {
    const B = this.blocks[act] || this.blocks.free;
    if (jump) this.place(fresh ? B.from || B.at : B.at, !fresh && B);
    this.run(this.blockScript(B, fresh || !jump), jump);
  }
  *blockScript(B, intro) { if (intro && B.intro) yield* B.intro.call(this); while (true) yield* B.loop.call(this); }
  *forever(id) { while (true) { yield* this.acts[id].run.call(this); yield 0.4; } }
  run(gen, jump) { this.gen = this.C.hop && !jump ? this.landThen(gen) : gen; this.wait = 0; if (jump) this.C.hop = null; }
  /** Interrupted in mid-air: finish the hop before starting something new. */
  *landThen(gen) {
    const C = this.C, h = C.hop, x0 = C.x, y0 = C.y; let q = 0;
    yield (dt) => { q = Math.min(1, q + dt / 0.22); C.x = lerp(x0, h.x, q); C.y = lerp(y0, h.y, q * q); C.ground = h.y; return q >= 1; };
    C.hop = null; C.at = null; C.sit = h.y < LANE - 34 ? h.sit : 0; this.sfx('land'); yield 0.1; yield* gen;
  }

  /** Tidy up whatever a previous activity left half done. */
  reset() {
    for (const p of this.W.pets?.list || []) p.held = false;
    if (this.carry) { this.carry = null; this.C.hang = 0; this.C.rush = 0; this.C.y = this.C.ground = LANE; }
    const s = this.W.s, C = this.C; s.fridgeT = 0; s.pan = null; s.chop = false; s.brewing = null; s.cup = null; s.meal = null; s.tvT = 0;
    C.held = null; C.moving = false; C.headphones = false; C.p.lift = C.p.lift || 0; this.zz = 0;
  }
  setManual(id) {
    this.manual = id; this.off = {}; this.clearOverrides(); this.reset();
    if (id) this.run(this.forever(id)); else { this.block = blockAt(this.io.schedule(), this.io.now()); this.begin(this.block.act, false); }
  }
  /** Do something once because it was asked to, then drift back to the plan. */
  suggest(id, line) {
    if (this.manual && this.manual !== id) return this.setManual(id);
    this.reset(); const me = this;
    this.run((function* () { if (line) me.say(line, true); yield* me.acts[id].run.call(me, true); if (me.manual) yield* me.forever(me.manual); if (me.block.act !== 'work') me.closeUp(); const B = me.blocks[me.block.act]; while (true) yield* B.loop.call(me); })());
  }

  update(dt) {
    this.t += dt; const C = this.C;
    if (this.carry) return this.carried(Math.min(dt, 0.05));
    if (!this.manual) {
      const b = blockAt(this.io.schedule(), this.io.now());
      if (this.io.auto() && b.key !== this.block.key && !C.hop && !this.react) { this.block = b; this.off = {}; this.clearOverrides(); this.reset(); this.begin(b.act, true, false); }
    }
    if (this.react) {
      this.react.left -= dt; if (this.react.left > 0) return this.tail(dt);
      const r = this.react; this.react = null; C.anim = r.anim; C.t0 = r.t0 + (this.t - r.at); C.moving = r.moving;
      if (r.then) r.then();
    }
    for (let guard = 0; guard < 12; guard++) {
      if (typeof this.wait === 'function') { if (!this.wait(dt)) break; } else if ((this.wait -= dt) > 0) break;
      if (!this.gen) break;
      const r = this.gen.next(); if (r.done) { this.begin(this.block.act, false); break; }
      this.wait = r.value ?? 0; dt = 0;
    }
    this.tail(dt);
  }
  tail() {
    const C = this.C, asleep = this.asleep;
    if (asleep && this.t > (this.zz || 0)) { this.zz = this.t + 1.9; const h = C.head(); this.W.emit('z', h.x + 26, h.y - 6, { vx: 7, vy: -13, sway: 9, life: 3.6, size: 0.85 }); this.breath = !this.breath; if (this.breath) this.sfx('breath'); }
    if (C.anim !== this.wasAnim) { this.wasAnim = C.anim; if (C.anim === 'yawn' || C.anim === 'stretch') this.sfx(C.anim); }
    this.lights();
  }
  get asleep() { return this.C.anim === 'sleep' || this.C.anim === 'dreaming'; }

  /** Lamps follow the dark outside and where the resident is. */
  lights() {
    const L = this.W.lamps, d = this.W.sky.dark > 0.42 ? 1 : 0, home = this.C.x < BW - 13, off = this.off;
    const sleeping = this.busy === 'sleep', late = this.block?.act === 'winddown' || sleeping;
    L.fairy.on = d * (sleeping ? 0.3 : 0.95);
    L.bedside.on = d * (sleeping ? 0 : home ? 1 : 0.55);
    L.desk.on = d * (this.busy === 'desk' && !sleeping ? 1 : 0);
    L.pendant.on = d * (off.living || sleeping || (late && home) ? 0 : this.busy === 'kitchen' ? 1 : home ? 0.12 : 0.35);
    L.floor.on = d * (off.living || sleeping || (late && home) ? 0 : home ? 0.45 : 1);
    L.shelf.on = d * (off.living || sleeping || (late && home) ? 0 : home ? 0.3 : 0.9);
  }
  clearOverrides() { for (const k in LAMPS) this.W.lamps[k].override = null; }

  /* ================= small moves ================= */
  play(a) { this.C.play(a, this.t); }
  replay(a) { this.C.replay(a, this.t); }
  say(text, force) { if (Array.isArray(text)) text = pick(text); if (!force && this.t - this.lastSay < 45) return; this.lastSay = this.t; this.io.say(text); }
  maybe(list, p = 0.4) { if (chance(p)) this.say(list); }
  sfx(n) { this.io.sfx(n); }
  do(status, where) { this.status = status; if (where) this.busy = where; }

  place(id, B) {
    const C = this.C, s = SPOTS[id]; C.x = s.x; C.y = s.y; C.ground = s.y; C.sit = s.sit || (s.bed ? 1 : 0); C.face = s.face; C.at = id; C.hop = null; C.moving = false; C.capOn = false; C.sleepy = 0;
    this.W.s.blanketT = this.W.s.blanket = 0; this.W.s.laptopT = this.W.s.laptop = 0; this.W.s.deskCup = 0;
    C.anim = s.sit ? 'sit' : 'idle'; C.t0 = this.t;
    if (B && B.settle) B.settle.call(this);
  }
  *anim(name, secs) { this.replay(name); yield secs; }

  *walk(x, y = LANE, fast = 1, how = 'walk') {
    const C = this.C; if (C.at) yield* this.leave(); // never walk off still sitting down
    if (Math.abs(x - C.x) < 2 && Math.abs(y - C.y) < 2) return;
    if (C.anim === 'drink') this.play('hold');
    const x0 = C.x, y0 = C.y, dist = Math.hypot(x - x0, (y - y0) * 1.6), sgn = Math.sign(x - x0);
    if (Math.abs(x - x0) > 6) C.face = sgn * 0.62;
    C.moving = true; this.play(how); let gone = 0, v = 0, foot = 0;
    yield (dt) => {
      const top = WALK * fast * (C.sleepy ? 0.66 : 1), brake = Math.sqrt(2 * 230 * Math.max(0, dist - gone)) + 6;
      v = Math.min(v + 260 * dt, top, brake); C.speed = v; gone = Math.min(dist, gone + v * dt);
      const q = gone / dist; C.x = lerp(x0, x, q); C.y = C.ground = lerp(y0, y, Math.min(1, q * Math.max(1, dist / 70)));
      foot += v * dt; if (foot > 24) { foot = 0; this.sfx('step'); }
      return gone >= dist - 0.01;
    };
    C.moving = false; this.play(C.held === 'mug' ? 'hold' : 'idle');
  }
  *hopTo(x, y, sit) {
    const C = this.C, x0 = C.x, y0 = C.y, up = 22 + Math.max(0, y0 - y) * 0.24; let q = 0;
    if (Math.abs(x - x0) > 14) C.face = Math.sign(x - x0) * 0.5;
    C.p.sy = 0.88; yield 0.1; C.hop = { x, y, sit }; this.play(C.held ? 'hold' : 'idle');
    yield (dt) => {
      q = Math.min(1, q + dt / 0.46); C.x = lerp(x0, x, q); C.y = lerp(y0, y, q) - Math.sin(q * Math.PI) * up; C.ground = q < 0.45 ? y0 : y;
      if (q > 0.6) C.sit = sit;
      C.p.sy = 1 + Math.sin(q * Math.PI) * 0.07; return q >= 1;
    };
    C.hop = null; C.x = x; C.y = C.ground = y; C.p.sy = 0.86; C.p.sx = 1.06; this.sfx('land');
  }
  *leave() {
    const C = this.C; if (!C.at) { if (Math.abs(C.y - LANE) > 3 && C.y < LANE - 34) { C.sit = 0; yield* this.hopTo(C.x, LANE, 0); } return; }
    const s = SPOTS[C.at], id = C.at;
    if (id === 'bed') {
      this.W.s.blanketT = 0; if (this.busy === 'sleep') this.busy = 'bedroom'; C.capOn = false; this.play('groggy'); yield 0.8; this.play('sit'); yield 0.5;
    }
    C.at = null;
    if (s.sit || s.bed || LANE - s.y > 34) { C.sit = s.sit || s.bed ? 1 : 0; yield* this.hopTo(s.lane, LANE, 0); }
    C.sit = 0;
  }
  *go(id, fast) {
    const C = this.C, s = SPOTS[id]; if (C.at === id) return;
    yield* this.leave(); yield* this.walk(s.lane, LANE, fast);
    if (s.sit || s.bed || LANE - s.y > 34) yield* this.hopTo(s.x, s.y, s.sit || s.bed ? 1 : 0); else yield* this.walk(s.x, s.y, fast);
    C.face = s.face; C.at = id; this.play(s.sit ? 'sit' : s.back ? 'look' : C.held === 'mug' ? 'hold' : 'idle'); yield 0.25;
  }
  *sips(n = 2) { for (let i = 0; i < n; i++) { yield* this.anim('drink', 2.2); this.sfx('sip'); this.play(chance(0.5) ? 'aah' : 'hold'); if (!i) this.maybe(LINES.sip, 0.25); yield rand(1.2, 3); } }
  *eatMeal(bites = 6) {
    const m = this.W.s.meal; for (let i = 0; i < bites; i++) { this.play('eat'); yield 2.03; if (m) m.left = clamp(1 - (i + 1) / bites); if (i % 2 && chance(0.5)) { this.play('sit'); yield rand(1, 2.4); } }
  }

  /* ================= activities ================= */
  acts = {
    sleep: { label: 'Sleep', status: 'sleeping', *run(asked) {
      const C = this.C, st = this.W.s; this.do('off to bed', 'bedroom');
      if (C.at !== 'bed') { yield* this.go('bed'); this.play('yawn'); yield 2.3; C.capOn = true; yield 0.7; this.say(LINES.night); }
      this.do('sleeping', 'sleep'); C.capOn = true; st.blanketT = 1; C.sleepy = 1; this.play('groggy'); if (st.blanket < 0.9) yield 1.8;
      this.play('sleep'); C.sleepy = 0;
      const naps = asked === true && this.block.act !== 'sleep' && !this.manual ? 6 : 1e9;
      for (let i = 0; i < naps; i++) { yield rand(9, 20); if (chance(0.3)) { this.play('dreaming'); yield rand(4, 8); this.play('sleep'); } }
      yield* this.rise(false);
    } },
    coffee: { label: 'Make coffee', status: 'making coffee', *run(asked) {
      const st = this.W.s, C = this.C; this.do('making coffee', 'kitchen'); if (!asked) this.maybe(LINES.coffee, 0.7);
      yield* this.go('stool'); C.face = -0.8; this.play('reach'); yield 0.9; st.cup = 1; st.brewing = 0; this.sfx('click'); yield 0.4; this.sfx('brew');
      this.play('waitCup'); let q = 0; yield (dt) => { q += dt; st.brewing = clamp(q / 7.5); return q > 7.8; };
      this.play('reach'); yield 0.8; st.cup = null; st.brewing = null; C.held = 'mug'; this.play('hold'); yield 0.5; yield* this.sips(1); this.do('drinking coffee');
    } },
    drink: { label: 'Drink coffee', status: 'drinking coffee', *run() {
      if (this.C.held !== 'mug') yield* this.acts.coffee.run.call(this, true);
      this.do('drinking coffee', 'kitchen'); yield* this.go('table'); this.play('hold'); yield* this.sips(4); this.C.held = null; this.play('sit'); yield 1;
    } },
    breakfast: { label: 'Breakfast', status: 'making breakfast', *run() { yield* this.cook('eggs', 'making breakfast', true); } },
    lunch: { label: 'Lunch', status: 'making lunch', *run() { yield* this.cook('sandwich', 'making lunch'); } },
    cook: { label: 'Cook', status: 'cooking', *run() { yield* this.cook('pasta', 'cooking'); } },
    work: { label: 'Work', status: 'working', *run(asked) {
      const st = this.W.s, C = this.C; this.do('working', 'desk');
      if (C.at !== 'desk') { const cup = C.held === 'mug'; yield* this.go('desk'); if (cup) { C.held = null; st.deskCup = 1; } }
      if (!st.laptopT) { this.play('type'); st.laptopT = 1; this.sfx('click'); yield 1; if (!asked) this.maybe(LINES.work, 0.7); }
      C.headphones = this.phones ??= chance(0.4);
      for (let i = asked ? 4 : 3; i-- > 0;) {
        this.play('type'); let n = 0, left = rand(9, 22); yield (dt) => { left -= dt; n += dt; st.typed = (st.typed || 0) + dt * 7.5; if (n > 0.13) { n = rand(-0.08, 0.03); this.sfx('key'); } return left <= 0; };
        const r = Math.random();
        if (r < 0.26 && st.deskCup) { st.deskCup = 0; C.held = 'mug'; yield* this.sips(1); C.held = null; st.deskCup = chance(0.85) ? 1 : 0; }
        else if (r < 0.5) { this.play('ponder'); this.maybe(LINES.working, 0.3); yield rand(2.5, 5); }
        else if (r < 0.6) yield* this.anim('stretch', 2.7);
        else if (r < 0.66) yield* this.anim('yawn', 2.3);
        else if (r < 0.72) { st.ok = 1.6; yield 0.7; this.replay('jump'); this.sfx('happy'); this.maybe(['it works!', 'yes!!'], 0.6); yield 1.24; }
        else if (r < 0.76) { this.play('nod'); yield 7.6; this.replay('startled'); this.maybe(['i was not asleep'], 0.8); yield 1.1; }
        else if (r < 0.88) { this.play('glance'); yield rand(1.4, 2.6); }
        else { this.play('look'); yield rand(1.5, 3.5); }
      }
      C.headphones = false; if (chance(0.3)) this.phones = undefined;
    } },
    ready: { label: 'Get ready', status: 'getting ready', *run() {
      this.do('getting ready', 'bedroom'); yield* this.go('mirror'); this.C.held = 'brush'; this.play('brush'); this.sfx('brush'); yield rand(6, 9); this.C.held = null; this.sfx('spark');
      const h = this.C.head(); for (let i = 0; i < 4; i++) this.W.emit('spark', h.x + rand(-40, 40), h.y + rand(0, 40), { vy: -8, life: 1.1 });
      yield* this.anim('pose', 2.2); yield* this.anim('spin', 1.2);
    } },
    read: { label: 'Read', status: 'reading', *run() {
      const here = this.C.x < BW - 13; if (this.C.at !== 'bedSit' && this.C.at !== 'sofa' && this.C.at !== 'windowSit') {
        if (here) { this.do('picking a book', 'bedroom'); yield* this.go('shelf'); yield rand(1.6, 3); this.C.held = 'book'; this.play('read'); yield 0.6; yield* this.go(pick(['bedSit', 'windowSit'])); }
        else yield* this.go('sofa');
      }
      this.do('reading', here ? 'bedroom' : 'living'); this.C.held = 'book'; this.C.face = 0; this.play('read');
      for (let i = 0; i < 4; i++) { yield rand(5, 9); this.C.flip = 0.01; this.sfx('page'); yield (dt) => { this.C.flip += dt * 1.7; return this.C.flip >= 1; }; this.C.flip = 0; if (i === 2) this.maybe(LINES.read, 0.3); }
      this.C.held = null; this.play('sit'); yield 1;
    } },
    tv: { label: 'Watch TV', status: 'watching tv', *run() {
      this.do('watching tv', 'living'); yield* this.go('sofa'); if (!this.W.s.tvT) { this.C.held = 'remote'; this.play('hold'); yield 0.7; this.W.s.tvT = 1; this.sfx('click'); yield 0.6; this.C.held = null; }
      this.C.face = 0.55; for (let i = 0; i < 4; i++) { this.play('tv'); yield rand(8, 16); const r = Math.random(); if (r < 0.25) { this.play('laugh'); this.sfx('giggle'); yield 1.6; } else if (r < 0.4) { this.maybe(LINES.tv, 0.5); yield 1; } else if (r < 0.5) yield* this.anim('yawn', 2.3); }
    } },
    window: { label: 'Look outside', status: 'looking out the window', *run() {
      this.do('looking out the window', 'bedroom'); yield* this.go('window'); this.play('look'); yield rand(6, 10); this.maybe(this.W.sky.rain > 0.3 ? LINES.rain : LINES.window, 0.5); yield rand(6, 12); this.C.at = null; const s = SPOTS.window; yield* this.hopTo(s.lane, LANE, 0);
    } },
    bedsit: { label: 'Sit on the bed', status: 'sitting on the bed', *run() { this.do('sitting on the bed', 'bedroom'); yield* this.go('bedSit'); this.play('sit'); yield rand(8, 14); if (chance(0.4)) yield* this.anim('yawn', 2.3); if (chance(0.3)) { this.replay('jump'); yield 1.86; } this.play('sit'); yield rand(4, 8); } },
    sofa: { label: 'Sit on the sofa', status: 'on the sofa', *run() { this.do('relaxing on the sofa', 'living'); yield* this.go('sofa'); this.play('sit'); yield rand(9, 16); if (chance(0.4)) yield* this.anim('stretch', 2.7); this.play('sit'); yield rand(4, 9); } },
    snack: { label: 'Get a snack', status: 'finding a snack', *run() {
      this.do('finding a snack', 'kitchen'); yield* this.go('fridge'); this.play('reach'); yield 0.5; this.W.s.fridgeT = 1; this.sfx('fridge'); yield 1; this.play('think'); this.C.face = -0.85; yield rand(2, 3.5); this.play('reach'); yield 0.8; this.C.held = 'cookie'; this.W.s.fridgeT = 0; yield 0.6;
      this.do('having a snack', 'living'); yield* this.go('sofaL'); this.play('eat'); this.sfx('crunch'); yield 4.2; this.sfx('crunch'); yield 2; this.C.held = null; this.play('aah'); yield 1.6;
    } },
    clean: { label: 'Clean up', status: 'cleaning up', *run() {
      const here = this.C.x < BW - 13; this.do('cleaning up', here ? 'bedroom' : 'living'); yield* this.leave(); yield* this.walk(here ? 560 : KX + 600);
      this.C.held = 'broom'; for (const x of here ? [520, 660, 860] : [KX + 560, KX + 690, KX + 430]) { yield* this.walk(x, LANE, 0.8); this.C.face = 0.3; this.play('sweep'); for (let i = 0; i < 5; i++) { yield 0.6; this.sfx('sweep'); this.W.emit('puff', this.C.x + rand(-30, 30), LANE - 2, { vy: -7, vx: rand(-12, 12), life: 1 }); } }
      this.C.held = null; this.maybe(LINES.tidy, 0.5); yield* this.anim('pose', 1.8);
    } },
    wash: { label: 'Wash up', status: 'washing up', *run() { this.do('washing up', 'kitchen'); yield* this.go('sink'); this.play('wash'); this.sfx('water'); for (let i = 0; i < 9; i++) { yield 0.6; this.W.emit('drop', KX + 405 + rand(-16, 16), 312, { vy: -26, vx: rand(-14, 14), g: 130, life: 0.5 }); } this.play('idle'); yield 0.4; } },
    plants: { label: 'Water the plants', status: 'watering the plants', *run() {
      const here = this.C.x < BW - 13, x = here ? 96 : KX + 1010; this.do('watering the plants', here ? 'bedroom' : 'living'); yield* this.leave(); this.C.held = 'can'; yield* this.walk(x, 436); const dir = here ? -1 : 1; this.C.face = 0.6 * dir; this.play('water'); this.C.p.turn = 0.4 * dir; this.sfx('water');
      for (let i = 0; i < 14; i++) { this.W.emit('drop', x + dir * 66, 392, { vy: 6, vx: dir * 16, g: 150, life: 0.45 }); yield 0.22; } this.maybe(LINES.plants, 0.6); yield 1; this.C.held = null; this.play('idle');
    } },
    dance: { label: 'Dance', status: 'dancing', *run() { this.do('dancing'); yield* this.leave(); yield* this.walk(this.C.x < BW - 13 ? 740 : KX + 590); this.play('dance'); for (let i = 0; i < 12; i++) { const h = this.C.head(); if (i % 2) this.W.emit('note', h.x + rand(-50, 50), h.y, { vy: -20, sway: 20, life: 1.8 }); yield 0.75; } yield* this.anim('pose', 1.3); } },
    stretch: { label: 'Stretch', status: 'stretching', *run() { this.do('stretching'); yield* this.leave(); yield* this.anim('stretch', 2.8); this.play('idle'); yield 0.6; yield* this.anim('stretch', 2.8); this.play('idle'); yield 1.4; } },
    cuddle: { label: 'Cuddle a pet', status: 'cuddling a pet', *run() {
      const C = this.C, pets = this.W.pets, p = pets?.near(C); if (!p) return yield* this.acts.nothing.run.call(this);
      const name = p.k.label.toLowerCase(); this.do(`cuddling a ${name}`); p.held = true; if (p.tx !== null) pets.rest(p, 'sit', 20); yield* this.leave();
      const side = p.x < 220 || (p.x > KX && p.x < KX + 160) ? 1 : p.x > KX + 900 || (p.x < BW && p.x > 960) ? -1 : Math.sign(C.x - p.x) || 1; yield* this.walk(clamp(p.x + side * 78, 80, 2140), LANE); C.face = -side * 0.6; p.dir = side;
      this.play('reach'); if (chance(0.6)) this.say([`good ${name}`, 'who is a good one', 'so fluffy', 'hello you'], this.t - this.lastSay > 15);
      for (let i = 0; i < 3; i++) { pets.love(p, i === 0); this.play(i % 2 ? 'petted' : 'laugh'); yield rand(1.4, 2.2); } p.held = false; this.play('idle'); yield 1;
    } },
    nothing: { label: 'Do nothing', status: 'doing absolutely nothing', *run() { this.do('doing absolutely nothing'); yield* this.leave(); this.C.face = 0; this.play('idle'); yield rand(6, 10); this.C.face = pick([-0.5, 0, 0.5]); this.maybe(LINES.nothing, 0.35); yield rand(4, 9); } },
    wander: { label: 'Wander about', status: 'wandering about', *run() { this.do('wandering about'); yield* this.leave(); const h = this.C.x < BW - 13; for (let i = 0; i < 2; i++) { yield* this.walk(h ? rand(420, 1000) : KX + rand(140, 940), LANE, 0.8); this.C.face = 0; yield rand(1.5, 4); } } },
    odd: { label: 'Surprise me', status: 'up to something', *run() {
      this.do('up to something'); const k = pick(['plane', 'sneeze', 'spin', 'sneak', 'photo']);
      if (k === 'sneeze') { yield* this.leave(); this.replay('sneeze'); yield 1.1; this.sfx('sneeze'); yield 1.1; this.maybe(['excuse me'], 0.7); }
      else if (k === 'spin') { yield* this.leave(); yield* this.anim('spin', 2.6); yield* this.anim('dizzy', 2.4); }
      else if (k === 'sneak') { yield* this.leave(); const d = this.C.x < BW ? (this.C.x > 640 ? -1 : 1) : (this.C.x > KX + 560 ? -1 : 1); yield* this.walk(this.C.x + d * 220, LANE, 0.5, 'tiptoe'); yield* this.anim('startled', 0.9); this.maybe(['nobody saw that'], 0.7); }
      else if (k === 'plane') { yield* this.leave(); this.C.face = 0.7; this.C.held = 'plane'; this.replay('throw'); yield 0.72; this.C.held = null; this.W.emit('plane', this.C.x + 50, this.C.y - 80, { vx: 120, vy: -30, g: 11, life: 4.6 }); this.sfx('whoosh'); yield 2; yield* this.anim('jump', 1.24); }
      else { yield* this.leave(); this.C.face = 0; yield* this.anim('pose', 1.4); const h = this.C.head(); this.W.emit('spark', h.x + 30, h.y + 10, { size: 2.4, life: 0.5, vy: 0 }); this.sfx('click'); yield* this.anim('wave', 1.4); }
      this.play('idle'); yield 1;
    } },
  };

  *cook(food, status, withCoffee) {
    const st = this.W.s, C = this.C; this.do(status, 'kitchen'); this.maybe(food === 'pasta' ? LINES.dinner : LINES.lunch, 0.5);
    yield* this.go('fridge'); this.play('reach'); yield 0.5; st.fridgeT = 1; this.sfx('fridge'); yield 1.6; this.play('think'); C.face = -0.85; yield 1.6; this.play('reach'); yield 0.7; st.fridgeT = 0; yield 0.4;
    yield* this.go('stool'); st.chop = true; this.play('chop'); for (let i = 0; i < 9; i++) { yield 0.5; this.sfx('chop'); } st.chop = false;
    if (food !== 'sandwich') { C.face = 0.75; C.held = 'spatula'; st.pan = food; this.play('cook'); this.sfx('sizzle'); yield rand(8, 13); this.sfx('sizzle'); yield rand(4, 7); st.pan = null; C.held = null; }
    this.replay('jump'); this.sfx('happy'); yield 0.62; this.do(withCoffee ? 'having breakfast' : food === 'pasta' ? 'having dinner' : 'having lunch');
    yield* this.go('table'); st.meal = { food, left: 1, cup: withCoffee || chance(0.5) }; this.sfx('plate'); this.play('sit'); yield 0.9; C.held = 'fork'; yield* this.eatMeal(7); C.held = null; this.play('aah'); yield 2.2;
    st.meal = null; if (chance(0.75)) yield* this.acts.wash.run.call(this);
  }
  /** Out of bed, properly: groggy, rub eyes, stretch. */
  *rise(slow = true) {
    const C = this.C; this.do('waking up', 'bedroom'); C.sleepy = 1; this.play('groggy'); yield slow ? 3 : 1; this.W.s.blanketT = 0; yield 0.8; C.capOn = false; this.play('rub'); yield slow ? 2.4 : 1.2;
    if (slow) this.say(LINES.wake); this.replay('stretch'); yield 2.8; C.at = 'bed'; yield* this.leave(); if (slow) { yield* this.anim('yawn', 2.3); yield* this.anim('stretch', 2.8); } C.sleepy = 0;
  }
  *choose(menu) {
    if (this.last !== 'cuddle' && this.C.held !== 'mug' && this.W.pets?.near(this.C) && chance(0.2)) { this.last = 'cuddle'; return yield* this.acts.cuddle.run.call(this); }
    const list = Object.entries(menu).filter(([k]) => k !== this.last); let r = Math.random() * list.reduce((a, [, w]) => a + w, 0);
    const [id] = list.find(([, w]) => (r -= w) <= 0) || list[0]; this.last = id; yield* this.acts[id].run.call(this);
    if (id !== 'coffee' && this.C.held === 'mug') this.C.held = null;
    if (id === 'coffee') yield* this.finishCup();
  }
  *finishCup() { const s = this.block.act === 'work' ? null : pick(['table', 'sofa']); if (!s) return; yield* this.go(s); this.play('hold'); yield* this.sips(3); this.C.held = null; this.play('sit'); yield 1; }

  /* ================= the day, block by block ================= */
  blocks = {
    sleep: { at: 'bed', settle() { this.W.s.blanketT = this.W.s.blanket = 1; this.C.capOn = true; this.C.cap = 1; this.C.anim = 'sleep'; this.busy = 'sleep'; this.status = 'sleeping'; }, *intro() { this.C.sleepy = 1; this.maybe(LINES.tired, 0.6); }, *loop() { yield* this.acts.sleep.run.call(this); } },
    wake: { from: 'bed', at: 'rug',
      *intro() { if (this.C.at === 'bed') yield* this.rise(true); yield* this.walk(640, LANE, 0.7); yield* this.acts.window.run.call(this); },
      *loop() { yield* this.choose({ stretch: 2, window: 2, wander: 3, bedsit: 1.5, nothing: 1, plants: 1 }); } },
    coffee: { at: 'table',
      *intro() { yield* this.acts.coffee.run.call(this); yield* this.go('table'); yield* this.sips(3); this.C.held = null; yield* this.acts.breakfast.run.call(this); },
      *loop() { yield* this.choose({ drink: 3, breakfast: 1.6, sofa: 1.4, nothing: 1, plants: 0.8, wander: 0.8, odd: 0.4 }); } },
    ready: { at: 'mirror', *intro() { yield* this.acts.ready.run.call(this); }, *loop() { yield* this.choose({ ready: 2, bedsit: 1, wander: 1.4, stretch: 1, window: 1, read: 0.8, odd: 0.4 }); } },
    work: { at: 'desk', settle() { this.W.s.laptopT = this.W.s.laptop = 1; this.W.s.typed ??= rand(300, 500) | 0; this.W.s.deskCup = chance(0.7) ? 1 : 0; this.busy = 'desk'; this.status = 'working'; this.C.anim = 'type'; },
      *intro() { if (!this.W.s.deskCup && chance(0.6)) yield* this.acts.coffee.run.call(this); },
      *loop() {
        for (let i = 0; i < 3 + rand(3); i++) yield* this.acts.work.run.call(this);
        const r = Math.random(); if (r < 0.35) { this.do('taking a break', 'bedroom'); yield* this.leave(); yield* this.anim('stretch', 2.8); yield* this.choose({ window: 2, nothing: 1.4, wander: 1, bedsit: 1, dance: 0.4, odd: 0.6, plants: 0.6 }); }
        else if (r < 0.6 && !this.W.s.deskCup) yield* this.acts.coffee.run.call(this);
        else if (r < 0.68) yield* this.acts.snack.run.call(this);
      } },
    lunch: { at: 'table', *intro() { this.closeUp(); yield* this.acts.lunch.run.call(this); }, *loop() { yield* this.choose({ sofa: 2, drink: 1.5, tv: 1, nothing: 1, plants: 1, wander: 1, clean: 0.7, snack: 0.8 }); } },
    finish: { at: 'sofa', from: 'desk',
      *intro() { if (this.C.at === 'desk') { this.play('type'); yield 0.6; this.W.s.laptopT = 0; this.sfx('click'); yield 0.9; } this.closeUp(); this.say(LINES.done, true); yield* this.leave(); yield* this.anim('stretch', 2.8); yield* this.acts.sofa.run.call(this); },
      *loop() { yield* this.choose({ sofa: 2, clean: 1.2, plants: 1, dance: 0.8, nothing: 1.2, tv: 1, wander: 1, snack: 0.8, odd: 0.7, window: 0.7 }); } },
    dinner: { at: 'table', *intro() { yield* this.acts.cook.run.call(this); }, *loop() { yield* this.choose({ sofa: 2, wash: 1, clean: 1, nothing: 1, tv: 1, wander: 0.8, dance: 0.5 }); } },
    relax: { at: 'sofa', settle() { this.W.s.tvT = this.W.s.tv = 1; this.status = 'watching tv'; this.busy = 'living'; this.C.anim = 'tv'; }, *loop() { yield* this.choose({ tv: 6, read: 3.4, snack: 1.2, sofa: 1.2, nothing: 0.8, plants: 0.5, dance: 0.4, odd: 0.5, window: 0.5 }); this.W.s.tvT = this.last === 'tv' && chance(0.4) ? 1 : 0; } },
    free: { at: 'rug', *loop() { yield* this.choose({ read: 2, bedsit: 1.4, window: 1.4, coffee: 0.8, nothing: 1.2, tv: 1.6, wander: 1, dance: 0.6, clean: 0.6, plants: 0.7, odd: 0.8, snack: 0.8, sofa: 1.2, work: 0.7 }); this.closeUp(); this.W.s.tvT = 0; } },
    winddown: { at: 'bedSit', settle() { this.C.sleepy = 1; this.off.living = true; this.busy = 'bedroom'; this.status = 'getting sleepy'; },
      *intro() {
        this.do('turning off the lights', 'living'); this.C.sleepy = 1; this.W.s.tvT = 0; this.say(LINES.tired);
        yield* this.leave(); yield* this.walk(KX + 620); this.C.face = 0.6; this.play('reach'); this.C.face = 0.6; yield 0.7; this.off.living = true; this.sfx('click'); yield 1.1;
        this.do('getting ready for bed', 'bedroom'); yield* this.go('mirror'); this.C.held = 'brush'; this.play('brush'); this.sfx('brush'); yield 7; this.C.held = null;
      },
      *loop() { this.C.sleepy = 1; this.off.living = true; this.do('getting sleepy', 'bedroom'); yield* this.choose({ read: 3, bedsit: 2.6, window: 1.3 }); yield* this.anim('yawn', 2.3); } },
  };
  closeUp() { this.W.s.laptopT = 0; this.W.s.deskCup = 0; }

  /* ================= being poked ================= */
  overlay(anim, secs, then) {
    const C = this.C; if (C.hop) return false;
    if (!this.react) this.react = { anim: C.anim, t0: C.t0, moving: C.moving, at: this.t }; Object.assign(this.react, { left: secs, then });
    C.moving = false; this.replay(anim); return true;
  }
  /** Lifted by a finger, which holds him by the top of his head. He hangs from it and swings. */
  grab(x, y) {
    const C = this.C, slept = this.asleep || C.at === 'bed'; if (this.carry) { Object.assign(this.carry, { free: false, x, y }); return; }
    const h = C.head(); this.react = null; this.gen = null; this.wait = 0; this.reset(); C.hop = null; C.at = null; C.sit = 0; C.capOn = false; C.sleepy = 0; this.W.s.blanketT = 0;
    if (this.busy === 'sleep' || this.busy === 'desk') this.busy = 'bedroom'; this.status = 'up in the air';
    this.carry = { x, y, px: h.x, py: h.y, vx: 0, vy: 0, spin: 0, shaken: 0, calm: 0, free: false }; C.hang = 0.0001; C.ground = LANE; C.face = 0; this.replay('held');
    this.sfx(slept ? 'mumble' : 'eep'); this.say(slept ? LINES.lifted2 : LINES.lifted, true);
  }
  drag(x, y) { if (this.carry && !this.carry.free) { this.carry.x = x; this.carry.y = y; } }
  drop() { const c = this.carry; if (c) { c.free = true; c.vx = clamp(c.vx, -650, 650); c.vy = clamp(c.vy, -520, 520); } }
  carried(dt) {
    const c = this.carry, C = this.C, ox = c.px, oy = c.py, L = 82;
    if (c.free) { c.vy += 1500 * dt; c.px += c.vx * dt; c.py += c.vy * dt; c.vx *= Math.exp(-0.7 * dt); } else {
      const a = 1 - Math.exp(-20 * dt), v = 1 - Math.exp(-12 * dt); c.px += (c.x - c.px) * a; c.py += (c.y - c.py) * a; c.vx += ((c.px - ox) / dt - c.vx) * v; c.vy += ((c.py - oy) / dt - c.vy) * v;
    }
    if (c.px < 52 || c.px > 2168) { c.px = clamp(c.px, 52, 2168); if (c.free) { c.vx *= -0.5; this.sfx('tap'); } } c.py = Math.max(20, c.py);
    // a loose pendulum: fast moves fling him out behind the finger, then he sways back
    const lean = c.free ? 0 : clamp(c.vx / 620, -1.05, 1.05); c.spin += ((lean - C.hang) * (c.free ? 150 : 74) - c.spin * (c.free ? 16 : 3.4)) * dt; C.hang = clamp(C.hang + c.spin * dt, -1.2, 1.2) || 0.0001;
    const speed = Math.hypot(c.vx, c.vy), r = clamp((speed - 90) / 850 + Math.abs(c.spin) * 0.03); C.rush += (r - C.rush) * (1 - Math.exp(-(r > C.rush ? 12 : 2.6) * dt)); C.face = clamp(c.vx / 500, -0.5, 0.5);
    c.shaken = clamp(c.shaken + (C.rush > 0.55 ? dt * 0.55 : -dt * 0.16)); c.calm = C.rush < 0.25 ? c.calm + dt : 0;
    if (!c.free) {
      if (C.rush > 0.6 && this.t > (c.yell || 0)) { c.yell = this.t + 2.6; this.sfx(chance(0.5) ? 'whoosh' : 'eep'); this.say(LINES.fast, true); }
      if (c.calm > 2.2 && this.t > (c.hum || 0)) { c.hum = this.t + rand(5, 8); this.sfx('giggle'); this.say(LINES.gentle, true); this.W.emit('heart', c.px + rand(-24, 24), c.py + 6, { vy: -22, sway: 14, life: 1.6, size: 0.8 }); }
    }
    let y = c.py + Math.cos(C.hang) * L; if (y > LANE) { // feet on the floor
      if (!c.free) { c.py += LANE - y; y = LANE; } else if (c.vy > 420 && !c.bounced) { c.bounced = true; this.sfx('land'); C.p.sy = 0.72; C.p.sx = 1.16; c.vy *= -0.32; c.vx *= 0.5; c.py += LANE - y; y = LANE; } else return this.landed(c);
    }
    C.x = c.px - Math.sin(C.hang) * L; C.y = y;
  }
  landed(c) {
    const C = this.C, me = this, dazed = c.shaken > 0.5; this.carry = null; C.x = clamp(c.px, 52, 2168); C.y = C.ground = LANE; C.hang = 0; C.rush = 0; C.p.sy = 0.76; C.p.sx = 1.14; C.p.walk = 0; this.sfx('land');
    this.run((function* () {
      me.play(dazed ? 'dizzy' : 'laugh'); me.sfx(dazed ? 'dizzy' : 'giggle'); me.say(dazed ? LINES.shaken : LINES.dropped, true); yield dazed ? 2.6 : 1.3; me.play('idle'); yield 0.5;
      if (me.manual) yield* me.forever(me.manual); me.begin(me.block.act, true); yield 0;
    })());
  }
  tapResident() {
    const C = this.C, h = C.head(); this.taps = this.taps.filter((x) => this.t - x < 6); this.taps.push(this.t);
    const base = this.react ? this.react.anim : C.anim;
    if (base === 'sleep' || base === 'dreaming') { this.overlay('groggy', 2.6); this.say(LINES.asleep, this.t - this.lastSay > 6); this.sfx('mumble'); return; }
    if (this.taps.length >= 6) { this.taps = []; this.overlay('dizzy', 2.6); this.say('ok ok ok', true); this.sfx('dizzy'); return; }
    const a = pick(['petted', 'petted', 'jump', 'wave', 'laugh', 'startled']);
    if (!this.overlay(a, { petted: 2, jump: 1.24, wave: 1.6, laugh: 1.3, startled: 0.9 }[a])) return;
    this.sfx({ startled: 'eep', laugh: 'giggle' }[a] || 'happy');
    if (a === 'petted') for (let i = 0; i < 4; i++) this.W.emit('heart', h.x + rand(-34, 34), h.y + rand(-4, 12), { vy: -24 - rand(12), sway: 16, life: 1.7, size: rand(0.7, 1.2) });
    if (a === 'startled') this.W.emit('!', h.x + 6, h.y - 8, { vy: -8, life: 0.9 });
    if (chance(0.45)) this.say(OUTFITS[this.W.look?.outfit]?.lines || LINES.tap, this.t - this.lastSay > 5);
  }
  tapThing(z, x, y) {
    this.sfx('tap'); for (let i = 0; i < 3; i++) this.W.emit('spark', x + rand(-14, 14), y + rand(-12, 6), { vy: -14, life: 0.8, size: rand(0.5, 0.9) });
    if (z.lamp) { const L = this.W.lamps[z.lamp], on = (L.override ?? L.on) > 0.3; L.override = on ? 0 : 1; this.sfx('click'); if (z.lamp === 'fairy' && !this.asleep) this.glance(x); return; }
    if (z.act) {
      if (this.asleep && z.act !== 'sleep') { // asleep: once is a nudge, twice means it
        if (this.t - this.nudge > 9) { this.nudge = this.t; this.overlay('groggy', 2.2); this.say(pick(['zz... tomorrow', 'mm. later', 'sleeping...']), true); return; }
      }
      if (z.act === 'tv' && this.W.s.tvT && this.C.at === 'sofa') { this.W.s.tvT = 0; return this.suggest('sofa', 'ok, screen off'); }
      if (this.C.hop) return; return this.suggest(z.act, z.line && pick(z.line));
    }
    if (this.asleep) return;
    this.glance(x); if (z.say) this.say(typeof z.say === 'function' ? z.say(this.io.now()) : z.say, this.t - this.lastSay > 4);
  }
  /** Thunder, near 0..1. A big one makes it jump, unless it is asleep or already up to something. */
  thunder(near) { if (near < 0.72 || this.asleep || this.C.moving || this.C.hop || this.C.anim === 'type' && chance(0.4)) return; if (this.overlay('startled', 0.9)) { this.sfx('eep'); this.say(LINES.storm, this.t - this.lastSay > 12); } }
  /** The first drops of a shower. */
  rained() { if (!this.asleep && !this.C.moving) this.say(LINES.drizzle, this.t - this.lastSay > 12); }
  glance(x) { const C = this.C; if (!C.moving && !C.sit) { C.face = clamp((x - C.x) / 160, -0.7, 0.7); } }
}

/** Everything you can touch, checked in order. x, y, w, h in room units. */
const K = KX;
export const ZONES = [
  ...Object.entries(LAMPS).map(([lamp, l]) => ({ lamp, r: l.hit })),
  { r: [172, 260, 120, 80], act: 'work', line: ['back to work', 'ok, ok, working', 'just one more thing...'] },
  { r: [407, 238, 38, 26], radio: true },
  { r: [122, 290, 272, 142], act: 'work', line: ['back to work'] },
  { r: [184, 188, 112, 74], say: ['so many ideas', 'todo: update todo list', 'one of these is a doodle'] },
  { r: [60, 184, 104, 68], say: ['i like that one', 'art'] },
  { r: [0, 250, 88, 150], act: 'plants' },
  { r: [393, 172, 100, 222], act: 'read', line: ['ooh, a book', 'where was i'] },
  { r: [496, 40, 230, 246], act: 'window' }, { r: [506, 300, 210, 96], act: 'window' },
  { r: [1026, 300, 60, 96], say: ['my little lamp', 'secret snack drawer'] },
  { r: [736, 262, 284, 134], act: 'sleep', line: ['a little nap', 'cozy time'] },
  { r: [752, 108, 196, 50], say: ['good memories', 'that was a nice day'] },
  { r: [776, 164, 160, 44], say: ['careful with the camera', 'a jar of stars'] },
  { r: [962, 112, 112, 110], say: ['the moon one is my favourite', 'art'] },
  { r: [580, 408, 384, 60], act: 'dance', line: ['dance floor!'] },
  { r: [K + 148, 250, 58, 68], act: 'drink', line: ['need coffee', 'yes. coffee'] },
  { r: [K + 28, 172, 90, 226], act: 'snack', line: ['just looking', 'snack?'] },
  { r: [K + 280, 296, 88, 96], act: 'cook', line: ['chef mode', 'what shall i cook'] },
  { r: [K + 376, 276, 62, 48], act: 'wash' },
  { r: [K + 116, 176, 326, 74], say: ['i know where every mug is', 'tidy, sort of'] },
  { r: [K + 118, 326, 324, 70], act: 'clean' },
  { r: [K + 450, 86, 190, 188], say: ['pretty out there', 'hello, city'] },
  { r: [K + 462, 296, 188, 112], act: 'drink' },
  { r: [K + 700, 420, 200, 56], act: 'snack', line: ['oranges!'] },
  { r: [K + 950, 236, 114, 102], act: 'tv', line: ['ooh, tv'] },
  { r: [K + 1034, 270, 70, 172], act: 'plants' },
  { r: [K + 680, 284, 226, 118], act: 'sofa', line: ['comfy'] },
  { r: [K + 880, 126, 50, 50], say: (d) => ['it is ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 'tick tock'][Math.random() < 0.7 ? 0 : 1] },
  { r: [K + 696, 104, 156, 116], say: ['i painted that one', 'art'] },
  { r: [K + 944, 146, 132, 44], say: ['read all of these. mostly'] },
];
export const hit = (x, y) => ZONES.find(({ r }) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]);
