"use client";

import { useParams } from "next/navigation";
import { HostScreen } from "@/components/live/host-screen";

/** Live Arena — the admin's host screen for the projector. */
export default function LiveHostPage() {
  const { gameId } = useParams<{ gameId: string }>();
  return <HostScreen gameId={gameId} />;
}
