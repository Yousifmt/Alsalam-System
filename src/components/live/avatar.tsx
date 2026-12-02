"use client";

/**
 * Live Arena characters: 30 cartoon people drawn in SVG — ids 0–14 are male, 15–29 female.
 * Each has its own skin tone, hair (or hijab / ghutra), clothes and gear. They bob and blink;
 * the winner gets a crown.
 */

import { motion } from "framer-motion";

export const AVATAR_COUNT = 30;

type Hair =
  | "short"
  | "side"
  | "spiky"
  | "curly"
  | "buzz"
  | "quiff"
  | "bald"
  | "ghutra"
  | "long"
  | "bob"
  | "bun"
  | "ponytail"
  | "curlyLong"
  | "braids"
  | "pixie"
  | "hijab";
type Gear = "glasses" | "headset" | "cap" | "hood" | "earrings" | "bow";
type Beard = "stubble" | "full" | "goatee" | "mustache";

interface Look {
  name: string;
  female: boolean;
  skin: number;
  hair: Hair;
  /** hair colour index, or the hijab / ghutra colour */
  hc: number | string;
  shirt: string;
  beard?: Beard;
  gear?: Gear;
}

const SKIN = ["#fde0c8", "#f4c7a1", "#e5ad7f", "#c98c5f", "#a9693f", "#7d4a2a"];
const HAIR = ["#1c1917", "#3f2a1d", "#6b4226", "#a0522d", "#d6a74a", "#9ca3af"];

const LOOKS: Look[] = [
  // ---------------------------------------------------------------- male
  { name: "Falcon", female: false, skin: 1, hair: "short", hc: 0, shirt: "#f97316" },
  { name: "Titan", female: false, skin: 3, hair: "buzz", hc: 0, shirt: "#0ea5e9", beard: "full" },
  { name: "Storm", female: false, skin: 2, hair: "spiky", hc: 2, shirt: "#10b981", gear: "headset" },
  { name: "Atlas", female: false, skin: 4, hair: "curly", hc: 0, shirt: "#8b5cf6", beard: "goatee" },
  { name: "Cipher", female: false, skin: 0, hair: "side", hc: 4, shirt: "#475569", gear: "glasses" },
  { name: "Blaze", female: false, skin: 2, hair: "spiky", hc: 3, shirt: "#ef4444", beard: "stubble" },
  { name: "Volt", female: false, skin: 5, hair: "buzz", hc: 0, shirt: "#f59e0b", gear: "cap" },
  { name: "Rashid", female: false, skin: 3, hair: "ghutra", hc: "#f8fafc", shirt: "#e2e8f0", beard: "full" },
  { name: "Orbit", female: false, skin: 1, hair: "short", hc: 2, shirt: "#6366f1", gear: "glasses" },
  { name: "Byte", female: false, skin: 4, hair: "side", hc: 0, shirt: "#14b8a6", gear: "headset" },
  { name: "Frost", female: false, skin: 1, hair: "bald", hc: 5, shirt: "#06b6d4", beard: "full" },
  { name: "Echo", female: false, skin: 2, hair: "curly", hc: 1, shirt: "#84cc16" },
  { name: "Hamad", female: false, skin: 3, hair: "ghutra", hc: "#dc2626", shirt: "#f1f5f9", beard: "mustache" },
  { name: "Phoenix", female: false, skin: 5, hair: "short", hc: 0, shirt: "#e11d48", beard: "goatee" },
  { name: "Bolt", female: false, skin: 2, hair: "spiky", hc: 0, shirt: "#3b82f6", beard: "stubble" },
  // ---------------------------------------------------------------- female
  { name: "Luna", female: true, skin: 1, hair: "long", hc: 0, shirt: "#8b5cf6" },
  { name: "Noor", female: true, skin: 2, hair: "hijab", hc: "#1e3a8a", shirt: "#38bdf8" },
  { name: "Aria", female: true, skin: 0, hair: "ponytail", hc: 4, shirt: "#ec4899", gear: "earrings" },
  { name: "Jade", female: true, skin: 3, hair: "bob", hc: 0, shirt: "#10b981", gear: "glasses" },
  { name: "Reem", female: true, skin: 2, hair: "hijab", hc: "#e11d48", shirt: "#f8fafc" },
  { name: "Ruby", female: true, skin: 4, hair: "curlyLong", hc: 0, shirt: "#f97316" },
  { name: "Pearl", female: true, skin: 1, hair: "bun", hc: 2, shirt: "#14b8a6", gear: "earrings" },
  { name: "Layla", female: true, skin: 2, hair: "hijab", hc: "#0d9488", shirt: "#f59e0b", gear: "glasses" },
  { name: "Ivy", female: true, skin: 5, hair: "braids", hc: 0, shirt: "#84cc16" },
  { name: "Lyra", female: true, skin: 0, hair: "pixie", hc: 3, shirt: "#6366f1", gear: "earrings" },
  { name: "Hala", female: true, skin: 3, hair: "hijab", hc: "#111827", shirt: "#a855f7", gear: "headset" },
  { name: "Amber", female: true, skin: 2, hair: "long", hc: 2, shirt: "#ef4444", gear: "headset" },
  { name: "Crystal", female: true, skin: 4, hair: "ponytail", hc: 0, shirt: "#06b6d4", gear: "bow" },
  { name: "Yara", female: true, skin: 1, hair: "hijab", hc: "#a78bfa", shirt: "#475569" },
  { name: "Maya", female: true, skin: 3, hair: "bob", hc: 3, shirt: "#d946ef", gear: "earrings" },
];

export const AVATAR_NAMES = LOOKS.map((l) => l.name);
/** ids of the male and female characters (for the picker) */
export const MALE_AVATARS = LOOKS.map((l, i) => (l.female ? -1 : i)).filter((i) => i >= 0);
export const FEMALE_AVATARS = LOOKS.map((l, i) => (l.female ? i : -1)).filter((i) => i >= 0);

/** a darker shade of a #rrggbb colour */
function shade(hex: string, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

export type Mood = "happy" | "sad" | "wow" | "cool";

/* ------------------------------------------------------------------ hair layers */

/** hair (or hood) BEHIND the body */
function BackHair({ look, hc }: { look: Look; hc: string }) {
  switch (look.hair) {
    case "long":
      return <path d="M23 48 Q21 17 50 16 Q79 17 77 48 L80 88 Q66 92 50 90 Q34 92 20 88 Z" fill={hc} />;
    case "bob":
      return <path d="M23 46 Q21 17 50 16 Q79 17 77 46 L78 69 Q72 73 66 70 L34 70 Q28 73 22 69 Z" fill={hc} />;
    case "curlyLong":
      return (
        <g fill={hc}>
          <path d="M24 40 Q24 18 50 17 Q76 18 76 40 L76 80 L24 80 Z" />
          {[
            [24, 40],
            [21, 56],
            [23, 72],
            [76, 40],
            [79, 56],
            [77, 72],
            [30, 84],
            [70, 84],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="9" />
          ))}
        </g>
      );
    case "ponytail":
      return (
        <g>
          <path d="M68 28 Q95 32 87 76 Q82 58 72 44 Z" fill={hc} />
          <circle cx="71" cy="31" r="3.2" fill="#f472b6" />
        </g>
      );
    case "bun":
      return (
        <g>
          <circle cx="50" cy="15" r="9.5" fill={hc} />
          <path d="M42 21 Q50 24 58 21" stroke="#f472b6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

/** hair on the FRONT of the head */
function FrontHair({ look, hc }: { look: Look; hc: string }) {
  switch (look.hair) {
    case "short":
      return <path d="M27 44 Q25 21 50 20 Q75 21 73 44 Q70 31 58 29 Q50 33 40 30 Q30 32 27 44 Z" fill={hc} />;
    case "side":
      return <path d="M27 46 Q23 20 50 19 Q77 20 73 42 Q70 30 60 28 Q44 26 34 36 Q29 40 27 46 Z" fill={hc} />;
    case "spiky":
      return <path d="M27 44 L26 26 L34 30 L36 17 L45 26 L50 13 L56 26 L64 17 L66 29 L74 26 L73 44 Q68 31 50 31 Q32 31 27 44 Z" fill={hc} />;
    case "curly":
    case "curlyLong":
      return (
        <g fill={hc}>
          {[
            [30, 36, 7],
            [36, 27, 8],
            [46, 22, 9],
            [57, 22, 9],
            [66, 28, 8],
            [71, 37, 6.5],
          ].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case "buzz":
      return <path d="M28 40 Q28 22 50 21 Q72 22 72 40 Q64 29 50 29 Q36 29 28 40 Z" fill={hc} opacity="0.92" />;
    case "quiff":
      return <path d="M27 44 Q24 24 42 21 Q46 9 64 13 Q78 18 73 44 Q68 30 52 31 Q34 30 27 44 Z" fill={hc} />;
    case "bald":
      return <path d="M38 29 Q44 25 52 25" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" fill="none" />;
    case "pixie":
      return <path d="M27 46 Q24 20 50 19 Q76 20 73 44 Q68 30 54 30 Q44 38 30 40 Q28 43 27 46 Z" fill={hc} />;
    case "long":
      return <path d="M27 50 Q23 19 50 18 Q77 19 73 48 Q70 30 60 27 Q48 34 34 34 Q29 40 27 50 Z" fill={hc} />;
    case "bob":
      return <path d="M27 46 Q25 19 50 18 Q75 19 73 46 Q72 36 66 33 Q50 28 34 33 Q28 36 27 46 Z" fill={hc} />;
    case "bun":
    case "ponytail":
    case "braids":
      return <path d="M27 44 Q25 20 50 19 Q75 20 73 44 Q68 30 52 30 L50 27 L48 30 Q32 30 27 44 Z" fill={hc} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ the character */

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
  const look = LOOKS[i];
  const skin = SKIN[look.skin];
  const hc = typeof look.hc === "string" ? look.hc : HAIR[look.hc];
  const covered = look.hair === "hijab" || look.hair === "ghutra";
  const brow = covered ? "#3f2a1d" : hc;
  // under a ghutra the beard is dark hair, not the cloth colour
  const bc = covered ? HAIR[0] : hc;
  const speed = 1.7 + (i % 4) * 0.25;
  const ink = "#3b1d12";

  return (
    <motion.div
      className={`relative inline-block ${className}`}
      style={{ width: size, height: size }}
      animate={bob ? { y: [0, -size * 0.06, 0] } : undefined}
      transition={bob ? { duration: speed, repeat: Infinity, ease: "easeInOut", delay: (i % 5) * 0.15 } : undefined}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="overflow-visible">
        {/* hood / long hair behind */}
        {look.gear === "hood" && <path d="M14 100 L16 56 Q16 16 50 14 Q84 16 84 56 L86 100 Z" fill={shade(look.shirt, 0.8)} />}
        <BackHair look={look} hc={hc} />

        {/* neck + shoulders */}
        <rect x="43" y="62" width="14" height="16" rx="5" fill={shade(skin, 0.9)} />
        <path d="M14 100 Q14 80 36 76 Q43 81 50 81 Q57 81 64 76 Q86 80 86 100 Z" fill={look.shirt} />
        <path d="M40 77 L50 89 L60 77" stroke="white" strokeWidth="2" fill="none" opacity="0.45" strokeLinejoin="round" />
        {look.hair === "braids" &&
          [0, 1].map((side) =>
            [62, 70, 78, 86].map((y) => <ellipse key={`${side}-${y}`} cx={side ? 72 : 28} cy={y} rx="4.6" ry="5" fill={hc} stroke={shade(hc, 0.7)} strokeWidth="1" />),
          )}

        {/* hijab / ghutra: drapes over the shoulders */}
        {look.hair === "hijab" && <path d="M21 54 Q19 15 50 14 Q81 15 79 54 Q80 72 88 100 L12 100 Q20 72 21 54 Z" fill={hc} />}
        {look.hair === "ghutra" && <path d="M20 52 Q18 15 50 14 Q82 15 80 52 L86 94 Q50 86 14 94 Z" fill={hc} stroke={shade(hc, 0.85)} strokeWidth="1" />}

        {/* ears */}
        {!covered && (
          <>
            <circle cx="28" cy="49" r="4.5" fill={skin} />
            <circle cx="72" cy="49" r="4.5" fill={skin} />
          </>
        )}

        {/* face */}
        <ellipse cx="50" cy="47" rx={covered ? 20.5 : 22} ry="24" fill={skin} />

        {/* hijab / ghutra front */}
        {look.hair === "hijab" && (
          <>
            <path d="M28 42 Q28 21 50 20 Q72 21 72 42 Q64 30 50 30 Q36 30 28 42 Z" fill={hc} />
            <path d="M29 60 Q32 77 50 79 Q68 77 71 60 L75 75 Q62 88 50 88 Q38 88 25 75 Z" fill={shade(hc, 0.85)} />
          </>
        )}
        {look.hair === "ghutra" && (
          <>
            <path d="M27 40 Q28 21 50 20 Q72 21 73 40 Q62 31 50 31 Q38 31 27 40 Z" fill={hc} />
            <ellipse cx="50" cy="24" rx="21" ry="5" fill="none" stroke="#111827" strokeWidth="3.2" />
            <ellipse cx="50" cy="27.5" rx="22" ry="5" fill="none" stroke="#111827" strokeWidth="2" />
          </>
        )}
        <FrontHair look={look} hc={hc} />

        {/* brows */}
        <path d={mood === "sad" ? "M36 42 Q41 42 46 44.5" : "M36 43 Q41 39.5 46 42.5"} stroke={brow} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d={mood === "sad" ? "M64 42 Q59 42 54 44.5" : "M54 42.5 Q59 39.5 64 43"} stroke={brow} strokeWidth="2.4" strokeLinecap="round" fill="none" />

        {/* eyes (they blink) */}
        <motion.g
          style={{ transformOrigin: "50px 50px" }}
          animate={{ scaleY: [1, 1, 0.12, 1] }}
          transition={{ duration: 3.6 + (i % 3), repeat: Infinity, times: [0, 0.9, 0.95, 1], delay: (i % 4) * 0.4 }}
        >
          <ellipse cx="41" cy="50" rx={mood === "wow" ? 3.8 : 3.1} ry={mood === "wow" ? 4.6 : 3.9} fill="#1f2937" />
          <ellipse cx="59" cy="50" rx={mood === "wow" ? 3.8 : 3.1} ry={mood === "wow" ? 4.6 : 3.9} fill="#1f2937" />
          <circle cx="42.2" cy="48.6" r="1.2" fill="white" />
          <circle cx="60.2" cy="48.6" r="1.2" fill="white" />
          {look.female && (
            <>
              <path d="M37.5 47.5 L35.5 45.8" stroke="#1f2937" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M62.5 47.5 L64.5 45.8" stroke="#1f2937" strokeWidth="1.4" strokeLinecap="round" />
            </>
          )}
        </motion.g>

        {/* cheeks */}
        <circle cx="34" cy="57" r="3.6" fill="#fb7185" opacity={look.female ? 0.4 : 0.25} />
        <circle cx="66" cy="57" r="3.6" fill="#fb7185" opacity={look.female ? 0.4 : 0.25} />

        {/* beard (leaves room for the mouth) */}
        {look.beard === "stubble" && <path d="M29 54 Q31 74 50 75 Q69 74 71 54 Q68 66 50 68 Q32 66 29 54 Z" fill={bc} opacity="0.35" />}
        {look.beard === "full" && (
          <path d="M28 52 Q29 77 50 78 Q71 77 72 52 Q70 63 62 65 Q56 63 50 65 Q44 63 38 65 Q30 63 28 52 Z" fill={bc} />
        )}
        {look.beard === "goatee" && <ellipse cx="50" cy="69" rx="6" ry="5" fill={bc} />}
        {(look.beard === "full" || look.beard === "goatee" || look.beard === "mustache") && (
          <path d="M41 59.5 Q50 55 59 59.5 Q50 58.5 41 59.5 Z" fill={bc} stroke={bc} strokeWidth="2" strokeLinejoin="round" />
        )}

        {/* mouth */}
        {mood === "happy" && <path d="M43 61 Q50 67.5 57 61" stroke={ink} strokeWidth="2.6" strokeLinecap="round" fill="none" />}
        {mood === "cool" && <path d="M44 62 Q50 65 56 61" stroke={ink} strokeWidth="2.6" strokeLinecap="round" fill="none" />}
        {mood === "sad" && <path d="M44 65 Q50 60 56 65" stroke={ink} strokeWidth="2.6" strokeLinecap="round" fill="none" />}
        {mood === "wow" && <ellipse cx="50" cy="63.5" rx="3.4" ry="4.2" fill={ink} />}

        {/* gear */}
        {look.gear === "glasses" && (
          <g fill="rgba(255,255,255,0.18)" stroke="#1f2937" strokeWidth="2">
            <circle cx="41" cy="50" r="6.5" />
            <circle cx="59" cy="50" r="6.5" />
            <path d="M47.5 50 L52.5 50" fill="none" />
          </g>
        )}
        {look.gear === "headset" && (
          <g>
            <path d="M25 48 Q25 16 50 15 Q75 16 75 48" stroke="#111827" strokeWidth="4" fill="none" strokeLinecap="round" />
            <rect x="20" y="42" width="9" height="15" rx="4" fill="#111827" />
            <rect x="71" y="42" width="9" height="15" rx="4" fill="#111827" />
            <path d="M25 56 Q28 66 39 65" stroke="#111827" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <circle cx="40" cy="65" r="2.4" fill="#f7861e" />
          </g>
        )}
        {look.gear === "cap" && (
          <g fill={shade(look.shirt, 0.75)}>
            <path d="M26 39 Q27 18 50 17 Q73 18 74 39 Z" />
            <path d="M48 37 L84 39 Q82 45 70 44 L48 41 Z" />
            <circle cx="50" cy="17.5" r="2.6" fill="white" opacity="0.85" />
          </g>
        )}
        {look.gear === "earrings" && (
          <g fill="#fbbf24">
            <circle cx="28" cy="57" r="2.4" />
            <circle cx="72" cy="57" r="2.4" />
          </g>
        )}
        {look.gear === "bow" && (
          <g fill="#f472b6">
            <path d="M58 22 L66 17 L66 28 Z" />
            <path d="M74 22 L66 17 L66 28 Z" />
            <circle cx="66" cy="22.5" r="2.4" fill="#db2777" />
          </g>
        )}

        {/* crown for the winner */}
        {crown && (
          <motion.g initial={{ y: -40, opacity: 0, rotate: -15 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.25 }}>
            <path d="M30 14 L36 -2 L45 9 L50 -6 L55 9 L64 -2 L70 14 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="50" cy="4" r="2.6" fill="#ef4444" />
            <circle cx="38" cy="8" r="2" fill="#38bdf8" />
            <circle cx="62" cy="8" r="2" fill="#34d399" />
          </motion.g>
        )}
      </svg>
    </motion.div>
  );
}
