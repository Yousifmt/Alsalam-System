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

/** a question in a set (host only: it holds the answer) */
export interface LiveQuestion {
  text: string;
  options: string[];
  correct: number;
  /** seconds to answer */
  time: number;
  /** shown after the reveal */
  explain: string;
  /** e.g. "12B · Digital forensics" */
  topic: string;
  /** worth double points */
  double?: boolean;
}

export interface LiveSet {
  id: string;
  title: string;
  lesson: string;
  blurb: string;
  questions: LiveQuestion[];
}

/** what the players are sent while a question is open — no answer in it */
export interface PublicQuestion {
  text: string;
  options: string[];
  time: number;
  topic: string;
  double: boolean;
}

export interface LiveReveal {
  correct: number;
  /** how many players picked each option */
  counts: number[];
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
  intro: { n: number; topic: string; double: boolean } | null;
  q: PublicQuestion | null;
  startedAt: Timestamp | null;
  reveal: LiveReveal | null;
  createdAt: Timestamp | null;
  endedAt?: Timestamp | null;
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

export interface LiveAnswer {
  uid: string;
  q: number;
  choice: number;
  at: Timestamp | null;
}
