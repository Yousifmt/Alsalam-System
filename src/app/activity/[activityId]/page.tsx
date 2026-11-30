"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ActivityRunner } from "@/components/activities/activity-runner";
import { getActivity } from "@/lib/activities";

/** Standalone activity page (no dashboard sidebar) — like the labs. */
export default function ActivityPage() {
  const { activityId } = useParams<{ activityId: string }>();
  const def = getActivity(activityId);

  if (!def) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-2">
        <h1 className="text-2xl font-bold">Activity not found</h1>
        <Button asChild variant="link">
          <Link href="/dashboard/activities">Back to activities</Link>
        </Button>
      </div>
    );
  }

  return <ActivityRunner def={def} />;
}
