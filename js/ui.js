// The two drawers: "what should it do" and settings.
import { OUTFITS } from './outfits.js';
import { PETS, MAX_EACH, MAX_PETS, countPets } from './pets.js';
import { BLOCK_NAMES, DEFAULT_SCHEDULE, tidySchedule, blockAt } from './schedule.js';
import { TAPE_NAMES, LEVELS, LEVEL_KEYS, LEVEL_DEFAULT } from './audio.js';
import { WEATHER } from './weather.js';
import { WALLS, RUGS, BLANKETS } from './layout.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); for (const k in props) if (k.includes('-') || k === 'role') n.setAttribute(k, props[k]); n.append(...kids.filter((x) => x != null)); return n; };
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ORDER = ['sleep', 'coffee', 'breakfast', 'ready', 'work', 'lunch', 'cook', 'drink', 'tv', 'read', 'sofa', 'window', 'bedsit', 'snack', 'clean', 'wash', 'plants', 'stretch', 'dance', 'wander', 'cuddle', 'nothing', 'odd'];
const pad = (n) => String(n).padStart(2, '0'), hm = (h) => { const m = Math.round(h * 60); return `${pad((m / 60) | 0)}:${pad(m % 60)}`; };

export class UI {
  constructor(app) {
    this.app = app; this.view = null;
    $('btnDo').onclick = () => this.open('do'); $('btnSet').onclick = () => this.open('settings'); $('btnClose').onclick = $('scrim').onclick = () => this.close(); $('btnAuto').onclick = () => { app.choose(null); this.toast('Back to following the day'); };
    $('btnMusic').onclick = () => { const { S, change } = app, on = !S.music || S.muted; if (on && S.muted) change('muted', false); change('music', on); this.toast(on ? (app.dozing() ? 'Music on. It waits while they sleep' : 'Music on') : 'Music off', 1600); this.refresh(); this.wake(); };
    $('btnMute').onclick = () => { const { S, change } = app; change('muted', !S.muted); this.toast(S.muted ? 'Everything muted' : 'Sound on', 1600); this.refresh(); this.wake(); };
    $('btnNight').onclick = () => { const { S, change } = app; change('night', !S.night); if (!S.night) this.toast('Good morning', 1600); this.refresh(); this.wake(S.night ? 1200 : 5000); };
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
    $('tools').addEventListener('focusin', () => this.wake());
  }
  start() {
    this.refresh(); this.wake(6000); const S = this.app.S; if (S.hinted) { if (this.app.hasSound() === false) setTimeout(() => this.view || this.app.hasSound() || this.toast('Tap once for sound', 3500), 1800); return; } S.hinted = true; this.app.change('hinted', true);
    const alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    setTimeout(() => this.view || this.toast(ios && !alone ? 'For full screen: tap Share, then Add to Home Screen' : `Tap ${S.name}, or anything in the room`, 7000), 2500);
  }
  /** Buttons fade away when nobody is touching the screen. */
  wake(ms = 5000) { root.classList.add('awake'); clearTimeout(this.t); this.t = setTimeout(() => { if (!root.classList.contains('open')) root.classList.remove('awake'); }, ms); }
  toast(text, ms = 2600) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), ms); }
  open(view) { this.view = view; $('toast').classList.remove('on'); this.draw(); root.classList.add('open'); $('panel').inert = false; $('panelBody').scrollTop = 0; $('btnClose').focus({ preventScroll: true }); this.wake(); }
  close() { if (!root.classList.contains('open')) return; root.classList.remove('open'); $('panel').inert = true; this.view = null; document.activeElement?.blur(); this.wake(1500); }
  refresh() { const { S } = this.app; $('btnNight').setAttribute('aria-pressed', S.night); $('btnMusic').setAttribute('aria-pressed', S.music && !S.muted); $('btnMute').setAttribute('aria-pressed', S.muted); $('btnAuto').hidden = this.app.S.auto; if (this.view) this.draw(); }
  draw() { const b = $('panelBody'), y = b.scrollTop; $('panelTitle').textContent = this.view === 'do' ? `What should ${this.app.S.name || "Claw'd"} do?` : 'Settings'; b.replaceChildren(...(this.view === 'do' ? this.doing() : this.settings())); b.scrollTop = y; }

  doing() {
    const { S, brain, choose, now } = this.app, b = blockAt(S.schedule, now());
    return [
      el('button', { className: 'primary', 'aria-pressed': S.auto, textContent: S.auto ? 'Following the day' : 'Follow the day again', onclick: () => { choose(null); this.close(); } }),
      el('p', { textContent: S.auto ? `Right now: ${BLOCK_NAMES[b.act].toLowerCase()}. Next: ${BLOCK_NAMES[b.next.a].toLowerCase()} at ${this.nice(b.next.t)}. Pick something below to change the plan until you switch back.` : 'Doing what you picked, until you switch back.' }),
      el('div', { className: 'chips' }, ...ORDER.filter((id) => id !== 'cuddle' || countPets(S.pets)).map((id) => el('button', { textContent: brain.acts[id].label, 'aria-pressed': !S.auto && S.manual === id, onclick: () => { choose(id); this.close(); } }))),
    ];
  }

  settings() {
    const { S, change, wake, COLORS, sunTimes, now } = this.app, out = [], h2 = (t) => out.push(el('h2', { textContent: t })), p = (t) => out.push(el('p', { textContent: t }));
    const redo = (k, v) => { change(k, v); this.refresh(); };
    const sw = (k, label, note) => out.push(el('label', { className: 'row' }, el('span', {}, label, note ? el('small', { textContent: note }) : null), el('input', { type: 'checkbox', className: 'sw', id: 'set-' + k, checked: S[k], role: 'switch', onchange: (e) => redo(k, e.target.checked) })));
    const chips = (k, opts) => out.push(el('div', { className: 'chips' }, ...opts.map(([v, t]) => el('button', { textContent: t, 'aria-pressed': S[k] === v && !(k === 'outfit' && S.autoWear), onclick: () => redo(k, v) }))));
    const dots = (k, opts) => out.push(el('div', { className: 'chips' }, ...opts.map(([v, c]) => { const b = el('button', { className: 'dot', 'aria-label': v, title: v, 'aria-pressed': S[k] === v, onclick: () => redo(k, v) }); b.style.setProperty('--c', c); return b; })));
    const slide = (k, name) => {
      const i = el('input', { type: 'range', min: 0, max: 100, step: 1, id: 'set-' + k, 'aria-label': name + ' volume' }), n = el('output'), show = () => { i.style.setProperty('--v', i.value + '%'); n.textContent = +i.value ? i.value : 'Off'; };
      i.value = Math.round(S[k] * 100); show(); i.oninput = () => { show(); change(k, i.value / 100); }; i.onchange = () => this.app.preview(k);
      out.push(el('label', { className: 'row slide' }, el('span', {}, name), i, n));
    };
    const label = (t) => out.push(el('p', { textContent: t }));

    h2('Sound'); sw('muted', 'Mute everything');
    sw('music', 'Lo-fi music', 'Or tap the little radio on the bookcase'); if (S.music) { slide('vMus', 'Music'); label('Tape'); chips('tape', Object.entries(TAPE_NAMES)); }
    sw('ambience', 'Weather and surroundings'); if (S.ambience) { slide('vAmb', 'All of these'); for (const k in LEVELS.weather) slide(k, LEVELS.weather[k]); }
    sw('sound', 'Sound effects'); if (S.sound) { slide('vFx', 'All of these'); for (const k in LEVELS.effects) slide(k, k === 'vVoice' ? `${S.name}'s voice` : LEVELS.effects[k]); }
    out.push(el('button', { className: 'plain', textContent: 'Reset volumes', onclick: () => { for (const k of LEVEL_KEYS) change(k, LEVEL_DEFAULT); change('vAmb', 0.8); change('vFx', 0.8); redo('vMus', 0.6); } }));
    sw('quiet', 'Quieter while asleep', 'Music stops and the rest turns down'); sw('silent', 'Play in silent mode', 'Ignores the silent switch, but pauses music from other apps');
    p('Hearing nothing? Tap the room once, turn the volume up, and check that the phone is not in silent mode.');
    h2('Night mode'); sw('night', 'Night mode', 'A dim red clock for the bedside. Tap the screen to bring the buttons back'); slide('vNight', 'Brightness'); sw('nightAuto', 'Turn on by itself');
    if (S.nightAuto) for (const [k, t] of [['nightFrom', 'From'], ['nightTo', 'Until']]) out.push(el('label', { className: 'row' }, el('span', {}, t), el('input', { type: 'time', id: 'set-' + k, value: S[k], onchange: (e) => (e.target.value ? redo(k, e.target.value) : this.draw()) })));
    h2('The day'); sw('auto', 'Automatic schedule', 'Follows the real time on this phone'); this.schedule(out);
    h2('Clock'); chips('h24', [[false, '12-hour'], [true, '24-hour']]); sw('seconds', 'Show seconds');
    h2('Day and night'); chips('sky', [['auto', 'Real time'], ['day', 'Always day'], ['golden', 'Golden hour'], ['night', 'Always night']]);
    if (S.sky === 'auto') {
      const a = sunTimes(); for (const [k, t] of [['rise', 'Sunrise'], ['set', 'Sunset']]) out.push(el('label', { className: 'row' }, el('span', {}, t, el('small', { textContent: S[k] ? 'Set by you' : 'Estimated from the season' })), el('input', { type: 'time', id: 'set-' + k, value: S[k] || hm(a[k]), onchange: (e) => redo(k, e.target.value) })));
      if (S.rise || S.set) out.push(el('button', { className: 'plain', textContent: 'Use the estimate again', onclick: () => { change('rise', ''); redo('set', ''); } }));
    }
    sw('dim', 'Dim while asleep', 'A darker screen at night, once it has gone to bed');
    h2('Weather outside'); chips('weather', Object.entries(WEATHER)); if (S.weather === 'auto') p('Invented from the date, not your real weather, so it needs no location. A new spell can start every three hours.');
    h2('Pets'); const n = countPets(S.pets); p(n ? `${n} living here. Up to ${MAX_PETS} fit. Tap one to say hello.` : 'None yet. Add as many as you like, or none at all.');
    for (const [k, a] of Object.entries(PETS)) {
      const have = S.pets[k] || 0, put = (v) => redo('pets', { ...S.pets, [k]: v }), step = (t, d, off) => el('button', { textContent: t, 'aria-label': `${d > 0 ? 'Add a' : 'Remove a'} ${a.label.toLowerCase()}`, disabled: off, onclick: () => put(have + d) });
      out.push(el('div', { className: 'row count' }, el('span', {}, a.label), step('\u2212', -1, !have), el('output', { textContent: have, 'aria-label': `${a.label}: ${have}` }), step('+', 1, have >= MAX_EACH || n >= MAX_PETS)));
    }
    h2('Character'); out.push(el('label', { className: 'row' }, el('span', {}, 'Name'), el('input', { type: 'text', id: 'set-name', value: S.name, maxLength: 14, autocomplete: 'off', onchange: (e) => redo('name', e.target.value.trim() || "Claw'd") })));
    label('Colour'); dots('color', Object.entries(COLORS)); const wear = (fun) => Object.entries(OUTFITS).filter(([, o]) => !!o.dressUp === fun).map(([k, o]) => [k, o.label]); label('Outfit'); chips('outfit', [['none', 'Nothing'], ...wear(false)]); label('Dressing up'); chips('outfit', wear(true)); sw('autoWear', 'Change outfits by itself', 'Raincoat for rain, apron for cooking, a suit on Mondays. Picking an outfit turns this off'); sw('bedWear', 'Pyjamas in bed', 'Changes for bed by itself, then back again in the morning'); sw('bedHat', 'Nightcap in bed', 'The stripy sleeping hat'); sw('hoodUp', 'Hood up in bed', 'For sleeping in a hoodie. Turns pyjamas off'); label('On its head'); chips('hat', [['none', 'Nothing'], ['sprout', 'Sprout'], ['beanie', 'Beanie'], ['beret', 'Beret'], ['bow', 'Bow'], ['headphones', 'Headphones']]); sw('glasses', 'Glasses'); sw('scarf', 'Scarf');
    h2('Rooms'); label('Walls'); dots('wall', Object.entries(WALLS).map(([k, v]) => [k, v[0]])); label('Rug'); dots('rug', Object.entries(RUGS).map(([k, v]) => [k, v[0]])); label('Blanket'); dots('blanket', Object.entries(BLANKETS).map(([k, v]) => [k, v[0]]));
    sw('fairy', 'Fairy lights'); sw('plants', 'Plants'); sw('posters', 'Pictures and photos');
    h2('Screen'); sw('motion', 'Full animation', 'Turn off for a calmer room and less battery use');
    sw('wake', 'Keep the screen on', { on: 'Working: the screen is being held on', off: 'Off for now. Tap the room to switch it on', refused: 'The phone said no, often because of Low Power Mode', unsupported: 'This browser cannot do it' }[S.wake ? wake.state : 'off']);
    p('What iPhone allows: Safari can hold the screen on from iOS 16.4, and the Home Screen app from iOS 18.4. It only works while this is open in front, and Low Power Mode can cancel it. If the screen still sleeps, set Auto-Lock to Never in Settings, Display & Brightness, while it charges.');
    p('Apple does not let websites run inside StandBy itself, so leave this open and unlocked instead. If StandBy appears over it, turn StandBy off in Settings.');
    void now; return out;
  }
  nice(t) { if (this.app.S.h24) return t; const [h, m] = t.split(':'); return `${+h % 12 || 12}:${m} ${+h < 12 ? 'am' : 'pm'}`; }
  refreshAuto() { $('btnAuto').hidden = this.app.S.auto; }

  schedule(out) {
    const { S, change, now } = this.app, cur = blockAt(S.schedule, now()), put = (list) => { change('schedule', tidySchedule(list)); this.draw(); };
    S.schedule.forEach((e, i) => {
      const time = el('input', { type: 'time', value: e.t, 'aria-label': 'Start time', onchange: (ev) => { if (!ev.target.value) return this.draw(); if (S.schedule.some((x, n) => n !== i && x.t === ev.target.value)) { this.toast('Something already starts then'); return this.draw(); } put(S.schedule.map((x, n) => (n === i ? { ...x, t: ev.target.value } : x))); } });
      const act = el('select', { 'aria-label': 'Activity', onchange: (ev) => put(S.schedule.map((x, n) => (n === i ? { ...x, a: ev.target.value } : x))) }, ...Object.entries(BLOCK_NAMES).map(([v, t]) => el('option', { value: v, textContent: t, selected: v === e.a })));
      out.push(el('div', { className: 'slot' + (S.auto && cur.key === `${e.t}-${e.a}` ? ' now' : '') }, time, act, el('button', { innerHTML: X, 'aria-label': `Remove ${BLOCK_NAMES[e.a]} at ${e.t}`, disabled: S.schedule.length < 2, onclick: () => put(S.schedule.filter((_, n) => n !== i)) })));
    });
    out.push(el('button', { className: 'plain', textContent: 'Add a time', onclick: () => { let m = 15 * 60; const used = new Set(S.schedule.map((e) => e.t)); while (used.has(hm(m / 60))) m = (m + 30) % 1440; put([...S.schedule, { t: hm(m / 60), a: 'free' }]); } }), ' ', el('button', { className: 'plain', textContent: 'Reset the day', onclick: () => put(DEFAULT_SCHEDULE) }));
  }
}
