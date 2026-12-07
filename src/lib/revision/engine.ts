/* =========================================================
 * Final Revision engine: progress state, question picking,
 * marking and the mock-readiness estimate.
 *
 * A family is "mastered" when its first question is answered
 * right. A wrong answer puts it in the mistakes notebook; it
 * leaves again after TWO right answers in a row (each time a
 * different question from the same family).
 * ========================================================= */

import bankJson from "./bank.json";
import { FAMILIES, familyById, MISSIONS, missionFamilies, type Family, type Mission } from "./families";

export type BankQ = { n: number; q: string; o: string[]; a: number[] };

export const BANK = bankJson as BankQ[];
export const QUESTION = new Map(BANK.map((q) => [q.n, q]));
/** which family each question belongs to */
export const FAMILY_OF = new Map<number, string>(FAMILIES.flatMap((f) => f.q.map((n) => [n, f.id] as [number, string])));
export const TOTAL_QUESTIONS = BANK.length;
export const MOCK_SIZE = 90;
export const SPRINT_SIZE = 20;
/** right answers needed to clear a family from the notebook */
export const CLEAR_AFTER = 2;

export type FamState = {
  /** ok = mastered, weak = in the mistakes notebook */
  st: "ok" | "weak";
  /** right answers still needed to leave the notebook */
  need: number;
  /** questions already shown (most recent last) */
  seen: number[];
  right: number;
  wrong: number;
};
export type MissionState = { stars: number; best: number; plays: number };
export type RevisionState = {
  v: 1;
  fam: Record<string, FamState>;
  mis: Record<string, MissionState>;
  xp: number;
  bestStreak: number;
  sprint: { best: number; plays: number };
  at: number;
  /** readiness when last saved (read by the Activities page without loading the bank) */
  sum?: RevisionSummary;
};
export type RevisionSummary = { pct: number; mastered: number; total: number; predicted: number; missions: number };

export const withSummary = (s: RevisionState): RevisionState => ({
  ...s,
  sum: { ...readiness(s), missions: MISSIONS.filter((m) => s.mis[m.id]?.plays).length },
});

export const emptyState = (): RevisionState => ({ v: 1, fam: {}, mis: {}, xp: 0, bestStreak: 0, sprint: { best: 0, plays: 0 }, at: 0 });

/* ---------------- random helpers ---------------- */

export const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** a question from the family, preferring ones not seen yet and never the one just shown */
export function pickQuestion(f: Family, s: FamState | undefined, avoid?: number): number {
  const all = f.q.filter((n) => QUESTION.has(n));
  const seen = new Set(s?.seen ?? []);
  const fresh = all.filter((n) => !seen.has(n) && n !== avoid);
  if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
  // all seen: take the one seen longest ago (not the last one shown)
  const order = (s?.seen ?? []).filter((n) => all.includes(n) && n !== avoid);
  if (order.length) return order[0];
  return all[Math.floor(Math.random() * all.length)];
}

/* ---------------- one question on screen ---------------- */

export type Item = {
  fam: string;
  qn: number;
  /** display order of the option indexes */
  order: number[];
};

export const makeItem = (fam: string, qn: number): Item => ({ fam, qn, order: shuffle(QUESTION.get(qn)!.o.map((_, i) => i)) });

export function isRight(q: BankQ, picked: number[]): boolean {
  if (picked.length !== q.a.length) return false;
  const want = new Set(q.a);
  return picked.every((p) => want.has(p));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9$]/g, "");
/** is this option one of the family's usual mix-ups? */
export const isTrap = (f: Family, option: string) => (f.trap?.o ?? []).some((t) => norm(option).startsWith(norm(t)));

/** the parts of the question text that match the family's clue words */
export function clueRegex(f: Family): RegExp | null {
  if (!f.clue.length) return null;
  return new RegExp(f.clue.map((c) => `(?:${c})`).join("|"), "gi");
}
export function clueHits(f: Family, text: string): string[] {
  const re = clueRegex(f);
  if (!re) return [];
  const out: string[] = [];
  for (const m of text.matchAll(re)) {
    const w = m[0].trim();
    if (w && !out.some((x) => x.toLowerCase() === w.toLowerCase())) out.push(w);
  }
  return out.slice(0, 5);
}

/* ---------------- recording answers ---------------- */

export function recordAnswer(s: RevisionState, famId: string, qn: number, right: boolean): RevisionState {
  const prev = s.fam[famId];
  const seen = [...(prev?.seen ?? []).filter((n) => n !== qn), qn].slice(-12);
  let next: FamState;
  if (!prev) next = right ? { st: "ok", need: 0, seen, right: 1, wrong: 0 } : { st: "weak", need: CLEAR_AFTER, seen, right: 0, wrong: 1 };
  else if (right) {
    const need = prev.st === "weak" ? prev.need - 1 : 0;
    next = { ...prev, seen, right: prev.right + 1, st: need <= 0 ? "ok" : "weak", need: Math.max(0, need) };
  } else next = { ...prev, seen, wrong: prev.wrong + 1, st: "weak", need: CLEAR_AFTER };
  return { ...s, fam: { ...s.fam, [famId]: next }, at: Date.now() };
}

/** XP for a right answer: 10, plus a streak bonus (up to +10) */
export const xpFor = (streak: number, retry: boolean) => (retry ? 5 : 10 + Math.min(Math.max(streak - 1, 0), 5) * 2);

export const starsFor = (firstTryRight: number, total: number) => {
  const p = total ? firstTryRight / total : 0;
  return p >= 0.9 ? 3 : p >= 0.7 ? 2 : 1;
};

/* ---------------- summaries ---------------- */

export const weakFamilies = (s: RevisionState) => FAMILIES.filter((f) => s.fam[f.id]?.st === "weak");

export function missionProgress(s: RevisionState, m: Mission) {
  const fams = missionFamilies(m);
  const mastered = fams.filter((f) => s.fam[f.id]?.st === "ok").length;
  const weak = fams.filter((f) => s.fam[f.id]?.st === "weak").length;
  const tried = fams.filter((f) => s.fam[f.id]).length;
  return { total: fams.length, mastered, weak, tried, questions: fams.reduce((n, f) => n + f.q.length, 0) };
}

/**
 * Mock readiness: the mock draws 90 questions at random from the
 * bank, so each mastered family counts by how many questions it has.
 */
export function readiness(s: RevisionState) {
  let covered = 0;
  let mastered = 0;
  for (const f of FAMILIES) {
    if (s.fam[f.id]?.st === "ok") {
      mastered++;
      covered += f.q.filter((n) => QUESTION.has(n)).length;
    }
  }
  const pct = Math.round((covered / TOTAL_QUESTIONS) * 100);
  return { pct, mastered, total: FAMILIES.length, predicted: Math.round((covered / TOTAL_QUESTIONS) * MOCK_SIZE) };
}

export const RANKS = [
  { min: 0, name: "Recruit" },
  { min: 20, name: "Analyst" },
  { min: 40, name: "Defender" },
  { min: 60, name: "Specialist" },
  { min: 80, name: "Mock Ready" },
];
export const rankFor = (pct: number) => [...RANKS].reverse().find((r) => pct >= r.min)!;

/** the first mission not finished yet */
export const nextMission = (s: RevisionState) => MISSIONS.find((m) => !s.mis[m.id]?.plays) ?? null;

/** minutes a mission takes, roughly (about 30 s a family plus the second-chance round) */
export const missionMinutes = (m: Mission) => Math.max(5, Math.round(missionFamilies(m).length * 0.55));

export { FAMILIES, MISSIONS, familyById, missionFamilies };
export type { Family, Mission };

/** 20 questions at random from the whole bank (like the mock) */
export function sprintItems(): Item[] {
  return shuffle(BANK)
    .slice(0, SPRINT_SIZE)
    .map((q) => makeItem(FAMILY_OF.get(q.n)!, q.n));
}

/** newer of two saved copies */
export const newer = (a: RevisionState | null, b: RevisionState | null) => (!a ? b : !b ? a : (b.at ?? 0) > (a.at ?? 0) ? b : a);

/** accept only a well-formed saved state */
export function cleanState(x: unknown): RevisionState | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Partial<RevisionState>;
  if (o.v !== 1 || typeof o.fam !== "object" || !o.fam) return null;
  return { ...emptyState(), ...o, sprint: { ...emptyState().sprint, ...(o.sprint ?? {}) } } as RevisionState;
}
