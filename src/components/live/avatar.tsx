"use client";

/**
 * Live Arena characters: 12 little 2D "cyber agents" drawn in SVG
 * (a body colour + a piece of gear). They bob and blink; the winner gets a crown.
 */

import { motion } from "framer-motion";

export const AVATAR_COUNT = 12;

const COLORS = ["#f7861e", "#38bdf8", "#34d399", "#a78bfa", "#f472b6", "#facc15", "#fb7185", "#22d3ee", "#a3e635", "#60a5fa", "#e879f9", "#fb923c"];
const GEAR = ["hood", "antenna", "cap", "headphones", "glasses", "bandana"] as const;
export const AVATAR_NAMES = ["Blaze", "Frost", "Byte", "Nova", "Pixel", "Volt", "Ruby", "Wave", "Leaf", "Echo", "Neon", "Ember"];

/** a darker shade of a #rrggbb colour */
function shade(hex: string, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

export type Mood = "happy" | "sad" | "wow" | "cool";

export function Avatar({
  id,
  size = 64,
  bob = true,
  crown = false,
  mood = "happy",
  className = "",
}: {
  id: number;
  size?: number;
  bob?: boolean;
  crown?: boolean;
  mood?: Mood;
  className?: string;
}) {
  const i = ((id % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT;
  const c = COLORS[i];
  const dark = shade(c);
  const gear = GEAR[i % GEAR.length];
  const speed = 1.7 + (i % 4) * 0.25;

  return (
    <motion.div
      className={`relative inline-block ${className}`}
      style={{ width: size, height: size }}
      animate={bob ? { y: [0, -size * 0.07, 0] } : undefined}
      transition={bob ? { duration: speed, repeat: Infinity, ease: "easeInOut", delay: (i % 5) * 0.15 } : undefined}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="overflow-visible">
        <ellipse cx="50" cy="95" rx="22" ry="4" fill="rgba(0,0,0,0.28)" />

        {/* gear behind the head */}
        {gear === "hood" && <path d="M14 66 Q14 14 50 12 Q86 14 86 66 L78 66 Q78 30 50 28 Q22 30 22 66 Z" fill={dark} />}
        {gear === "headphones" && <path d="M18 60 Q18 18 50 17 Q82 18 82 60" fill="none" stroke="#1f2937" strokeWidth="6" strokeLinecap="round" />}

        {/* body */}
        <path d="M20 62 Q20 26 50 24 Q80 26 80 62 L80 80 Q80 92 67 92 L33 92 Q20 92 20 80 Z" fill={c} />
        <ellipse cx="50" cy="80" rx="18" ry="9" fill="white" opacity="0.18" />
        <path d="M28 40 Q34 30 44 29" stroke="white" strokeWidth="3" strokeLinecap="round" opacity="0.35" fill="none" />

        {/* eyes (they blink) */}
        <motion.g
          style={{ transformOrigin: "50px 54px" }}
          animate={{ scaleY: [1, 1, 0.12, 1] }}
          transition={{ duration: 3.6 + (i % 3), repeat: Infinity, times: [0, 0.9, 0.95, 1], delay: (i % 4) * 0.4 }}
        >
          <circle cx="39" cy="54" r="8.5" fill="white" />
          <circle cx="61" cy="54" r="8.5" fill="white" />
          <circle cx={mood === "sad" ? 39 : 40.5} cy={mood === "sad" ? 57 : 55} r="4.2" fill="#0b1026" />
          <circle cx={mood === "sad" ? 61 : 62.5} cy={mood === "sad" ? 57 : 55} r="4.2" fill="#0b1026" />
          <circle cx="42" cy="53" r="1.4" fill="white" />
          <circle cx="64" cy="53" r="1.4" fill="white" />
        </motion.g>

        {/* cheeks + mouth */}
        <circle cx="31" cy="66" r="3.6" fill="#ff6b8b" opacity="0.45" />
        <circle cx="69" cy="66" r="3.6" fill="#ff6b8b" opacity="0.45" />
        {mood === "happy" && <path d="M42 69 Q50 77 58 69" stroke="#0b1026" strokeWidth="3" strokeLinecap="round" fill="none" />}
        {mood === "cool" && <path d="M42 70 Q50 74 58 69" stroke="#0b1026" strokeWidth="3" strokeLinecap="round" fill="none" />}
        {mood === "sad" && <path d="M42 74 Q50 67 58 74" stroke="#0b1026" strokeWidth="3" strokeLinecap="round" fill="none" />}
        {mood === "wow" && <ellipse cx="50" cy="72" rx="4" ry="5" fill="#0b1026" />}

        {/* gear in front */}
        {gear === "antenna" && (
          <>
            <line x1="50" y1="25" x2="50" y2="9" stroke={dark} strokeWidth="3.5" strokeLinecap="round" />
            <motion.circle cx="50" cy="8" r="5" fill="#fef08a" animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 1.2, repeat: Infinity }} />
          </>
        )}
        {gear === "cap" && (
          <>
            <path d="M24 40 Q26 20 50 19 Q74 20 76 40 Z" fill={dark} />
            <path d="M48 38 L88 40 Q86 46 74 45 L48 43 Z" fill={dark} />
            <circle cx="50" cy="19.5" r="3" fill="white" opacity="0.8" />
          </>
        )}
        {gear === "headphones" && (
          <>
            <rect x="11" y="48" width="12" height="20" rx="5" fill="#1f2937" />
            <rect x="77" y="48" width="12" height="20" rx="5" fill="#1f2937" />
            <rect x="14" y="52" width="6" height="12" rx="3" fill={c} />
            <rect x="80" y="52" width="6" height="12" rx="3" fill={c} />
          </>
        )}
        {gear === "glasses" && (
          <>
            <rect x="28" y="45" width="21" height="17" rx="6" fill="rgba(15,23,42,0.85)" />
            <rect x="51" y="45" width="21" height="17" rx="6" fill="rgba(15,23,42,0.85)" />
            <line x1="49" y1="52" x2="51" y2="52" stroke="#0f172a" strokeWidth="3" />
            <path d="M31 49 L37 49" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <path d="M54 49 L60 49" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          </>
        )}
        {gear === "bandana" && (
          <>
            <path d="M21 38 Q50 30 79 38 L79 45 Q50 37 21 45 Z" fill="#ef4444" />
            <path d="M79 40 L92 34 L88 44 L94 50 L80 45 Z" fill="#ef4444" />
          </>
        )}
        {gear === "hood" && <path d="M22 66 Q22 30 50 28" stroke={dark} strokeWidth="2" fill="none" opacity="0.4" />}

        {/* crown for the winner */}
        {crown && (
          <motion.g initial={{ y: -40, opacity: 0, rotate: -15 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.25 }}>
            <path d="M30 18 L36 2 L45 13 L50 -2 L55 13 L64 2 L70 18 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="50" cy="8" r="2.6" fill="#ef4444" />
            <circle cx="38" cy="12" r="2" fill="#38bdf8" />
            <circle cx="62" cy="12" r="2" fill="#34d399" />
          </motion.g>
        )}
      </svg>
    </motion.div>
  );
}
