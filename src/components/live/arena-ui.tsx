"use client";

/** Live Arena — shared pieces for the host and player screens. */

import { useEffect, useMemo } from "react";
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
  const dots = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({ i, x: (i * 53) % 100, s: 2 + (i % 3), d: 9 + (i % 5) * 3, delay: (i % 7) * 0.9 })),
    [],
  );
  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br transition-colors duration-700 ${base}`}>
      <motion.div
        className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#f7861e] opacity-20 blur-3xl"
        animate={{ x: [0, 80, 0], y: [0, 50, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -bottom-48 -right-32 h-[36rem] w-[36rem] rounded-full bg-sky-500 opacity-20 blur-3xl"
        animate={{ x: [0, -70, 0], y: [0, -40, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:46px_46px]" />
      {dots.map((d) => (
        <motion.span
          key={d.i}
          className="absolute rounded-full bg-white/40"
          style={{ left: `${d.x}%`, width: d.s, height: d.s, bottom: -10 }}
          animate={{ y: [0, -1100], opacity: [0, 0.8, 0] }}
          transition={{ duration: d.d, repeat: Infinity, delay: d.delay, ease: "linear" }}
        />
      ))}
    </div>
  );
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

/** the circular question timer */
export function TimerRing({ remaining, total, size = 120 }: { remaining: number; total: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, remaining / total));
  const urgent = remaining <= 5;
  const secs = Math.ceil(Math.max(0, remaining));
  return (
    <motion.div
      className="relative"
      style={{ width: size, height: size }}
      animate={urgent && secs > 0 ? { scale: [1, 1.07, 1] } : { scale: 1 }}
      transition={urgent ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}
    >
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
          style={{ transition: "stroke-dashoffset 0.12s linear, stroke 0.3s" }}
        />
      </svg>
      <div className={`absolute inset-0 flex items-center justify-center font-black tabular-nums ${urgent ? "text-rose-300" : "text-white"}`} style={{ fontSize: size * 0.36 }}>
        {secs}
      </div>
    </motion.div>
  );
}

/* ---------------------------------------------------------------- confetti */

export function Confetti({ count = 60, spread = 900, height = 700, colors = ["#f7861e", "#fbbf24", "#34d399", "#38bdf8", "#a78bfa", "#f472b6"] }: { count?: number; spread?: number; height?: number; colors?: string[] }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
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
          <motion.span
            key={b.i}
            className={`absolute ${b.circle ? "rounded-full" : "rounded-[2px]"}`}
            style={{ background: b.c, width: b.w, height: b.circle ? b.w : b.w * 1.8 }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
            animate={{ x: b.x, y: [b.y, b.y + height * 1.2], opacity: [1, 1, 0], rotate: b.r, scale: 1 }}
            transition={{ duration: b.d + 1, ease: "easeOut" }}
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
