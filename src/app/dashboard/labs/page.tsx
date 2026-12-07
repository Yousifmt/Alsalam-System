"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, ChevronDown, Circle, Clock, FlaskConical, History, Layers, Loader2, Play, RotateCcw, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/page-header";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/context/auth-context";
import { BatchLabsDashboard } from "@/components/dashboard/batch-labs-dashboard";
import { useToast } from "@/hooks/use-toast";
import { LABS, completedCount, isCurrent } from "@/lib/labs";
import type { LabDefinition, LabProgress } from "@/lib/labs/types";
import { deleteLabProgress, getMyLabHistory, getMyLabsProgress, type LabHistory } from "@/services/lab-service";

/** one short line per lab for the list (the full description is under "What's inside") */
const SUMMARY: Record<string, string> = {
  "crypto-workshop": "Encrypt, hash, sign and issue certificates with real tools.",
  "network-architecture": "Design a secure network: zones, firewall rules, intrusion prevention and safe remote access.",
  "web-app-vulns": "Attack a web app, then find, score and fix its vulnerabilities.",
  "soc-analyst": "Handle a real incident as a security analyst — from the first alert to the report.",
  "attack-indicators": "Watch every attack from the lesson live, spot its indicators, then stop it.",
  "grc-officer": "Run security for a clinic group: policies and laws, change control, risk numbers, recovery targets, vendors, privacy and data protection.",
};

function ago(ts?: number) {
  if (!ts) return "";
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(ts).toLocaleDateString();
}

const partName = (c: LabDefinition["challenges"][number]) => c.navTitle ?? c.title.replace(/^Final Mission:.*/, "Final Mission");
const lessonNo = (lab: LabDefinition) => lab.lesson.split("·")[0].trim();
const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

type Status = "done" | "ready" | "progress" | "new";

const STATUS_UI: Record<Status, { pill: string; label: string; ring: string; bar: string }> = {
  done: { pill: "bg-emerald-600 text-white", label: "Completed", ring: "border-emerald-500 bg-emerald-500 text-white", bar: "bg-emerald-500" },
  ready: { pill: "bg-amber-500 text-white", label: "Ready to submit", ring: "border-amber-500 text-amber-600", bar: "bg-amber-500" },
  progress: { pill: "bg-amber-500/15 text-amber-700 dark:text-amber-400", label: "In progress", ring: "border-amber-500 text-amber-600", bar: "bg-amber-500" },
  new: { pill: "bg-muted text-muted-foreground", label: "Not started", ring: "border-transparent bg-gradient-to-br from-[hsl(230_50%_28%)] to-[hsl(230_55%_16%)] text-accent shadow-md shadow-[hsl(230_50%_25%/0.25)]", bar: "bg-primary" },
};

export default function LabsPage() {
  const { role, user } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const [mine, setMine] = useState<Record<string, LabProgress>>({});
  const [history, setHistory] = useState<Record<string, LabHistory>>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [resetting, setResetting] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    if (isAdmin) {
      setLoading(false);
      return;
    }
    Promise.all([getMyLabsProgress(user.uid), getMyLabHistory(user.uid).catch(() => ({}))])
      .then(([p, h]) => {
        setMine(p);
        setHistory(h);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, [user, isAdmin]);

  const restart = async (labId: string) => {
    if (!user) return;
    setResetting(labId);
    try {
      await deleteLabProgress(labId, user.uid);
      const [p, h] = await Promise.all([getMyLabsProgress(user.uid), getMyLabHistory(user.uid).catch(() => history)]);
      setMine(p);
      setHistory(h);
      toast({ title: "Lab restarted", description: "Your progress was cleared — your earlier completion is still recorded." });
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not restart the lab" });
    } finally {
      setResetting(null);
    }
  };

  const everDone = (lab: LabDefinition) => {
    const raw = mine[lab.id];
    return !!history[lab.id] || !!raw?.completedAt;
  };
  const doneLabs = LABS.filter(everDone).length;

  return (
    <div className="w-full space-y-6">
      {isAdmin && <BatchLabsDashboard />}

      <PageHeader
        icon={FlaskConical}
        eyebrow={isAdmin ? "Manage" : "Hands-on"}
        title={isAdmin ? "Manage Labs" : "Labs"}
        description="One lab per lesson — apply what you studied, step by step."
        actions={
          !isAdmin &&
          !loading && (
            <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-sm shadow-sm">
              <Trophy className="h-4 w-4 text-amber-500" />
              <b>{doneLabs}</b>
              <span className="text-muted-foreground">/ {LABS.length} completed</span>
            </div>
          )
        }
      />

      <ol className="space-y-4">
        {LABS.map((lab, i) => {
          const raw = mine[lab.id];
          const p = isCurrent(lab, raw) ? raw : undefined;
          const hist = history[lab.id];
          const total = lab.challenges.length;
          const done = completedCount(lab, p);
          const started = !!p && (done > 0 || Object.values(p.challenges ?? {}).some((c) => c.tasksDone.length > 0));
          const status: Status = isAdmin ? "new" : p?.completedAt ? "done" : started && done === total ? "ready" : started ? "progress" : "new";
          // finished in an earlier run (then restarted, or the lab was updated since)
          const doneBefore = !isAdmin && status !== "done" && (!!hist || !!raw?.completedAt);
          const best = hist ? pctOf(hist.bestScore, hist.maxScore) : raw?.completedAt ? pctOf(raw.score, raw.maxScore) : null;
          const next = lab.challenges.find((c) => !p?.challenges[c.id]?.answeredCorrectly);
          const ui = STATUS_UI[status];
          const isOpen = open === lab.id;

          return (
            <li
              key={lab.id}
              className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.08)]"
            >
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-accent to-amber-300 opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                {/* number */}
                <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 text-base font-bold ${ui.ring}`}>
                  {status === "done" ? <Check className="h-5 w-5" strokeWidth={3} /> : i + 1}
                  {doneBefore && (
                    <span title="Completed before" className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-emerald-500 text-white">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </div>

                {/* title */}
                <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
                  <div className="text-xs font-medium text-muted-foreground">
                    Lab {i + 1} · {lessonNo(lab)}
                  </div>
                  <div className="line-clamp-2 text-base font-semibold leading-snug sm:truncate">{lab.title}</div>
                  <p className="line-clamp-2 text-sm text-muted-foreground sm:truncate">{SUMMARY[lab.id] ?? lab.description}</p>
                </div>

                {/* status */}
                {!isAdmin && !loading && (
                  <div className="flex flex-col items-start gap-1 pl-16 sm:items-end sm:pl-0">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ui.pill}`}>
                      {status === "progress" ? `${ui.label} · ${pctOf(done, total)}%` : ui.label}
                    </span>
                    {doneBefore && (
                      <span className="flex items-center gap-1 rounded-full border border-emerald-500/50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <History className="h-3 w-3" /> Completed before{best !== null ? ` · best ${best}%` : ""}
                      </span>
                    )}
                  </div>
                )}

                {/* actions */}
                <div className="ml-auto flex items-center gap-2 sm:ml-0">
                  <Button asChild size="sm" className="rounded-xl shadow-sm">
                    <Link href={`/lab/${lab.id}`}>
                      <Play className="mr-1.5 h-4 w-4" />
                      {isAdmin ? "Preview" : status === "done" ? "Open" : started ? "Continue" : "Start"}
                    </Link>
                  </Button>
                  {!isAdmin && started && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="outline" className="rounded-xl" disabled={resetting === lab.id} title="Restart this lab">
                          {resetting === lab.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                          <span className="ml-1.5 hidden sm:inline">Restart</span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Restart Lab {i + 1}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Your current progress and score in “{lab.title}” will be cleared and you will start from part 1.
                            {status === "done" ? " The lab stays marked as completed before." : ""}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => restart(lab.id)}>Restart lab</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </div>

              {/* progress (only once started) */}
              {!isAdmin && started && p && status !== "done" && (
                <div className="space-y-1 px-4 pb-3">
                  <Progress value={pctOf(done, total)} className="h-1.5" />
                  <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
                    <span>
                      {done} of {total} parts{next ? <> · next: <span className="font-medium text-foreground">{partName(next)}</span></> : null}
                    </span>
                    <span>last worked {ago(p.updatedAt)}</span>
                  </div>
                </div>
              )}
              {!isAdmin && status === "done" && p && (
                <div className="flex flex-wrap justify-between gap-x-4 px-4 pb-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Score {p.score}/{p.maxScore} ({pctOf(p.score, p.maxScore)}%)
                  </span>
                  {p.completedAt && <span>finished {new Date(p.completedAt).toLocaleDateString()}</span>}
                </div>
              )}

              {/* details */}
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : lab.id)}
                className="flex w-full items-center gap-3 border-t border-border/60 bg-muted/25 px-4 py-2.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/60"
              >
                <span className="font-medium text-foreground">What&apos;s inside</span>
                <span className="flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" /> {total} parts
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> ~{lab.durationMin} min
                </span>
                <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="space-y-3 border-t px-4 py-3">
                  <p className="text-sm leading-relaxed text-muted-foreground">{lab.description}</p>
                  <ol className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {lab.challenges.map((c, k) => {
                      const ok = !!p?.challenges[c.id]?.answeredCorrectly;
                      const isNext = !isAdmin && started && status !== "done" && c.id === next?.id;
                      return (
                        <li key={c.id} className={`flex items-center gap-2 text-sm ${ok ? "text-emerald-700 dark:text-emerald-400" : isNext ? "font-medium text-amber-700 dark:text-amber-400" : ""}`}>
                          {ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Circle className={`h-4 w-4 shrink-0 ${isNext ? "" : "text-muted-foreground/50"}`} />}
                          <span className="w-5 shrink-0 text-muted-foreground">{k + 1}.</span>
                          <span className="truncate">{partName(c)}</span>
                          {isNext && <span className="shrink-0 text-[11px]">← next</span>}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
