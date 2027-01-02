// Every sound is made here, in code: nothing to download, nothing to license.
//   fx   what the resident does      amb  rain, wind, thunder, birds, the city
//   mus  the lo-fi radio             all three meet in one master fader and a limiter
import { rand, pick, clamp, seeded } from './util.js';

const hz = (n) => 440 * 2 ** ((n - 69) / 12);

/* Each tape is eight bars of [bass, chord] with a scale that sits well on top. */
const TAPES = {
  home: { bpm: 74, drums: 1, scale: [67, 69, 72, 74, 76, 79, 81, 84], bars: [[41, [57, 60, 64, 67]], [40, [55, 59, 62, 67]], [38, [57, 60, 64, 65]], [43, [53, 57, 59, 64]], [36, [55, 59, 62, 64]], [45, [55, 60, 64, 67]], [38, [53, 57, 60, 64]], [43, [53, 57, 60, 62]]] },
  morning: { bpm: 82, drums: 1, scale: [67, 69, 71, 74, 76, 79, 81, 83], bars: [[43, [54, 57, 59, 62]], [40, [55, 59, 62, 66]], [45, [55, 60, 64, 67]], [38, [54, 60, 64, 69]], [43, [54, 59, 62, 69]], [48, [55, 59, 64, 67]], [45, [55, 60, 64, 71]], [38, [55, 60, 64, 66]]] },
  rainy: { bpm: 66, drums: 0.8, scale: [64, 67, 69, 72, 74, 76, 79, 81], bars: [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [36, [52, 55, 59, 62]], [45, [55, 59, 60, 64]], [41, [52, 57, 60, 67]], [40, [50, 55, 59, 62]], [38, [53, 57, 60, 64]], [40, [50, 56, 59, 62]]] },
  sleepy: { bpm: 56, drums: 0, scale: [67, 69, 72, 74, 76, 79, 84, 86], bars: [[41, [55, 57, 60, 64]], [41, [55, 57, 60, 64]], [36, [55, 59, 62, 64]], [36, [55, 59, 62, 64]], [38, [53, 57, 60, 64]], [38, [53, 57, 60, 64]], [46, [53, 57, 60, 62]], [46, [53, 57, 62, 65]]] },
};
export const TAPE_NAMES = { auto: 'Suits the moment', home: 'Living room', morning: 'Morning', rainy: 'Rainy day', sleepy: 'Sleepy' };

/* Every sound belongs to one of these, and each has its own slider in settings. */
export const LEVELS = {
  weather: { vRain: 'Rain', vWind: 'Wind', vThunder: 'Thunder', vNature: 'Birds and crickets', vCity: 'City and cars', vTv: 'TV' },
  effects: { vSteps: 'Footsteps', vTyping: 'Typing and clicks', vVoice: "Voice", vKitchen: 'Coffee and cooking', vPets: 'Pets', vOther: 'Everything else' },
};
export const LEVEL_KEYS = Object.values(LEVELS).flatMap(Object.keys);
export const LEVEL_DEFAULT = 0.7;
const BALANCE = { vSteps: 1.6, vTyping: 1.6, vKitchen: 1.3, vVoice: 0.75 }; // so that equal sliders sound about equal
const OWNER = {};
for (const [k, list] of Object.entries({ vSteps: 'step land hop', vTyping: 'key click', vVoice: 'say mumble yawn stretch giggle eep breath sneeze', vKitchen: 'brew sip fridge crunch chop sizzle plate water', vPets: 'meow woof yip squeak chirp snuffle quack' })) for (const n of list.split(' ')) OWNER[n] = k;

export class Sound {
  constructor() { this.ctx = null; this.at = 0; this.o = { muted: false, sound: true, ambience: true, music: true, vFx: 0.8, vAmb: 0.8, vMus: 0.6, tape: 'auto', quiet: true, silent: false }; this.env = {}; this.due = {}; this.peek = {}; for (const k of LEVEL_KEYS) this.o[k] = LEVEL_DEFAULT; }
  get wanted() { const o = this.o; return !o.muted && (o.sound || o.ambience || o.music); }
  get running() { return this.ctx?.state === 'running'; }

  /** Phones only allow sound after a finished touch, so this is called from every one. */
  unlock() {
    if (!this.wanted || (typeof document !== 'undefined' && document.hidden)) return;
    if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.build(new A({ latencyHint: 'playback' })); }
    clearTimeout(this.nap); if (!this.running) this.ctx.resume?.().catch(() => {});
    this.mix();
  }
  sleep() { this.ctx?.suspend?.().catch(() => {}); }
  /** New settings. Fades rather than cuts, then lets the audio hardware rest if nothing is wanted. */
  set(o) {
    Object.assign(this.o, o);
    // "ambient" obeys the silent switch and plays alongside other apps; "playback" ignores the switch.
    try { if (navigator.audioSession) navigator.audioSession.type = this.o.silent && this.wanted ? 'playback' : 'ambient'; } catch { /* older iOS */ }
    clearTimeout(this.nap); if (this.ctx) { this.mix(); if (!this.wanted) this.nap = setTimeout(() => { if (!this.wanted) this.sleep(); }, 900); }
  }

  /* ================= the desk ================= */
  build(c) {
    this.ctx = c; const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 14; lim.knee.value = 6; lim.attack.value = 0.003; lim.release.value = 0.22; lim.connect(c.destination);
    this.master = G(0, lim); this.fx = G(0, this.master); this.amb = G(0, this.master); this.mus = G(0, this.master);
    this.white = this.loop(3, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.pink = this.loop(5, (d) => { let a = 0, b = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; e = 0.57 * e + w * 1.0527; d[i] = (a + b + e + w * 0.1848) * 0.16; } });
    this.brown = this.loop(6, (d) => { let a = 0; for (let i = 0; i < d.length; i++) { a = (a + (Math.random() * 2 - 1) * 0.06) * 0.996; d[i] = a; } });
    // a small wooden room
    const n = (c.sampleRate * 1.5) | 0, imp = c.createBuffer(2, n, c.sampleRate); for (const ch of [0, 1]) { const d = imp.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.35; d[i] = lp * (1 - i / n) ** 5; } }
    this.room = c.createConvolver(); this.room.buffer = imp; const fxWet = G(0.16, this.fx); this.fxIn = G(1, this.fx); this.roomFx = G(1); this.fxIn.connect(this.roomFx).connect(this.room); this.room.connect(fxWet);
    this.trim = {}; for (const [group, to] of [['weather', this.amb], ['effects', this.fxIn]]) for (const k in LEVELS[group]) this.trim[k] = G(1, to);
    this.buildWeather(G); this.buildRadio(G, imp); this.mix(true);
  }
  mix(now) {
    if (!this.ctx) return; const o = this.o, hush = this.env.night || (o.quiet && this.env.asleep), to = (g, v, s) => { if (now) g.gain.value = v; else g.gain.setTargetAtTime(v, this.ctx.currentTime, s); }, cur = (v) => v * v * 1.25; // sliders feel even when squared
    for (const k of LEVEL_KEYS) to(this.trim[k], (o[k] / LEVEL_DEFAULT) ** 2 * (BALANCE[k] || 1), 0.06);
    to(this.master, this.wanted ? 1 : 0, 0.12); to(this.fx, o.sound ? cur(o.vFx) * (this.env.night ? 0 : hush ? 0.35 : 1) : 0, 0.12);
    to(this.amb, o.ambience ? cur(o.vAmb) * (hush ? 0.6 : 1) : 0, hush ? 2 : 0.3); to(this.mus, o.music && !hush ? cur(o.vMus) : 0, hush ? 5 : 0.35);
  }
  /** A looping stereo buffer whose end melts into its start. */
  loop(secs, fill, ch = 2) {
    const c = this.ctx, sr = c.sampleRate, n = (secs * sr) | 0, x = (0.25 * sr) | 0, b = c.createBuffer(ch, n, sr), t = new Float32Array(n + x);
    for (let k = 0; k < ch; k++) { t.fill(0); fill(t, k, sr); const d = b.getChannelData(k); d.set(t.subarray(0, n)); for (let i = 0; i < x; i++) { const q = (i / x) * Math.PI / 2; d[i] = t[i] * Math.sin(q) + t[n + i] * Math.cos(q); } }
    return b;
  }
  source(buf, to, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buf.duration); return s; }
  filter(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
  pan(p, to) { if (!this.ctx.createStereoPanner) return to; const n = this.ctx.createStereoPanner(); n.pan.value = p; n.connect(to); return n; }

  /* ================= small voices ================= */
  env1(g, t, vol, attack, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01)); }
  tone(f, dur, { type = 'sine', vol = 0.1, to, at = 0, attack = 0.005, out } = {}) {
    const c = this.ctx, t = c.currentTime + this.at + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    this.env1(g, t, vol, attack, dur); o.connect(g).connect(out || this.bus || this.fxIn); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(dur, { f = 1000, q = 1, vol = 0.1, type = 'bandpass', at = 0, to, attack = 0.01, out, buf } = {}) {
    const c = this.ctx, t = c.currentTime + this.at + at, s = c.createBufferSource(), g = c.createGain(), b = this.filter(type, f, q); s.buffer = buf || this.white; s.loop = true; b.frequency.setValueAtTime(f, t); if (to) b.frequency.linearRampToValueAtTime(to, t + dur);
    this.env1(g, t, vol, attack, dur); s.connect(b).connect(g).connect(out || this.bus || this.fxIn); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }
  /** A little creature voice: a wobbly vowel sliding from one pitch to another. */
  voice(f, to, dur, { vol = 0.08, at = 0, vowel = 900 } = {}) {
    const c = this.ctx, t = c.currentTime + this.at + at, o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), g = c.createGain(), b = this.filter('lowpass', vowel * 1.8, 2.5); o.type = 'triangle';
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); v.frequency.value = 7; vg.gain.value = f * 0.02; v.connect(vg).connect(o.frequency); b.frequency.setValueAtTime(vowel, t); b.frequency.linearRampToValueAtTime(vowel * 2, t + dur * 0.4); b.frequency.linearRampToValueAtTime(vowel * 0.8, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(b).connect(g).connect(this.bus || this.fxIn); for (const n of [o, v]) { n.start(t); n.stop(t + dur + 0.05); }
  }

  /* ================= what the resident does ================= */
  play(n, at = 0) {
    if (!this.o.sound || !this.ctx || !(this.running || this.offline)) return;
    const T = (...a) => this.tone(...a), N = (...a) => this.hiss(...a), V = (...a) => this.voice(...a); this.at = at; this.bus = this.trim[OWNER[n] || 'vOther'];
    FX[n]?.(T, N, V); this.at = 0; this.bus = null;
  }

  /* ================= weather and the world outside ================= */
  buildWeather(G) {
    // Rain is a soft wash plus thousands of separate little drops; the sill gets fewer, rounder ones.
    // A few dozen kinds of drop are worked out once, then scattered by the thousand.
    const drops = (d, sr, per, f0, f1, ms0, ms1, vol) => {
      const kinds = Array.from({ length: 36 }, () => { const w = rand(f0, f1) / sr * Math.PI * 2, dec = rand(ms0, ms1) * sr / 1000, len = (dec * 5) | 0; return Float32Array.from({ length: len }, (_, j) => Math.sin(j * w * (1 + j / len * 0.25)) * Math.exp(-j / dec) * Math.min(1, j / 6)); });
      for (let i = 0; i < (d.length / sr) * per; i++) { const k = kinds[(Math.random() * 36) | 0], q = (Math.random() * d.length) | 0, a = vol * Math.random() ** 3, len = Math.min(d.length - q, k.length); for (let j = 0; j < len; j++) d[q + j] += k[j] * a; }
    };
    this.rainBuf = this.loop(7, (d, ch, sr) => drops(d, sr, 420, 1700, 6500, 0.8, 3, 0.5)); this.sillBuf = this.loop(11, (d, ch, sr) => drops(d, sr, 9, 420, 1500, 5, 15, 0.7));
    const w = (this.w = { wash: G(0, this.trim.vRain), drops: G(0, this.trim.vRain), sill: G(0, this.trim.vRain), wind: G(0, this.trim.vWind), city: G(0, this.trim.vCity) });
    this.washLp = this.filter('lowpass', 2600, 0.4, w.wash); this.source(this.pink, this.filter('highpass', 260, 0.4, this.washLp)); this.source(this.rainBuf, this.filter('lowpass', 5200, 0.3, w.drops)); this.source(this.sillBuf, w.sill);
    const c = this.ctx, lfo = (f, d, p) => { const o = c.createOscillator(), g = G(d, p); o.frequency.value = f; o.connect(g); o.start(); };
    const gust = G(0.55, w.wind); lfo(0.071, 0.26, gust.gain); lfo(0.173, 0.18, gust.gain); const howl = this.filter('bandpass', 420, 1.1, gust); lfo(0.093, 150, howl.frequency); this.source(this.pink, howl, 0.8);
    const whis = G(0.16, w.wind), wf = this.filter('bandpass', 820, 14, whis); lfo(0.057, 230, wf.frequency); lfo(0.111, 0.13, whis.gain); this.source(this.pink, wf, 0.9);
    this.source(this.brown, this.filter('lowpass', 420, 0.3, this.filter('highpass', 90, 0.3, w.city)));
  }
  /** Called a few times a second with what is going on outside and in. */
  update(env) {
    const was = this.env.asleep, wasNight = this.env.night; this.env = env; if (!this.ctx || !(this.running || this.offline)) return;
    const now = this.ctx.currentTime, w = this.w, to = (g, v) => g.gain.setTargetAtTime(v, now, 0.8), { storm = 0, cloud = 0, dark = 0 } = env, seen = (k, v, least) => (this.peek[k] > now ? Math.max(v, least) : v), rain = seen('vRain', env.rain || 0, 0.6), wind = seen('vWind', env.wind || 0, 0.8);
    if (was !== env.asleep || wasNight !== env.night) this.mix();
    to(w.wash, rain * 0.3 + storm * 0.16); to(w.drops, Math.min(1, rain * 1.5) * 0.42); to(w.sill, Math.min(1, rain * 1.3) * 0.34); to(w.wind, wind * wind * 0.75); to(w.city, 0.1 * (1 - rain * 0.6)); this.washLp.frequency.setTargetAtTime(1500 + rain * 2300, now, 1);
    if (this.o.ambience) {
      const every = (k, a, b, fn) => { this.due[k] ??= now + rand(a, b) * 0.4; if (now >= this.due[k]) { this.due[k] = now + rand(a, b); fn(); } };
      if (rain < 0.15 && dark < 0.4 && cloud < 0.9) every('bird', 5, 17, () => this.bird());
      if (rain < 0.15 && dark > 0.8) every('cricket', 2.4, 5.5, () => this.cricket());
      every('car', 24, 70, () => { const g = this.pan(rand(-0.7, 0.7), this.trim.vCity); this.hiss(rand(4, 6), { f: 260, to: 520, q: 0.8, vol: rain > 0.3 ? 0.1 : 0.06, attack: 2.2, out: g, buf: this.pink }); });
      if (env.tv > 0.5) every('tv', 0.5, 1.7, () => this.telly());
    }
    this.pump(now + 2.6);
  }
  /** Let a slider be heard: a short taste of whatever it controls. */
  preview(k) {
    if (!this.running) return; const go = (n, times = 1, gap = 0.3) => { for (let i = 0; i < times; i++) this.play(n, i * gap); };
    ({
      vRain: () => { this.peek.vRain = this.ctx.currentTime + 3; }, vWind: () => { this.peek.vWind = this.ctx.currentTime + 4; }, vThunder: () => this.thunder(0.6), vNature: () => { this.bird(); this.at = 1; this.cricket(); this.at = 0; }, vTv: () => { this.telly(); this.at = 0.8; this.telly(); this.at = 0; },
      vCity: () => this.hiss(2.6, { f: 260, to: 560, q: 0.8, vol: 0.14, attack: 1, out: this.trim.vCity, buf: this.pink }),
      vSteps: () => go('step', 4, 0.26), vTyping: () => go('key', 7, 0.12), vVoice: () => go('say'), vKitchen: () => { go('chop', 4, 0.2); this.play('plate', 0.95); }, vPets: () => { go('meow'); setTimeout(() => this.running && this.play('woof'), 700); }, vOther: () => { this.play('page'); this.play('spark', 0.45); }, vFx: () => { go('step', 2, 0.26); this.play('say', 0.6); }, vAmb: () => { this.peek.vRain = this.ctx.currentTime + 3; },
    })[k]?.(); this.update(this.env);
  }
  bird() { const f = rand(2300, 3500), p = this.pan(rand(-0.8, 0.8), this.trim.vNature), n = 2 + ((Math.random() * 4) | 0), up = Math.random() < 0.5; for (let i = 0; i < n; i++) this.tone(f * rand(0.95, 1.08), rand(0.07, 0.13), { vol: rand(0.012, 0.028), to: f * (up ? 1.25 : 0.8), at: i * rand(0.13, 0.19), attack: 0.02, out: p }); }
  cricket() { const p = this.pan(rand(-0.9, 0.9), this.trim.vNature), f = rand(3900, 4300); for (let i = 0; i < 3; i++) this.tone(f, 0.045, { vol: 0.009, at: i * 0.06, attack: 0.015, out: p }); }
  telly() { const b = this.filter('bandpass', 700, 1.2, this.trim.vTv); let at = 0; const f = pick([130, 165, 210]); for (let i = 0; i < 2 + Math.random() * 5; i++) { const d = rand(0.07, 0.16); this.tone(f * rand(0.85, 1.25), d, { type: 'sawtooth', vol: 0.045, to: f * rand(0.8, 1.2), at, attack: 0.02, out: b }); at += d + rand(0.01, 0.05); } }
  /** near 0..1: a far grumble, or a crack overhead and a long roll. Shaped so phone speakers can carry it. */
  thunder(near, delay = 0) {
    if (!this.ctx || !this.o.ambience || !(this.running || this.offline)) return;
    const c = this.ctx, sr = 22050, secs = 5 + near * 2.5, n = (secs * sr) | 0, b = c.createBuffer(2, n, sr), r = Math.random;
    const rolls = Array.from({ length: 5 + ((near * 5) | 0) }, (_, i) => [i ? r() ** 1.4 * secs * 0.62 : 0.02, rand(0.25, 0.9), i ? rand(0.3, 0.85) : 0.6 + near * 0.4]);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lo = 0, lo2 = 0, crack = 0, e = 0, k = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, w = r() * 2 - 1;
        if (!(i & 63)) { let q = 0; for (const [s, len, v] of rolls) if (t > s) q += v * Math.min(1, (t - s) * 22) * Math.exp(-(t - s) / len); e += (q - e) * 0.5; k = 0.05 + near * 0.1 * Math.exp(-t * 1.3); }
        lo += (w - lo) * k; lo2 += (lo - lo2) * k * 1.6;
        crack = t < 0.7 && near > 0.55 ? w * (r() < 0.03 + 0.5 * Math.exp(-t * 14) ? 1 : 0.12) * Math.exp(-t * 7) * (near - 0.4) : 0;
        d[i] = Math.tanh(lo2 * e * 9 + crack) * Math.min(1, (secs - t) * 1.2) * 0.8;
      }
    }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 0.3 + near * 0.6; s.connect(this.filter('highpass', 55, 0.5, g)); g.connect(this.pan(rand(-0.4, 0.4), this.trim.vThunder)); s.start(c.currentTime + this.at + delay);
  }

  /* ================= the radio ================= */
  buildRadio(G, imp) {
    const c = this.ctx, tape = this.filter('lowpass', 5600, 0.4, this.mus), wow = c.createDelay(0.1); wow.delayTime.value = 0.02; wow.connect(tape);
    for (const [f, d] of [[0.43, 0.0011], [5.3, 0.00007]]) { const o = c.createOscillator(), g = G(d, wow.delayTime); o.frequency.value = f; o.connect(g); o.start(); }
    const rev = c.createConvolver(); rev.buffer = imp; rev.connect(G(0.3, wow));
    this.keys = G(1, wow); this.keys.connect(rev); this.drums = G(1, wow);
    const dust = this.loop(9, (d, ch, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.012; for (let i = 0; i < 9 * 7; i++) { const p = (Math.random() * d.length) | 0, a = Math.random() ** 3 * 0.34; for (let j = 0; j < 40 && p + j < d.length; j++) d[p + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 7); } });
    this.dust = G(0, this.mus); this.source(dust, this.filter('bandpass', 2600, 0.3, this.dust)); this.bar = 0; this.next = 0;
  }
  which() { const e = this.env, h = e.hour ?? 14; if (this.o.tape !== 'auto') return this.o.tape; return h >= 21.5 || h < 5 ? 'sleepy' : (e.rain || 0) > 0.3 ? 'rainy' : h < 11 ? 'morning' : 'home'; }
  /** Write the music a couple of seconds ahead of the needle. */
  pump(until) {
    const on = this.o.music && !this.env.night && !(this.o.quiet && this.env.asleep), now = this.ctx.currentTime; this.dust.gain.setTargetAtTime(on ? 0.5 : 0, now, 0.4);
    if (!on) { this.next = 0; return; }
    if (this.next < now) { this.next = now + 0.15; this.bar = 0; }
    while (this.next < until) this.playBar();
  }
  key(n, at, dur, vol) { // a soft electric piano: one sine leaning on another
    const c = this.ctx, f = hz(n), o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(); o.frequency.value = f; m.frequency.value = f * 2.002; mg.gain.setValueAtTime(f * 1.5 * (0.5 + vol * 5), at); mg.gain.exponentialRampToValueAtTime(f * 0.06, at + 0.5); m.connect(mg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(vol * 0.42, at + Math.min(0.7, dur * 0.4)); g.gain.exponentialRampToValueAtTime(vol * 0.13, at + dur); g.gain.linearRampToValueAtTime(0.0001, at + dur + 0.25); o.connect(g).connect(this.keys); for (const x of [o, m]) { x.start(at); x.stop(at + dur + 0.3); }
  }
  playBar() {
    const i = this.bar % 8; if (!i) { this.tape = TAPES[this.which()] || TAPES.home; this.side = (this.bar / 8) | 0; if (this.side % 2 === 0) this.tune = this.compose(this.tape); }
    const P = this.tape, beat = 60 / P.bpm, t0 = this.next, [bass, chord] = P.bars[i], slow = !P.drums, base = this.ctx.currentTime, hum = () => rand(-0.008, 0.012), out = this.drums;
    const o = (at) => ({ at: at - base - this.at, out });
    chord.forEach((n, k) => this.key(n, t0 + 0.01 + k * (slow ? 0.07 : 0.018) + Math.abs(hum()), beat * (slow ? 4.1 : 2.6), 0.095)); if (!slow) chord.slice(1).forEach((n, k) => this.key(n, t0 + beat * 2.56 + k * 0.012 + Math.abs(hum()), beat * 1.45, 0.055));
    // bass, with a quiet octave above so a phone speaker can find it
    for (const [b, d, n] of slow ? [[0, 3.6, bass]] : [[0, 1.5, bass], [2.56, 1.1, i % 4 === 3 ? bass + 7 : bass]]) { this.tone(hz(n), beat * d, { vol: 0.13, attack: 0.02, ...o(t0 + b * beat) }); this.tone(hz(n + 12), beat * d * 0.8, { type: 'triangle', vol: 0.085, attack: 0.02, ...o(t0 + b * beat) }); }
    const drums = P.drums && !(this.side % 4 === 0 && i < 2) && !(this.side % 4 === 3 && i > 3);
    if (drums) {
      const v = P.drums, sw = 0.09; for (const b of i % 2 ? [0, 1.5 + sw, 2.56] : [0, 2.56]) { this.tone(125, 0.2, { vol: 0.3 * v, to: 48, ...o(t0 + b * beat) }); this.hiss(0.02, { f: 1500, vol: 0.05 * v, ...o(t0 + b * beat) }); this.keys.gain.setTargetAtTime(0.74, t0 + b * beat, 0.02); this.keys.gain.setTargetAtTime(1, t0 + b * beat + 0.12, 0.12); }
      for (const b of [1, 3]) { const h = Math.abs(hum()); this.hiss(0.17, { f: 1900, q: 0.5, vol: 0.17 * v, attack: 0.004, ...o(t0 + b * beat + h) }); this.tone(190, 0.08, { vol: 0.07 * v, to: 140, ...o(t0 + b * beat + h) }); }
      for (let b = 0; b < 8; b++) if (Math.random() < 0.88) this.hiss(b === 7 && i % 4 === 3 ? 0.16 : 0.045, { f: 6800, q: 0.9, vol: (b % 2 ? 0.05 : 0.08) * v * rand(0.8, 1.1), attack: 0.003, ...o(t0 + (b / 2 + (b % 2 ? sw : 0)) * beat) });
    }
    if (slow || this.side % 4 !== 0 || i > 3) for (const [bar, b, n, d] of this.tune) if (bar === i) this.key(n, t0 + b * beat + Math.abs(hum()), beat * d, slow ? 0.065 : 0.095);
    this.next += beat * 4; this.bar++;
  }
  /** A short phrase, answered, repeated and then left alone: enough shape to feel like a tune. */
  compose({ scale, drums, bars }) {
    const r = seeded((Math.random() * 1e9) | 0), notes = []; let s = 3 + ((r() * 3) | 0);
    const phrase = () => { const out = []; let b = r() < 0.5 ? 0.5 : 1; while (b < 6.5) { s = clamp(s + pick([-2, -1, -1, 1, 1, 2]), 0, scale.length - 1); const d = pick(drums ? [0.5, 0.5, 1, 1.5] : [1.5, 2, 2.5]); out.push([b, s, d]); b += d + (r() < 0.3 ? 1 : 0); } return out; };
    const a = phrase(), b = phrase(), put = (from, ph, end) => ph.forEach(([q, k, d], n) => {
      const bar = from + ((q / 4) | 0); let note = scale[n === ph.length - 1 && end != null ? end : k]; const ch = bars[bar][1];
      if (ch.some((c) => (((note - c) % 12) + 12) % 12 === 11 || (((note - c) % 12) + 12) % 12 === 1)) note = ch[2] + 12; // rub against the chord? take one of its notes instead
      const swing = q % 1 ? 0.09 : 0; notes.push([bar, (q % 4) + swing, note, d * 1.4 + 0.4]);
    });
    put(0, a); put(2, b); put(4, a, 4); if (r() < 0.45) put(6, b.slice(0, 2), 3); return notes;
  }
}

/* T = tone, N = noise, V = creature voice. Kept above 150 Hz where it matters: phones have tiny speakers. */
const FX = {
  step: (T, N) => { T(rand(190, 230), 0.07, { vol: 0.07, to: 110 }); N(0.03, { f: rand(700, 1000), q: 1, vol: 0.05 }); },
  land: (T, N) => { T(210, 0.14, { vol: 0.16, to: 90 }); N(0.06, { f: 500, vol: 0.08 }); },
  hop: (T) => T(260, 0.14, { vol: 0.05, to: 470, type: 'triangle' }),
  key: (T, N) => { const big = Math.random() < 0.14; N(0.018, { f: big ? 1500 : rand(2300, 3400), q: 1.6, vol: 0.13, attack: 0.001 }); T(big ? 240 : rand(330, 430), 0.03, { vol: 0.035, attack: 0.001 }); N(0.012, { f: 4200, q: 2, vol: 0.04, at: 0.055, attack: 0.001 }); },
  click: (T, N) => { N(0.014, { f: 2600, q: 2, vol: 0.3, attack: 0.001 }); T(820, 0.03, { vol: 0.05 }); N(0.012, { f: 1900, q: 2, vol: 0.16, at: 0.07, attack: 0.001 }); },
  tap: (T) => T(520, 0.1, { vol: 0.08, to: 780 }), pop: (T) => T(300, 0.12, { vol: 0.14, to: 900 }),
  say: (T, N, V) => { let at = 0; for (let i = 0; i < 3; i++) { const f = rand(340, 480), d = rand(0.07, 0.11); V(f, f * rand(0.85, 1.25), d, { vol: 0.1, at, vowel: rand(700, 1300) }); at += d + 0.015; } },
  mumble: (T, N, V) => { V(200, 170, 0.22, { vol: 0.12, vowel: 500 }); V(190, 150, 0.3, { vol: 0.1, at: 0.24, vowel: 450 }); },
  yawn: (T, N, V) => { V(330, 520, 0.6, { vol: 0.07, at: 0.3, vowel: 700 }); V(520, 230, 1.1, { vol: 0.08, at: 0.86, vowel: 900 }); N(1.5, { f: 900, to: 500, q: 0.8, vol: 0.03, at: 0.5, attack: 0.5 }); },
  stretch: (T, N, V) => V(290, 430, 0.9, { vol: 0.05, at: 0.35, vowel: 480 }),
  giggle: (T, N, V) => { for (let i = 0; i < 5; i++) V(rand(480, 560) + i * 16, 420, 0.085, { vol: 0.1, at: i * 0.12, vowel: 1300 }); },
  meow: (T, N, V) => { const f = rand(520, 640); V(f, f * 1.45, 0.16, { vol: 0.08, vowel: 900 }); V(f * 1.45, f * 0.85, 0.34, { vol: 0.09, at: 0.15, vowel: 1500 }); },
  woof: (T, N, V) => { for (let i = 0; i < 2; i++) { V(rand(260, 300), 130, 0.13, { vol: 0.15, at: i * 0.24, vowel: 800 }); N(0.06, { f: 700, vol: 0.05, at: i * 0.24 }); } },
  yip: (T, N, V) => { for (let i = 0; i < 2; i++) V(rand(700, 800), 1150, 0.09, { vol: 0.09, at: i * 0.16, vowel: 1700 }); },
  squeak: (T) => { for (let i = 0; i < 2; i++) T(rand(1500, 1750), 0.07, { vol: 0.045, at: i * 0.12, to: 2200 }); },
  chirp: (T) => { for (let i = 0; i < 3; i++) T(980 + i * 90, 0.09, { vol: 0.05, at: i * 0.11, to: 1300 + i * 60, type: 'triangle' }); },
  snuffle: (T, N) => { for (let i = 0; i < 4; i++) N(0.08, { f: rand(900, 1300), q: 2, vol: 0.06, at: i * 0.13, attack: 0.03 }); },
  quack: (T, N, V) => { for (let i = 0; i < 2; i++) { T(310, 0.13, { vol: 0.045, at: i * 0.2, to: 210, type: 'sawtooth' }); V(340, 220, 0.13, { vol: 0.08, at: i * 0.2, vowel: 1300 }); } },
  eep: (T, N, V) => V(520, 980, 0.16, { vol: 0.13, vowel: 1500 }),
  breath: (T, N) => { N(0.85, { f: 520, to: 760, q: 1.2, vol: 0.035, attack: 0.45 }); N(1, { f: 620, to: 380, q: 1.2, vol: 0.028, at: 0.9, attack: 0.25 }); },
  happy: (T) => [523, 659, 784].forEach((f, i) => T(f, 0.2, { vol: 0.07, at: i * 0.07, type: 'triangle' })), spark: (T) => [1318, 1760, 2093].forEach((f, i) => T(f, 0.35, { vol: 0.035, at: i * 0.07 })),
  brew: (T, N) => { for (let i = 0; i < 3; i++) N(0.22, { f: 2300, q: 0.7, vol: 0.09, at: i * 0.24, attack: 0.02 }); T(118, 6.6, { type: 'sawtooth', vol: 0.016, attack: 0.4, at: 0.9 }); N(6.4, { f: 520, to: 1400, q: 1.2, vol: 0.11, attack: 0.8, at: 0.9 }); for (let i = 0; i < 16; i++) T(rand(420, 900), 0.05, { vol: 0.022, to: rand(700, 1300), at: 1.4 + i * 0.35 + rand(0.2) }); N(0.7, { f: 5200, to: 3000, q: 0.6, vol: 0.05, at: 7.2, attack: 0.05 }); },
  sip: (T, N) => { N(0.42, { f: 1500, to: 2900, q: 4, vol: 0.09, at: 0.5, attack: 0.22 }); T(300, 0.09, { vol: 0.05, to: 170, at: 1.05 }); },
  fridge: (T, N) => { T(170, 0.14, { vol: 0.16, to: 100 }); N(0.24, { f: 800, vol: 0.09 }); for (let i = 0; i < 3; i++) T(rand(1900, 2700), 0.12, { vol: 0.018, at: 0.16 + i * 0.07 }); T(120, 1.6, { type: 'triangle', vol: 0.035, attack: 0.3, at: 0.2 }); },
  crunch: (T, N) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) N(0.03, { f: rand(1200, 3000), q: 1, vol: 0.13, at: i * 0.3 + j * rand(0.02, 0.035), attack: 0.002 }); },
  chop: (T, N) => { N(0.025, { f: 1300, vol: 0.22, attack: 0.001 }); T(260, 0.06, { vol: 0.11, to: 170 }); },
  sizzle: (T, N) => { N(7, { f: 5000, q: 0.6, vol: 0.05, attack: 0.3 }); for (let i = 0; i < 34; i++) N(0.02, { f: rand(2600, 6000), q: 2, vol: rand(0.03, 0.1), at: rand(6.5), attack: 0.001 }); },
  plate: (T) => { T(1900, 0.3, { vol: 0.045 }); T(2540, 0.34, { vol: 0.03, at: 0.02 }); T(3810, 0.2, { vol: 0.012, at: 0.02 }); },
  water: (T, N) => { N(3.6, { f: 1900, q: 0.6, vol: 0.09, attack: 0.3 }); for (let i = 0; i < 16; i++) T(rand(500, 1100), 0.06, { vol: 0.025, to: rand(900, 1600), at: rand(3.2) }); },
  sweep: (T, N) => N(0.36, { f: 2800, to: 1500, q: 0.7, vol: 0.1, attack: 0.12 }), page: (T, N) => { N(0.26, { f: 2200, to: 4600, q: 0.7, vol: 0.1, attack: 0.1 }); N(0.06, { f: 1500, vol: 0.06, at: 0.27 }); },
  brush: (T, N) => { for (let i = 0; i < 22; i++) N(0.11, { f: i % 2 ? 2900 : 3800, q: 1.4, vol: 0.045, at: i * 0.27, attack: 0.03 }); },
  sneeze: (T, N, V) => { V(360, 620, 0.3, { vol: 0.07, at: -0 }); N(0.26, { f: 1900, to: 700, q: 0.6, vol: 0.28, at: 0.34 }); V(720, 300, 0.2, { vol: 0.13, at: 0.34, vowel: 1400 }); },
  whoosh: (T, N) => N(0.8, { f: 700, to: 2200, vol: 0.1, attack: 0.3 }), dizzy: (T) => { for (let i = 0; i < 5; i++) T(600 - i * 70, 0.16, { vol: 0.06, at: i * 0.14, to: 520 - i * 70 }); },
};
export const FX_NAMES = Object.keys(FX);
