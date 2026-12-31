// All sound is synthesised here: no files to download, nothing to license.
import { rand, pick } from './util.js';

export class Sound {
  constructor() { this.on = false; this.music = false; this.ctx = null; }
  /** Browsers only allow sound after a touch, so this is called from one. */
  unlock() {
    if (!this.on && !this.music) return;
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const c = (this.ctx = new A()); this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }
  sleep() { this.ctx?.suspend?.().catch(() => {}); }
  set(on, music) { this.on = on; this.music = music; if (on || music) { this.unlock(); if (music) this.startMusic(); else this.stopMusic(); } else { this.stopMusic(); this.sleep(); } }

  tone(f, dur, { type = 'sine', vol = 0.1, to, at = 0, attack = 0.005, out } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out || this.out); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(dur, { f = 1000, q = 1, vol = 0.1, type = 'bandpass', at = 0, to, attack = 0.01, out } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.linearRampToValueAtTime(to, t + dur); b.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(out || this.out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  play(n) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
    const T = (...a) => this.tone(...a), N = (...a) => this.hiss(...a);
    ({
      step: () => T(rand(150, 180), 0.06, { vol: 0.035, to: 90 }), land: () => T(150, 0.12, { vol: 0.09, to: 70 }), key: () => N(0.025, { f: rand(1900, 3000), q: 2, vol: 0.05 }),
      click: () => { N(0.02, { f: 2600, q: 3, vol: 0.14 }); T(900, 0.03, { vol: 0.03 }); }, tap: () => T(520, 0.09, { vol: 0.07, to: 760 }), pop: () => T(300, 0.12, { vol: 0.12, to: 900 }),
      say: () => { for (let i = 0; i < 3; i++) T(rand(330, 460), 0.07, { type: 'triangle', vol: 0.055, at: i * 0.075, to: rand(360, 540) }); }, mumble: () => { for (let i = 0; i < 2; i++) T(rand(170, 210), 0.16, { type: 'triangle', vol: 0.06, at: i * 0.18, to: 150 }); },
      happy: () => [523, 659, 784].forEach((f, i) => T(f, 0.16, { vol: 0.06, at: i * 0.06, type: 'triangle' })), spark: () => [1318, 1760, 2093].forEach((f, i) => T(f, 0.3, { vol: 0.03, at: i * 0.07 })),
      brew: () => { N(7.4, { f: 420, to: 1150, q: 1.4, vol: 0.09, attack: 0.5 }); T(74, 7, { type: 'sawtooth', vol: 0.012, attack: 0.3 }); }, sip: () => N(0.5, { f: 1500, to: 2600, q: 5, vol: 0.05, at: 0.6, attack: 0.2 }),
      fridge: () => { T(95, 0.16, { vol: 0.13, to: 60 }); N(0.2, { f: 700, vol: 0.05 }); }, crunch: () => { for (let i = 0; i < 4; i++) N(0.05, { f: rand(1200, 2400), q: 1, vol: 0.09, at: i * 0.09 }); }, chop: () => { N(0.03, { f: 900, vol: 0.12 }); T(210, 0.05, { vol: 0.06, to: 140 }); },
      sizzle: () => N(7, { f: 5200, q: 0.7, vol: 0.03, attack: 0.3 }), plate: () => { T(1900, 0.25, { vol: 0.04 }); T(2540, 0.3, { vol: 0.025, at: 0.02 }); }, water: () => N(3.6, { f: 1700, q: 0.8, vol: 0.05, attack: 0.3 }),
      sweep: () => N(0.34, { f: 2600, to: 1500, q: 0.8, vol: 0.05, attack: 0.1 }), page: () => N(0.3, { f: 2400, to: 4200, q: 0.8, vol: 0.05, attack: 0.08 }), brush: () => { for (let i = 0; i < 22; i++) N(0.1, { f: i % 2 ? 3000 : 3700, q: 1.6, vol: 0.022, at: i * 0.27 }); },
      sneeze: () => { N(0.28, { f: 1700, to: 600, q: 0.7, vol: 0.2 }); T(620, 0.2, { type: 'triangle', vol: 0.1, to: 260 }); }, whoosh: () => N(0.8, { f: 700, to: 2000, vol: 0.06, attack: 0.3 }), dizzy: () => { for (let i = 0; i < 5; i++) T(600 - i * 70, 0.16, { vol: 0.05, at: i * 0.14, to: 520 - i * 70 }); },
    })[n]?.();
  }

  /* A slow, dusty tape loop, made up as it goes along. */
  startMusic() {
    if (this.timer || !this.ctx) return; const c = this.ctx;
    this.tape = c.createBiquadFilter(); this.tape.type = 'lowpass'; this.tape.frequency.value = 1500; this.mg = c.createGain(); this.mg.gain.value = 0.55; this.tape.connect(this.mg).connect(this.out);
    this.next = c.currentTime + 0.2; this.bar = 0; const tick = () => { if (c.state !== 'running') return; if (this.next < c.currentTime) this.next = c.currentTime + 0.1; while (this.next < c.currentTime + 3.5) this.playBar(); }; this.timer = setInterval(tick, 1000); tick();
  }
  stopMusic() { clearInterval(this.timer); this.timer = null; const g = this.mg; if (g) { g.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.5); setTimeout(() => g.disconnect(), 700); this.mg = null; } }
  playBar() {
    const beat = 60 / 72, at = this.next - this.ctx.currentTime, out = this.tape, m = (n) => 440 * 2 ** ((n - 69) / 12);
    const chord = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59], [53, 57, 60, 64], [55, 59, 62, 65], [48, 55, 59, 64], [57, 60, 64, 67]][this.bar % 8];
    chord.forEach((n, i) => { this.tone(m(n), beat * 3.8, { type: 'triangle', vol: 0.075, at: at + i * 0.025, attack: 0.03, out }); this.tone(m(n) * 1.004, beat * 3.2, { vol: 0.04, at: at + i * 0.025, attack: 0.05, out }); });
    this.tone(m(chord[0] - 12), beat * 1.7, { vol: 0.17, at, attack: 0.02, out }); this.tone(m(chord[0] - 12), beat * 1.2, { vol: 0.11, at: at + beat * 2.5, attack: 0.02, out });
    for (const b of [0, 2.5]) this.tone(110, 0.2, { vol: 0.2, at: at + b * beat, to: 42, out });
    for (const b of [1, 3]) this.hiss(0.16, { f: 1700, q: 0.6, vol: 0.06, at: at + b * beat, out });
    for (let b = 0; b < 8; b++) if (Math.random() < 0.8) this.hiss(0.04, { f: 7000, q: 1, vol: 0.02, at: at + (b / 2 + (b % 2 ? 0.07 : 0)) * beat, out: this.mg });
    for (let i = 0; i < 5; i++) this.hiss(0.012, { f: rand(1500, 5000), q: 2, vol: rand(0.01, 0.05), at: at + rand(4) * beat, out: this.mg });
    if (this.bar % 2 && Math.random() < 0.7) { let b = rand(1); while (b < 3.6) { this.tone(m(pick([72, 74, 76, 79, 81, 84])), beat * 1.3, { vol: 0.05, at: at + (Math.round(b * 2) / 2) * beat, attack: 0.02, out }); b += pick([0.5, 1, 1.5]); } }
    this.next += beat * 4; this.bar++;
  }
}
