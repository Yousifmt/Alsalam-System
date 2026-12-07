"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDot,
  Lightbulb,
  Loader2,
  RotateCcw,
  Send,
  Trophy,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth-context";

import { LabTerminal, type LabTerminalHandle } from "@/components/labs/lab-terminal";
import { LabStage } from "@/components/labs/lab-animations";
import { netScene } from "@/components/labs/net-animations";
import { NET_WORKSPACES } from "@/components/labs/net-workspaces";
import { SOC_WORKSPACES } from "@/components/labs/soc-workspaces";
import { socScene } from "@/components/labs/soc-animations";
import { WEB_WORKSPACES } from "@/components/labs/web-workspaces";
import { webScene } from "@/components/labs/web-animations";
import { ATTACK_WORKSPACES } from "@/components/labs/attack-workspaces";
import { attackScene } from "@/components/labs/attack-animations";
import { GOV_WORKSPACES } from "@/components/labs/gov-workspaces";
import { govScene } from "@/components/labs/gov-animations";
import type { WorkspaceProps } from "@/components/labs/net-workspaces";

const WORKSPACES: Record<string, React.FC<WorkspaceProps>> = { ...NET_WORKSPACES, ...SOC_WORKSPACES, ...WEB_WORKSPACES, ...ATTACK_WORKSPACES, ...GOV_WORKSPACES };
const labScene = (e: LabEvent, all: LabEvent[]) => netScene(e) ?? socScene(e) ?? webScene(e) ?? attackScene(e, all) ?? govScene(e, all);
import type { LabDefinition, LabEvent, LabProgress, ShellEnv, TermLine } from "@/lib/labs/types";
import { runCommand, SHELL_COMMANDS } from "@/lib/labs/shell";
import { completedCount, computeScore, emptyChallenge, isCurrent, markersFor } from "@/lib/labs";
import { deleteLabProgress, getLabProgress, recordLabCompletion, saveLabProgress } from "@/services/lab-service";

/** Deterministic shuffle of 0..n-1 from a text seed (same seed → same order). */
function shuffledOrder(n: number, seed: string): number[] {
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

const EXTRA_COMPLETIONS = [
  "enc", "genpkey", "pkey", "pkeyutl", "dgst", "x509", "rand", "req",
  "-aes-256-cbc", "-pbkdf2", "-in", "-out", "-inkey", "-pubin", "-pubout", "-encrypt", "-decrypt",
  "-sign", "-verify", "-signature", "-sha256", "-noout", "-text", "-fingerprint", "-algorithm",
  "--wordlist=", "--format=", "--show",
];

/** Renders a command with its <placeholders> highlighted. */
function CmdText({ cmd }: { cmd: string }) {
  return (
    <>
      {cmd.split(/(<[^>]+>)/).map((part, i) =>
        part.startsWith("<") ? (
          <span key={i} className="rounded bg-amber-500/25 px-0.5 text-amber-800 dark:text-amber-300">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export function LabRunner({ lab }: { lab: LabDefinition }) {
  const { user, role, profile, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const isAdmin = role === "admin";

  const [progress, setProgress] = useState<LabProgress | null>(null);
  const [activeId, setActiveId] = useState(lab.challenges[0].id);
  const [logs, setLogs] = useState<Record<string, TermLine[]>>({});
  const [eventsBy, setEventsBy] = useState<Record<string, LabEvent[]>>({});
  const [batchBy, setBatchBy] = useState<Record<string, { id: number; events: LabEvent[]; notice?: string }>>({});
  /** output of the last action per part (interactive labs show it in the workspace) */
  const [lastOut, setLastOut] = useState<Record<string, TermLine[]>>({});
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongPick, setWrongPick] = useState<number | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [, bump] = useState(0);

  const envs = useRef<Record<string, ShellEnv>>({});
  const mems = useRef<Record<string, Set<string>>>({});
  const terminal = useRef<LabTerminalHandle>(null);
  const stepsPanel = useRef<HTMLElement>(null);
  const workPanel = useRef<HTMLDivElement>(null);
  /** the animation panel: on a phone it sits above the terminal, so it is scrolled back into view after a command */
  const stagePanel = useRef<HTMLDivElement>(null);
  const progressRef = useRef<LabProgress | null>(null);
  const batchCounter = useRef(0);
  progressRef.current = progress;

  const challengeIndex = lab.challenges.findIndex((c) => c.id === activeId);
  const challenge = lab.challenges[challengeIndex];
  const cp = progress?.challenges[activeId] ?? emptyChallenge();
  const allTasksDone = challenge.tasks.every((t) => cp.tasksDone.includes(t.id));
  const currentStep = challenge.tasks.findIndex((t) => !cp.tasksDone.includes(t.id));
  // Answer options are shown in a shuffled order (per student, per question) so
  // the right answer is never in a predictable position. Indexes stay the
  // original ones, so grading (correctIndex) is unchanged.
  const optionCount = challenge.question?.options.length ?? 0;
  const optionOrder = useMemo(
    () => shuffledOrder(optionCount, `${lab.id}:${challenge.id}:${user?.uid ?? ""}`),
    [lab.id, challenge.id, optionCount, user?.uid]
  );

  /* ---------------- auth guard ---------------- */

  useEffect(() => {
    if (!authLoading && !user) router.replace("/");
  }, [authLoading, user, router]);

  /* ---------------- progress load / save ---------------- */

  const makeFresh = useCallback((): LabProgress => {
    const now = Date.now();
    return {
      labId: lab.id,
      version: lab.version,
      userId: user?.uid ?? "",
      userName: profile?.name ?? user?.displayName ?? null,
      challenges: {},
      startedAt: now,
      updatedAt: now,
      ...computeScore(lab, { challenges: {} }),
    };
  }, [lab, user, profile?.name]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      let p: LabProgress | null = null;
      // a failed read must not start an empty lab: its first save would wipe the saved progress.
      // Keep trying (weak Wi-Fi) until the saved progress — or "none yet" — is known.
      for (let tries = 0; ; tries++) {
        try {
          p = isAdmin ? null : await getLabProgress(lab.id, user.uid);
          break;
        } catch (e) {
          console.error("Failed to load lab progress, retrying", e);
          await new Promise((r) => setTimeout(r, Math.min(10_000, 1_500 * (tries + 1))));
          if (!alive) return;
        }
      }
      if (!alive) return;
      const fresh: LabProgress = isCurrent(lab, p) ? p : makeFresh();
      setProgress(fresh);
      const next = lab.challenges.find((c) => !fresh.challenges[c.id]?.answeredCorrectly);
      if (next) setActiveId(next.id);
    })();
    return () => {
      alive = false;
    };
  }, [user, isAdmin, lab, makeFresh]);

  const updateProgress = useCallback(
    (mutate: (p: LabProgress) => void) => {
      const prev = progressRef.current;
      if (!prev) return;
      const next: LabProgress = JSON.parse(JSON.stringify(prev));
      mutate(next);
      Object.assign(next, computeScore(lab, next), { updatedAt: Date.now() });
      const justFinished = !next.completedAt && completedCount(lab, next) === lab.challenges.length;
      if (justFinished) next.completedAt = Date.now();
      // restarting a part of a finished lab clears completedAt — keep the finished run in the history first
      const finishedBefore = !!prev.completedAt && !next.completedAt;
      progressRef.current = next;
      setProgress(next);
      if (!isAdmin) {
        saveLabProgress(next).catch((e) => {
          console.error(e);
          toast({ variant: "destructive", title: "Could not save your progress", description: String(e?.message ?? e) });
        });
        if (justFinished || finishedBefore) recordLabCompletion(justFinished ? next : prev).catch((e) => console.error(e));
      }
    },
    [lab, isAdmin, toast]
  );

  /** Final "Submit lab": make sure the result is saved, then leave the lab. */
  const submitLab = async () => {
    const p = progressRef.current;
    if (!p) return;
    setSubmitting(true);
    try {
      if (!isAdmin) await saveLabProgress(p);
      toast({
        title: "Lab submitted 🎉",
        description: `Your score: ${p.score}/${p.maxScore} (${Math.round((p.score / p.maxScore) * 100)}%)`,
      });
      router.push("/dashboard/labs");
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not submit the lab", description: String((e as Error)?.message ?? e) });
      setSubmitting(false);
    }
  };

  const restartLab = async () => {
    setResetting(true);
    try {
      if (!isAdmin && user) await deleteLabProgress(lab.id, user.uid);
      envs.current = {};
      mems.current = {};
      setLogs({});
      setEventsBy({});
      setBatchBy({});
      setLastOut({});
      const fresh = makeFresh();
      progressRef.current = fresh;
      setProgress(fresh);
      setActiveId(lab.challenges[0].id);
      setResetKey((k) => k + 1);
      toast({ title: "Lab restarted", description: "Everything is back to the beginning." });
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not restart the lab", description: String((e as Error)?.message ?? e) });
    } finally {
      setResetting(false);
    }
  };

  /** Restart only the current part: its steps, hints, answer and simulator state. */
  const restartPart = () => {
    const id = activeId;
    delete envs.current[id];
    delete mems.current[id];
    const drop = <T,>(prev: Record<string, T>) => {
      const next = { ...prev };
      delete next[id];
      return next;
    };
    setLogs(drop);
    setEventsBy(drop);
    setBatchBy(drop);
    setLastOut(drop);
    updateProgress((p) => {
      delete p.challenges[id];
      delete p.completedAt;
    });
    setResetKey((k) => k + 1);
    toast({ title: `Part ${challengeIndex + 1} restarted`, description: challenge.title });
  };

  /* ---------------- challenge environment ---------------- */

  const appendLines = (id: string, lines: TermLine[], reset = false) =>
    setLogs((prev) => ({ ...prev, [id]: [...(reset ? [] : prev[id] ?? []), ...lines] }));

  // Moving to another part: start its steps panel from the top.
  useEffect(() => {
    stepsPanel.current?.scrollTo({ top: 0, behavior: "smooth" });
    workPanel.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeId, resetKey]);

  useEffect(() => {
    setSelected(null);
    setWrongPick(null);
    if (envs.current[activeId]) return;
    let alive = true;
    setBusy(true);
    challenge
      .setup()
      .then((env) => {
        if (!alive) return;
        envs.current[activeId] = env;
        mems.current[activeId] = new Set();
        appendLines(
          activeId,
          [
            { kind: "info", text: `── Part ${challengeIndex + 1}: ${challenge.title} ──` },
            {
              kind: "info",
              text:
                challenge.workspace
                  ? "Follow the steps and use the controls below."
                  : "Follow the steps. Click a command, edit the highlighted word, press Enter.",
            },
          ],
          true
        );
        bump((n) => n + 1);
      })
      .catch((e) => appendLines(activeId, [{ kind: "err", text: `Failed to prepare this part: ${e}` }]))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, resetKey]);

  /* ---------------- commands ---------------- */

  const handleCommand = async (cmd: string) => {
    const id = activeId;
    const env = envs.current[id];
    if (!env) return;
    appendLines(id, [{ kind: "cmd", text: cmd }]);
    const placeholder = cmd.match(/<[^<>\s][^<>]*>/);
    if (placeholder) {
      appendLines(id, [{ kind: "info", text: `Replace ${placeholder[0]} with a real value first.` }]);
      return;
    }
    // Interactive labs: follow the steps in order. Actions that belong to a
    // later step are not run (and not animated) until the student gets there.
    // a part with a control panel follows its steps in order; terminal parts don't
    const interactive = !!challenge.workspace;
    const doneNow = new Set(progressRef.current?.challenges[id]?.tasksDone ?? []);
    const stepIdx = challenge.tasks.findIndex((t) => !doneNow.has(t.id));
    const step = stepIdx === -1 ? null : challenge.tasks[stepIdx];
    if (interactive && step?.allow && !step.allow.some((re) => re.test(cmd))) {
      const notice = `Follow the steps in order.\nStep ${stepIdx + 1}: ${step.text}\n👉 ${step.action ?? ""}`;
      setBatchBy((prev) => ({ ...prev, [id]: { id: ++batchCounter.current, events: [], notice } }));
      setLastOut((prev) => ({ ...prev, [id]: [{ kind: "info", text: `⏸ Not yet — first do step ${stepIdx + 1}: ${step.text}` }] }));
      return;
    }

    setBusy(true);
    try {
      const res = await runCommand(cmd, env);
      if (res.clear) {
        appendLines(id, [], true);
        return;
      }

      const mem = mems.current[id];
      const done = new Set(progressRef.current?.challenges[id]?.tasksDone ?? []);
      const newlyDone: string[] = [];
      const extra: TermLine[] = [];
      for (const ev of res.events) {
        markersFor(ev).forEach((m) => mem.add(m));
        let matched = false;
        const firstOpen = challenge.tasks.find((t) => !done.has(t.id));
        for (const t of challenge.tasks) {
          if (interactive && t !== firstOpen) continue;
          if (done.has(t.id)) {
            if (ev.type === "submit" && t.check(ev, { mem, env })) matched = true;
            continue;
          }
          if (t.check(ev, { mem, env })) {
            done.add(t.id);
            newlyDone.push(t.id);
            matched = true;
            extra.push({ kind: "ok", text: `✔ Step complete: ${t.text}` });
          }
        }
        if (ev.type === "submit" && !matched) extra.push({ kind: "err", text: `✗ "${ev.value}" is not correct — try again.` });
      }
      if (newlyDone.length && challenge.tasks.every((t) => done.has(t.id))) {
        extra.push({
          kind: "ok",
          text: challenge.question ? "★ All steps done — answer the question under the steps to finish this part." : "🏁 Mission complete — well done!",
        });
      }
      appendLines(id, [...res.lines, ...extra]);
      setLastOut((prev) => ({ ...prev, [id]: [...res.lines, ...extra] }));

      if (res.events.length) {
        setEventsBy((prev) => ({ ...prev, [id]: [...(prev[id] ?? []), ...res.events].slice(-200) }));
        setBatchBy((prev) => ({ ...prev, [id]: { id: ++batchCounter.current, events: res.events } }));
        // phone / tablet layout: the panels are stacked, so bring the animation into view
        // (and close the on-screen keyboard after a terminal command so it can be watched)
        if (typeof window !== "undefined" && window.innerWidth < 1024) {
          if (!interactive && document.activeElement instanceof HTMLElement) document.activeElement.blur();
          requestAnimationFrame(() => stagePanel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
        }
      }
      if (newlyDone.length) {
        // a part without a question (the final mission) is finished when all its steps are done
        const finished = !challenge.question && challenge.tasks.every((t) => done.has(t.id));
        updateProgress((p) => {
          const c = (p.challenges[id] ??= emptyChallenge());
          c.tasksDone = Array.from(new Set([...c.tasksDone, ...newlyDone]));
          if (finished && !c.answeredCorrectly) {
            c.answeredCorrectly = true;
            c.answerAttempts = 1;
            c.completedAt = Date.now();
          }
        });
      }
    } catch (e) {
      appendLines(id, [{ kind: "err", text: String((e as Error)?.message ?? e) }]);
    } finally {
      bump((n) => n + 1);
      setBusy(false);
    }
  };

  /* ---------------- hints & question ---------------- */

  const showHint = () => {
    if (cp.hintsUsed >= challenge.hints.length || cp.answeredCorrectly) return;
    updateProgress((p) => {
      (p.challenges[activeId] ??= emptyChallenge()).hintsUsed += 1;
    });
  };

  /** Final mission: reveal one step's direct guidance (costs like a hint). */
  const revealStepHint = (taskId: string) => {
    if (cp.stepHints?.includes(taskId)) return;
    updateProgress((p) => {
      const c = (p.challenges[activeId] ??= emptyChallenge());
      c.stepHints = [...(c.stepHints ?? []), taskId];
      if (!c.answeredCorrectly) c.hintsUsed += 1;
    });
  };

  const submitAnswer = () => {
    if (!challenge.question || selected === null || cp.answeredCorrectly) return;
    const correct = selected === challenge.question.correctIndex;
    updateProgress((p) => {
      const c = (p.challenges[activeId] ??= emptyChallenge());
      c.answerAttempts += 1;
      if (correct) {
        c.answeredCorrectly = true;
        c.completedAt = Date.now();
      }
    });
    setWrongPick(correct ? null : selected);
    if (!correct) setSelected(null);
  };

  const completions = useMemo(
    () => [
      ...SHELL_COMMANDS,
      ...Object.keys(envs.current[activeId]?.commands ?? {}),
      ...EXTRA_COMPLETIONS,
      ...Object.keys(envs.current[activeId]?.files ?? {}),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeId, logs]
  );

  /* ---------------- render ---------------- */

  if (!progress) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const doneCount = completedCount(lab, progress);
  const pct = Math.round((progress.score / progress.maxScore) * 100);
  const nextChallenge = lab.challenges[challengeIndex + 1];
  const firstUnfinished = lab.challenges.find((c) => !progress.challenges[c.id]?.answeredCorrectly);
  const batch = batchBy[activeId];
  const Workspace = challenge.workspace ? WORKSPACES[challenge.workspace] ?? null : null;

  // what comes after a finished part: next part, an unfinished part, or submitting the lab
  const nextStep = nextChallenge ? (
    <Button className="w-full" onClick={() => setActiveId(nextChallenge.id)}>
      Next: {nextChallenge.navTitle ?? nextChallenge.title}
      <ChevronRight className="ml-1 h-4 w-4" />
    </Button>
  ) : firstUnfinished ? (
    <Button variant="outline" className="w-full" onClick={() => setActiveId(firstUnfinished.id)}>
      Finish part {lab.challenges.indexOf(firstUnfinished) + 1}: {firstUnfinished.navTitle ?? firstUnfinished.title}
      <ChevronRight className="ml-1 h-4 w-4" />
    </Button>
  ) : (
    <div className="space-y-2 rounded-md border border-emerald-500/40 bg-emerald-500/5 p-3 text-center">
      <Trophy className="mx-auto h-7 w-7 text-emerald-600" />
      <p className="font-semibold">All {lab.challenges.length} parts complete!</p>
      <p className="text-xs text-muted-foreground">
        Final score {progress.score}/{progress.maxScore} ({pct}%)
      </p>
      <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={submitLab} disabled={submitting}>
        {submitting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
        Submit lab
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30 lg:h-dvh lg:overflow-hidden">
      {/* ── Top bar ── */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background px-4 py-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/labs">
            <ArrowLeft className="mr-1 h-4 w-4" /> Labs
          </Link>
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold font-headline leading-tight">{lab.title}</h1>
          <p className="truncate text-xs text-muted-foreground">{lab.lesson}</p>
        </div>
        {progress.completedAt && (
          <Badge className="gap-1 bg-emerald-600 hover:bg-emerald-600">
            <Trophy className="h-3.5 w-3.5" /> Complete · {progress.score}/{progress.maxScore}
          </Badge>
        )}
        {isAdmin && <Badge variant="secondary">Preview — not saved</Badge>}

        <div className="ml-auto flex items-center gap-3">
          <div className="w-40">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>
                {doneCount}/{lab.challenges.length} parts
              </span>
              <span className="font-semibold text-foreground">{pct}%</span>
            </div>
            <Progress value={(doneCount / lab.challenges.length) * 100} className="mt-1 h-1.5" />
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={busy || resetting}>
                {resetting ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-1 h-4 w-4" />}
                Restart lab
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Restart the whole lab?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your score, completed steps, hints and answers for all {lab.challenges.length} parts will be deleted. This
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={restartLab}>Restart lab</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      {/* ── Parts (follow the lesson order) ── */}
      <nav className="flex shrink-0 gap-1.5 overflow-x-auto border-b bg-background px-4 py-2">
        {lab.challenges.map((c, i) => {
          const p = progress.challenges[c.id];
          const active = c.id === activeId;
          return (
            <button
              key={c.id}
              onClick={() => !busy && setActiveId(c.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
              }`}
            >
              {p?.answeredCorrectly ? (
                <CheckCircle2 className={`h-3.5 w-3.5 ${active ? "" : "text-emerald-600"}`} />
              ) : (
                <span className="font-semibold">{i + 1}</span>
              )}
              {c.navTitle ?? c.title}
            </button>
          );
        })}
      </nav>

      {/* ── Workspace ── */}
      <main className="grid grid-cols-1 gap-3 p-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
        {/* Left: concept + steps (scrolls on its own) */}
        <section ref={stepsPanel} className="space-y-4 rounded-lg border bg-card p-4 text-sm lg:min-h-0 lg:overflow-y-auto">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <h2 className="mr-1 text-base font-semibold">
                {challengeIndex + 1}. {challenge.title}
              </h2>
              {challenge.concepts.map((c) => (
                <Badge key={c} variant="outline" className="text-[10px]">
                  {c}
                </Badge>
              ))}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs" disabled={busy}>
                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restart part
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Restart part {challengeIndex + 1}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Only “{challenge.title}” starts again (its steps, hints and answer). Your other parts are kept.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={restartPart}>Restart part</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            <div className="rounded-md border-l-4 border-sky-500 bg-sky-500/5 px-3 py-2 leading-relaxed">{challenge.concept}</div>
            <p className="mt-2 text-xs text-muted-foreground">🎯 {challenge.story}</p>
          </div>

          {/* Final mission: the commands they may need (general form, not tied to a step) */}
          {challenge.toolbox?.length ? (
            <div className="rounded-lg border border-sky-500/40 bg-sky-500/5 p-2.5">
              <div className="mb-1 text-xs font-semibold">🧰 Commands you may need</div>
              <p className="mb-2 text-[11px] text-muted-foreground">
                Pick the right one for each step and fill in the highlighted parts. Click a command to put it in the terminal.
              </p>
              <div className="space-y-1.5">
                {challenge.toolbox.map((c) => (
                  <div key={c.cmd}>
                    <button
                      onClick={() => terminal.current?.insert(c.cmd)}
                      className="w-full rounded-md border bg-background px-2 py-1 text-left hover:bg-muted"
                    >
                      <span className="block break-all font-mono text-xs">
                        $ <CmdText cmd={c.cmd} />
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">↳ {c.note}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Steps in order: concept → command */}
          <ol className="space-y-2.5">
            {challenge.tasks.map((t, ti) => {
              const done = cp.tasksDone.includes(t.id);
              const current = ti === currentStep;
              return (
                <li
                  key={t.id}
                  className={`rounded-md border p-2.5 transition-colors ${
                    done ? "border-emerald-500/40 bg-emerald-500/5" : current ? "border-primary ring-1 ring-primary/30" : "opacity-70"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                          current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {ti + 1}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className={done ? "text-muted-foreground line-through" : "font-medium"}>{t.text}</div>
                      {t.guide && !done && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">💡 {t.guide}</p>}
                    </div>
                  </div>
                  {!done && t.action ? (
                    <p className="mt-1.5 rounded-md bg-primary/5 px-2 py-1 pl-7 text-xs font-medium text-primary">👉 {t.action}</p>
                  ) : null}
                  {!done && t.cmds?.length ? (
                    <div className="mt-2 flex flex-col gap-1.5 pl-7">
                      {t.cmds.map((c, ci) => (
                        <button
                          key={ci}
                          onClick={() => terminal.current?.insert(c.cmd)}
                          className="rounded-md border bg-muted/40 px-2 py-1 text-left hover:bg-muted"
                        >
                          <span className="block break-all font-mono text-xs">
                            $ <CmdText cmd={c.cmd} />
                          </span>
                          {c.note && <span className="mt-0.5 block text-[11px] text-muted-foreground">↳ {c.note}</span>}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {!done && t.hint ? (
                    <div className="mt-2 pl-7">
                      {cp.stepHints?.includes(t.id) ? (
                        <div className="rounded-md border border-amber-500/40 bg-amber-500/5 p-2 text-xs">
                          <div className="font-semibold text-amber-700 dark:text-amber-400">💡 How to do it</div>
                          <p className="mt-0.5 leading-relaxed">{t.hint.text}</p>
                          {t.hint.cmd && (
                            <button
                              onClick={() => terminal.current?.insert(t.hint!.cmd!)}
                              className="mt-1.5 block w-full rounded-md border bg-muted/40 px-2 py-1 text-left hover:bg-muted"
                            >
                              <span className="block break-all font-mono text-xs">
                                $ <CmdText cmd={t.hint.cmd} />
                              </span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => revealStepHint(t.id)}
                          className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-400"
                        >
                          Stuck? Show how to do this step (−10 points)
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>

          {/* Hint */}
          {challenge.hints.length > 0 && !cp.answeredCorrectly && (
            <div className="flex items-start justify-between gap-2">
              {cp.hintsUsed > 0 ? (
                <p className="text-xs text-muted-foreground">💡 {challenge.hints.slice(0, cp.hintsUsed).join(" ")}</p>
              ) : (
                <span className="text-xs text-muted-foreground">Stuck? A hint costs 10 points.</span>
              )}
              {cp.hintsUsed < challenge.hints.length && (
                <Button variant="ghost" size="sm" onClick={showHint} className="shrink-0">
                  <Lightbulb className="mr-1 h-4 w-4" /> Hint
                </Button>
              )}
            </div>
          )}

          {/* Final mission (no question): finished as soon as every step is done */}
          {!challenge.question && cp.answeredCorrectly && (
            <div className="space-y-2 rounded-lg border-2 border-emerald-500/40 p-3">
              <h3 className="font-semibold">🏁 Mission complete!</h3>
              {nextStep}
            </div>
          )}

          {/* Question */}
          {challenge.question && (allTasksDone || cp.answeredCorrectly) && (
            <div className="rounded-lg border-2 border-primary/30 p-3">
              <h3 className="mb-1 font-semibold">Check your understanding</h3>
              <p className="mb-2">{challenge.question.prompt}</p>
              <div className="space-y-1.5">
                {optionOrder.map((i) => {
                  const opt = challenge.question!.options[i];
                  const isCorrect = cp.answeredCorrectly && i === challenge.question!.correctIndex;
                  // a wrong pick stays red only until the student chooses again
                  const isWrong = wrongPick === i && selected === null;
                  const isPicked = !cp.answeredCorrectly && selected === i;
                  return (
                    <button
                      key={opt}
                      disabled={cp.answeredCorrectly}
                      onClick={() => setSelected(i)}
                      aria-pressed={isPicked}
                      className={`flex w-full items-center gap-2 rounded-md border px-3 py-1.5 text-left transition-colors ${
                        isCorrect
                          ? "border-emerald-500 bg-emerald-500/10 font-medium"
                          : isWrong
                          ? "border-red-500 bg-red-500/10"
                          : isPicked
                          ? "border-primary bg-primary/15 font-semibold ring-2 ring-primary/40"
                          : "hover:border-primary/40 hover:bg-muted"
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : isWrong ? (
                        <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                      ) : isPicked ? (
                        <CircleDot className="h-4 w-4 shrink-0 text-primary" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      {opt}
                    </button>
                  );
                })}
              </div>
              {cp.answeredCorrectly ? (
                <div className="mt-2 space-y-2">
                  <p className="rounded-md bg-emerald-500/10 p-2 leading-relaxed">
                    <b>Correct!</b> {challenge.question.explanation}
                  </p>
                  {nextStep}
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-red-500">{wrongPick !== null ? "Not quite — try again." : ""}</span>
                  <Button size="sm" onClick={submitAnswer} disabled={selected === null}>
                    Submit answer
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: animation + terminal (or interactive workspace) */}
        <section className="flex flex-col gap-3 lg:min-h-0">
          <div ref={stagePanel} className="h-[230px] shrink-0 scroll-mt-3 rounded-lg border bg-card lg:h-[40%] lg:min-h-[200px]">
            <LabStage
              all={eventsBy[activeId] ?? []}
              batch={batch?.events ?? []}
              batchId={batch?.id ?? 0}
              env={envs.current[activeId]}
              extraScene={labScene}
              notice={batch?.notice}
              idleText={
                Workspace
                  ? "Follow the steps — each action you take below is animated here."
                  : "Run the step's command — it will be animated here."
              }
            />
          </div>
          {Workspace ? (
            <div ref={workPanel} className="lab-ws min-w-0 rounded-lg border bg-card p-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              <Workspace
                key={`${activeId}-${resetKey}`}
                run={handleCommand}
                busy={busy}
                env={envs.current[activeId]}
                output={lastOut[activeId] ?? []}
              />
            </div>
          ) : (
            <div className="h-[440px] lg:h-auto lg:min-h-0 lg:flex-1">
              <LabTerminal
                ref={terminal}
                lines={logs[activeId] ?? []}
                busy={busy}
                prompt="$"
                completions={completions}
                onCommand={handleCommand}
              />
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
