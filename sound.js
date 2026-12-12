// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
// Date: 2026-12-03
// Sound, all made in code with Web Audio: the engine note, tyre noise, effects and a
// synth score for each district. Nothing here is loaded from a file.
'use strict';

const SND = { ready: false, music: null, sfxBus: null, engine: null, noiseBuf: null, song: null, nextT: 0, stepI: 0, duck: 1 };

function sndInit() { // called once the audio context exists
  if (SND.ready || !audio) return; const ac = audio.ac;
  SND.music = ac.createGain(); SND.music.gain.value = tune.music_volume * 0.5; SND.music.connect(audio.out);
  SND.sfxBus = ac.createGain(); SND.sfxBus.gain.value = tune.sfx_volume; SND.sfxBus.connect(audio.out);
  const len = ac.sampleRate, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), r = mulberry(4242);
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1; SND.noiseBuf = buf;
  // The engine: two oscillators through a low-pass, and a tyre-noise loop beside it.
  const e = { o1: ac.createOscillator(), o2: ac.createOscillator(), f: ac.createBiquadFilter(), g: ac.createGain(), n: ac.createBufferSource(), nf: ac.createBiquadFilter(), ng: ac.createGain() };
  e.o1.type = 'sawtooth'; e.o2.type = 'square'; e.f.type = 'lowpass'; e.f.frequency.value = 400; e.g.gain.value = 0;
  e.o1.connect(e.f); e.o2.connect(e.f); e.f.connect(e.g); e.g.connect(SND.sfxBus);
  e.n.buffer = buf; e.n.loop = true; e.nf.type = 'bandpass'; e.nf.frequency.value = 1800; e.nf.Q.value = 0.8; e.ng.gain.value = 0;
  e.n.connect(e.nf); e.nf.connect(e.ng); e.ng.connect(SND.sfxBus);
  e.o1.start(); e.o2.start(); e.n.start(); SND.engine = e; SND.ready = true;
}
function sndVolumes() { if (SND.ready) { SND.music.gain.value = tune.music_volume * 0.5 * SND.duck; SND.sfxBus.gain.value = tune.sfx_volume; } }

function blip(freq, dur, type, vol, slide, delay) {
  if (!SND.ready || muted) return; const ac = audio.ac, t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(SND.sfxBus); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, vol, freq, q, slide, delay, bus) {
  if (!SND.ready || muted) return; const ac = audio.ac, t = ac.currentTime + (delay || 0), n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = SND.noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1; if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  n.connect(f); f.connect(g); g.connect(bus || SND.sfxBus); n.start(t, (t * 7.3) % 0.8); n.stop(t + dur + 0.02);
}

function sfx(name) {
  if (!SND.ready || muted) return;
  switch (name) {
    case 'move': blip(520, 0.05, 'square', 0.07); break;
    case 'ok': blip(660, 0.07, 'square', 0.1); blip(990, 0.1, 'square', 0.09, 0, 0.06); break;
    case 'back': blip(440, 0.09, 'square', 0.09, 300); break;
    case 'deny': blip(160, 0.16, 'sawtooth', 0.14, 110); break;
    case 'buy': [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.12, 'triangle', 0.16, 0, i * 0.06)); break;
    case 'unlock': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => blip(f, 0.2, 'square', 0.12, 0, i * 0.08)); hiss(0.9, 0.12, 6000, 2, 1200, 0.1); break;
    case 'count': blip(440, 0.16, 'square', 0.16); break;
    case 'go': blip(880, 0.5, 'square', 0.18); blip(1320, 0.5, 'triangle', 0.1); break;
    case 'hop': blip(300, 0.07, 'triangle', 0.12, 520); break;
    case 'tier1': blip(700, 0.08, 'triangle', 0.12, 900); break;
    case 'tier2': blip(900, 0.09, 'triangle', 0.13, 1200); break;
    case 'tier3': blip(1200, 0.12, 'triangle', 0.14, 1700); blip(1800, 0.1, 'sine', 0.07, 0, 0.05); break;
    case 'boost': hiss(0.6, 0.3, 900, 0.7, 3600); blip(180, 0.4, 'sawtooth', 0.13, 520); break;
    case 'burn': hiss(0.3, 0.16, 1400, 1, 4200); break;
    case 'pad': blip(500, 0.25, 'sawtooth', 0.12, 1500); hiss(0.4, 0.18, 1200, 0.8, 4000); break;
    case 'chip': blip(1320, 0.06, 'square', 0.08); blip(1760, 0.09, 'square', 0.07, 0, 0.05); break;
    case 'cube': [600, 760, 900, 1050].forEach((f, i) => blip(f, 0.07, 'square', 0.07, 0, i * 0.07)); break;
    case 'got': blip(880, 0.09, 'triangle', 0.14); blip(1320, 0.14, 'triangle', 0.14, 0, 0.08); break;
    case 'fire': blip(900, 0.22, 'sawtooth', 0.15, 180); hiss(0.2, 0.14, 2500, 1, 600); break;
    case 'power': [330, 440, 660, 880].forEach((f, i) => blip(f, 0.16, 'sine', 0.14, 0, i * 0.05)); break;
    case 'emp': blip(90, 0.7, 'sawtooth', 0.22, 40); hiss(0.7, 0.24, 500, 0.5, 5000); break;
    case 'hit': blip(220, 0.35, 'sawtooth', 0.22, 55); hiss(0.35, 0.3, 900, 0.6, 200); break;
    case 'tag': blip(660, 0.08, 'square', 0.1); blip(880, 0.12, 'square', 0.1, 0, 0.07); break;
    case 'shield': blip(1400, 0.3, 'sine', 0.14, 500); hiss(0.25, 0.12, 5000, 3); break;
    case 'boom': blip(70, 0.6, 'sine', 0.35, 30); hiss(0.6, 0.35, 400, 0.4, 100); break;
    case 'alarm': [0, 0.18, 0.36].forEach(d => blip(1050, 0.1, 'square', 0.12, 0, d)); break;
    case 'wall': blip(110, 0.14, 'square', 0.16, 60); hiss(0.14, 0.2, 1400, 0.8); break;
    case 'bump': blip(150, 0.09, 'triangle', 0.16, 90); break;
    case 'zap': hiss(0.25, 0.2, 3500, 4, 1500); blip(1900, 0.2, 'sawtooth', 0.06, 300); break;
    case 'near': blip(1500, 0.08, 'sine', 0.1, 2200); break;
    case 'lap': blip(660, 0.1, 'square', 0.12); blip(880, 0.18, 'square', 0.12, 0, 0.1); break;
    case 'final': [660, 880, 660, 880, 1100].forEach((f, i) => blip(f, 0.1, 'square', 0.13, 0, i * 0.09)); break;
    case 'finish': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => blip(f, 0.18, 'square', 0.14, 0, i * 0.1)); break;
    case 'reset': blip(300, 0.2, 'sine', 0.12, 700); break;
  }
}

// The engine note climbs with speed and drops under braking or in a slide.
function engineSet(on, ratio, throttle, drifting, boosting) {
  if (!SND.ready) return; const e = SND.engine, t = audio.ac.currentTime;
  if (!on || muted) { e.g.gain.setTargetAtTime(0, t, 0.08); e.ng.gain.setTargetAtTime(0, t, 0.08); return; }
  const f = 48 + 150 * ratio + (boosting ? 26 : 0) - (drifting ? 8 : 0);
  e.o1.frequency.setTargetAtTime(f, t, 0.06); e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
  e.f.frequency.setTargetAtTime(260 + 1500 * ratio + 500 * throttle + (boosting ? 900 : 0), t, 0.08);
  e.g.gain.setTargetAtTime(0.045 + 0.05 * throttle + 0.02 * ratio, t, 0.08);
  e.ng.gain.setTargetAtTime(drifting ? 0.07 : 0.012 * ratio, t, 0.06);
}

// The score: a step sequencer. A song is a tempo, a root note and four bars of chords.
const SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor
function musicPlay(song) { if (song === SND.song) return; SND.song = song; SND.stepI = 0; SND.nextT = 0; }
function musicTick() { // called every frame: schedules a little ahead on the audio clock
  if (!SND.ready || muted || !SND.song) return; const ac = audio.ac, s = SND.song, sixteenth = 60 / s.bpm / 4;
  if (SND.nextT < ac.currentTime) SND.nextT = ac.currentTime + 0.05;
  while (SND.nextT < ac.currentTime + 0.16) { musicStep(s, SND.stepI, SND.nextT, sixteenth); SND.nextT += sixteenth; SND.stepI++; }
}
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function note(freq, t, dur, type, vol, cutoff) {
  const ac = audio.ac, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.35), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(f); f.connect(g); g.connect(SND.music); o.start(t); o.stop(t + dur + 0.03);
}
function musicStep(s, i, t, st) {
  const bar = Math.floor(i / 16) % 4, q = i % 16, root = s.root + s.prog[bar], calm = s.calm, phrase = Math.floor(i / 64) % 4;
  if (!calm || q % 8 === 0) { if (q % 4 === 0) { const ac = audio.ac, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(calm ? 0.3 : 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(SND.music); o.start(t); o.stop(t + 0.22); } }
  if (!calm && q % 8 === 4) hiss(0.14, 0.2, 1900, 0.7, 900, t - audio.ac.currentTime, SND.music);
  if (!calm && q % 2 === 1) hiss(0.04, 0.07, 8000, 2, 0, t - audio.ac.currentTime, SND.music);
  if (q % 2 === 0 || (!calm && q % 4 === 3)) note(mtof(root - 12), t, st * 1.7, 'sawtooth', calm ? 0.16 : 0.22, 500);
  const arp = [0, 2, 4, 2, 0, 4, 2, 6], deg = arp[(q + phrase * 3) % 8], oct = (q >= 8 && phrase % 2) ? 12 : 0;
  if (phrase > 0 || calm) { if (!calm || q % 2 === 0) note(mtof(root + SCALE[deg % 7] + 12 + oct), t, st * (calm ? 3 : 1.4), calm ? 'triangle' : 'square', calm ? 0.07 : 0.055, calm ? 1400 : 2400); }
  if (q === 0) for (const d of [0, 2, 4]) note(mtof(root + SCALE[d]), t, st * 15, 'sawtooth', 0.035, 700);
  if (!calm && phrase >= 2 && (q === 0 || q === 6 || q === 10)) note(mtof(root + 24 + SCALE[[4, 2, 3][q % 3]]), t, st * 3.5, 'triangle', 0.09, 3000);
}
const MENU_SONG = { bpm: 92, root: 45, prog: [0, -4, -7, -5], calm: true };

// Controller rumble, where the browser offers it.
function rumble(strength, ms) {
  if (!SAVE.opts.rumble) return;
  try { const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of pads) if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: ms, weakMagnitude: Math.min(1, strength), strongMagnitude: Math.min(1, strength * 0.8) }).catch(() => {}); } catch (e) { /* no rumble here */ }
}
