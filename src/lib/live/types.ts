import type { Timestamp } from "firebase/firestore";

/**
 * Live Arena — a live, competitive class quiz (host on the projector, students on their devices).
 *
 * Firestore:
 *   liveGames/{gameId}                 the game (written by the admin host only)
 *   liveGames/{gameId}/players/{uid}   a player (the student creates it; the host writes the scores)
 *   liveGames/{gameId}/answers/{q_uid} one answer per question (created once by the student, server time)
 */

export type LiveStatus = "lobby" | "intro" | "question" | "reveal" | "leaderboard" | "podium" | "ended";

/**
 * Question kinds:
 *  choice  one right answer out of 2–4 (True/False when the options are exactly "True", "False")
 *  multi   select all that apply (the player is told how many)
 *  order   put the items in the right order (listed here in the RIGHT order; players get them shuffled)
 *  slider  pick a number on a scale
 *  type    type a short answer (any of `accept` counts) — NOT used in sets (the user doesn't want typed questions)
 *  match   link each term to its meaning (pairs listed right; players get the meanings shuffled)
 *  sort    put each item into one of two groups
 *  blank   fill the gap: a sentence with "___" and words to choose from (answered like choice)
 *  odd     odd one out: three belong together, tap the one that doesn't (answered like choice)
 */
export type LiveKind = "choice" | "multi" | "order" | "slider" | "type" | "match" | "sort" | "blank" | "odd";

interface QBase {
  text: string;
  /** seconds to answer */
  time: number;
  /** shown after the reveal */
  explain: string;
  /** e.g. "12B · Digital forensics" */
  topic: string;
  /** worth double points */
  double?: boolean;
  /** a log line / alert / snippet shown with the question (monospace) */
  exhibit?: string;
}
export type ChoiceQ = QBase & { kind?: "choice"; options: string[]; correct: number };
export type MultiQ = QBase & { kind: "multi"; options: string[]; correct: number[] };
export type OrderQ = QBase & { kind: "order"; options: string[] };
export type SliderQ = QBase & { kind: "slider"; min: number; max: number; step?: number; unit?: string; correct: number; tolerance?: number };
export type TypeQ = QBase & { kind: "type"; accept: string[]; answer: string; placeholder?: string };
export type MatchQ = QBase & { kind: "match"; pairs: [string, string][] };
export type SortQ = QBase & { kind: "sort"; groups: [string, string]; items: { text: string; group: 0 | 1 }[] };
export type BlankQ = QBase & { kind: "blank"; options: string[]; correct: number };
export type OddQ = QBase & { kind: "odd"; options: string[]; correct: number };

/** a question in a set (host only: it holds the answer) */
export type LiveQuestion = ChoiceQ | MultiQ | OrderQ | SliderQ | TypeQ | MatchQ | SortQ | BlankQ | OddQ;

export const kindOf = (q: { kind?: LiveKind } | null | undefined): LiveKind => q?.kind ?? "choice";

export interface LiveSet {
  id: string;
  title: string;
  lesson: string;
  blurb: string;
  questions: LiveQuestion[];
}

/** what the players are sent while a question is open — no answer in it */
export interface PublicQuestion {
  kind: LiveKind;
  text: string;
  time: number;
  topic: string;
  double: boolean;
  exhibit?: string | null;
  /** choice / multi / order (order: shuffled) */
  options?: string[];
  /** multi: how many to pick */
  count?: number;
  /** slider */
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** type */
  placeholder?: string;
  /** match: the terms (in order) and the meanings (shuffled) */
  left?: string[];
  right?: string[];
  /** sort: the two group names and the items (shuffled) */
  groups?: string[];
  items?: string[];
}

export interface LiveReveal {
  kind?: LiveKind;
  /** choice: the right option */
  correct?: number;
  /** multi: the right options */
  correctSet?: number[];
  /** order: the right order */
  correctOrder?: string[];
  /** slider: the right number */
  correctValue?: number;
  tolerance?: number;
  /** type: the answer as shown */
  answer?: string;
  /** choice/multi: picks per option · slider: answers per bucket */
  counts?: number[];
  /** slider: the buckets of the histogram */
  buckets?: { from: number; to: number }[];
  /** slider: the average guess */
  avg?: number | null;
  /** type: the most common answers */
  words?: { text: string; count: number; ok: boolean }[];
  /** match: each right pair, with the % of players who linked it */
  pairs?: { left: string; right: string; pct: number }[];
  /** sort: each item (in the order shown) with its group and the % who placed it right */
  sorted?: { text: string; group: number; pct: number }[];
  groups?: string[];
  answered: number;
  correctCount: number;
  fastest: { name: string; ms: number } | null;
  explain: string;
}

export interface LiveGame {
  id: string;
  setId: string;
  title: string;
  lesson: string;
  hostUid: string;
  /** a batch id, or "all" */
  classId: string;
  className: string;
  /** shown to students until the game ends */
  open: boolean;
  status: LiveStatus;
  /** question index (−1 in the lobby) */
  current: number;
  total: number;
  /** "Question 3 of 10" splash */
  intro: { n: number; topic: string; double: boolean; kind?: LiveKind; tf?: boolean } | null;
  q: PublicQuestion | null;
  startedAt: Timestamp | null;
  reveal: LiveReveal | null;
  createdAt: Timestamp | null;
  endedAt?: Timestamp | null;
  /**
   * Every player in rank order, written by the host with each reveal. Players read this
   * instead of listening to the whole players collection (much less data per device).
   */
  board?: { uid: string; name: string; avatar: number; score: number }[];
  /** ended by the admin before the podium */
  closedEarly?: boolean;
  playerCount?: number;
  winner?: { name: string; score: number; avatar: number } | null;
}

export interface LivePlayer {
  uid: string;
  name: string;
  avatar: number;
  joinedAt?: Timestamp | null;
  /* written by the host */
  score?: number;
  streak?: number;
  bestStreak?: number;
  correct?: number;
  answered?: number;
  /** total answer time of correct answers (tie-break) */
  totalMs?: number;
  lastPoints?: number;
  lastBonus?: number;
  lastCorrect?: boolean | null;
  lastAnswered?: boolean;
  lastMs?: number | null;
  rank?: number;
  prevRank?: number;
}

/** what a player sends: `choice` for choice questions, `value` for the others */
export type AnswerValue = number | number[] | string;

export interface LiveAnswer {
  uid: string;
  q: number;
  choice?: number;
  value?: AnswerValue;
  at: Timestamp | null;
}

/** a friendly name for each kind (intro screen, chips) */
export const KIND_LABEL: Record<LiveKind, string> = {
  choice: "Pick one",
  multi: "Select all that apply",
  order: "Put in order",
  slider: "Guess the number",
  type: "Type the answer",
  match: "Match up",
  sort: "Sort it",
  blank: "Fill the gap",
  odd: "Odd one out",
};
