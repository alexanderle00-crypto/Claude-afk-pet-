// Settings, kept on this phone only.
import { OUTFITS } from './outfits.js';
import { tidyPets } from './pets.js';
import { LEVEL_KEYS, LEVEL_DEFAULT } from './audio.js';
import { DEFAULT_SCHEDULE, tidySchedule } from './schedule.js';
const KEY = 'tinylife.v1';
export const DEFAULTS = {
  auto: true, manual: null, h24: null, seconds: true, sky: 'auto', rise: '', set: '', sound: true, ambience: true, music: true, muted: false, vFx: 0.8, vAmb: 0.8, vMus: 0.6, tape: 'auto', quiet: true, silent: false, weather: 'auto', night: false, nightAuto: false, nightFrom: '22:30', nightTo: '07:00', nightIn: false, vNight: 0.35, v: 2, motion: true, dim: true, wake: true,
  name: "Claw'd", color: 'coral', hat: 'none', outfit: 'none', bedWear: true, bedHat: true, hoodUp: false, autoWear: false, pets: {}, glasses: false, scarf: false,
  wall: 'cream', rug: 'cream', blanket: 'oat', fairy: true, plants: true, posters: true, hinted: false,
  schedule: DEFAULT_SCHEDULE, ...Object.fromEntries(LEVEL_KEYS.map((k) => [k, LEVEL_DEFAULT])),
};
const ONE_OF = {
  outfit: ['none', ...Object.keys(OUTFITS)],
  tape: ['auto', 'home', 'morning', 'rainy', 'sleepy'], weather: ['auto', 'clear', 'cloudy', 'rain', 'storm'],
  sky: ['auto', 'day', 'golden', 'night'], color: ['coral', 'peach', 'honey', 'sage', 'sky', 'plum', 'cocoa'], hat: ['none', 'beanie', 'sprout', 'beret', 'bow', 'headphones'],
  wall: ['cream', 'sage', 'clay', 'dusk'], rug: ['cream', 'rust', 'olive'], blanket: ['oat', 'olive', 'plum', 'navy'],
};
export function load() {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first run, or private browsing */ }
  if (!(saved.v >= 2)) { delete saved.sound; delete saved.music; saved.v = 2; } // sound used to be off to begin with
  const s = { ...DEFAULTS };
  for (const k in DEFAULTS) {
    const v = saved[k]; if (v === undefined || v === null) continue;
    if (ONE_OF[k]) { if (ONE_OF[k].includes(v)) s[k] = v; } else if (typeof DEFAULTS[k] === 'boolean') s[k] = !!v; else if (typeof DEFAULTS[k] === 'number') s[k] = k === 'v' ? 2 : Math.min(1, Math.max(0, Number.isFinite(+v) ? +v : DEFAULTS[k])); else s[k] = v;
  }
  for (const k of ['nightFrom', 'nightTo']) if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s[k])) s[k] = DEFAULTS[k];
  s.name = String(s.name).slice(0, 14); if (s.name === 'Pip') s.name = DEFAULTS.name; // its name before it was Claw'd
  s.pets = tidyPets(s.pets); s.schedule = tidySchedule(s.schedule);
  if (s.h24 === null) { try { s.h24 = /^h2[34]/.test(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle || ''); } catch { s.h24 = false; } }
  return s;
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked: carry on */ } }
