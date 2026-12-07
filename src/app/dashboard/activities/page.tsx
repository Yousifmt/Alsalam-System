"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock, ClipboardPen, Download, Eye, ListChecks, Loader2, Lock, Play, RotateCcw, Sparkles, Target, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/page-header";
import { BatchActivitiesDashboard } from "@/components/dashboard/batch-activities-dashboard";
import { LiveArenaPanel, LiveGameBanner } from "@/components/live/live-panels";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import { downloadBlob } from "@/lib/labs/lab-report";
import { ACTIVITIES, activityLabel, chapterRows, EXTRA_ACTIVITIES, isCurrentActivity, lessonLabel } from "@/lib/activities";
import { answeredCount, maxScore, questionCount } from "@/lib/activities/grading";
import type { ActivityProgress, Answers } from "@/lib/activities/types";
import { getMyActivities, getMyActivityDrafts } from "@/services/activity-service";
import { getRevisionCard, type RevisionCard } from "@/services/revision-summary";

const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** an activity started but not submitted: how far the student got */
type InProgress = { answered: number; total: number };

export default function ActivitiesPage() {
  const { role, user } = useAuth();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  /** which activity's model-answer PDF is being made */
  const [pdfFor, setPdfFor] = useState<string | null>(null);

  const downloadModel = async (activityId: string) => {
    const def = ACTIVITIES.find((x) => x.id === activityId);
    if (!def) return;
    setPdfFor(activityId);
    try {
      const { modelAnswerPdf, modelAnswerFileName } = await import("@/components/activities/activity-pdf");
      downloadBlob(await modelAnswerPdf(def), modelAnswerFileName(def));
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the PDF", description: String((e as Error)?.message ?? e) });
    } finally {
      setPdfFor(null);
    }
  };
  const [mine, setMine] = useState<Record<string, ActivityProgress>>({});
  const [started, setStarted] = useState<Record<string, InProgress>>({});
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState<RevisionCard | null>(null);

  useEffect(() => {
    if (!user) return;
    getRevisionCard(user.uid)
      .then(setRevision)
      .catch(() => setRevision(null));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (isAdmin) {
      setLoading(false);
      return;
    }
    Promise.all([getMyActivities(user.uid), getMyActivityDrafts(user.uid).catch(() => ({}) as Awaited<ReturnType<typeof getMyActivityDrafts>>)])
      .then(([results, drafts]) => {
        setMine(results);
        // unsent work: the account's copy, or this device's copy if it is newer
        const out: Record<string, InProgress> = {};
        for (const a of ACTIVITIES) {
          if (isCurrentActivity(a, results[a.id])) continue;
          let answers: Answers | undefined;
          let when = 0;
          const cloud = drafts[a.id];
          if (cloud && cloud.version === a.version) {
            answers = cloud.answers;
            when = cloud.updatedAt;
          }
          try {
            const raw = localStorage.getItem(`activity-draft:${user.uid}:${a.id}:v${a.version}`);
            const local = raw ? JSON.parse(raw) : null;
            const localAnswers: Answers | undefined = local && "answers" in local ? local.answers : local ?? undefined;
            if (localAnswers && (local?.updatedAt ?? 0) >= when) answers = localAnswers;
          } catch {
            /* ignore a broken local copy */
          }
          const n = answers ? answeredCount(a, answers) : 0;
          if (n > 0) out[a.id] = { answered: n, total: questionCount(a) };
        }
        setStarted(out);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, [user, isAdmin]);

  const rows = chapterRows();
  const chapterActivities = ACTIVITIES.filter((a) => !a.extra);
  const done = chapterActivities.filter((a) => isCurrentActivity(a, mine[a.id])).length;
  const extras = EXTRA_ACTIVITIES();

  return (
    <div className="w-full space-y-6">
      <PageHeader
        icon={ClipboardPen}
        eyebrow={isAdmin ? "Manage" : "Practice"}
        title="Activities"
        description="One activity per chapter — answer, submit, and see right away what you got right and why."
        actions={
          !isAdmin &&
          !loading && (
            <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-sm shadow-sm">
              <Trophy className="h-4 w-4 text-amber-500" />
              <b>{done}</b>
              <span className="text-muted-foreground">/ {chapterActivities.length} done</span>
            </div>
          )
        }
      />

      {!isAdmin && <LiveGameBanner />}

      {isAdmin && <BatchActivitiesDashboard />}

      {isAdmin && <LiveArenaPanel />}

      <ol className="space-y-4">
        {rows.map((row) => {
          const a = row.activity;
          const p = a && isCurrentActivity(a, mine[a.id]) ? mine[a.id] : undefined;
          const wip = a && !p ? started[a.id] : undefined;
          const label = row.lessons.length > 1 ? `${row.lessons[0]}–${row.lessons[row.lessons.length - 1]}` : String(row.lessons[0]);
          return (
            <li
              key={row.lessons.join("-")}
              className={`group relative overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground shadow-sm transition-all duration-200 ${a ? "hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.08)]" : "opacity-70"}`}
            >
              {a && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-accent to-amber-300 opacity-0 transition-opacity group-hover:opacity-100" />}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 text-sm font-bold ${
                    p
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : wip
                      ? "border-amber-500 text-amber-600"
                      : a
                      ? "border-transparent bg-gradient-to-br from-[hsl(230_50%_28%)] to-[hsl(230_55%_16%)] text-accent shadow-md shadow-[hsl(230_50%_25%/0.25)]"
                      : "border-muted-foreground/30 text-muted-foreground"
                  }`}
                >
                  {p ? <Check className="h-5 w-5" strokeWidth={3} /> : label}
                </div>

                <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
                  <div className="text-xs font-medium text-muted-foreground">{lessonLabel(row.lessons)}</div>
                  <div className="line-clamp-2 text-base font-semibold leading-snug sm:truncate">{row.titles.join(" · ")}</div>
                  {a ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground sm:truncate">
                      <span className="font-medium text-foreground">{a.title.replace(/^Individual Activity:\s*/, "")}</span> — {a.summary}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Activity coming soon.</p>
                  )}
                </div>

                {a && (
                  <div className="hidden items-center gap-3 text-xs text-muted-foreground md:flex">
                    <span className="flex items-center gap-1">
                      <ListChecks className="h-3.5 w-3.5" /> {maxScore(a)} marks
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {a.durationMin} min
                    </span>
                  </div>
                )}

                {a && !isAdmin && !loading && (
                  <div className="flex flex-col items-start gap-0.5 pl-16 sm:items-end sm:pl-0">
                    {p ? (
                      <>
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                          Done · {p.score}/{p.maxScore} ({pctOf(p.score, p.maxScore)}%)
                        </span>
                      </>
                    ) : wip ? (
                      <>
                        <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-white">
                          In progress · {wip.answered}/{wip.total}
                        </span>
                        <span className="h-1 w-24 overflow-hidden rounded-full bg-muted">
                          <span className="block h-1 rounded-full bg-amber-500" style={{ width: `${pctOf(wip.answered, wip.total)}%` }} />
                        </span>
                      </>
                    ) : (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Not started</span>
                    )}
                  </div>
                )}

                {a ? (
                  <div className="ml-auto flex items-center gap-2 sm:ml-0">
                    <Button asChild size="sm" className={`rounded-xl shadow-sm ${wip && !isAdmin ? "bg-amber-500 hover:bg-amber-600" : ""}`}>
                      <Link href={`/activity/${a.id}`}>
                        {isAdmin || p ? <Eye className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
                        {isAdmin ? "Model answer" : p ? "Review" : wip ? "Continue" : "Start"}
                      </Link>
                    </Button>
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl px-2.5"
                        onClick={() => downloadModel(a.id)}
                        disabled={pdfFor !== null}
                        title="Download the model answer (PDF)"
                        aria-label="Download the model answer as a PDF"
                      >
                        {pdfFor === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        <span className="ml-1.5 hidden md:inline">PDF</span>
                      </Button>
                    )}
                  </div>
                ) : (
                  <span className="ml-auto flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground sm:ml-0">
                    <Lock className="h-3.5 w-3.5" /> Coming soon
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {extras.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 pt-2">
            <Sparkles className="h-5 w-5 text-accent" />
            <h2 className="text-lg font-bold">Extra activities</h2>
            <span className="text-sm text-muted-foreground">— real questions from previous final exams</span>
          </div>
          <ol className="space-y-4">
            {extras.map((a) => {
              const p = isCurrentActivity(a, mine[a.id]) ? mine[a.id] : undefined;
              const wip = !p ? started[a.id] : undefined;
              const canModel = isAdmin || a.studentModel;
              return (
                <li
                  key={a.id}
                  className="group relative overflow-hidden rounded-2xl border border-accent/30 bg-card text-card-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.08)]"
                >
                  <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-accent to-amber-300 opacity-0 transition-opacity group-hover:opacity-100" />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 ${
                        p
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : wip
                          ? "border-amber-500 text-amber-600"
                          : "border-transparent bg-gradient-to-br from-[hsl(230_50%_28%)] to-[hsl(230_55%_16%)] text-accent shadow-md shadow-[hsl(230_50%_25%/0.25)]"
                      }`}
                    >
                      {p ? <Check className="h-5 w-5" strokeWidth={3} /> : <ListChecks className="h-5 w-5" />}
                    </div>

                    <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
                      <div className="text-xs font-medium text-muted-foreground">{activityLabel(a)}</div>
                      <div className="line-clamp-2 text-base font-semibold leading-snug sm:truncate">{a.title}</div>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{a.summary}</p>
                    </div>

                    <div className="hidden items-center gap-3 text-xs text-muted-foreground md:flex">
                      <span className="flex items-center gap-1">
                        <ListChecks className="h-3.5 w-3.5" /> {maxScore(a)} marks
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {a.durationMin} min
                      </span>
                    </div>

                    {!isAdmin && !loading && (
                      <div className="flex flex-col items-start gap-0.5 pl-16 sm:items-end sm:pl-0">
                        {p ? (
                          <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                            Done · {p.score}/{p.maxScore} ({pctOf(p.score, p.maxScore)}%)
                            {p.attempts > 1 && ` · best ${p.bestScore}`}
                          </span>
                        ) : wip ? (
                          <>
                            <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-white">
                              In progress · {wip.answered}/{wip.total}
                            </span>
                            <span className="h-1 w-24 overflow-hidden rounded-full bg-muted">
                              <span className="block h-1 rounded-full bg-amber-500" style={{ width: `${pctOf(wip.answered, wip.total)}%` }} />
                            </span>
                          </>
                        ) : (
                          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Not started</span>
                        )}
                      </div>
                    )}

                    <div className="ml-auto flex flex-wrap items-center gap-2 sm:ml-0">
                      <Button asChild size="sm" className={`rounded-xl shadow-sm ${wip && !isAdmin ? "bg-amber-500 hover:bg-amber-600" : ""}`}>
                        <Link href={`/activity/${a.id}`}>
                          {isAdmin || p ? <Eye className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
                          {isAdmin ? "Model answer" : p ? "Review" : wip ? "Continue solving" : "Solve"}
                        </Link>
                      </Button>
                      {!isAdmin && p && a.retake && (
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                          <Link href={`/activity/${a.id}?again=1`}>
                            <RotateCcw className="mr-1.5 h-4 w-4" /> Try again
                          </Link>
                        </Button>
                      )}
                      {!isAdmin && a.studentModel && (
                        <Button asChild size="sm" variant="outline" className="rounded-xl border-sky-300 text-sky-700 hover:bg-sky-50 hover:text-sky-800">
                          <Link href={`/activity/${a.id}?model=1`} title="See every answer with the reason for each option">
                            <Eye className="mr-1.5 h-4 w-4" /> Model answer
                          </Link>
                        </Button>
                      )}
                      {canModel && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl"
                          onClick={() => downloadModel(a.id)}
                          disabled={pdfFor !== null}
                          title="Download the model answer (PDF)"
                        >
                          {pdfFor === a.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
                          PDF
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center gap-2 pt-2">
          <Target className="h-5 w-5 text-accent" />
          <h2 className="text-lg font-bold">Final Revision</h2>
          <span className="text-sm text-muted-foreground">— get ready for the mock exam</span>
        </div>
        <div className="group relative overflow-hidden rounded-2xl border border-transparent bg-gradient-to-br from-[hsl(230_55%_16%)] via-[hsl(231_50%_24%)] to-[hsl(232_45%_34%)] p-5 text-white shadow-lg shadow-[hsl(230_50%_25%/0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.08)]">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-accent to-amber-300 opacity-0 transition-opacity group-hover:opacity-100" />
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/25 blur-3xl" />
          <span aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
          <div className="relative flex flex-wrap items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              {revision && !isAdmin ? (
                <div className="text-center leading-none">
                  <div className="text-xl font-black">{revision.pct}%</div>
                  <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/70">ready</div>
                </div>
              ) : (
                <Target className="h-8 w-8 text-accent" />
              )}
            </div>
            <div className="min-w-0 flex-1 basis-60">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">Mock exam prep · 8 missions</div>
              <div className="text-lg font-bold leading-snug">Question Families</div>
              <p className="text-sm text-white/75">
                {revision && !isAdmin
                  ? `${revision.mastered}/${revision.total} families mastered · about ${revision.predicted}/90 on the mock today · ${revision.missions}/8 missions played`
                  : "The 720-question bank grouped into 147 ideas: answer, see the clue light up, and fix your mistakes. About 80 minutes."}
              </p>
            </div>
            <Link
              href="/revision"
              className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-[hsl(230_55%_16%)] shadow-md transition-all hover:translate-x-0.5 hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <Play className="h-4 w-4 fill-current" /> {revision && !isAdmin ? "Continue" : isAdmin ? "Open" : "Start"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
