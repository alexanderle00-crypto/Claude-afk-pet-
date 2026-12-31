// Make-believe weather for the city outside. No location and no internet: the "auto"
// forecast is dreamt up from the date, so every day has its own, and it holds all day.
import { clamp, lerp, mix, rgb, rand, step } from './util.js';

export const WEATHER = { auto: 'Changes by itself', clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Storm' };
const LEVEL = {
  clear: { cloud: 0, rain: 0, storm: 0, wind: 0.1 },
  cloudy: { cloud: 0.66, rain: 0, storm: 0, wind: 0.3 },
  rain: { cloud: 0.86, rain: 0.6, storm: 0, wind: 0.32 },
  storm: { cloud: 1, rain: 1, storm: 1, wind: 0.9 },
};
const hash = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

/** The invented forecast: a new spell every three hours, mostly fair. */
export function forecast(d) {
  const day = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), r = hash(day * 8 + ((d.getHours() / 3) | 0));
  return r < 0.52 ? 'clear' : r < 0.69 ? 'cloudy' : r < 0.91 ? 'rain' : 'storm';
}

export class Weather {
  constructor() { Object.assign(this, LEVEL.clear, { kind: 'clear', flash: 0, bolt: null, wait: 6, moving: false, onBolt: null, ready: false }); }
  update(dt, kind, calm) {
    if (!LEVEL[kind]) kind = 'clear';
    this.kind = kind; const to = LEVEL[kind], k = this.ready ? 1 - Math.exp(-dt / 5) : 1; this.ready = true; this.moving = false;
    for (const n in to) { const d = to[n] - this[n]; if (Math.abs(d) < 0.004) this[n] = to[n]; else { this[n] += d * k; this.moving = true; } }
    // One soft swell of light per strike, never a strobe, and none at all in calm mode.
    this.flash = Math.max(0, this.flash - dt * 1.7); if (this.flash === 0) this.bolt = null;
    if (this.storm > 0.6 && (this.wait -= dt) <= 0) {
      this.wait = rand(11, 34); const near = rand();
      if (!calm) { this.flash = 0.4 + near * 0.6; if (near > 0.45) this.bolt = makeBolt(); }
      this.onBolt?.(near, lerp(4.2, 0.5, near));
    }
  }
}
function makeBolt() { const pts = [[rand(0.2, 0.8), 0]]; for (let i = 1; i <= 9; i++) pts.push([pts[i - 1][0] + rand(-0.06, 0.06), i / 9]); return { pts, fork: 3 + ((rand() * 3) | 0), dir: rand() < 0.5 ? -1 : 1 }; }

/** What clouds do to the light: greyer, dimmer, and dark enough that the lamps come on for rain. */
export function weathered(sky, w) {
  const c = w.cloud, o = { ...sky, cloud: c, rain: w.rain, storm: w.storm, wind: w.wind }; if (c < 0.004) return o;
  const dull = (col, k, dim) => { const [r, g, b] = rgb(col), l = (r * 0.3 + g * 0.59 + b * 0.11) * dim; return mix(col, [l * 0.93, l * 0.99, Math.min(255, l * 1.09)], c * k); };
  const gloom = 1 - w.rain * 0.16 - w.storm * 0.16;
  o.top = dull(sky.top, 0.92, 0.94 * gloom); o.mid = dull(sky.mid, 0.92, 0.86 * gloom); o.low = dull(sky.low, 0.92, 0.84 * gloom);
  o.out = dull(sky.out, 0.8, 0.82 * gloom); o.amb = dull(sky.amb, 0.55, 0.84 * gloom); o.sun = dull(sky.sun, 0.7, 1);
  o.beam = sky.beam * (1 - c * 0.84); o.star = sky.star * (1 - c); o.win = clamp(Math.max(sky.win, w.rain * 0.4 + w.storm * 0.25));
  o.dark = Math.max(sky.dark, step(0, 0.55, w.rain) * 0.46 + w.storm * 0.3);
  return o;
}
