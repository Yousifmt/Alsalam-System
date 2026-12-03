import { kindOf, type LiveAnswer, type LivePlayer, type LiveQuestion, type LiveReveal, type PublicQuestion } from "./types";

/**
 * Answers that reach the server this long after the time is up still count, so a student on
 * slow Wi-Fi who taps in the last second isn't lost (the Firestore rules allow 3 s).
 */
export const GRACE_MS = 2500;

/** 500–1000 points for a right answer: the faster, the more (double on a "double points" question) */
export function pointsFor(ms: number, limitS: number, double = false) {
  const frac = Math.min(1, Math.max(0, ms / (limitS * 1000)));
  return Math.round(1000 * (1 - frac / 2)) * (double ? 2 : 1);
}

/** a streak of 2+ right answers in a row adds 100 per answer, up to +500 */
export const streakBonus = (streak: number) => (streak >= 2 ? Math.min(500, (streak - 1) * 100) : 0);

/** for typed answers: lower case, no punctuation, single spaces */
export const normText = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const compact = (s: string) => normText(s).replace(/\s/g, "");

/** a repeatable random sequence from a text seed (the same seed always gives the same order) */
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
let rnd: () => number = Math.random;

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** what the players are sent: no answer in it, the "order" items shuffled */
/**
 * What the players are sent: no answer in it, the "order"/"match"/"sort" items shuffled.
 * With a `seed` (game id + question number) the shuffle is always the same, so a second host
 * screen opening the same question sends exactly the same question.
 */
export function toPublic(q: LiveQuestion, seed?: string): PublicQuestion {
  rnd = seed ? seeded(seed) : Math.random;
  try {
    return toPublicInner(q);
  } finally {
    rnd = Math.random;
  }
}

function toPublicInner(q: LiveQuestion): PublicQuestion {
  const base = { kind: kindOf(q), text: q.text, time: q.time, topic: q.topic, double: !!q.double, exhibit: q.exhibit ?? null };
  switch (q.kind) {
    case "multi":
      return { ...base, options: q.options, count: q.correct.length };
    case "order": {
      let opts = shuffle(q.options);
      // never hand out the answer already in order
      for (let i = 0; i < 5 && opts.every((o, k) => o === q.options[k]); i++) opts = shuffle(q.options);
      return { ...base, options: opts };
    }
    case "slider":
      return { ...base, min: q.min, max: q.max, step: q.step ?? 1, unit: q.unit ?? "" };
    case "match": {
      const meanings = q.pairs.map((p) => p[1]);
      let right = shuffle(meanings);
      // never hand out the meanings already lined up
      for (let i = 0; i < 5 && right.every((r, k) => r === meanings[k]); i++) right = shuffle(meanings);
      return { ...base, left: q.pairs.map((p) => p[0]), right };
    }
    case "sort":
      return { ...base, groups: [...q.groups], items: shuffle(q.items.map((i) => i.text)) };
    case "type":
      return { ...base, placeholder: q.placeholder ?? "Type your answer…" };
    default:
      return { ...base, options: q.options };
  }
}

/** is this answer right? (`pub` = what the players were sent: needed for the shuffled order) */
export function isRight(q: LiveQuestion, pub: PublicQuestion | null, a: Pick<LiveAnswer, "choice" | "value">): boolean {
  switch (q.kind) {
    case "multi": {
      const v = Array.isArray(a.value) ? [...new Set(a.value as number[])].sort((x, y) => x - y) : [];
      const c = [...q.correct].sort((x, y) => x - y);
      return v.length === c.length && v.every((x, i) => x === c[i]);
    }
    case "order": {
      const v = Array.isArray(a.value) ? (a.value as number[]) : [];
      const shown = pub?.options ?? q.options;
      return v.length === q.options.length && v.every((idx, pos) => shown[idx] === q.options[pos]);
    }
    case "slider":
      return typeof a.value === "number" && Math.abs(a.value - q.correct) <= (q.tolerance ?? 0) + 1e-9;
    case "match": {
      const v = Array.isArray(a.value) ? (a.value as number[]) : [];
      const shown = pub?.right ?? q.pairs.map((p) => p[1]);
      return v.length === q.pairs.length && new Set(v).size === v.length && v.every((ri, li) => shown[ri] === q.pairs[li][1]);
    }
    case "sort": {
      const v = Array.isArray(a.value) ? (a.value as number[]) : [];
      const shown = pub?.items ?? q.items.map((i) => i.text);
      return v.length === shown.length && shown.every((t, k) => q.items.find((i) => i.text === t)?.group === v[k]);
    }
    case "type": {
      if (typeof a.value !== "string") return false;
      const v = compact(a.value);
      return !!v && q.accept.some((x) => compact(x) === v);
    }
    default:
      return a.choice === q.correct;
  }
}

/** the histogram buckets of a slider question */
export function sliderBuckets(min: number, max: number, step = 1) {
  const n = Math.round((max - min) / step) + 1;
  const dec = (String(step).split(".")[1] ?? "").length;
  const at = (i: number) => Number((min + i * step).toFixed(dec));
  if (n <= 12) return Array.from({ length: n }, (_, i) => ({ from: at(i), to: at(i) }));
  const w = (max - min) / 10;
  return Array.from({ length: 10 }, (_, i) => ({ from: min + i * w, to: i === 9 ? max : min + (i + 1) * w }));
}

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
  pub: PublicQuestion | null = null,
): { updates: Record<string, PlayerUpdate>; reveal: LiveReveal } {
  const kind = kindOf(q);
  const limit = q.time * 1000 + GRACE_MS;
  const byUid = new Map<string, { a: LiveAnswer; ms: number; right: boolean }>();
  for (const a of answers) {
    if (a.q !== qIndex || !a.at) continue;
    const ms = a.at.toMillis() - startedAtMs;
    if (ms > limit) continue; // too late
    byUid.set(a.uid, { a, ms: Math.max(0, Math.min(ms, q.time * 1000)), right: isRight(q, pub, a) });
  }

  let fastest: { name: string; ms: number } | null = null;
  const next = players.map((p) => {
    const got = byUid.get(p.uid);
    const right = !!got?.right;
    const streak = right ? (p.streak ?? 0) + 1 : 0;
    const base = right ? pointsFor(got!.ms, q.time, q.double) : 0;
    const bonus = right ? streakBonus(streak) : 0;
    if (right && (!fastest || got!.ms < fastest.ms)) fastest = { name: p.name, ms: got!.ms };
    return {
      uid: p.uid,
      name: p.name,
      prevRank: p.rank ?? 0,
      score: (p.score ?? 0) + base + bonus,
      streak,
      bestStreak: Math.max(p.bestStreak ?? 0, streak),
      correct: (p.correct ?? 0) + (right ? 1 : 0),
      answered: (p.answered ?? 0) + (got ? 1 : 0),
      totalMs: (p.totalMs ?? 0) + (right ? got!.ms : 0),
      lastPoints: base + bonus,
      lastBonus: bonus,
      lastCorrect: got ? right : null,
      lastAnswered: !!got,
      lastMs: got ? got.ms : null,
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

  const got = [...byUid.values()];
  const reveal: LiveReveal = {
    kind,
    answered: got.length,
    correctCount: got.filter((g) => g.right).length,
    fastest,
    explain: q.explain,
  };

  switch (q.kind) {
    case "multi": {
      const counts = q.options.map(() => 0);
      // each pick counts once per player, even if the same index was sent twice
      got.forEach((g) => new Set(Array.isArray(g.a.value) ? (g.a.value as number[]) : []).forEach((i) => i >= 0 && i < counts.length && (counts[i] += 1)));
      Object.assign(reveal, { counts, correctSet: [...q.correct] });
      break;
    }
    case "order":
      Object.assign(reveal, { correctOrder: [...q.options] });
      break;
    case "match": {
      const shown = pub?.right ?? q.pairs.map((p) => p[1]);
      const pct = (n: number) => (got.length ? Math.round((n / got.length) * 100) : 0);
      const pairs = q.pairs.map(([left, right], li) => ({
        left,
        right,
        pct: pct(got.filter((g) => Array.isArray(g.a.value) && shown[(g.a.value as number[])[li]] === right).length),
      }));
      Object.assign(reveal, { pairs });
      break;
    }
    case "sort": {
      const shown = pub?.items ?? q.items.map((i) => i.text);
      const pct = (n: number) => (got.length ? Math.round((n / got.length) * 100) : 0);
      const sorted = shown.map((text, k) => {
        const group = q.items.find((i) => i.text === text)?.group ?? 0;
        return { text, group, pct: pct(got.filter((g) => Array.isArray(g.a.value) && (g.a.value as number[])[k] === group).length) };
      });
      Object.assign(reveal, { sorted, groups: [...q.groups] });
      break;
    }
    case "slider": {
      const buckets = sliderBuckets(q.min, q.max, q.step ?? 1);
      const counts = buckets.map(() => 0);
      const vals = got.map((g) => g.a.value).filter((v): v is number => typeof v === "number");
      vals.forEach((v) => {
        const i = buckets.length <= 12 ? Math.round((v - q.min) / (q.step ?? 1)) : Math.min(9, Math.floor(((v - q.min) / (q.max - q.min)) * 10));
        if (i >= 0 && i < counts.length) counts[i] += 1;
      });
      Object.assign(reveal, {
        counts,
        buckets,
        correctValue: q.correct,
        tolerance: q.tolerance ?? 0,
        avg: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null,
      });
      break;
    }
    case "type": {
      const tally = new Map<string, { text: string; count: number; ok: boolean }>();
      got.forEach((g) => {
        const raw = typeof g.a.value === "string" ? g.a.value.trim().slice(0, 40) : "";
        const key = compact(raw);
        if (!key) return;
        const t = tally.get(key) ?? { text: raw, count: 0, ok: g.right };
        t.count += 1;
        tally.set(key, t);
      });
      Object.assign(reveal, { answer: q.answer, words: [...tally.values()].sort((a, b) => b.count - a.count).slice(0, 6) });
      break;
    }
    default: {
      const counts = q.options.map(() => 0);
      got.forEach((g) => {
        const c = g.a.choice;
        if (typeof c === "number" && c >= 0 && c < counts.length) counts[c] += 1;
      });
      Object.assign(reveal, { counts, correct: q.correct });
    }
  }
  return { updates, reveal };
}

/** players in rank order (players who joined late and have no rank yet go last) */
export const ranked = (players: LivePlayer[]) =>
  [...players].sort((a, b) => rankOrder({ score: a.score ?? 0, totalMs: a.totalMs ?? 0, name: a.name }, { score: b.score ?? 0, totalMs: b.totalMs ?? 0, name: b.name }));
