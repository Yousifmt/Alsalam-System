"use client";

import { useParams } from "next/navigation";
import { PlayerScreen } from "@/components/live/player-screen";

/** Live Arena — a student's game screen (full screen, no sidebar). */
export default function LivePlayerPage() {
  const { gameId } = useParams<{ gameId: string }>();
  return <PlayerScreen gameId={gameId} />;
}
