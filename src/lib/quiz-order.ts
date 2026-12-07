/* =========================================================
 * Quiz order: a lower `order` is shown first.
 *
 * - A new quiz gets -Date.now(), so it is shown first, above the
 *   quizzes that were placed by hand (those sit at 1000, 2000…).
 * - Older code gave new quizzes +Date.now(), which put them last.
 *   Those values (anything above STAMP) are read as "new" too, so
 *   they also go to the top, newest first, without touching the data.
 * - Moving a quiz writes ONE value: halfway between its new neighbours.
 * ========================================================= */

/** orders above this are Date.now() stamps written by the old create code */
const STAMP = 1e11;
const STEP = 1000;

type Ordered = { order?: unknown; title?: string };

/** the value quizzes are sorted by (quizzes with no order go last) */
export function orderKey(q: Ordered): number {
  const o = q.order;
  if (typeof o !== "number" || !Number.isFinite(o)) return Number.MAX_SAFE_INTEGER;
  return o > STAMP ? -o : o;
}

export function compareQuizOrder(a: Ordered, b: Ordered): number {
  const d = orderKey(a) - orderKey(b);
  if (d) return d < 0 ? -1 : 1;
  return (a.title ?? "").localeCompare(b.title ?? "");
}

export function sortByQuizOrder<T extends Ordered>(list: T[]): T[] {
  return [...list].sort(compareQuizOrder);
}

/** order for a quiz being created: before every existing quiz */
export const newQuizOrder = () => -Date.now();

const usable = (k: number | undefined) => k === undefined || (k < STAMP && k > -Number.MAX_SAFE_INTEGER / 2);

/**
 * Order for a quiz placed between `prev` and `next` (sort keys; undefined = the list edge).
 * null when there is no clean gap: renumber the list instead.
 */
export function orderBetween(prev: number | undefined, next: number | undefined): number | null {
  if (!usable(prev) || !usable(next)) return null;
  let v: number;
  if (prev === undefined && next === undefined) v = 0;
  else if (prev === undefined) v = next! - STEP;
  else if (next === undefined) v = prev + STEP;
  else {
    if (next - prev < 1e-6) return null;
    v = (prev + next) / 2;
    if (!(v > prev && v < next)) return null;
  }
  return v < STAMP ? v : null;
}

/** fresh, evenly spaced orders for a list already in its new order */
export function renumber<T extends Ordered & { id: string }>(list: T[]): { id: string; order: number }[] {
  const keys = list.map(orderKey).filter((k) => usable(k));
  const start = keys.length ? Math.min(...keys) : STEP;
  return list.map((q, i) => ({ id: q.id, order: start + i * STEP }));
}
