// The owner's side of the apartment: a hidden, locked control panel. The normal drawers never mention it.
// Way in: press and hold the big clock for three seconds, or type the word "owner" on a keyboard.
import { el } from './ui.js';
import { MOODS, TERMS, THINGS, LIGHTS, cleanName, validPin } from './owner-state.js';
import { Visitors, CAST, drawThing, thingAt, IMPACT } from './visitors.js';
import { DEFAULTS } from './store.js';
import { blockAt, BLOCK_NAMES, DEFAULT_SCHEDULE } from './schedule.js';
import { WALLS, RUGS, BLANKETS, BW, W } from './layout.js';
import { clamp, pick, rand, oval, rr, css } from './util.js';

const $ = (id) => document.getElementById(id), HOLD = 3000, IDLE_LOCK = 300000;
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  crown: I('<path d="M4 18h16l1.2-10-5 3.6L12 5l-4.2 6.6-5-3.6z"/>'), close: I('<path d="M6 6l12 12M18 6L6 18"/>'), reset: I('<path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4"/>'), lock: I('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  pet: I('<rect x="4" y="6" width="16" height="11" rx="3"/><path d="M9 10v2M15 10v2M7 17v2M17 17v2"/>'), world: I('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>'), room: I('<path d="M4 20V10l8-6 8 6v10zM10 20v-6h4v6"/>'), hammer: I('<path d="M13 6l5 5M11 8l5-5 5 5-5 5zM13.5 10.5L4 20"/>'), star: I('<path d="M12 4l2.4 5 5.6.8-4 3.9.9 5.5L12 16.6l-4.9 2.6.9-5.5-4-3.9 5.6-.8z"/>'), gear: I('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
};
const TABS = [['pet', 'Character'], ['world', 'World'], ['room', 'Rooms'], ['hammer', 'Visitors'], ['star', 'Powers'], ['gear', 'Owner']];
const NUDGES = { happy: ['today is good', 'hehe'], excited: ['ooh ooh ooh', 'wheee'], sleepy: ['so... tired...', 'mm?'], grumpy: ['hmph', 'not now', 'no.'], gloomy: ['sigh', 'it is fine. probably'] };
const left = (ms) => (ms > 5400000 ? Math.round(ms / 3600000) + ' hours' : ms > 90000 ? Math.round(ms / 60000) + ' minutes' : Math.max(1, Math.ceil(ms / 1000)) + ' seconds');

export class Owner {
  constructor(app) {
    Object.assign(this, app); this.unlocked = false; this.tab = 'pet'; this.hold = false; this.term = TERMS[0][0]; this.placing = null; this.armed = false; this.partyFor = 0; this.hops = {}; this.T = 0; this.moodIn = 12;
    this.guests = new Visitors({ state: this.power, emit: (...a) => this.world.emit(...a), sfx: (n) => this.sound.play(n), asleep: () => this.abed(), onBan: (h) => this.struck(h) });
    this.world.hooks = { behind: (t, C) => this.things(t, (o) => o.y <= C.ground), before: (t, C) => { if (this.power.d.frozen) this.ice(C); this.things(t, (o) => o.y > C.ground); this.guests.draw(this.world, t); }, over: (t) => { this.party(t); this.guests.labels(this.world.c); this.guests.drawHammer(this.world.c, this.world); } };
    this.build(); let typed = '';
    addEventListener('keydown', (e) => {
      if (this.isOpen) { if (e.key === 'Escape') { e.stopImmediatePropagation(); this.close(); } else if (this.pad && /^\d$/.test(e.key)) this.pad.press(e.key); else if (this.pad && e.key === 'Backspace') this.pad.press('back'); else if (e.key === 'Tab') this.keepIn(e); return; }
      if (e.key === 'Escape' && (this.placing || this.armed)) return this.stopAiming();
      if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return; typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'owner') { typed = ''; this.open(); }
    }, true);
  }
  get isOpen() { return document.documentElement.classList.contains('owner-open'); }
  get lively() { return !!this.guests.hammer || this.partyFor > 0 || this.guests.list.some((g) => g.mode !== 'stay') || Object.keys(this.hops).length > 0; }
  block() { return blockAt(this.S.schedule, this.now()); }

  /* ---------- the way in ---------- */
  press(e) {
    clearTimeout(this.timer); clearTimeout(this.hint); this.fired = false; const r = $('clock').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    this.hint = setTimeout(() => { $('ownerHold').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; $('ownerHold').classList.add('on'); }, 1000);
    this.timer = setTimeout(() => { this.fired = true; $('ownerHold').classList.remove('on'); this.sound.play('spark'); this.open(); }, HOLD);
  }
  /** Finger up or moved. True if that press opened the panel, so it must not also count as a tap. */
  release() { clearTimeout(this.timer); clearTimeout(this.hint); $('ownerHold').classList.remove('on'); const f = this.fired; this.fired = false; return !!f; }

  /* ---------- opening and closing ---------- */
  build() {
    document.body.append(
      el('div', { id: 'ownerHold', innerHTML: '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26"/></svg>' }),
      el('div', { id: 'ownerTag', hidden: true }), el('div', { id: 'herald', role: 'status' }), el('div', { id: 'banNote', role: 'status' }), el('div', { id: 'aim', hidden: true }),
      el('div', { id: 'ownerScrim', onclick: () => this.close() }), el('section', { id: 'owner', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Owner controls', inert: true }),
    ); this.tag();
  }
  open() {
    this.ui.close(); this.stopAiming(); if (this.unlocked && performance.now() - this.used > IDLE_LOCK) this.unlocked = false; this.before = document.activeElement;
    document.documentElement.classList.add('owner-open'); $('owner').inert = false; this.draw(); $('owner').querySelector('button, input')?.focus({ preventScroll: true });
  }
  close() { if (!this.isOpen) return; document.documentElement.classList.remove('owner-open'); $('owner').inert = true; this.pad = null; this.used = performance.now(); document.activeElement?.blur(); this.tag(); }
  lock() { this.unlocked = false; this.close(); this.ui.toast('Owner controls locked'); }
  keepIn(e) { const f = [...$('owner').querySelectorAll('button:not([disabled]), input, select')]; if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  tag() { const d = this.power.d, t = $('ownerTag'); t.hidden = !(this.power.claimed && d.tag); t.innerHTML = ICON.crown + '<i>OWNER</i>'; t.append(el('b', { textContent: d.name })); }

  /* ---------- PIN ---------- */
  drawGate() {
    const make = !this.power.claimed, box = $('owner'); let first = null, pin = ''; box.className = 'gate';
    const dots = el('div', { className: 'dots', role: 'img' }), title = el('h1', { textContent: make ? 'Become the owner' : 'Owner only' }), note = el('p', { className: 'note', role: 'status' });
    const say = (t, bad) => { note.textContent = t; if (bad) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); this.sound.play('mumble'); } };
    const show = () => { dots.replaceChildren(...Array.from({ length: Math.max(4, pin.length) }, (_, i) => el('i', { className: i < pin.length ? 'on' : '' }))); dots.setAttribute('aria-label', pin.length + ' digits entered'); go.disabled = !validPin(pin); };
    const submit = () => {
      if (!validPin(pin)) return; const p = pin; pin = ''; show();
      if (make) { if (!first) { first = p; say('Type it once more to be sure.'); go.textContent = 'Confirm'; return; } if (p !== first) { first = null; go.textContent = 'Next'; return say("Those didn't match. Choose a PIN again.", true); } this.power.setPin(p); return this.enter(true); }
      const r = this.power.tryPin(p); if (r === 'ok') return this.enter(); say(r === 'wrong' ? 'Wrong PIN.' : `Too many tries. Wait ${r} seconds.`, true);
    };
    const go = el('button', { className: 'gold', textContent: make ? 'Next' : 'Unlock', onclick: submit }); this.pad = { press: (k) => { if (k === 'back') pin = pin.slice(0, -1); else if (pin.length < 8) pin += k; this.sound.play('tap'); show(); } };
    const keys = el('div', { className: 'keys' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => el('button', { textContent: n, onclick: () => this.pad.press(String(n)) })), el('button', { className: 'soft', textContent: 'Cancel', onclick: () => this.close() }), el('button', { textContent: '0', onclick: () => this.pad.press('0') }), el('button', { className: 'soft', textContent: 'Delete', onclick: () => this.pad.press('back') }));
    say(make ? 'Choose a PIN of 4 to 8 digits. Write it down: nobody can send you a new one.' : 'Enter your PIN.'); show(); box.replaceChildren(el('div', { className: 'who' }, el('span', { className: 'badge', innerHTML: ICON.crown + 'OWNER' }), title, note, dots, go), keys);
  }
  enter(fresh) { this.unlocked = true; this.pad = null; this.sound.play('fanfare'); if (fresh) this.tab = 'gear'; this.tag(); this.draw(); }

  /* ---------- the panel ---------- */
  draw() {
    if (!this.isOpen) return; this.used = performance.now(); if (!this.unlocked) return this.drawGate();
    const box = $('owner'), d = this.power.d, old = box.querySelector('.body'), y = old?.dataset.tab === this.tab ? old.scrollTop : 0, on = this.power.active(); box.className = 'main';
    const btn = (icon, label, fn, cls = '') => el('button', { className: cls, innerHTML: ICON[icon], 'aria-label': label, title: label, onclick: fn });
    const body = el('div', { className: 'body' }, ...this[this.tab + 'Tab']()); body.dataset.tab = this.tab;
    box.replaceChildren(
      el('header', {}, el('span', { className: 'badge', innerHTML: ICON.crown + 'OWNER' }), el('div', { className: 'name' }, el('b', { textContent: d.name }), el('small', { textContent: on.length ? on.join(' · ') : 'Everything is running normally' })),
        el('button', { className: 'reset', innerHTML: ICON.reset + '<span>RESET TO NORMAL</span>', disabled: !on.length && !this.partyFor, onclick: () => this.normal() }), btn('lock', 'Lock', () => this.lock()), btn('close', 'Close', () => this.close())),
      el('nav', {}, ...TABS.map(([id, label]) => el('button', { 'aria-pressed': this.tab === id, innerHTML: ICON[id] + `<span>${label}</span>`, onclick: () => { this.tab = id; this.draw(); } }))), body); body.scrollTop = y;
  }
  h(t, note) { return [el('h2', { textContent: t }), note ? el('p', { textContent: note }) : null].filter(Boolean); }
  chips(...list) { return el('div', { className: 'chips' }, ...list.map(([text, fn, on, cls]) => el('button', { textContent: text, className: cls || '', ...(on === undefined ? {} : { 'aria-pressed': !!on }), onclick: () => { this.sound.play('click'); fn(); this.draw(); } }))); }
  toggle(label, note, on, fn) { return el('label', { className: 'row' }, el('span', {}, label, note ? el('small', { textContent: note }) : null), el('input', { type: 'checkbox', className: 'sw', role: 'switch', checked: on, onchange: (e) => { fn(e.target.checked); this.draw(); } })); }

  petTab() {
    const d = this.power.d, b = this.block(), n = this.S.name, next = BLOCK_NAMES[b.next.a].toLowerCase() + ' at ' + this.ui.nice(b.next.t);
    return [
      ...this.h('Give an order', this.hold ? `${n} keeps at it until you restore the routine, or for one day at most.` : `An order ends by itself at the next part of the day: ${next}.`),
      this.chips(['Sleep', () => this.command('sleep'), d.order?.id === 'sleep'], ['Wake up', () => this.command('awake'), d.order?.id === 'awake'], ['Work', () => this.command('work'), d.order?.id === 'work'], ['Make coffee', () => this.coffee()], [d.frozen ? 'Unfreeze' : 'Freeze', () => this.freeze(!d.frozen), !!d.frozen]),
      this.toggle('Override the schedule', 'Keep orders and freezing past the next part of the day', this.hold, (v) => { this.hold = v; for (const k of ['order', 'frozen']) if (d[k]) { d[k].hold = v; this.power.save(); } }),
      ...this.h('Teleport'), this.chips(...[['rug', 'Bedroom'], ['bedSit', 'Bed'], ['stool', 'Kitchen'], ['living', 'Living room'], ['sofa', 'Sofa']].map(([id, t]) => [t, () => this.teleport(id)])),
      ...this.h('Mood'), this.chips(...Object.entries(MOODS).map(([id, t]) => [t, () => this.mood(id), d.mood === id])),
      ...this.h('Daily routine', d.order || d.frozen ? null : this.S.auto ? `Following the schedule: ${BLOCK_NAMES[b.act].toLowerCase()} now, then ${next}.` : 'Doing an activity picked in the normal menu.'),
      this.chips(['Restore automatic behaviour', () => this.restore(), undefined, 'gold'], ['Reset the daily routine', () => this.ask('Put the original daily schedule back? Times you changed in settings are lost.', 'Reset routine', () => { this.change('schedule', DEFAULT_SCHEDULE.map((e) => ({ ...e }))); this.restore(true); this.ui.toast('The original routine is back'); })]),
    ];
  }
  worldTab() {
    const d = this.power.d, t = this.now(), hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    const set = (ms) => { const day = 86400000; this.power.set('shift', clamp(ms, -day, day)); this.sky(); }, over = (k, v) => { this.power.set(k, v); this.sky(); };
    return [
      ...this.h('Time', d.shift ? 'The clock is not showing the real time. The day follows the clock you set.' : 'Showing the real time.'),
      el('div', { className: 'chips' }, el('input', { type: 'time', value: hhmm, 'aria-label': 'Time in the apartment', onchange: (e) => { const m = /^(\d\d):(\d\d)$/.exec(e.target.value); if (!m) return; const want = this.now(); want.setHours(+m[1], +m[2], 0, 0); set(d.shift + (want - this.now())); this.draw(); } }), ...[['−1 hour', -3600000], ['+1 hour', 3600000]].map(([x, ms]) => el('button', { textContent: x, onclick: () => { set(d.shift + ms); this.draw(); } })), el('button', { textContent: 'Real time', 'aria-pressed': !d.shift, onclick: () => { set(0); this.draw(); } })),
      ...this.h('Day and night'), this.chips(['Automatic', () => over('sky', null), !d.sky], ['Day', () => over('sky', 'day'), d.sky === 'day'], ['Golden hour', () => over('sky', 'golden'), d.sky === 'golden'], ['Night', () => over('sky', 'night'), d.sky === 'night']),
      ...this.h('Weather'), this.chips(['Automatic', () => over('weather', null), !d.weather], ...[['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Storm']].map(([k, x]) => [x, () => over('weather', k), d.weather === k])),
      ...this.h('Lights', 'On and off stay locked. Auto follows the dark again.'),
      ...Object.entries(LIGHTS).map(([id, label]) => el('div', { className: 'row' }, el('span', { textContent: label }), el('div', { className: 'seg', role: 'group', 'aria-label': label }, ...[['On', 1], ['Off', 0], ['Auto', null]].map(([x, v]) => el('button', { textContent: x, 'aria-pressed': (d.lights[id] ?? null) === v, onclick: () => { this.power.light(id, v); this.lights(); this.sound.play('click'); this.draw(); } }))))),
      this.chips(['All on', () => this.allLights(1)], ['All off', () => this.allLights(0)], ['All automatic', () => this.allLights(null)]),
    ];
  }
  roomTab() {
    const { S, change } = this, d = this.power.d, dots = (k, set) => el('div', { className: 'chips' }, ...Object.entries(set).map(([v, c]) => { const b = el('button', { className: 'dot', 'aria-label': v, title: v, 'aria-pressed': S[k] === v, onclick: () => { change(k, v); this.draw(); } }); b.style.setProperty('--c', c[0]); return b; }));
    return [
      ...this.h('Put something down', d.things.length ? null : 'Pick one, then tap the room where it should go.'), this.chips(...Object.entries(THINGS).map(([k, t]) => [t, () => this.place(k)])),
      ...(d.things.length ? [el('p', { textContent: 'Out now. Tap one to take it away.' }), this.chips(...d.things.map((o, i) => [THINGS[o.kind] + ' ×', () => this.power.remove(i), undefined, 'thin']), ['Clear them all', () => this.power.set('things', []), undefined, 'thin'])] : []),
      ...this.h('Walls'), dots('wall', WALLS), ...this.h('Rug'), dots('rug', RUGS), ...this.h('Blanket'), dots('blanket', BLANKETS),
      this.toggle('Fairy lights', null, S.fairy, (v) => change('fairy', v)), this.toggle('Plants', null, S.plants, (v) => change('plants', v)), this.toggle('Pictures and photos', null, S.posters, (v) => change('posters', v)),
      ...this.h('Start again'), this.chips(['Reset the apartment', () => this.ask('Put the original decorations back, clear away your objects, set the lights to automatic and send visitors home?', 'Reset apartment', () => this.resetRooms()), undefined, 'danger']),
    ];
  }
  hammerTab() {
    const p = this.power, d = p.d, g = this.guests, here = g.list.filter((x) => g.here(x.id)).map((x) => x.id), t = p.clock(), busy = !!g.hammer;
    const row = (id, note, ...b) => el('div', { className: 'row' }, el('span', {}, CAST[id].name, el('small', { textContent: note })), el('div', { className: 'btns' }, ...b)), b = (text, fn, cls = '') => el('button', { textContent: text, className: cls, disabled: busy, onclick: () => { fn(); this.draw(); } });
    const bans = d.bans.filter((x) => CAST[x.id] && p.banned(x.id)), free = g.free();
    return [
      ...this.h('Ban hammer', 'How long should the next ban last?'), this.chips(...TERMS.map(([ms, x]) => [x, () => { this.term = ms; }, this.term === ms])),
      el('button', { className: 'swing', innerHTML: ICON.hammer + '<span>Pick up the hammer</span>', disabled: busy, onclick: () => this.arm() }),
      ...this.h('In the apartment', here.length ? null : 'Nobody is visiting right now.'), ...here.map((id) => row(id, pick(CAST[id].lines), b('Send home', () => g.sendHome(id)), b('Ban', () => this.swing(id), 'danger'))),
      ...this.h('Ban list', bans.length ? null : 'Nobody is banned. Yet.'), ...bans.map((x) => row(x.id, `${x.until ? left(x.until - t) + ' left' : 'For good'}. Crime: ${x.why}.`, b('Unban', () => { p.unban(x.id); this.ui.toast(`${CAST[x.id].name} promises to behave`); }))),
      ...this.h('Everyone else'), ...free.map((id) => row(id, CAST[id].lines[0], b('Invite', () => { g.bring(id); this.ui.toast(CAST[id].name + ' is on the way'); }), b('Ban', () => this.swing(id), 'danger'))),
      this.toggle('Visitors drop in', 'All imaginary. One or two turn up now and then while the apartment is awake', d.visitors, (v) => p.set('visitors', v)),
    ];
  }
  starTab() {
    const n = this.S.name, text = el('input', { type: 'text', maxLength: 60, placeholder: 'Dinner is at seven', 'aria-label': 'Announcement', autocomplete: 'off' });
    const go = () => { const t = text.value.trim(); if (t) { this.close(); this.announce(t); } }; text.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    return [
      ...this.h('Owner announcement', `A golden banner for the whole apartment. Everyone stops to listen.`), el('div', { className: 'say' }, text, el('button', { className: 'gold', textContent: 'Announce', onclick: go })),
      ...this.h(`Only the owner can`), this.chips(['Give a golden cookie', () => this.scene('cookie', 'a GOLD one?!')], [`Make ${n} bow`, () => this.scene('bow', 'yes, boss')], ['Start a party', () => { this.partyFor = 17; this.scene('party', 'PARTY'); this.guests.all('dance', 15, ['woo!', 'tune!']); }], ['Shower of hearts', () => { this.close(); this.shower(); }]),
      ...this.h('Golden name tag'), this.toggle('Show my OWNER tag', 'In the corner of the room', this.power.d.tag, (v) => { this.power.set('tag', v); this.tag(); }),
    ];
  }
  gearTab() {
    const d = this.power.d, name = el('input', { type: 'text', value: d.name, maxLength: 16, 'aria-label': 'Owner name', autocomplete: 'off', onchange: (e) => { this.power.set('name', cleanName(e.target.value) || 'The Boss'); this.tag(); this.draw(); } });
    const pin = el('input', { type: 'password', inputMode: 'numeric', maxLength: 8, placeholder: '4 to 8 digits', 'aria-label': 'New PIN', autocomplete: 'off' });
    return [
      ...this.h('Owner'), el('label', { className: 'row' }, el('span', { textContent: 'Your name' }), name), this.toggle('Show my OWNER tag', null, d.tag, (v) => { this.power.set('tag', v); this.tag(); }),
      el('div', { className: 'row' }, el('span', { textContent: 'New PIN' }), el('div', { className: 'btns' }, pin, el('button', { textContent: 'Change', onclick: () => { if (!this.power.setPin(pin.value)) return this.ui.toast('A PIN is 4 to 8 digits'); pin.value = ''; this.ui.toast('PIN changed'); } }))),
      ...this.h('Getting back in'), el('p', { textContent: 'Press and hold the big clock for three seconds, or type the word owner on a keyboard. The controls lock again after five minutes away, and each time the page is opened.' }),
      el('p', { textContent: 'The PIN stops people who borrow this phone. It is not strong security, because everything is stored in this browser. Nothing here controls real people.' }), this.chips(['Lock now', () => this.lock()]),
    ];
  }
  /** One clear question before anything that can't be taken back. */
  ask(text, yes, fn) { const a = el('div', { className: 'ask', role: 'alertdialog', 'aria-label': text }, el('div', {}, el('p', { textContent: text }), el('div', { className: 'chips' }, el('button', { className: 'danger', textContent: yes, onclick: () => { fn(); this.draw(); } }), el('button', { textContent: 'Keep as it is', onclick: () => a.remove() })))); setTimeout(() => { $('owner').append(a); a.querySelector('button').focus(); }); }

  /* ---------- doing things ---------- */
  command(id) {
    if (this.power.d.frozen) this.power.freeze(false); if (id === 'awake' && !this.brain.asleep && !['sleep', 'winddown'].includes(this.block().act) && !this.power.d.order && this.S.auto) return this.ui.toast(`${this.S.name} is already awake`);
    this.power.order(id, this.block(), this.hold); this.brain.setManual(id); this.ui.refresh(); this.ui.toast({ sleep: 'Off to bed, by order', awake: 'Up and about, by order', work: 'Back to work, by order' }[id]);
  }
  coffee() { this.restore(true); this.brain.suggest('coffee', 'coffee? yes boss'); }
  scene(id, line) { this.close(); if (this.power.d.frozen) this.freeze(false); this.brain.perform(this.brain.owners[id], line); }
  freeze(on) { this.power.freeze(on, this.block(), this.hold); this.sound.play(on ? 'plate' : 'happy'); this.puff(on ? '#bfe6ff' : '#ffd98c'); this.ui.refresh(); }
  teleport(id) {
    this.puff('#ffd34d'); this.sound.play('whoosh'); this.brain.blink(id); this.puff('#ffd34d'); this.world.cam.panUntil = 0;
    if (this.power.d.frozen) { this.pet.anim = this.pet.sit ? 'sit' : 'idle'; for (let i = 0; i < 30; i++) this.pet.update(0.05, this.world.petT || 0); } // settle into the new pose, then stay frozen
  }
  mood(id) { this.power.set('mood', id); this.feel(); this.moodIn = 1; if (id !== 'normal' && !this.brain.asleep && !this.power.d.frozen) this.brain.say(NUDGES[id], true); }
  feel() { this.pet.feel = this.power.d.mood === 'normal' ? null : this.power.d.mood; }
  lights() { for (const id in this.world.lamps) this.world.lamps[id].lock = this.power.d.lights[id] ?? null; }
  allLights(v) { for (const id in LIGHTS) this.power.light(id, v); if (v == null) this.brain.clearOverrides(); this.lights(); }
  /** Back to the schedule (or to whatever the normal menu had picked). */
  restore(quiet) { this.power.drop(); if (!this.S.auto) this.change('auto', true); else this.brain.setManual(null); this.ui.refresh(); if (!quiet) this.ui.toast(`${this.S.name} is following the day again`); }
  carryOn() { this.brain.setManual(this.S.auto ? null : this.S.manual); this.ui.refresh(); }
  normal() {
    const had = this.power.d.order; this.power.normal(); this.partyFor = 0; if (had) this.carryOn(); this.feel(); this.brain.clearOverrides(); this.lights(); this.sky(); this.ui.refresh(); this.sound.play('happy'); this.ui.toast('Everything is back to normal'); this.draw();
  }
  resetRooms() { for (const k of ['wall', 'rug', 'blanket', 'fairy', 'plants', 'posters']) this.S[k] = DEFAULTS[k]; this.change('wall', DEFAULTS.wall); this.power.set('things', []); this.allLights(null); this.guests.sendHome(); this.ui.toast('The apartment is as good as new'); }
  puff(color) { const h = this.pet.head(); for (let i = 0; i < 10; i++) this.world.emit('spark', this.pet.x + rand(-55, 55), h.y + rand(0, 70), { vx: rand(-50, 50), vy: rand(-50, 10), life: rand(0.6, 1.2), size: rand(0.9, 1.7), color }); }
  shower() { const c = this.world.cam.x, w = this.world.viewW; for (let i = 0; i < 46; i++) this.world.emit('heart', c + rand(w), rand(-160, 20), { vy: rand(70, 130), sway: 26, life: 5, size: rand(0.8, 1.7) }); this.sound.play('spark'); if (!this.brain.asleep && !this.power.d.frozen && this.brain.overlay('jump', 1.24)) this.brain.say(['for me?', 'wow'], true); }
  announce(text) {
    const h = $('herald'); h.innerHTML = ICON.crown; h.append(el('div', {}, el('small', { textContent: 'From ' + this.power.d.name + ', OWNER' }), el('b', { textContent: text }))); h.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => h.classList.remove('on'), 4200 + text.length * 60); this.sound.play('fanfare');
    this.guests.all('startled', 1.2, ['ooh', 'was that for me?', 'yes boss']); if (this.power.d.frozen) return; if (this.brain.asleep) { this.brain.overlay('groggy', 2.4); return; } if (this.brain.overlay('wave', 2)) this.brain.say(['yes, boss!', 'understood', 'ok!'], true);
  }

  /* ---------- aiming: placing objects and the hammer ---------- */
  aim(text) { this.close(); document.documentElement.classList.add('aiming'); const a = $('aim'); a.hidden = false; a.replaceChildren(el('span', { textContent: text }), el('button', { textContent: 'Done', onclick: () => this.stopAiming() })); }
  stopAiming() { this.placing = null; this.armed = false; $('aim').hidden = true; document.documentElement.classList.remove('armed', 'aiming'); }
  place(kind) { this.aim(kind === 'disco' ? 'Tap where the disco ball should hang' : `Tap the floor to put down: ${THINGS[kind].toLowerCase()}`); this.placing = kind; }
  arm() { if (!this.guests.list.some((g) => this.guests.here(g.id))) { const f = this.guests.free(); if (!f.length) return this.ui.toast('Everyone is banned already'); this.guests.bring(pick(f)); } this.aim('Hammer ready. Tap a visitor'); this.armed = true; document.documentElement.classList.add('armed'); const g = this.guests.list[0]; if (g) this.lookAt(g.spot, 12); }
  lookAt(x, secs) { const w = this.world; w.cam.panTo = clamp(x - w.viewW / 2, 0, Math.max(0, W - w.viewW)); w.cam.panUntil = this.T + secs; }
  swing(id) { const h = this.guests.strike(id, this.term); if (!h) return; this.stopAiming(); this.close(); this.lookAt(h.x, 4.5); this.sound.play('whoosh'); setTimeout(() => this.sound.play('whoosh'), (IMPACT - 0.35) * 1000); }
  struck(h) {
    const who = CAST[h.id].name; this.power.ban(h.id, h.ms, h.why); this.sound.play('bonk'); this.hops = Object.fromEntries(this.power.d.things.map((_, i) => [i, 0.5]));
    if (this.S.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const s = $('stage'); s.classList.remove('quake'); void s.offsetWidth; s.classList.add('quake'); setTimeout(() => s.classList.remove('quake'), 500); }
    if (!this.brain.asleep && !this.power.d.frozen && this.brain.overlay('startled', 1, () => { if (this.brain.overlay('laugh', 1.5)) this.sound.play('giggle'); })) this.brain.say(['bonk!', 'the hammer!!', 'nice swing, boss'], true);
    const n = $('banNote'); n.innerHTML = ICON.hammer; n.append(el('div', {}, el('b', { textContent: `${who} is banned ${h.ms ? 'for ' + TERMS.find((t) => t[0] === h.ms)[1] : 'for good'}` }), el('span', { textContent: `Crime: ${h.why}.` }))); setTimeout(() => n.classList.add('on'), 500); clearTimeout(this.bt); this.bt = setTimeout(() => n.classList.remove('on'), 6500);
  }
  /** A tap on the room, offered here first. True means it has been dealt with. */
  tap(p, head) {
    const onPet = Math.abs(p.x - this.pet.x) < 58 && p.y > head.y - 14 && p.y < this.pet.y + 12;
    if (this.placing) { if (this.power.add(this.placing, p.x, p.y)) { const o = this.power.d.things.at(-1); this.hops[this.power.d.things.length - 1] = 0.6; this.sound.play(o.kind === 'duck' ? 'eep' : 'land'); this.world.emit('puff', o.x, o.y, { size: 2, vy: -6 }); } else { this.ui.toast('That is enough objects. Take one away first'); this.stopAiming(); } return true; }
    const g = this.guests.hit(p.x, p.y);
    if (this.armed) { if (g) this.swing(g.id); else if (onPet) { this.ui.toast(`${this.S.name} lives here. The hammer refuses`); if (!this.power.d.frozen && !this.brain.asleep && this.brain.overlay('startled', 0.9)) { this.brain.say('not me!!', true); this.sound.play('eep'); } } return true; }
    if (onPet) { if (this.power.d.frozen) { this.sound.play('plate'); this.puff('#bfe6ff'); return true; } return false; }
    if (g) { g.c.replay(pick(['wave', 'jump', 'laugh']), this.T); g.act = 1.5; this.guests.say(g, pick(CAST[g.id].lines)); this.sound.play('say'); return true; }
    const i = thingAt(this.power.d.things, p.x, p.y); if (i >= 0) { this.hops[i] = 0.7; const o = this.power.d.things[i]; this.sound.play({ duck: 'eep', cake: 'crunch', gift: 'spark', trophy: 'spark', disco: 'happy' }[o.kind] || 'pop'); this.world.emit('spark', o.x + rand(-20, 20), o.y - 60, { vy: -20, life: 1 }); return true; }
    return false;
  }
  /** Furniture can't undo an order, and a locked lamp stays as it is. */
  refuses(z) {
    const d = this.power.d; if (z.lamp && d.lights[z.lamp] !== undefined) { this.ui.toast('The owner has locked this light'); return true; }
    if (z.act && d.frozen) { this.ui.toast(`${this.S.name} is frozen by the owner`); return true; } if (z.act && d.order) { this.ui.toast("Owner's orders come first"); return true; } return false;
  }

  /* ---------- keeping time ---------- */
  boot() { const p = this.power; p.expire(this.block()); p.paroled(); if (p.d.order) this.brain.manual = p.d.order.id; this.feel(); this.lights(); this.ui.refresh(); this.hold = !!(p.d.order?.hold || p.d.frozen?.hold); }
  /** Once a second. */
  tick() {
    if (!this.ready()) return; const over = this.power.expire(this.block()); if (over.length) { if (over.includes('order')) this.carryOn(); this.ui.refresh(); this.ui.toast(`${this.S.name} is back on the daily routine`); if (this.isOpen && this.unlocked) this.draw(); }
    for (const id of this.power.paroled()) if (CAST[id]) this.ui.toast(`${CAST[id].name} has served the ban. Act natural`);
    if (this.unlocked && !this.isOpen && performance.now() - this.used > IDLE_LOCK) this.unlocked = false;
  }
  status(s) { const d = this.power.d; if (d.frozen) return 'frozen solid, by order of the owner'; return s + (d.order ? ', by order' : '') + (d.mood !== 'normal' && !this.brain.asleep ? `, feeling ${MOODS[d.mood].toLowerCase()}` : ''); }
  update(dt, T) {
    this.T = T; this.partyFor = Math.max(0, this.partyFor - dt); this.guests.update(dt, T); for (const i in this.hops) if ((this.hops[i] -= dt) <= 0) delete this.hops[i];
    const d = this.power.d; if (d.mood !== 'normal' && !d.frozen && !this.brain.asleep && (this.moodIn -= dt) < 0) { this.moodIn = rand(18, 40); const h = this.pet.head(); if (d.mood === 'happy') for (let i = 0; i < 3; i++) this.world.emit('heart', h.x + rand(-30, 30), h.y, { vy: -24, sway: 14, life: 1.7, size: 0.8 }); else if (d.mood === 'sleepy') this.world.emit('z', h.x + 26, h.y, { vx: 7, vy: -13, life: 3 }); else if (d.mood === 'excited') this.world.emit('!', h.x, h.y - 8, { vy: -10, life: 1 }); this.brain.maybe(NUDGES[d.mood], 0.5); }
  }

  /* ---------- drawing in the room ---------- */
  things(t, which) { const a = this.world.cam.x - 80, b = a + this.world.viewW + 160; this.power.d.things.map((o, i) => [o, i]).filter(([o]) => o.x > a && o.x < b && which(o)).sort((p, q) => p[0].y - q[0].y).forEach(([o, i]) => drawThing(this.world, o, this.S.motion ? t : 0, this.hops[i] || 0)); }
  ice(C) {
    const c = this.world.c, h = C.head(), x = C.x - 66, y = h.y - 30, w = 132, bottom = Math.max(C.y, C.ground) + 8, r = rr(x, y, w, bottom - y, 16); c.save(); c.globalAlpha = 1; const g = c.createLinearGradient(x, y, x + w, bottom); g.addColorStop(0, css('#eaf8ff', 0.62)); g.addColorStop(0.5, css('#9fd3f2', 0.34)); g.addColorStop(1, css('#6fb2de', 0.55)); c.fillStyle = g; c.fill(r); c.strokeStyle = css('#f4fcff', 0.85); c.lineWidth = 2.6; c.stroke(r);
    c.strokeStyle = css('#ffffff', 0.7); c.lineCap = 'round'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 16, y + 44); c.lineTo(x + 38, y + 17); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 18, y + 62); c.lineTo(x + 54, y + 19); c.stroke(); c.fillStyle = css('#dff2fb', 0.75); c.fill(oval(C.x, bottom, 78, 6)); c.restore();
  }
  party(t) {
    const balls = this.power.d.things.filter((o) => o.kind === 'disco'), on = this.partyFor > 0; if (!balls.length && !on) return; const w = this.world, c = w.c, k = on ? Math.min(1, this.partyFor) * 0.6 : 0.2 + 0.14 * w.sky.dark, src = on && !balls.length ? [{ x: w.cam.x + w.viewW / 2, y: 20 }] : balls, tt = this.S.motion ? t : 0;
    c.save(); c.globalCompositeOperation = 'lighter'; for (const o of src) for (let i = 0; i < 16; i++) { const a = tt * 0.35 + i * 2.399, x = o.x + Math.cos(a) * (130 + (i % 5) * 75), y = o.y + 130 + Math.sin(a * 1.3) * 120 + (i % 4) * 46; if ((x < BW - 13) === (o.x < BW - 13)) w.glow(x, y, 20 + (i % 3) * 7, ['#ff7ab0', '#7fd0ff', '#ffe07a', '#9dff9a'][i % 4], k); } c.restore();
  }
}
