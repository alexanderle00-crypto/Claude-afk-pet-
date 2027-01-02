// Starts everything and keeps it turning.
import { autoOutfit } from './outfits.js';
import { World } from './world.js';
import { Character, COLORS } from './character.js';
import { Brain, ZONES, hit } from './brain.js';
import { skyAt, solarHour, sunTimes, PRESETS } from './daylight.js';
import { Sound, LEVEL_KEYS } from './audio.js';
import { forecast, weathered } from './weather.js';
import { load, save } from './store.js';
import { toMin, within } from './schedule.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement, S = load(), params = new URLSearchParams(location.search);

/* ---------- time ---------- */
// ?time=22:30 previews another moment of the day; ?speed=60 runs an hour a minute.
const boot = Date.now(), speed = Math.min(600, Math.max(1, +params.get('speed') || 1)); let shift = 0;
if (/^\d{1,2}:\d{2}$/.test(params.get('time') || '')) { const d = new Date(), [h, m] = params.get('time').split(':'); d.setHours(+h, +m, 0, 0); shift = d - boot; }
const now = () => new Date(boot + shift + (Date.now() - boot) * speed);
const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
const kind = () => (S.weather === 'auto' ? forecast(now()) : S.weather), sky = () => weathered(clearSky(), world.wx);
function clearSky() {
  if (S.night) return skyAt(PRESETS.night);
  if (S.sky !== 'auto') return skyAt(PRESETS[S.sky]);
  const d = now(), auto = sunTimes(d, zone); let rise = S.rise ? toMin(S.rise) / 60 : auto.rise, set = S.set ? toMin(S.set) / 60 : auto.set;
  if (set - rise < 2) { rise = auto.rise; set = auto.set; }
  return skyAt(solarHour(d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600, rise, set));
}

/* ---------- the cast ---------- */
const world = new World($('stage')), pet = new Character(), sound = new Sound();
let bubble = null;
const brain = new Brain(pet, world, {
  now, schedule: () => S.schedule, auto: () => S.auto, sfx: (n) => sound.play(n),
  say: (text) => { const b = $('bubble'); b.textContent = text; b.classList.add('on'); bubble = { until: performance.now() + 1900 + text.length * 75, w: b.offsetWidth }; sound.play('say'); },
});
world.wx.onBolt = (near, delay) => { sound.thunder(near, delay); setTimeout(() => brain.thunder(near), delay * 1000 + 120); };
const abed = () => brain.asleep || (brain.busy === 'sleep' && pet.at === 'bed'); // a sleepy grumble still counts as asleep
const AUDIO = ['muted', 'sound', 'ambience', 'music', 'vFx', 'vAmb', 'vMus', 'tape', 'quiet', 'silent', ...LEVEL_KEYS], levels = () => Object.fromEntries(AUDIO.map((k) => [k, S[k]]));
/** What he has on right now: pyjamas from bedtime until he is up, otherwise whatever was picked. */
const bedtime = () => !brain.carry && (brain.busy === 'sleep' || pet.at === 'bed' || brain.status === 'off to bed' && pet.y < 400);
let chosen = null, rethink = 0; // his own pick holds for a little while, so he is not forever getting changed
const wearing = () => {
  if (S.bedWear && bedtime()) return 'pyjamas'; if (!S.autoWear) return S.outfit;
  if (!chosen || T > rethink) { const next = autoOutfit({ wet: world.wx.rain > 0.12, cooking: brain.busy === 'kitchen' && /^(cooking|making (lunch|breakfast))/.test(brain.status), act: S.auto ? brain.block?.act : S.manual, date: now() }); if (next !== chosen) rethink = T + 20; chosen = next; }
  return chosen;
};
function dress() {
  const w = wearing(); if (!world.look || world.look.outfit === w) return; world.look.outfit = w;
  if (T > 1 && S.motion) for (let i = 0; i < 7; i++) world.emit('spark', pet.x + Math.random() * 90 - 45, pet.y - 15 - Math.random() * 55, { vy: -12, life: 0.9, size: 0.6 + Math.random() * 0.4 });
}
const look = () => ({ wall: S.wall, rug: S.rug, blanket: S.blanket, fairy: S.fairy, plants: S.plants, posters: S.posters, color: S.color, hat: S.hat, outfit: wearing(), bedHat: S.bedHat, hoodUp: S.hoodUp, glasses: S.glasses, scarf: S.scarf });

/* ---------- keeping the screen on ---------- */
const wake = { lock: null, state: 'wakeLock' in navigator ? 'off' : 'unsupported' };
async function keepAwake() {
  if (wake.state === 'unsupported') return; if (!S.wake) { wake.lock?.release().catch(() => {}); wake.lock = null; wake.state = 'off'; return; }
  if (wake.lock || document.hidden) return;
  try { wake.lock = await navigator.wakeLock.request('screen'); wake.state = 'on'; wake.lock.addEventListener('release', () => { wake.lock = null; wake.state = 'off'; }); } catch { wake.state = 'refused'; }
}

/* ---------- settings ---------- */
const PAINTED = ['wall', 'rug', 'blanket', 'fairy', 'plants', 'posters'];
function change(key, value) {
  if (key === 'outfit') S.autoWear = false; if (key === 'hoodUp' && value) S.bedWear = false; if (key === 'autoWear') chosen = null; // picking something by hand wins
  S[key] = value; save(S);
  if (PAINTED.includes(key)) world.paint(look()); else world.look = { ...world.look, ...look() };
  if (AUDIO.includes(key)) { sound.set(levels()); sound.unlock(); }
  if (key === 'pets') world.pets.set(S.pets, pet);
  if (key === 'motion') world.motion = S.motion;
  if (key === 'outfit' && value !== 'none' && !brain.asleep) brain.overlay('pose', 1.4);
  if (key === 'night') nightfall();
  if (key === 'vNight') root.style.setProperty('--nv', value);
  if (key.startsWith('night') && key !== 'night' && key !== 'nightIn') { S.nightIn = false; nightWatch(); }
  if (key === 'wake') keepAwake();
  if (['sky', 'rise', 'set', 'weather'].includes(key)) { world.setSky(sky()); world.tinted = 0; }
  if (key === 'auto') brain.setManual(value ? null : S.manual || 'nothing');
  if (key === 'schedule' && S.auto) brain.last = null;
  tickClock(true);
}
/** Manual activity: stays until "Follow the day" is pressed. */
function choose(id) { if (S.night) change('night', false); S.auto = !id; S.manual = id; save(S); brain.setManual(id); ui.refresh(); ui.wake(); }
/** Night mode: a dim red clock, a dark room, no flashes, and everyone in bed. */
function nightfall() {
  root.classList.toggle('sleeping', S.night); root.classList.remove('awake'); world.setSky(sky()); world.tinted = 0;
  const own = S.auto ? null : S.manual; brain.setManual(S.night ? 'sleep' : own); tickClock(true); sound.update({ ...sound.env, night: S.night });
}
/** Switches once as the chosen hours begin and end, so turning it off by hand sticks. */
function nightWatch() {
  const d = now(), is = S.nightAuto && within(d.getHours() * 60 + d.getMinutes(), S.nightFrom, S.nightTo); if (is === S.nightIn) return;
  S.nightIn = is; save(S); if (S.night !== is) { change('night', is); ui.refresh(); }
}
const ui = new UI({ S, change, choose, brain, wake, COLORS, now, sunTimes: () => sunTimes(now(), zone), preview: (k) => sound.preview(k), hasSound: () => (sound.wanted ? sound.running : null), dozing: () => S.quiet && abed() });

/* ---------- clock ---------- */
let lastSec = -1, lastStatus = '';
function tickClock(force) {
  const d = now(), sec = d.getSeconds();
  if (sec !== lastSec || force) {
    lastSec = sec; if (S.nightAuto || S.nightIn) nightWatch(); let h = d.getHours(); const pm = h >= 12; if (!S.h24) h = h % 12 || 12;
    const hh = S.h24 ? String(h).padStart(2, '0') : String(h), dig = (s) => [...s].map((c) => `<b>${c}</b>`).join('');
    $('time').innerHTML = `${dig(hh)}<i>:</i>${dig(String(d.getMinutes()).padStart(2, '0'))}<div class="side">${S.h24 ? '' : `<span>${pm ? 'pm' : 'am'}</span>`}${S.seconds ? `<span class="sec">${dig(String(sec).padStart(2, '0'))}</span>` : ''}</div>`;
    $('date').textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    world.setSky(sky()); root.classList.toggle('night', world.sky.dark > 0.5);
    root.classList.toggle('dimmed', !S.night && S.dim && brain.busy === 'sleep' && world.sky.dark > 0.8 && !root.classList.contains('awake'));
    if (S.night) { const m = d.getMinutes(); $('clock').style.translate = `${[0, 9, 14, 6, -6, -12, -4][m % 7]}px ${[0, -7, 4, 10, 6, -3, -10][m % 7]}px`; } else $('clock').style.translate = '';
    if (!world.tall) { const m = d.getMinutes(); $('clock').style.transform = `translate(${[0, 2, 3, 1, -1][m % 5]}px, ${[0, 1, -1, 2, 0][m % 5]}px)`; } else $('clock').style.transform = ''; // a slow drift protects the OLED
  }
  const st = `${S.name || "Claw'd"} is ${brain.status || 'home'}`; if (st !== lastStatus) { lastStatus = st; $('status').textContent = st; }
}

/* ---------- layout ---------- */
function resize() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return;
  $('clock').style.transition = 'none'; setTimeout(() => { $('clock').style.transition = ''; }, 200); // jump to its new place, do not drift there
  world.resize(w, h, Math.min(3, devicePixelRatio || 1)); root.style.setProperty('--u', world.scale * (world.wide ? 0.9 : 1) + 'px'); root.style.setProperty('--band', world.top + 'px'); root.classList.toggle('tall', world.tall); root.classList.toggle('wide', world.wide);
  if (world.wx.ready) tickClock(true);
  if (world.stale || !world.rooms) world.paint(look()); world.dirty = [true, true];
}
let rt; const later = () => { clearTimeout(rt); rt = setTimeout(resize, 90); };
addEventListener('resize', later); addEventListener('orientationchange', later); visualViewport?.addEventListener('resize', later);

/* ---------- touch ---------- */
let drag = null; const cv = $('stage');
cv.addEventListener('pointerdown', (e) => { if (S.night) { keepAwake(); ui.wake(); return; } // in the dark a touch only brings up the buttons
  const at = world.toRoom(e.clientX, e.clientY), h = pet.head(), on = brain.carry || (Math.abs(at.x - pet.x) < 58 && at.y > h.y - 14 && at.y < pet.y + 12);
  drag = { x: e.clientX, y: e.clientY, cam: world.cam.x, moved: false, on, id: e.pointerId }; if (on) { const d = drag; d.cx = d.x; d.cy = d.y; setTimeout(() => { if (drag === d && !d.up) lift(d); }, 260); } cv.setPointerCapture?.(e.pointerId); keepAwake(); ui.wake(); });
// Safari only counts a touch once the finger lifts, so sound starts there.
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => sound.unlock(), { capture: true, passive: true });
/** Hold him, or start to drag, and he comes along with the finger. */
function lift(d) { d.up = true; const p = world.toRoom(d.cx, d.cy); brain.grab(p.x, p.y - 6); navigator.vibrate?.(12); }
function carry() { // the room moves under the finger, so this runs every frame
  const d = drag; if (!d?.up) return; const p = world.toRoom(d.cx, d.cy), edge = Math.min(90, innerWidth * 0.12), go = d.cx < edge ? -1 : d.cx > innerWidth - edge ? 1 : 0;
  if (go) { world.cam.panTo = world.cam.x + go * 210; world.cam.panUntil = T + 0.35; } else if (world.viewW > 900 && world.cam.panUntil < T) world.cam.panTo = world.cam.x;
  brain.drag(p.x, p.y - 6);
}
cv.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; if (drag.on) { drag.cx = e.clientX; drag.cy = e.clientY; if (!drag.up && Math.hypot(drag.cx - drag.x, drag.cy - drag.y) > 9) lift(drag); return; } const dx = e.clientX - drag.x; if (Math.abs(dx) > 12) drag.moved = true; if (drag.moved) { world.cam.dragging = true; world.cam.panTo = drag.cam - dx / world.scale * 1.15; } });
const up = (e) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
  if (d.up) { brain.drop(); ui.wake(); return; }
  if (d.moved) { world.cam.dragging = false; world.cam.panUntil = T + 7; const max = 2220 - world.viewW; world.cam.panTo = Math.max(0, Math.min(max, world.cam.panTo)); if (world.viewW > 900) { const go = e.clientX - d.x; if (Math.abs(go) > 50) world.cam.panTo = go < 0 ? max : 0; } return; }
  if (e.type === 'pointercancel') return;
  const p = world.toRoom(e.clientX, e.clientY), h = pet.head();
  if (Math.abs(p.x - pet.x) < 58 && p.y > h.y - 14 && p.y < pet.y + 12) return brain.tapResident();
  const a = world.pets.hit(p.x, p.y); if (a) return world.pets.love(a);
  const z = hit(p.x, p.y); if (!z) return;
  if (z.radio) { const on = !S.music || S.muted; if (on && S.muted) change('muted', false); change('music', on); ui.toast(on ? 'Music on' : 'Music off', 1600); ui.refresh(); if (S.music && !brain.asleep) brain.suggest('dance', 'oh, this song'); return; }
  brain.tapThing(z, p.x, p.y);
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());

/* ---------- away and back ---------- */
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); sound.sleep(); return; }
  if (Date.now() - hiddenAt > 60000) { brain.sync(); world.pets.settle(pet, abed()); world.cam.ready = false; world.wx.ready = false; } // life went on without us
  prev = performance.now(); sound.unlock(); keepAwake(); tickClock(true); world.tinted = 0;
});

/* ---------- the loop ---------- */
let prev = performance.now(), T = 0, lastDraw = 0, heard = 0, wet = null, note = 0;
/** Weather moves on; the sound follows it a few times a second. */
function outside(dt) {
  const wx = world.wx; wx.update(dt, kind(), !S.motion || S.night); world.night += ((S.night ? 1 : 0) - world.night) * Math.min(1, dt * 2); if (wx.moving) world.setSky(sky());
  if (wx.rain > 0.12 && wet === false) brain.rained(); wet = wx.rain > 0.12;
  if (T - heard > 0.4) { heard = T; const { dark } = world.sky, h = now(); sound.update({ rain: wx.rain, wind: wx.wind, storm: wx.storm, cloud: wx.cloud, dark, tv: world.s.tv, asleep: abed(), night: S.night, hour: h.getHours() + h.getMinutes() / 60 }); }
  if (S.motion && S.music && sound.running && !S.muted && !S.night && !(S.quiet && abed()) && T > note) { note = T + 2.6; world.emit('note', 424, 236, { vx: 5, vy: -15, sway: 12, life: 2.8, size: 0.62 }); }
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.hidden || !world.rooms) return;
  // Full speed while something is happening, half speed while it sits still: kinder to a phone left on all day.
  const lively = brain.carry || pet.moving || pet.hop || world.cam.dragging || Math.abs(world.cam.v || 0) > 6 || brain.react || ['dance', 'jump', 'spin'].includes(pet.anim);
  const gap = S.night && !pet.moving ? 95 : !S.motion ? 66 : lively ? 0 : brain.busy === 'sleep' ? 48 : 31;
  if (ms - lastDraw < gap - 2) return; lastDraw = ms;
  const dt = Math.min(0.1, (ms - prev) / 1000); prev = ms; T += dt;
  outside(dt); tickClock(); carry(); brain.t = T - dt; brain.update(dt); pet.update(dt, T); dress(); world.update(dt, T, pet); world.draw(pet, T, now());
  if (bubble) {
    const b = $('bubble'); if (ms > bubble.until) { b.classList.remove('on'); bubble = null; } else {
      const h = pet.head(), p = world.toScreen(h.x, h.y - (pet.cap > 0.4 ? 34 : S.hat === 'none' ? 14 : 30)), half = bubble.w / 2, x = Math.max(half + 10, Math.min(innerWidth - half - 10, p.x));
      b.style.setProperty('--tail', Math.max(-half + 16, Math.min(half - 16, p.x - x)) + 'px'); b.style.transform = `translate(${x - half}px, ${p.y}px) translateY(-100%)`;
    }
  }
}

root.style.setProperty('--nv', S.vNight); root.classList.toggle('sleeping', S.night); world.night = S.night ? 1 : 0;
world.wx.update(0, kind(), true); world.setSky(sky()); world.motion = S.motion; resize();
if (!S.auto && S.manual && brain.acts[S.manual]) brain.manual = S.manual; else S.auto = true;
if (S.night) brain.manual = 'sleep';
brain.sync(); brain.lights(); for (const k in world.lamps) world.lamps[k].v = world.lamps[k].on;
for (let i = 0; i < 40; i++) pet.update(0.05, 0);
world.pets.sfx = (n) => { if (!S.night) sound.play(n); }; world.pets.set(S.pets, pet); world.pets.settle(pet, abed());
sound.set(levels()); tickClock(true); keepAwake(); requestAnimationFrame(frame); ui.start();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.tinyLife = { sound, world, pet, brain, S, ZONES, choose, change }; // handy in the console, used by the tests
