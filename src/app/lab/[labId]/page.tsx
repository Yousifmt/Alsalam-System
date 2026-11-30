"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LabRunner } from "@/components/labs/lab-runner";
import { getLab } from "@/lib/labs";

/** Standalone lab page (no dashboard sidebar) — like the quiz pages. */
export default function LabPage() {
  const { labId } = useParams<{ labId: string }>();
  const lab = getLab(labId);

  if (!lab) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-2">
        <h1 className="text-2xl font-bold">Lab not found</h1>
        <Button asChild variant="link">
          <Link href="/dashboard/labs">Back to labs</Link>
        </Button>
      </div>
    );
  }

  return <LabRunner lab={lab} />;
}
