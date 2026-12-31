// What the sky and the sun are doing at any minute of the day.
import { lerp, mix, clamp } from './util.js';

/*
 * Keyframes sit on a "solar clock": 6 is sunrise, 12 is noon, 18 is sunset.
 * Real time is warped onto it, so summer evenings really do stay light.
 *  top/mid/low  sky gradient       out   light falling on the city
 *  amb          light in the room  sun   colour of the beam through the glass
 *  beam         beam strength      star  stars      win  lit city windows
 *  dark         how much the lamps are wanted
 */
const K = [
  { h: 0, top: '#0b1026', mid: '#1a2143', low: '#3b3558', out: '#2c3357', amb: '#514b6c', sun: '#7f9cf0', beam: 0.34, star: 1, win: 0.7, dark: 1 },
  { h: 4.6, top: '#101734', mid: '#262c54', low: '#564766', out: '#363c62', amb: '#4f4a6a', sun: '#8aa3ea', beam: 0.26, star: 0.85, win: 0.45, dark: 1 },
  { h: 5.7, top: '#34406f', mid: '#8a6d8e', low: '#f0a07a', out: '#7a6780', amb: '#80707f', sun: '#ffb184', beam: 0.12, star: 0.15, win: 0.4, dark: 0.65 },
  { h: 6.5, top: '#6e8dba', mid: '#e2b59f', low: '#ffd79a', out: '#c79a88', amb: '#c0a798', sun: '#ffc07a', beam: 0.6, star: 0, win: 0.16, dark: 0.2 },
  { h: 8, top: '#7fb0d6', mid: '#bfd8de', low: '#fdebc8', out: '#ead2b4', amb: '#e6d3bb', sun: '#ffdc9c', beam: 0.62, star: 0, win: 0.02, dark: 0 },
  { h: 12, top: '#6fa9d8', mid: '#a9d0e4', low: '#e6eee4', out: '#f6ead6', amb: '#f4e8d6', sun: '#fff0cc', beam: 0.42, star: 0, win: 0, dark: 0 },
  { h: 15.5, top: '#76a6cf', mid: '#c4d2d0', low: '#fbe3b8', out: '#f2d9b4', amb: '#ead4b6', sun: '#ffdd98', beam: 0.58, star: 0, win: 0.02, dark: 0 },
  { h: 17.1, top: '#6f7fae', mid: '#e8a583', low: '#ffc277', out: '#e0a07c', amb: '#c39d86', sun: '#ff9f55', beam: 0.75, star: 0, win: 0.22, dark: 0.3 },
  { h: 18, top: '#4b4f86', mid: '#c26f74', low: '#ff9a5c', out: '#a06a72', amb: '#8d6f7c', sun: '#ff7f4e', beam: 0.38, star: 0.05, win: 0.6, dark: 0.7 },
  { h: 19, top: '#1f2650', mid: '#54477a', low: '#b8697a', out: '#544c78', amb: '#5d5273', sun: '#a58fd0', beam: 0.08, star: 0.5, win: 0.95, dark: 1 },
  { h: 20.4, top: '#0e1530', mid: '#222a52', low: '#56456a', out: '#363b64', amb: '#554e6e', sun: '#7f9cf0', beam: 0.27, star: 0.95, win: 1, dark: 1 },
  { h: 24, top: '#0b1026', mid: '#1a2143', low: '#3b3558', out: '#2c3357', amb: '#514b6c', sun: '#7f9cf0', beam: 0.34, star: 1, win: 0.7, dark: 1 },
];
const COLORS = ['top', 'mid', 'low', 'out', 'amb', 'sun'];
const NUMS = ['beam', 'star', 'win', 'dark'];

const SOUTH = /^(Australia|Antarctica)\/|Auckland|Sao_Paulo|Buenos_Aires|Argentina|Santiago|Montevideo|Johannesburg|Lima|La_Paz|Asuncion|Harare|Maputo|Windhoek|Chatham|Hobart/;

/** Rough sunrise and sunset from the date and timezone alone: no location needed. */
export function sunTimes(date, zone = '') {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = (date - start) / 864e5;
  let k = Math.cos(((day + 10) / 365) * Math.PI * 2); // +1 midwinter, -1 midsummer (north)
  if (SOUTH.test(zone)) k = -k;
  return { rise: 6.4 + k * 1.4, set: 18.6 - k * 1.8 };
}

/** Warp a real hour onto the solar clock. */
export function solarHour(h, rise, set) {
  if (h < rise) return (h / rise) * 6;
  if (h < set) return 6 + ((h - rise) / (set - rise)) * 12;
  return 18 + ((h - set) / (24 - set)) * 6;
}

export function skyAt(solar) {
  const s = ((solar % 24) + 24) % 24;
  let i = 0;
  while (i < K.length - 2 && K[i + 1].h <= s) i++;
  const a = K[i], b = K[i + 1], t = clamp((s - a.h) / (b.h - a.h));
  const o = { solar: s };
  for (const c of COLORS) o[c] = mix(a[c], b[c], t);
  for (const n of NUMS) o[n] = lerp(a[n], b[n], t);
  o.day = s > 6 && s < 18.2;
  o.arc = o.day ? (s - 6) / 12 : ((s + 6) % 24) / 12; // 0..1 across the sky for sun or moon
  return o;
}
export const PRESETS = { day: 13.5, golden: 17.3, night: 22 };
