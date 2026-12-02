"use client";

import { createContext } from "react";
import type { AnswerValue, LiveAnswer, LiveGame, LivePlayer } from "@/lib/live/types";

/**
 * Feeds the host/player screens with fixed data instead of Firestore — used only to
 * check the screens visually. When it is set, nothing is read from or written to the database.
 */
export type LivePreview = {
  game: LiveGame;
  players: LivePlayer[];
  answers?: LiveAnswer[];
  /** player screen: who "I" am */
  uid?: string;
  mine?: { q: number; choice?: number; value?: AnswerValue; ms: number | null } | null;
  /** player screen: skip the podium suspense */
  podiumWaited?: boolean;
  /** host screen: seconds left on the clock */
  remaining?: number;
};

export const LivePreviewContext = createContext<LivePreview | null>(null);
