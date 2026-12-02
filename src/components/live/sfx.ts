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
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, opts: { gain?: number; at?: number; freq?: number; q?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + (opts.at ?? 0);
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = opts.freq ?? 1200;
  f.Q.value = opts.q ?? 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(opts.gain ?? 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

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
