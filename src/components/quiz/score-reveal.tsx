"use client";

/**
 * The score reveal on the quiz results page.
 *  1. the gauge track and its ticks fade in
 *  2. the coloured arc fills up while the number counts up with it (same easing)
 *     and a glowing knob rides the tip of the arc
 *  3. when it lands: the number pops, a soft glow ring pulses, Pass/Failed and the
 *     subtitle slide in, and on a pass a short burst of confetti goes off
 * Honours "reduce motion": everything is shown at once.
 */

import { useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";

export type ScoreStatus = "pass" | "warn" | "fail";

const STOPS: Record<ScoreStatus, { from: string; mid: string; to: string; glow: string }> = {
  pass: { from: "#22c55e", mid: "#16a34a", to: "#22c55e", glow: "rgba(34,197,94,0.45)" },
  warn: { from: "#f59e0b", mid: "#facc15", to: "#eab308", glow: "rgba(245,158,11,0.45)" },
  fail: { from: "#ef4444", mid: "#f97316", to: "#dc2626", glow: "rgba(239,68,68,0.40)" },
};

const EASE = [0.16, 1, 0.3, 1] as const; // fast start, very soft landing
const DELAY = 0.35;
const TICKS = 11;

// gauge geometry (viewBox 300 × 210): a half circle from left to right over the top
const CX = 150;
const CY = 150;
const R = 110;
const STROKE = 18;
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
/** point on the arc at fraction p (0 = left end, 1 = right end) */
const at = (p: number, r = R) => {
  const a = Math.PI - Math.PI * p;
  return { x: CX + r * Math.cos(a), y: CY - r * Math.sin(a) };
};

export function ScoreReveal({
  value,
  max,
  suffix,
  status,
  label,
  subtitle,
  detail,
}: {
  value: number;
  max: number;
  suffix: string;
  status: ScoreStatus;
  label: string;
  subtitle: string;
  detail: string;
}) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const gradId = `scoreArcGrad-${uid}`;
  const glowId = `scoreKnobGlow-${uid}`;
  const g = STOPS[status];
  const target = Math.min(1, Math.max(0, value / Math.max(1, max)));
  const duration = 1.2 + target * 0.9; // a higher score takes a little longer to fill

  const progress = useMotionValue(reduce ? target : 0);
  const [landed, setLanded] = useState(!!reduce);

  useEffect(() => {
    if (reduce) {
      progress.set(target);
      setLanded(true);
      return;
    }
    let cancelled = false;
    progress.set(0);
    setLanded(false);
    const c = animate(progress, target, { duration, delay: DELAY, ease: EASE });
    c.then(() => {
      if (cancelled) return;
      setLanded(true);
    });
    return () => {
      cancelled = true;
      c.stop();
    };
  }, [value, target, duration, reduce, progress]);

  // the number counts up with the arc (written straight into the text, no re-render per frame)
  const count = useTransform(progress, (p) => Math.round((p / Math.max(target, 0.0001)) * value));

  // the arc is drawn with a dash of length p (the path is normalised to 100)
  // (gap 1000 so the dash pattern never repeats — a repeat would put a dot at the far end)
  const dash = useTransform(progress, (p) => `${p * 100} 1000`);
  const arcOpacity = useTransform(progress, (p) => (p < 0.004 ? 0 : 1));
  const knobX = useTransform(progress, (p) => at(p).x);
  const knobY = useTransform(progress, (p) => at(p).y);

  const ticks = useMemo(
    () =>
      Array.from({ length: TICKS }, (_, i) => {
        const p = i / (TICKS - 1);
        return { i, a: at(p, R + STROKE / 2 + 7), b: at(p, R + STROKE / 2 + (i % 5 === 0 ? 15 : 11)) };
      }),
    [],
  );

  const confetti = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        i,
        x: (Math.random() - 0.5) * 360,
        y: -60 - Math.random() * 170,
        r: (Math.random() - 0.5) * 720,
        d: 0.9 + Math.random() * 0.7,
        c: ["#22c55e", "#facc15", "#f7861e", "#38bdf8", "#a78bfa"][i % 5],
        w: i % 3 === 0 ? 6 : 4,
      })),
    [],
  );

  return (
    <div className="mx-auto max-w-[520px] text-center">
      <div className="relative mx-auto w-[380px] max-w-full">
        {/* soft glow behind the gauge, it breathes once when the score lands */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[48%] h-40 w-40 rounded-full blur-3xl"
          style={{ background: g.glow, x: "-50%", y: "-50%" }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={landed ? { opacity: [0.35, 0.75, 0.45], scale: [0.9, 1.25, 1.05] } : { opacity: 0.2, scale: 0.8 }}
          transition={{ duration: landed ? 1.2 : 0.6, ease: "easeOut" }}
        />

        <svg viewBox="0 0 300 210" className="relative h-auto w-full overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="300" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={g.from} />
              <stop offset="60%" stopColor={g.mid} />
              <stop offset="100%" stopColor={g.to} />
            </linearGradient>
            <filter id={glowId} x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* ticks */}
          {ticks.map((t) => (
            <motion.line
              key={t.i}
              x1={t.a.x}
              y1={t.a.y}
              x2={t.b.x}
              y2={t.b.y}
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={t.i % 5 === 0 ? 2 : 1.2}
              strokeLinecap="round"
              initial={{ opacity: 0 }}
              animate={{ opacity: t.i % 5 === 0 ? 0.55 : 0.3 }}
              transition={{ delay: reduce ? 0 : 0.05 + t.i * 0.025, duration: 0.3 }}
            />
          ))}

          {/* track */}
          <motion.path
            d={ARC}
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth={STROKE}
            strokeLinecap="round"
            pathLength={100}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            transition={{ duration: reduce ? 0 : 0.35 }}
          />

          {/* the score */}
          {target > 0 && (
            <motion.path d={ARC} fill="none" stroke={`url(#${gradId})`} strokeWidth={STROKE} strokeLinecap="round" pathLength={100} style={{ strokeDasharray: dash, opacity: arcOpacity }} />
          )}

          {/* knob at the tip of the arc */}
          {target > 0 && (
            <motion.circle
              cx={knobX}
              cy={knobY}
              r={landed ? 9 : 8}
              fill="white"
              stroke={g.mid}
              strokeWidth={4}
              filter={`url(#${glowId})`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : DELAY, duration: 0.2 }}
            />
          )}

          <text x={CX - R} y={195} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 14 }}>
            0
          </text>
          <text x={CX + R} y={195} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 14 }}>
            {max}
          </text>
        </svg>

        {/* number + labels */}
        <div className="absolute left-1/2 top-[56%] w-full -translate-x-1/2 -translate-y-1/2 px-6">
          <div className="mx-auto w-full max-w-[260px] text-center">
            <div className="pt-16">
              <motion.div
                className="relative inline-block bg-clip-text text-transparent"
                style={{ backgroundImage: `linear-gradient(90deg,${g.from} 0%,${g.mid} 60%,${g.to} 100%)` }}
                initial={{ opacity: 0, y: 10, scale: 0.92 }}
                animate={landed ? { opacity: 1, y: 0, scale: [1, 1.09, 1] } : { opacity: 1, y: 0, scale: 1 }}
                transition={landed ? { duration: 0.45, ease: "easeOut" } : { duration: 0.4, ease: "easeOut" }}
              >
                <span className="font-extrabold tabular-nums tracking-tight" style={{ fontSize: "100px", lineHeight: "0.95" }}>
                  {target > 0 ? <motion.span>{count}</motion.span> : value}
                </span>
                {suffix ? (
                  <span className="absolute font-extrabold" style={{ fontSize: "20px", lineHeight: "1", right: "-12px", bottom: "10px" }}>
                    {suffix}
                  </span>
                ) : null}
              </motion.div>
            </div>

            <div className="mt-3 min-h-[3.25rem]">
              <AnimatePresence>
                {landed && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: "easeOut" }}>
                    <p className={`text-lg font-semibold ${status === "pass" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{label}</p>
                    <motion.p
                      className="mt-1 text-sm text-muted-foreground"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: reduce ? 0 : 0.15, duration: 0.4 }}
                    >
                      {subtitle}
                    </motion.p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* a short burst of confetti on a pass */}
        {landed && status === "pass" && !reduce && (
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-[42%] z-10">
            {confetti.map((b) => (
              <motion.span
                key={b.i}
                className="absolute rounded-[2px]"
                style={{ background: b.c, width: b.w, height: b.w * 2 }}
                initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
                animate={{ x: b.x, y: [b.y, b.y + 260], opacity: [1, 1, 0], rotate: b.r, scale: 1 }}
                transition={{ duration: b.d + 0.6, ease: "easeOut" }}
              />
            ))}
          </div>
        )}
      </div>

      <motion.p
        className="mt-6 text-muted-foreground"
        initial={{ opacity: 0, y: 6 }}
        animate={landed ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
        transition={{ delay: reduce ? 0 : 0.25, duration: 0.4 }}
      >
        {detail}
      </motion.p>
    </div>
  );
}
