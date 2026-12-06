import type { ActivityDefinition, Answers, DropdownQ, KeyId, Question, Section } from "./types";
// (dial and mystery answers are encoded strings — see Answers in ./types)

export type QuestionResult = {
  /** full marks */
  correct: boolean;
  points: number;
  max: number;
  /** the student's answer, as shown to them ("" = not answered) */
  given: string;
  /** the correct answer, as shown to them */
  expected: string;
  /** why the given answer is wrong (empty when correct) */
  why: string;
};

export type Grade = {
  score: number;
  max: number;
  bySection: Record<string, { score: number; max: number }>;
  results: Record<string, QuestionResult>;
};

export const LETTERS = "ABCDEFGHIJ";

/** Alice & Bob's key ring */
export const KEYS: { id: KeyId; owner: "Alice" | "Bob"; type: "public" | "private"; label: string }[] = [
  { id: "alice-public", owner: "Alice", type: "public", label: "Alice's public key" },
  { id: "alice-private", owner: "Alice", type: "private", label: "Alice's private key" },
  { id: "bob-public", owner: "Bob", type: "public", label: "Bob's public key" },
  { id: "bob-private", owner: "Bob", type: "private", label: "Bob's private key" },
];
const keyLabel = (id: string) => KEYS.find((k) => k.id === id)?.label ?? "";

export const marksOf = (q: Question) =>
  q.kind === "order"
    ? q.steps.length
    : q.kind === "decode"
    ? q.parts.length
    : q.kind === "multi"
    ? q.answers.length
    : q.kind === "mystery"
    ? q.clues.length
    : q.kind === "hunt"
    ? q.spots.length
    : q.marks ?? 1;

/** a dial value → the side it points to ("" = still in the middle) */
export const dialSide = (v: string): "" | "left" | "right" => {
  if (v === "") return "";
  const n = Number(v);
  return n < 50 ? "left" : n > 50 ? "right" : "";
};

/** mystery value "optionId@cluesSeen" */
export const parseMystery = (v: string) => {
  const [opt = "", seen = "1"] = (v ?? "").split("@");
  return { opt, seen: Math.max(1, Number(seen) || 1) };
};

/** is this question answered (complete enough to submit)? */
export function isAnswered(q: Question, raw: string | undefined): boolean {
  const v = (raw ?? "").trim();
  switch (q.kind) {
    case "decode": {
      const p = v.split(",");
      return p.length === q.parts.length && p.every(Boolean);
    }
    case "multi":
      return v.split(",").filter(Boolean).length === q.answers.length;
    case "mystery":
      return !!parseMystery(v).opt;
    case "dd":
      return q.check ? true : v !== "";
    case "dial":
      return dialSide(v) !== "";
    default:
      return v !== "";
  }
}

const letterOf = (section: Section, id: string) => {
  const i = section.pool?.findIndex((p) => p.id === id) ?? -1;
  return i >= 0 ? LETTERS[i] : id;
};

/** the order a student saw first — a stable shuffle that is never already correct */
export function startOrder(stepIds: string[], seed: string): string[] {
  const o = seededOrder(stepIds.length, seed);
  if (o.every((v, i) => v === i)) o.push(o.shift()!);
  return o.map((i) => stepIds[i]);
}

function gradeOne(q: Question, section: Section, raw: string | undefined, all: Answers = {}): QuestionResult {
  const a = (raw ?? "").trim();
  const none = "Not answered.";
  const one = (correct: boolean, given: string, expected: string, why: string): QuestionResult => ({
    correct,
    points: correct ? 1 : 0,
    max: 1,
    given,
    expected,
    why: correct ? "" : a ? why : none,
  });
  switch (q.kind) {
    case "dd": {
      const list = section.lists?.[q.list] ?? [];
      const text = (id: string) => list.find((o) => o.id === id)?.text ?? "";
      if (q.check) {
        // a checkbox: empty = not ticked
        const v = a || "not-ticked";
        const ok = v === q.answer;
        const picked = list.find((o) => o.id === v);
        return { correct: ok, points: ok ? 1 : 0, max: 1, given: text(v), expected: text(q.answer), why: ok ? "" : picked?.means ?? "" };
      }
      let ok = a === q.answer;
      let expected = text(q.answer);
      if (q.group) {
        // a group (e.g. two power supplies) may be filled in any order: a pick is right while
        // the group still needs that answer (so picking the same one twice scores once)
        const slots = section.questions.filter((x): x is DropdownQ => x.kind === "dd" && x.group === q.group);
        const need = slots.filter((x) => x.answer === a).length;
        const before = slots.slice(0, slots.findIndex((x) => x.id === q.id)).filter((x) => (all[x.id] ?? "").trim() === a).length;
        ok = !!a && before < need;
        const names = Array.from(new Set(slots.map((x) => text(x.answer))));
        if (names.length > 1) expected = `${names.join(" / ")} (in any order)`;
      }
      const picked = list.find((o) => o.id === a);
      return one(ok, text(a), expected, q.why?.[a] ?? (picked?.means ? `${picked.text}: ${picked.means}` : ""));
    }
    case "mcq":
    case "odd": {
      const right = q.options.find((o) => o.id === q.answer)!;
      const picked = q.options.find((o) => o.id === a);
      return one(a === q.answer, picked?.text ?? "", right.text, picked?.why ?? "");
    }
    case "tf":
      return one(a === (q.answer ? "T" : "F"), a === "T" ? "True" : a === "F" ? "False" : "", q.answer ? "True" : "False", "");
    case "match": {
      const picked = section.pool?.find((p) => p.id === a);
      return one(
        a === q.answer,
        a ? letterOf(section, a) : "",
        letterOf(section, q.answer),
        picked ? `${letterOf(section, a)} — “${picked.text}” — describes ${picked.means ?? "something else"}.` : "",
      );
    }
    case "connect": {
      const picked = section.pool?.find((p) => p.id === a);
      return one(
        a === q.answer,
        a ? `${letterOf(section, a)} — ${picked?.text ?? ""}` : "",
        `${letterOf(section, q.answer)} — ${section.pool?.find((p) => p.id === q.answer)?.text ?? ""}`,
        picked ? `${letterOf(section, a)} describes ${picked.means ?? "something else"}.` : "",
      );
    }
    case "wrongword": {
      const words = q.parts.filter((p): p is { id: string; word: string; why?: string } => typeof p !== "string");
      const picked = words.find((w) => w.id === a);
      const wrong = words.find((w) => w.id === q.answer)!;
      return one(a === q.answer, picked?.word ?? "", `“${wrong.word}” — ${q.fix}`, picked ? picked.why ?? `“${picked.word}” is correct in this sentence.` : "");
    }
    case "blank":
    case "stamp":
    case "label":
    case "flow":
    case "pin":
    case "cycle":
    case "cell":
    case "case":
    case "chain": {
      const picked = section.pool?.find((p) => p.id === a);
      const right = section.pool?.find((p) => p.id === q.answer);
      return one(a === q.answer, picked?.text ?? "", right?.text ?? q.answer, picked ? `“${picked.text}” means ${picked.means ?? "something else"}.` : "");
    }
    case "sort": {
      const bin = section.bins?.find((b) => b.id === a);
      const right = section.bins?.find((b) => b.id === q.answer);
      return one(a === q.answer, bin?.label ?? "", right?.label ?? q.answer, bin ? `${bin.label}: ${bin.means}.` : "");
    }
    case "key":
      return one(a === q.answer, keyLabel(a), keyLabel(q.answer), (q.why?.[a as KeyId] ?? "") || "");
    case "spot": {
      const picked = q.lines.find((l) => l.id === a);
      const right = q.lines.find((l) => l.id === q.answer[0])!;
      return one(q.answer.includes(a), picked ? `${picked.label}: ${picked.value}` : "", `${right.label}: ${right.value}`, picked?.why ?? "");
    }
    case "grid": {
      const col = section.columns?.find((c) => c.id === a);
      const right = section.columns?.find((c) => c.id === q.answer);
      return one(a === q.answer, col?.label ?? "", right?.label ?? q.answer, col ? `${col.label}: ${col.means}.` : "");
    }
    case "toggle":
      return one(a === q.answer, a ? a.toUpperCase() : "", q.answer.toUpperCase(), q.why ?? "");
    case "heat": {
      const label = (v: string) => {
        const [r, c] = v.split(",").map(Number);
        const h = section.heat;
        return h && h.rows[r] && h.cols[c] ? `${h.rows[r]} likelihood · ${h.cols[c]} impact` : "";
      };
      const [gr, gc] = a.split(",").map(Number);
      const [ar, ac] = q.answer.split(",").map(Number);
      const hint = a ? [gr !== ar ? "the likelihood is off" : "", gc !== ac ? "the impact is off" : ""].filter(Boolean).join(" and ") : "";
      return one(a === q.answer, label(a), label(q.answer), hint ? `Not quite — ${hint}.` : "");
    }
    case "hunt": {
      const max = q.spots.length;
      const flagged = a ? a.split(",").filter(Boolean) : [];
      const points = q.spots.filter((s) => flagged.includes(s.id) === s.bad).length;
      const missed = q.spots.filter((s) => s.bad && !flagged.includes(s.id));
      const wrongFlags = q.spots.filter((s) => !s.bad && flagged.includes(s.id));
      return {
        correct: points === max,
        points,
        max,
        given: flagged.map((id) => q.spots.find((s) => s.id === id)?.label ?? id).join(" · "),
        expected: q.spots.filter((s) => s.bad).map((s) => s.label).join(" · "),
        why: points === max ? "" : [...missed.map((s) => `Missed: ${s.label} — ${s.why}`), ...wrongFlags.map((s) => `Not a violation: ${s.label} — ${s.why}`)].join(" "),
      };
    }
    case "verdict":
    case "flip":
    case "swipe":
    case "scale":
    case "gauge":
    case "upgrade":
    case "code": {
      const ch = section.choices?.find((c) => c.id === a);
      const right = section.choices?.find((c) => c.id === q.answer);
      const own = q.kind !== "gauge" ? q.why?.[a] : undefined;
      return one(a === q.answer, ch?.label ?? "", right?.label ?? q.answer, own ?? (ch?.means ? `${ch.label}: ${ch.means}.` : ""));
    }
    case "dial": {
      const side = dialSide(a);
      const label = (s: string) => (s === "left" ? q.left : s === "right" ? q.right : "");
      return { ...one(side === q.answer, label(side), label(q.answer), side ? q.why?.[side] ?? "" : ""), ...(side ? {} : { why: none }) };
    }
    case "decode": {
      const max = q.parts.length;
      const given = a ? a.split(",") : [];
      const label = (id: string) => q.choices.find((c) => c.id === id)?.label ?? "?";
      const points = q.parts.filter((p, i) => given[i] === p.answer).length;
      const wrong = q.parts.filter((p, i) => given[i] !== p.answer).map((p) => `${p.text} is the ${label(p.answer).toLowerCase()}.`);
      return {
        correct: points === max,
        points,
        max,
        given: q.parts.map((p, i) => `${p.text} → ${given[i] ? label(given[i]) : "?"}`).join(", "),
        expected: q.parts.map((p) => `${p.text} → ${label(p.answer)}`).join(", "),
        why: points === max ? "" : a ? wrong.join(" ") : none,
      };
    }
    case "multi": {
      const max = q.answers.length;
      const ticked = a ? a.split(",").filter(Boolean) : [];
      const hits = ticked.filter((id) => q.answers.includes(id)).length;
      const wrongTicks = ticked.filter((id) => !q.answers.includes(id));
      const missed = q.answers.filter((id) => !ticked.includes(id));
      const text = (id: string) => q.options.find((o) => o.id === id)?.text ?? id;
      // exactly `max` ticks are allowed, so a wrong tick already costs a right one — no extra penalty
      const points = hits;
      return {
        correct: points === max,
        points,
        max,
        given: ticked.map(text).join(" · "),
        expected: q.answers.map(text).join(" · "),
        why:
          points === max
            ? ""
            : !a
            ? none
            : [...wrongTicks.map((id) => `✗ “${text(id)}”: ${q.options.find((o) => o.id === id)?.why ?? "not a right choice."}`), ...missed.map((id) => `Missed: “${text(id)}”.`)].join(" "),
      };
    }
    case "mystery": {
      const max = q.clues.length;
      const { opt, seen } = parseMystery(a);
      const picked = q.options.find((o) => o.id === opt);
      const right = q.options.find((o) => o.id === q.answer)!;
      const ok = opt === q.answer;
      const points = ok ? Math.max(1, max + 1 - seen) : 0;
      return {
        correct: points === max,
        points,
        max,
        given: picked ? `${picked.text} (after ${seen} clue${seen > 1 ? "s" : ""})` : "",
        expected: `${right.text} (after 1 clue)`,
        why: !opt ? none : ok ? (points === max ? "" : `Right — but you used ${seen} clues, so it was worth ${points} of ${max}.`) : picked?.why ?? "",
      };
    }
    case "order": {
      const max = q.steps.length;
      const given = a ? a.split(",") : [];
      const points = q.steps.filter((s, i) => given[i] === s.id).length;
      const text = (id: string) => q.steps.find((s) => s.id === id)?.text ?? id;
      const misplaced = q.steps
        .map((s, i) => ({ s, i, at: given.indexOf(s.id) }))
        .filter((x) => x.at !== x.i)
        .map((x) => `“${x.s.text}” is step ${x.i + 1}${x.at >= 0 ? `, not ${x.at + 1}` : ""}.`);
      return {
        correct: points === max,
        points,
        max,
        given: given.map((id, i) => `${i + 1}. ${text(id)}`).join("  "),
        expected: q.steps.map((s, i) => `${i + 1}. ${s.text}`).join("  "),
        why: points === max ? "" : a ? misplaced.join(" ") : none,
      };
    }
  }
}

/** marks per question: 1 unless the question says otherwise */
export function gradeActivity(def: ActivityDefinition, answers: Answers): Grade {
  const results: Record<string, QuestionResult> = {};
  const bySection: Grade["bySection"] = {};
  let score = 0;
  let max = 0;
  for (const s of def.sections) {
    let ss = 0;
    let sm = 0;
    for (const q of s.questions) {
      const r = gradeOne(q, s, answers[q.id], answers);
      results[q.id] = r;
      ss += r.points;
      sm += r.max;
    }
    bySection[s.id] = { score: ss, max: sm };
    score += ss;
    max += sm;
  }
  return { score, max, bySection, results };
}

/** the model answer: the right answer to every question */
export function modelAnswers(def: ActivityDefinition): Answers {
  const out: Answers = {};
  for (const s of def.sections)
    for (const q of s.questions)
      out[q.id] =
        q.kind === "tf"
          ? q.answer
            ? "T"
            : "F"
          : q.kind === "order"
          ? q.steps.map((x) => x.id).join(",")
          : q.kind === "spot"
          ? q.answer[0]
          : q.kind === "dial"
          ? q.answer === "left"
            ? "0"
            : "100"
          : q.kind === "decode"
          ? q.parts.map((p) => p.answer).join(",")
          : q.kind === "multi"
          ? q.answers.join(",")
          : q.kind === "mystery"
          ? `${q.answer}@1`
          : q.kind === "hunt"
          ? q.spots.filter((s) => s.bad).map((s) => s.id).join(",")
          : q.answer;
  return out;
}

/** total marks */
export const maxScore = (def: ActivityDefinition) => def.sections.reduce((n, s) => n + s.questions.reduce((m, q) => m + marksOf(q), 0), 0);

/** number of questions to answer */
export const questionCount = (def: ActivityDefinition) => def.sections.reduce((n, s) => n + s.questions.length, 0);

export const answeredCount = (def: ActivityDefinition, answers: Answers) =>
  def.sections.reduce((n, s) => n + s.questions.filter((q) => isAnswered(q, answers[q.id])).length, 0);

/** stable per-student shuffle (so the right option isn't always in the same place) */
export function seededOrder(n: number, seed: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
