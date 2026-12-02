import type { LiveAnswer, LivePlayer, LiveQuestion, LiveReveal } from "./types";

/** answers that reach the server this long after the time is up still count (network delay) */
export const GRACE_MS = 1500;

/** 500–1000 points for a right answer: the faster, the more (double on a "double points" question) */
export function pointsFor(ms: number, limitS: number, double = false) {
  const frac = Math.min(1, Math.max(0, ms / (limitS * 1000)));
  return Math.round(1000 * (1 - frac / 2)) * (double ? 2 : 1);
}

/** a streak of 2+ right answers in a row adds 100 per answer, up to +500 */
export const streakBonus = (streak: number) => (streak >= 2 ? Math.min(500, (streak - 1) * 100) : 0);

export type PlayerUpdate = Required<
  Pick<
    LivePlayer,
    "score" | "streak" | "bestStreak" | "correct" | "answered" | "totalMs" | "lastPoints" | "lastBonus" | "lastCorrect" | "lastAnswered" | "lastMs" | "rank" | "prevRank"
  >
>;

/** rank order: score, then the faster total time of right answers, then name */
export const rankOrder = (a: { score: number; totalMs: number; name: string }, b: { score: number; totalMs: number; name: string }) =>
  b.score - a.score || a.totalMs - b.totalMs || a.name.localeCompare(b.name);

/**
 * Marks one question for every player (run by the host when the question closes).
 * Times come from the server: answer `at` minus the question's `startedAt`.
 */
export function scoreQuestion(
  q: LiveQuestion,
  qIndex: number,
  startedAtMs: number,
  players: LivePlayer[],
  answers: LiveAnswer[],
): { updates: Record<string, PlayerUpdate>; reveal: LiveReveal } {
  const limit = q.time * 1000 + GRACE_MS;
  const byUid = new Map<string, { choice: number; ms: number }>();
  for (const a of answers) {
    if (a.q !== qIndex || !a.at) continue;
    const ms = a.at.toMillis() - startedAtMs;
    if (ms > limit) continue; // too late
    byUid.set(a.uid, { choice: a.choice, ms: Math.max(0, Math.min(ms, q.time * 1000)) });
  }

  const counts = q.options.map(() => 0);
  let fastest: { name: string; ms: number } | null = null;
  const next = players.map((p) => {
    const a = byUid.get(p.uid);
    const right = !!a && a.choice === q.correct;
    if (a && a.choice >= 0 && a.choice < counts.length) counts[a.choice] += 1;
    const streak = right ? (p.streak ?? 0) + 1 : 0;
    const base = right ? pointsFor(a!.ms, q.time, q.double) : 0;
    const bonus = right ? streakBonus(streak) : 0;
    if (right && (!fastest || a!.ms < fastest.ms)) fastest = { name: p.name, ms: a!.ms };
    return {
      uid: p.uid,
      name: p.name,
      prevRank: p.rank ?? 0,
      score: (p.score ?? 0) + base + bonus,
      streak,
      bestStreak: Math.max(p.bestStreak ?? 0, streak),
      correct: (p.correct ?? 0) + (right ? 1 : 0),
      answered: (p.answered ?? 0) + (a ? 1 : 0),
      totalMs: (p.totalMs ?? 0) + (right ? a!.ms : 0),
      lastPoints: base + bonus,
      lastBonus: bonus,
      lastCorrect: a ? right : null,
      lastAnswered: !!a,
      lastMs: a ? a.ms : null,
    };
  });

  next.sort(rankOrder);
  const updates: Record<string, PlayerUpdate> = {};
  next.forEach((p, i) => {
    updates[p.uid] = {
      score: p.score,
      streak: p.streak,
      bestStreak: p.bestStreak,
      correct: p.correct,
      answered: p.answered,
      totalMs: p.totalMs,
      lastPoints: p.lastPoints,
      lastBonus: p.lastBonus,
      lastCorrect: p.lastCorrect,
      lastAnswered: p.lastAnswered,
      lastMs: p.lastMs,
      rank: i + 1,
      // the first question has no previous rank: everyone starts from where they now are
      prevRank: p.prevRank || i + 1,
    };
  });

  const correctCount = next.filter((p) => p.lastCorrect).length;
  return {
    updates,
    reveal: { correct: q.correct, counts, answered: byUid.size, correctCount, fastest, explain: q.explain },
  };
}

/** players in rank order (players who joined late and have no rank yet go last) */
export const ranked = (players: LivePlayer[]) =>
  [...players].sort((a, b) => rankOrder({ score: a.score ?? 0, totalMs: a.totalMs ?? 0, name: a.name }, { score: b.score ?? 0, totalMs: b.totalMs ?? 0, name: b.name }));
