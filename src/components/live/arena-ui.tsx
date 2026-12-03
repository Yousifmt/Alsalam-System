"use client";

/** Live Arena — shared pieces for the host and player screens. */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { Check, X } from "lucide-react";
import type { ComponentType } from "react";

/* ---------------------------------------------------------------- answer styles */

type IconLike = ComponentType<{ className?: string; strokeWidth?: string | number }>;
export type OptStyle = { grad: string; hex: string; icon: IconLike; ring: string };

/** a letter drawn like an icon, so it scales with whatever box it is given */
function letterIcon(letter: string): IconLike {
  function LetterIcon({ className }: { className?: string; strokeWidth?: string | number }) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <text x="12" y="18" textAnchor="middle" fontSize="18" fontWeight="900" fill="currentColor" style={{ fontFamily: "PT Sans, sans-serif" }}>
          {letter}
        </text>
      </svg>
    );
  }
  return LetterIcon;
}

/** four answers: plain letters A–D (the user found picture icons confusing) */
const FOUR: OptStyle[] = [
  { grad: "from-orange-500 to-amber-500", hex: "#f97316", icon: letterIcon("A"), ring: "ring-orange-300" },
  { grad: "from-sky-500 to-cyan-500", hex: "#0ea5e9", icon: letterIcon("B"), ring: "ring-sky-300" },
  { grad: "from-emerald-500 to-teal-500", hex: "#10b981", icon: letterIcon("C"), ring: "ring-emerald-300" },
  { grad: "from-violet-500 to-fuchsia-500", hex: "#8b5cf6", icon: letterIcon("D"), ring: "ring-violet-300" },
];
const TF: OptStyle[] = [
  { grad: "from-emerald-500 to-green-600", hex: "#10b981", icon: Check, ring: "ring-emerald-300" },
  { grad: "from-rose-500 to-red-600", hex: "#f43f5e", icon: X, ring: "ring-rose-300" },
];

export const isTrueFalse = (options: string[]) => options.length === 2 && options[0] === "True" && options[1] === "False";
export const optStyle = (options: string[], i: number) => (isTrueFalse(options) ? TF[i] : FOUR[i % FOUR.length]);

/* ---------------------------------------------------------------- background */

/** slow-moving glows, a faint grid and drifting particles */
export function ArenaBackground({ tone = "navy" }: { tone?: "navy" | "win" | "lose" | "neutral" }) {
  const base =
    tone === "win"
      ? "from-emerald-700 via-emerald-800 to-[#062a22]"
      : tone === "lose"
      ? "from-rose-700 via-rose-800 to-[#2a0710]"
      : tone === "neutral"
      ? "from-slate-700 via-slate-800 to-slate-950"
      : "from-[#141c4f] via-[#0d1338] to-[#070b22]";
  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br transition-colors duration-700 ${base}`}>
      {/* soft glows: plain gradients — no blur filter and nothing moving, so it costs almost nothing to draw */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(38rem 30rem at 0% 0%, rgba(247,134,30,0.22), transparent 70%), radial-gradient(40rem 32rem at 100% 100%, rgba(14,165,233,0.2), transparent 70%)",
        }}
      />
      <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:46px_46px]" />
      {DOTS.map((d) => (
        <span
          key={d.i}
          className="arena-rise absolute rounded-full bg-white/40"
          style={{ left: `${d.x}%`, width: d.s, height: d.s, bottom: -10, animationDuration: `${d.d}s`, animationDelay: `${d.delay}s` }}
        />
      ))}
    </div>
  );
}

/** a few drifting particles (CSS only) */
const DOTS = Array.from({ length: 10 }, (_, i) => ({ i, x: (i * 53 + 7) % 100, s: 2 + (i % 3), d: 11 + (i % 5) * 3, delay: (i % 7) * 1.3 }));

/** long names (e.g. four-part names) shortened to the first two words so they fit their box */
export function shortName(name: string, max = 22) {
  const words = (name || "").trim().split(/\s+/);
  let s = words.slice(0, 2).join(" ");
  if (s.length > max) s = words[0];
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/* ---------------------------------------------------------------- numbers */

/** counts smoothly from `from` to `to` */
export function CountUp({ from = 0, to, duration = 1.1, delay = 0, className = "" }: { from?: number; to: number; duration?: number; delay?: number; className?: string }) {
  const v = useMotionValue(from);
  const text = useTransform(v, (x) => Math.round(x).toLocaleString());
  useEffect(() => {
    v.set(from);
    const c = animate(v, to, { duration, delay, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [from, to, duration, delay, v]);
  return <motion.span className={`tabular-nums ${className}`}>{text}</motion.span>;
}

/** seconds left until `endsAt`, updated 4× a second — only the component using it redraws */
export function useSecondsLeft(endsAt: number | null | undefined, total: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);
  return endsAt ? Math.max(0, (endsAt - now) / 1000) : total;
}

/** the circular question timer (counts down by itself; `remaining` fixes it, for previews) */
export function TimerRing({ endsAt, remaining: fixed, total, size = 120 }: { endsAt?: number | null; remaining?: number; total: number; size?: number }) {
  const live = useSecondsLeft(fixed === undefined ? endsAt : null, total);
  const remaining = fixed ?? live;
  const r = 44;
  const c = 2 * Math.PI * r;
  const secs = Math.ceil(Math.max(0, remaining));
  // the ring moves one step per second (like a clock hand): redrawing it smoothly every frame
  // was the single heaviest thing on the projector
  const frac = Math.max(0, Math.min(1, secs / total));
  const urgent = remaining <= 5;
  return (
    // its own layer (contain + will-change): the once-a-second redraw stays inside this small box
    <div className={`relative ${urgent && secs > 0 ? "arena-pulse" : ""}`} style={{ width: size, height: size, contain: "strict", willChange: "transform" }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.15)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={urgent ? "#f43f5e" : "#f7861e"}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: "stroke 0.3s" }}
        />
      </svg>
      <div className={`absolute inset-0 flex items-center justify-center font-black tabular-nums ${urgent ? "text-rose-300" : "text-white"}`} style={{ fontSize: size * 0.36 }}>
        {secs}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- confetti */

export function Confetti({ count = 40, spread = 900, height = 700, colors = ["#f7861e", "#fbbf24", "#34d399", "#38bdf8", "#a78bfa", "#f472b6"] }: { count?: number; spread?: number; height?: number; colors?: string[] }) {
  const bits = useMemo(
    () =>
      Array.from({ length: Math.min(count, 60) }, (_, i) => ({
        i,
        x: (Math.random() - 0.5) * spread,
        y: -(height * 0.35 + Math.random() * height * 0.5),
        r: (Math.random() - 0.5) * 900,
        d: 1.6 + Math.random() * 1.2,
        w: 6 + (i % 3) * 3,
        c: colors[i % colors.length],
        circle: i % 4 === 0,
      })),
    [count, spread, height, colors],
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div className="absolute left-1/2 top-1/2">
        {bits.map((b) => (
          <span
            key={b.i}
            className={`absolute ${b.circle ? "rounded-full" : "rounded-[2px]"}`}
            style={
              {
                background: b.c,
                width: b.w,
                height: b.circle ? b.w : b.w * 1.8,
                "--x": `${b.x}px`,
                "--y": `${b.y}px`,
                "--fall": `${height * 1.2}px`,
                "--r": `${b.r}deg`,
                animation: `arena-confetti ${b.d + 1}s cubic-bezier(0.2, 0.7, 0.3, 1) forwards`,
                willChange: "transform, opacity",
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

/** the pulsing red "LIVE" pill */
export function LivePill({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-white ${className}`}>
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
      </span>
      Live
    </span>
  );
}

/** "Live Arena" wordmark */
export function ArenaLogo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "text-5xl sm:text-6xl" : size === "sm" ? "text-lg" : "text-2xl";
  return (
    <span className={`font-headline font-black italic tracking-tight ${cls}`}>
      <span className="bg-gradient-to-r from-[#f7861e] to-amber-300 bg-clip-text text-transparent">LIVE</span> <span className="text-white">ARENA</span>
    </span>
  );
}
