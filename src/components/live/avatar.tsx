"use client";

/**
 * Live Arena characters: 30 little 2D "cyber agents" drawn in SVG — ids 0–14 are the boys,
 * 15–29 the girls. Each mixes a body shape, a colour, an eye style and a piece of gear.
 * They bob and blink; the winner gets a crown. (The user preferred these cute blobs to
 * human-looking characters.)
 */

import { motion } from "framer-motion";

export const AVATAR_COUNT = 30;

type Shape = "round" | "tall" | "wide" | "ghost" | "drop" | "robot";
type Eyes = "round" | "big" | "dots" | "cyclops";
type Gear =
  | "antenna"
  | "cap"
  | "headphones"
  | "shades"
  | "bandana"
  | "hood"
  | "mustache"
  | "horns"
  | "bearEars"
  | "bow"
  | "flower"
  | "catEars"
  | "pigtails"
  | "roundGlasses";

interface Look {
  name: string;
  female: boolean;
  shape: Shape;
  color: string;
  eyes: Eyes;
  gear: Gear;
}

const LOOKS: Look[] = [
  // ---------------------------------------------------------------- boys
  { name: "Falcon", female: false, shape: "round", color: "#f7861e", eyes: "round", gear: "antenna" },
  { name: "Titan", female: false, shape: "tall", color: "#38bdf8", eyes: "round", gear: "cap" },
  { name: "Storm", female: false, shape: "wide", color: "#34d399", eyes: "big", gear: "headphones" },
  { name: "Atlas", female: false, shape: "ghost", color: "#a78bfa", eyes: "round", gear: "shades" },
  { name: "Cipher", female: false, shape: "drop", color: "#facc15", eyes: "round", gear: "bandana" },
  { name: "Blaze", female: false, shape: "robot", color: "#60a5fa", eyes: "dots", gear: "antenna" },
  { name: "Volt", female: false, shape: "round", color: "#fb923c", eyes: "big", gear: "hood" },
  { name: "Rex", female: false, shape: "tall", color: "#22d3ee", eyes: "round", gear: "mustache" },
  { name: "Orbit", female: false, shape: "wide", color: "#a3e635", eyes: "round", gear: "horns" },
  { name: "Byte", female: false, shape: "ghost", color: "#94a3b8", eyes: "cyclops", gear: "headphones" },
  { name: "Frost", female: false, shape: "drop", color: "#7dd3fc", eyes: "big", gear: "cap" },
  { name: "Echo", female: false, shape: "robot", color: "#14b8a6", eyes: "round", gear: "shades" },
  { name: "Ranger", female: false, shape: "round", color: "#ef4444", eyes: "round", gear: "bandana" },
  { name: "Phoenix", female: false, shape: "tall", color: "#818cf8", eyes: "dots", gear: "hood" },
  { name: "Bolt", female: false, shape: "wide", color: "#eab308", eyes: "round", gear: "bearEars" },
  // ---------------------------------------------------------------- girls
  { name: "Luna", female: true, shape: "round", color: "#f472b6", eyes: "round", gear: "bow" },
  { name: "Nova", female: true, shape: "tall", color: "#e879f9", eyes: "big", gear: "flower" },
  { name: "Aria", female: true, shape: "wide", color: "#fb7185", eyes: "round", gear: "catEars" },
  { name: "Jade", female: true, shape: "drop", color: "#34d399", eyes: "round", gear: "pigtails" },
  { name: "Iris", female: true, shape: "ghost", color: "#c4b5fd", eyes: "big", gear: "bow" },
  { name: "Ruby", female: true, shape: "robot", color: "#f9a8d4", eyes: "round", gear: "headphones" },
  { name: "Pearl", female: true, shape: "round", color: "#2dd4bf", eyes: "round", gear: "flower" },
  { name: "Skye", female: true, shape: "tall", color: "#fcd34d", eyes: "round", gear: "catEars" },
  { name: "Ivy", female: true, shape: "wide", color: "#a78bfa", eyes: "big", gear: "roundGlasses" },
  { name: "Lyra", female: true, shape: "drop", color: "#fda4af", eyes: "round", gear: "bow" },
  { name: "Stella", female: true, shape: "round", color: "#67e8f9", eyes: "big", gear: "pigtails" },
  { name: "Amber", female: true, shape: "ghost", color: "#fdba74", eyes: "round", gear: "flower" },
  { name: "Crystal", female: true, shape: "robot", color: "#c084fc", eyes: "round", gear: "bow" },
  { name: "Willow", female: true, shape: "tall", color: "#86efac", eyes: "round", gear: "roundGlasses" },
  { name: "Maya", female: true, shape: "wide", color: "#ff6b9d", eyes: "big", gear: "catEars" },
];

export const AVATAR_NAMES = LOOKS.map((l) => l.name);
/** ids of the boys and the girls (for the picker) */
export const MALE_AVATARS = LOOKS.map((l, i) => (l.female ? -1 : i)).filter((i) => i >= 0);
export const FEMALE_AVATARS = LOOKS.map((l, i) => (l.female ? i : -1)).filter((i) => i >= 0);

const BODY: Record<Shape, string> = {
  round: "M20 62 Q20 26 50 24 Q80 26 80 62 L80 80 Q80 92 67 92 L33 92 Q20 92 20 80 Z",
  tall: "M26 58 Q26 16 50 14 Q74 16 74 58 L74 82 Q74 92 63 92 L37 92 Q26 92 26 82 Z",
  wide: "M14 66 Q16 32 50 30 Q84 32 86 66 L86 82 Q86 92 74 92 L26 92 Q14 92 14 82 Z",
  ghost: "M22 60 Q22 24 50 22 Q78 24 78 60 L78 92 L70 86 L62 92 L54 86 L46 92 L38 86 L30 92 L22 86 Z",
  drop: "M50 18 Q78 34 80 62 Q80 92 50 92 Q20 92 20 62 Q22 34 50 18 Z",
  robot: "M22 40 Q22 26 36 26 L64 26 Q78 26 78 40 L78 80 Q78 92 66 92 L34 92 Q22 92 22 80 Z",
};
/** where the top of the head is, so hats and ears sit on it */
const TOP: Record<Shape, number> = { round: 24, tall: 14, wide: 30, ghost: 22, drop: 20, robot: 26 };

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
  blink,
  crown = false,
  mood = "happy",
  className = "",
}: {
  id: number;
  size?: number;
  bob?: boolean;
  /** blinking eyes; on by default only for big agents (small ones in long lists stay still) */
  blink?: boolean;
  crown?: boolean;
  mood?: Mood;
  className?: string;
}) {
  const i = ((id % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT;
  const { shape, color: c, eyes, gear, female } = LOOKS[i];
  const dark = shade(c);
  const dy = TOP[shape] - 24; // the gear is drawn for the round body, then moved to this head
  const speed = 1.7 + (i % 4) * 0.25;
  const sad = mood === "sad";
  const r = eyes === "big" ? 10 : 8.5;

  return (
    // bobbing and blinking are CSS animations (globals.css), not JavaScript — 30 agents on screen stay light
    <div
      className={`relative inline-block ${bob ? "arena-bob" : ""} ${className}`}
      style={{ width: size, height: size, ["--bob-d" as string]: `${speed}s`, ["--bob-delay" as string]: `${(i % 5) * 0.15}s` }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="overflow-visible">
        <ellipse cx="50" cy="95" rx="22" ry="4" fill="rgba(0,0,0,0.28)" />

        {/* behind the body */}
        <g transform={`translate(0 ${dy})`}>
          {gear === "hood" && <path d="M14 70 Q14 14 50 12 Q86 14 86 70 L78 70 Q78 30 50 28 Q22 30 22 70 Z" fill={dark} />}
          {gear === "headphones" && <path d="M18 60 Q18 18 50 17 Q82 18 82 60" fill="none" stroke="#1f2937" strokeWidth="6" strokeLinecap="round" />}
          {gear === "pigtails" && (
            <g fill={dark}>
              <circle cx="20" cy="36" r="10" />
              <circle cx="80" cy="36" r="10" />
            </g>
          )}
          {gear === "catEars" && (
            <g>
              <path d="M24 42 L27 12 L46 30 Z" fill={c} />
              <path d="M76 42 L73 12 L54 30 Z" fill={c} />
              <path d="M29 34 L30 20 L39 29 Z" fill="#fbcfe8" />
              <path d="M71 34 L70 20 L61 29 Z" fill="#fbcfe8" />
            </g>
          )}
          {gear === "bearEars" && (
            <g>
              <circle cx="27" cy="30" r="9" fill={c} />
              <circle cx="73" cy="30" r="9" fill={c} />
              <circle cx="27" cy="30" r="4.5" fill={dark} />
              <circle cx="73" cy="30" r="4.5" fill={dark} />
            </g>
          )}
        </g>

        {/* body */}
        <path d={BODY[shape]} fill={c} />
        <ellipse cx="50" cy="80" rx="18" ry="9" fill="white" opacity="0.18" />
        <path d={`M30 ${44 + dy * 0.4} Q35 ${33 + dy * 0.6} 44 ${31 + dy}`} stroke="white" strokeWidth="3" strokeLinecap="round" opacity="0.35" fill="none" />
        {shape === "robot" && (
          <g fill={dark} opacity="0.5">
            <circle cx="30" cy="34" r="2" />
            <circle cx="70" cy="34" r="2" />
            <rect x="40" y="84" width="20" height="3" rx="1.5" />
          </g>
        )}

        {/* eyes (they blink) */}
        <g className={(blink ?? size >= 72) ? "arena-blink" : undefined} style={{ ["--blink-d" as string]: `${3.6 + (i % 3)}s`, ["--blink-delay" as string]: `${(i % 4) * 0.4}s` }}>
          {eyes === "cyclops" ? (
            <>
              <circle cx="50" cy="53" r="13" fill="white" />
              <circle cx={sad ? 50 : 52} cy={sad ? 56 : 54} r="6.5" fill="#0b1026" />
              <circle cx="54.5" cy="50.5" r="2" fill="white" />
            </>
          ) : eyes === "dots" ? (
            <>
              <circle cx="39" cy="55" r="4.5" fill="#0b1026" />
              <circle cx="61" cy="55" r="4.5" fill="#0b1026" />
              <circle cx="40.5" cy="53.5" r="1.3" fill="white" />
              <circle cx="62.5" cy="53.5" r="1.3" fill="white" />
            </>
          ) : (
            <>
              <circle cx="39" cy="54" r={r} fill="white" />
              <circle cx="61" cy="54" r={r} fill="white" />
              <circle cx={sad ? 39 : 40.5} cy={sad ? 57 : 55} r={eyes === "big" ? 5 : 4.2} fill="#0b1026" />
              <circle cx={sad ? 61 : 62.5} cy={sad ? 57 : 55} r={eyes === "big" ? 5 : 4.2} fill="#0b1026" />
              <circle cx="42" cy="53" r="1.5" fill="white" />
              <circle cx="64" cy="53" r="1.5" fill="white" />
            </>
          )}
          {female && eyes !== "cyclops" && (
            <g stroke="#0b1026" strokeWidth="2" strokeLinecap="round">
              <path d={`M${39 - r + 1} ${50 - r / 3} L${39 - r - 3} ${47 - r / 3}`} />
              <path d={`M${61 + r - 1} ${50 - r / 3} L${61 + r + 3} ${47 - r / 3}`} />
            </g>
          )}
        </g>

        {/* cheeks + mouth */}
        <circle cx="31" cy="67" r="3.6" fill="#ff6b8b" opacity={female ? 0.6 : 0.4} />
        <circle cx="69" cy="67" r="3.6" fill="#ff6b8b" opacity={female ? 0.6 : 0.4} />
        {gear === "mustache" && <path d="M38 67 Q44 61 50 65 Q56 61 62 67 Q56 65 50 68 Q44 65 38 67 Z" fill="#3b2412" />}
        {mood === "happy" && <path d="M42 71 Q50 79 58 71" stroke="#0b1026" strokeWidth="3" strokeLinecap="round" fill="none" />}
        {mood === "cool" && <path d="M42 72 Q50 76 58 71" stroke="#0b1026" strokeWidth="3" strokeLinecap="round" fill="none" />}
        {sad && <path d="M42 76 Q50 69 58 76" stroke="#0b1026" strokeWidth="3" strokeLinecap="round" fill="none" />}
        {mood === "wow" && <ellipse cx="50" cy="74" rx="4" ry="5" fill="#0b1026" />}

        {/* in front */}
        {gear === "shades" && (
          <>
            <rect x="27" y="45" width="22" height="17" rx="6" fill="rgba(15,23,42,0.88)" />
            <rect x="51" y="45" width="22" height="17" rx="6" fill="rgba(15,23,42,0.88)" />
            <line x1="49" y1="52" x2="51" y2="52" stroke="#0f172a" strokeWidth="3" />
            <path d="M31 49 L37 49 M55 49 L61 49" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          </>
        )}
        {gear === "roundGlasses" && (
          <g fill="none" stroke="#1f2937" strokeWidth="2.5">
            <circle cx="39" cy="54" r="11.5" />
            <circle cx="61" cy="54" r="11.5" />
          </g>
        )}
        {gear === "headphones" && (
          <>
            <rect x="11" y="48" width="12" height="20" rx="5" fill="#1f2937" />
            <rect x="77" y="48" width="12" height="20" rx="5" fill="#1f2937" />
            <rect x="14" y="52" width="6" height="12" rx="3" fill={female ? "#f472b6" : c} />
            <rect x="80" y="52" width="6" height="12" rx="3" fill={female ? "#f472b6" : c} />
          </>
        )}
        <g transform={`translate(0 ${dy})`}>
          {gear === "antenna" && (
            <>
              <line x1="50" y1="25" x2="50" y2="9" stroke={dark} strokeWidth="3.5" strokeLinecap="round" />
              <circle className="arena-glow" cx="50" cy="8" r="5" fill="#fef08a" />
            </>
          )}
          {gear === "cap" && (
            <>
              <path d="M24 40 Q26 20 50 19 Q74 20 76 40 Z" fill={dark} />
              <path d="M48 38 L88 40 Q86 46 74 45 L48 43 Z" fill={dark} />
              <circle cx="50" cy="19.5" r="3" fill="white" opacity="0.8" />
            </>
          )}
          {gear === "bandana" && (
            <>
              <path d="M21 38 Q50 30 79 38 L79 45 Q50 37 21 45 Z" fill="#ef4444" />
              <path d="M79 40 L92 34 L88 44 L94 50 L80 45 Z" fill="#ef4444" />
            </>
          )}
          {gear === "horns" && (
            <g fill="#b91c1c">
              <path d="M33 30 L28 12 L43 25 Z" />
              <path d="M67 30 L72 12 L57 25 Z" />
            </g>
          )}
          {gear === "hood" && <path d="M22 70 Q22 30 50 28" stroke={dark} strokeWidth="2" fill="none" opacity="0.4" />}
          {gear === "pigtails" && (
            <g fill="#f472b6">
              <circle cx="27" cy="31" r="3.2" />
              <circle cx="73" cy="31" r="3.2" />
            </g>
          )}
          {gear === "bow" && (
            <g>
              <path d="M56 26 L66 20 L66 34 Z" fill="#ec4899" />
              <path d="M76 26 L66 20 L66 34 Z" fill="#ec4899" />
              <circle cx="66" cy="27" r="3.2" fill="#be185d" />
            </g>
          )}
          {gear === "flower" && (
            <g>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={68 + 5.5 * Math.cos((a * Math.PI) / 180)} cy={27 + 5.5 * Math.sin((a * Math.PI) / 180)} r="4" fill="#fde68a" />
              ))}
              <circle cx="68" cy="27" r="3.2" fill="#f97316" />
            </g>
          )}
        </g>

        {/* crown for the winner */}
        {crown && (
          <motion.g initial={{ y: -40, opacity: 0, rotate: -15 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.25 }}>
            <g transform={`translate(0 ${dy})`}>
              <path d="M30 18 L36 2 L45 13 L50 -2 L55 13 L64 2 L70 18 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="50" cy="8" r="2.6" fill="#ef4444" />
              <circle cx="38" cy="12" r="2" fill="#38bdf8" />
              <circle cx="62" cy="12" r="2" fill="#34d399" />
            </g>
          </motion.g>
        )}
      </svg>
    </div>
  );
}
