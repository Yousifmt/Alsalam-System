// FILE: src/app/quiz/[id]/start/page.tsx
// Purpose: Create/Reset the student's session *before* navigating to the runner.
// This prevents the "start → bounce back" behavior on newly created/assigned quizzes.
//
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getQuiz } from "@/services/quiz-service";
import type { Quiz, QuizSession } from "@/lib/types";
import {
  Loader2,
  ArrowLeft,
  ShieldCheck,
  Beaker,
  ArrowRight,
  BookOpen,
  RotateCcw,
  Play,
  Award,
  ListChecks,
  Lock,
  Maximize,
  Timer,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

const formatMMSS = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};
const fyShuffle = <T,>(arr: T[]) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** one line of a mode card's rules */
function Rule({ icon: Icon, children }: { icon: typeof ShieldCheck; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-left text-sm text-muted-foreground">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/70">
        <Icon className="h-3 w-3" />
      </span>
      <span>{children}</span>
    </li>
  );
}

export default function StartQuizPage() {
  const params = useParams();
  const router = useRouter();
  const { user, role, loading: authLoading } = useAuth();
  const id = params.id as string;

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasInProgress, setHasInProgress] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [expired, setExpired] = useState(false);
  const [working, setWorking] = useState<"start" | "retake" | null>(null);

  // Load quiz
  useEffect(() => {
    if (authLoading) return;

    // Admins edit, not take
    if (role === "admin") {
      router.replace(`/dashboard/quizzes/${id}/edit`);
      return;
    }

    if (id) {
      getQuiz(id)
        .then(setQuiz)
        .finally(() => setLoading(false));
    }
  }, [id, authLoading, role, router]);

  // Peek existing session for the Normal-mode panel
  useEffect(() => {
    const run = async () => {
      if (!user || !quiz) {
        setCheckingSession(false);
        return;
      }
      try {
        const ref = doc(db, "quizzes", quiz.id, "sessions", user.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          setHasInProgress(false);
          setTimeLeft(null);
          setExpired(false);
          return;
        }
        const data = snap.data() as QuizSession;

        // If submitted already, treat like no in-progress
        if ((data as QuizSession & { submittedAt?: unknown }).submittedAt) {
          setHasInProgress(false);
          setTimeLeft(null);
          setExpired(false);
          return;
        }

        if (quiz.timeLimit) {
          const total = quiz.timeLimit * 60;
          const elapsed = Math.floor((Date.now() - data.startedAt) / 1000);
          const remaining = Math.max(total - elapsed, 0);
          setTimeLeft(remaining);
          setExpired(remaining <= 0);
        } else {
          setTimeLeft(null);
          setExpired(false);
        }

        setHasInProgress(true);
      } catch {
        setHasInProgress(false);
        setTimeLeft(null);
        setExpired(false);
      } finally {
        setCheckingSession(false);
      }
    };
    run();
  }, [user, quiz]);

  // Ensure a session exists
  const createFreshSession = async () => {
    if (!user || !quiz) return;
    const order = quiz.shuffleQuestions
      ? fyShuffle(quiz.questions.map((q) => q.id))
      : quiz.questions.map((q) => q.id);

    const fresh: QuizSession = {
      startedAt: Date.now(),
      order,
      answersByQuestionId: {},
      lastSavedAt: Date.now(),
      currentIndex: 0,
    };

    const ref = doc(db, "quizzes", quiz.id, "sessions", user.uid);
    await setDoc(ref, { ...fresh, _createdAt: serverTimestamp() });
  };

  const handleStartNew = async () => {
    try {
      setWorking("start");
      await createFreshSession();
      router.push(`/quiz/${quiz!.id}?mode=normal`);
    } finally {
      setWorking(null);
    }
  };

  const handleRetake = async () => {
    try {
      setWorking("retake");
      await createFreshSession();
      router.push(`/quiz/${quiz!.id}?mode=normal`);
    } finally {
      setWorking(null);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-2xl border border-border/70 bg-card p-8 text-center shadow-xl">
          <h1 className="font-headline text-2xl font-bold">Quiz Not Found</h1>
          <p className="mt-2 text-muted-foreground">The quiz you are looking for does not exist.</p>
          <Button asChild className="mt-6 rounded-xl">
            <Link href="/dashboard/quizzes">Return to Quizzes</Link>
          </Button>
        </div>
      </div>
    );
  }

  const retakeButton = (
    <Button variant="outline" className="h-11 w-full rounded-xl" onClick={handleRetake} disabled={working === "retake"}>
      {working === "retake" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
      {working === "retake" ? "Resetting…" : "Retake exam"}
    </Button>
  );

  const normalModeButtons = () => {
    if (checkingSession) {
      return (
        <Button className="h-11 w-full rounded-xl" variant="outline" disabled>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Checking attempt…
        </Button>
      );
    }

    if (hasInProgress && !expired) {
      return (
        <div className="grid w-full gap-2">
          {timeLeft !== null && (
            <div className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <Timer className="h-3.5 w-3.5" /> Time remaining: <span className="font-bold tabular-nums">{formatMMSS(timeLeft)}</span>
            </div>
          )}
          <Button className="h-11 w-full rounded-xl shadow-md" onClick={() => router.push(`/quiz/${quiz.id}?mode=normal`)}>
            <Play className="mr-2 h-4 w-4" />
            Continue last attempt
          </Button>
          {retakeButton}
        </div>
      );
    }

    return (
      <div className="grid w-full gap-2">
        {expired && (
          <div className="rounded-lg bg-destructive/10 px-3 py-1.5 text-center text-xs font-medium text-destructive">
            Your previous attempt expired. You can start a new attempt.
          </div>
        )}
        <Button className="h-11 w-full rounded-xl shadow-md" onClick={handleStartNew} disabled={working === "start"}>
          {working === "start" ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing…
            </>
          ) : (
            <>
              Start Official Attempt <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
        {expired && retakeButton}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background bg-[radial-gradient(ellipse_80%_50%_at_100%_0%,hsl(var(--accent)/0.08),transparent_60%),radial-gradient(ellipse_60%_40%_at_0%_100%,hsl(230_60%_50%/0.06),transparent_60%)] p-4 md:p-8">
      <div className="mx-auto w-full max-w-4xl">
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2 rounded-full text-muted-foreground hover:text-foreground">
          <Link href="/dashboard/quizzes">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Quizzes
          </Link>
        </Button>

        <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-2xl shadow-[hsl(230_50%_25%/0.12)]">
          {/* cover */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[hsl(230_55%_16%)] via-[hsl(230_50%_25%)] to-[hsl(232_45%_36%)] px-6 py-10 text-center text-white md:px-10">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:16px_16px]" />
            <div className="relative mx-auto flex max-w-2xl flex-col items-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-accent ring-1 ring-white/20 backdrop-blur">
                <BookOpen className="h-7 w-7" />
              </span>
              <h1 className="mt-4 font-headline text-3xl font-bold tracking-tight md:text-4xl">{quiz.title}</h1>
              {quiz.description ? <p className="mt-2 text-white/70">{quiz.description}</p> : null}
              <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20">
                  <ListChecks className="h-3.5 w-3.5 text-accent" /> {quiz.questions.length} Questions
                </span>
                {quiz.timeLimit ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20">
                    <Timer className="h-3.5 w-3.5 text-accent" /> {quiz.timeLimit} Minute Time Limit
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* modes */}
          <div className="p-6 md:p-8">
            <h2 className="mb-6 text-center font-headline text-xl font-bold tracking-tight">Choose Your Mode</h2>
            <div className="grid gap-5 md:grid-cols-2">
              {/* normal */}
              <div className="relative flex flex-col rounded-2xl border-2 border-primary/15 bg-card p-6 shadow-sm transition-all hover:border-primary/40 hover:shadow-lg dark:border-white/10">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[hsl(230_50%_28%)] to-[hsl(230_55%_16%)] text-accent shadow-md">
                    <ShieldCheck className="h-6 w-6" />
                  </span>
                  <div className="text-left">
                    <h3 className="text-lg font-bold">Normal Mode</h3>
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Counts toward your grade</span>
                  </div>
                </div>
                <ul className="mb-6 mt-5 space-y-2.5">
                  <Rule icon={Award}>Your score will be recorded and will count toward your grade.</Rule>
                  <Rule icon={Maximize}>Anti-cheating system: you must stay in Full Screen.</Rule>
                  <Rule icon={Lock}>If you switch tabs, minimize, or leave this page, the quiz will be locked for 60 seconds when you return.</Rule>
                </ul>
                <div className="mt-auto">{normalModeButtons()}</div>
              </div>

              {/* practice */}
              {quiz.practiceModeLocked ? (
                <div className="flex cursor-not-allowed flex-col rounded-2xl border-2 border-dashed border-border bg-muted/30 p-6 opacity-70">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <Beaker className="h-6 w-6" />
                    </span>
                    <div className="text-left">
                      <h3 className="text-lg font-bold">Practice Mode</h3>
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Locked</span>
                    </div>
                  </div>
                  <p className="mb-6 mt-5 text-sm text-muted-foreground">
                    Practice mode is locked for this quiz. Please use Normal Mode to take this exam.
                  </p>
                  <Button className="mt-auto h-11 w-full rounded-xl" variant="outline" disabled>
                    <Lock className="mr-2 h-4 w-4" /> Practice Mode Locked
                  </Button>
                </div>
              ) : (
                <Link
                  href={`/quiz/${id}?mode=practice`}
                  className="group flex flex-col rounded-2xl border-2 border-accent/20 bg-gradient-to-br from-accent/[0.06] to-transparent p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-lg"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-md shadow-accent/30">
                      <Beaker className="h-6 w-6" />
                    </span>
                    <div className="text-left">
                      <h3 className="text-lg font-bold">Practice Mode</h3>
                      <span className="text-xs font-semibold uppercase tracking-wider text-accent">No effect on your grade</span>
                    </div>
                  </div>
                  <ul className="mb-6 mt-5 space-y-2.5">
                    <Rule icon={Beaker}>Take the quiz for practice.</Rule>
                    <Rule icon={RotateCcw}>Your results will not affect your grade.</Rule>
                  </ul>
                  <span className="mt-auto inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-semibold text-accent-foreground shadow-md shadow-accent/25 transition-colors group-hover:bg-accent/90">
                    Start Practice <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
