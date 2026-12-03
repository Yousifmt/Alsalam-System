"use client";

/**
 * Live Arena sound effects, synthesized with the Web Audio API (no audio files, no music
 * from anyone else). Browsers only allow sound after a click, so the context starts on
 * the host's first button press. Muting is remembered on this device.
 */

const MUTE_KEY = "live:muted";
let ctx: AudioContext | null = null;

export const isMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
};
export const setMuted = (m: boolean) => {
  try {
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
  } catch {
    /* ignore */
  }
};

function ac(): AudioContext | null {
  if (typeof window === "undefined" || isMuted()) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** call from a click so later sounds are allowed */
export const unlockAudio = () => void ac();

/**
 * Everything goes through one limiter: when many sounds play at once (drumroll + fanfare +
 * music) they are squeezed instead of clipping, which is what made the sound crackle and drop.
 */
let master: DynamicsCompressorNode | null = null;
function out(c: AudioContext): AudioNode {
  if (!master) {
    master = c.createDynamicsCompressor();
    master.threshold.value = -14;
    master.knee.value = 10;
    master.ratio.value = 12;
    master.attack.value = 0.003;
    master.release.value = 0.25;
    master.connect(c.destination);
  }
  return master;
}

/** one second of white noise, made once and reused by every noise sound */
let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; at?: number; to?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.18, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out(c));
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, opts: { gain?: number; at?: number; freq?: number; q?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + (opts.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = opts.freq ?? 1200;
  f.Q.value = opts.q ?? 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(opts.gain ?? 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(c));
  src.start(t, Math.random() * 0.5);
  src.stop(t + Math.min(dur, 0.5) + 0.02);
}

/* ================================================================ background music
 * Light, upbeat loops written here (A minor: Am–F–C–G), played on the host screen only.
 *   "lobby"    112 BPM: soft kick, bass, plucked arpeggio and a quiet pad
 *   "question" 128 BPM: four-on-the-floor kick, off-beat hats, driving bass, fast arpeggio
 * Notes are scheduled a little ahead with the audio clock (steady timing).
 */
const MUSIC_KEY = "live:music";
export const isMusicOn = () => {
  try {
    return localStorage.getItem(MUSIC_KEY) !== "0";
  } catch {
    return true;
  }
};
export const setMusicOn = (on: boolean) => {
  try {
    localStorage.setItem(MUSIC_KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  if (!on) music.stop();
};

export type MusicTrack = "lobby" | "question";
const CHORDS = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
];
const BPM: Record<MusicTrack, number> = { lobby: 112, question: 128 };
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let track: MusicTrack | null = null;
let timer: number | null = null;
let step = 0;
let nextAt = 0;
let bus: GainNode | null = null;

function note(c: AudioContext, freq: number, t: number, dur: number, type: OscillatorType, gain: number, cutoff?: number) {
  if (!bus) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (cutoff) {
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    o.connect(f).connect(g);
  } else o.connect(g);
  g.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function kick(c: AudioContext, t: number, gain: number) {
  if (!bus) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + 0.2);
}

function hat(c: AudioContext, t: number, gain: number, dur = 0.04, freq = 7000) {
  if (!bus) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = freq > 3000 ? "highpass" : "bandpass";
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** one sixteenth-note step of the current track */
function play16(c: AudioContext, s: number, t: number, six: number) {
  const i = s % 16;
  const ch = CHORDS[Math.floor(s / 16) % 4];
  if (track === "question") {
    if (i % 4 === 0) kick(c, t, 0.55);
    if (i % 4 === 2) hat(c, t, 0.16);
    else if (i % 2 === 1) hat(c, t, 0.05);
    if (i === 4 || i === 12) hat(c, t, 0.12, 0.12, 1500); // clap
    if (i % 2 === 0) note(c, hz(ch[0] - 24 + (i % 4 === 2 ? 12 : 0)), t, six * 1.8, "sawtooth", 0.1, 700);
    note(c, hz(ch[[0, 1, 2, 1][i % 4]] + 12), t, six * 0.9, "square", 0.03, 2600);
  } else {
    if (i === 0 || i === 8) kick(c, t, 0.35);
    if (i === 4 || i === 12) hat(c, t, 0.08);
    if (i === 0 || i === 6 || i === 10) note(c, hz(ch[0] - 24), t, six * 3, "triangle", 0.16);
    if (i % 2 === 0) note(c, hz(ch[(i / 2) % 3] + 12), t, six * 1.6, "triangle", 0.05);
    if (i === 0) ch.forEach((n) => note(c, hz(n), t, six * 15, "sine", 0.025));
  }
}

function scheduler() {
  const c = ctx;
  if (!c || !track || isMuted() || !isMusicOn()) return music.stop();
  const six = 60 / BPM[track] / 4;
  // after the tab was in the background: carry on from now, don't burst
  if (nextAt < c.currentTime) nextAt = c.currentTime + 0.05;
  while (nextAt < c.currentTime + 0.12) {
    play16(c, step, nextAt, six);
    nextAt += six;
    step++;
  }
}

export const music = {
  play(next: MusicTrack) {
    if (track === next && timer) return;
    const c = ac();
    if (!c || !isMusicOn()) return;
    if (!bus) {
      bus = c.createGain();
      bus.gain.value = 0.4;
      bus.connect(out(c));
    }
    if (track !== next) step = 0;
    track = next;
    nextAt = c.currentTime + 0.05;
    if (!timer) timer = window.setInterval(scheduler, 25);
  },
  stop() {
    if (timer) window.clearInterval(timer);
    timer = null;
    track = null;
    // notes already scheduled go quiet with the old bus
    bus?.disconnect();
    bus = null;
  },
};

export const sfx = {
  /** a player joined */
  join: () => {
    tone(520, 0.12, { type: "triangle", gain: 0.12, to: 900 });
    tone(880, 0.1, { type: "sine", gain: 0.08, at: 0.06 });
  },
  /** a player answered */
  blip: () => tone(1250, 0.05, { type: "sine", gain: 0.05 }),
  /** the last 5 seconds */
  tick: (urgent = false) => tone(urgent ? 1500 : 1100, 0.05, { type: "square", gain: 0.06 }),
  /** a question opens */
  whoosh: () => noise(0.45, { gain: 0.12, freq: 900, q: 0.6 }),
  /** 3 · 2 · 1 */
  count: (last = false) => tone(last ? 880 : 587, last ? 0.35 : 0.16, { type: "triangle", gain: 0.16 }),
  /** time is up */
  gong: () => {
    tone(196, 1.2, { type: "sine", gain: 0.22 });
    tone(98, 1.4, { type: "sine", gain: 0.16 });
  },
  /** the right answer is shown */
  reveal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: "triangle", gain: 0.13, at: i * 0.09 })),
  /** leaderboard rows move */
  swoosh: () => noise(0.35, { gain: 0.1, freq: 2400, q: 1.2 }),
  /** rising suspense before a podium place */
  drumroll: (secs = 1.8) => {
    const n = Math.floor(secs / 0.06);
    for (let i = 0; i < n; i++) noise(0.05, { gain: 0.05 + (i / n) * 0.1, at: i * 0.06, freq: 220, q: 0.7 });
  },
  /** a podium place lands */
  hit: () => {
    tone(130, 0.5, { type: "sine", gain: 0.25, to: 60 });
    noise(0.25, { gain: 0.16, freq: 400 });
  },
  /** the winner */
  fanfare: () => {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.9 : 0.18, { type: "sawtooth", gain: 0.07, at: i * 0.14 }));
    [523, 659, 784].forEach((f) => tone(f, 1.1, { type: "triangle", gain: 0.07, at: 0.84 }));
  },
};
