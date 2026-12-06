// src/components/quiz/quiz-display.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Quiz, QuizSession } from "@/lib/types";
import { QuizInterface } from "@/components/quiz/quiz-interface";
import { Clock, Loader2, Beaker, ShieldAlert, MonitorUp } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { getQuizForUser, getQuiz, submitQuizResult } from "@/services/quiz-service";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  startOrResumeActiveSession,
  saveQuizProgress,
  finalizeQuizAttempt,
} from "@/services/quiz-service";

export function QuizDisplay({ quiz: initialQuiz, isPractice }: { quiz: Quiz; isPractice: boolean }) {
  const router = useRouter();
  const { user, role } = useAuth();
  const { toast } = useToast();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);

  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [initialTimeLeft, setInitialTimeLeft] = useState<number | null>(null);
  const [restoredAnswers, setRestoredAnswers] = useState<Record<string, string | string[]> | null>(null);
  const [questionOrder, setQuestionOrder] = useState<string[] | null>(null);
  const [initialIndex, setInitialIndex] = useState<number>(0);

  // keep latest for autosave
  const latestAnswersRef = useRef<Record<string, string | string[]>>({});
  const latestIndexRef = useRef<number>(0);

  // Debounced autosave
  const pendingRef = useRef<{ answersByQuestionId: Record<string, string | string[]>; currentIndex: number } | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const DEBOUNCE_MS = 500;

  /** ================================
   * Anti-cheat (Normal mode only)
   * ================================ */
  const antiCheatActive = !isPractice && role !== "admin";

  // Detect desktop (require focus mode only on desktop)
  const [isDesktop, setIsDesktop] = useState<boolean>(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (pointer: fine)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  const requireFocusMode = antiCheatActive && isDesktop;

  // ✅ جديد: اعتبر الموبايل/التاتش لسياسات عدم التحديد + تخفيض النص
  const mobileNoSelect = antiCheatActive && !isDesktop;

  // Fullscreen + locks
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [nowTs, setNowTs] = useState<number>(Date.now());

  // 60s lock for tab/window switch (starts when user RETURNS)
  const SWITCH_LOCK_SECONDS = 60;

  // suppress warnings/locks while finishing (Exit/Submit)
  const [suppressGuards, setSuppressGuards] = useState<boolean>(false);
  // the same flag, readable at once inside event handlers (state updates arrive a render later)
  const suppressRef = useRef(false);
  // submitting: one submit at a time; the result is saved only once even if the student retries
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const resultSavedRef = useRef(false);
  const antiCheatLive = antiCheatActive && !suppressGuards;

  const isTimedLock = lockedUntil !== null && lockedUntil > nowTs;
  const remainingLock = isTimedLock ? Math.max(0, Math.ceil((lockedUntil - nowTs) / 1000)) : 0;

  // Track if user left and we should apply the lock ON RETURN
  const pendingSwitchLockRef = useRef<boolean>(false);

  const requestFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch {}
  };
  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {}
  };

  const lockIndefinitely = () => {
    if (!antiCheatLive || !requireFocusMode) return;
    setLockedUntil(null);
    if (user && quiz) {
      saveQuizProgress(quiz.id, user.uid, latestAnswersRef.current, latestIndexRef.current).catch(() => {});
    }
  };

  const lockForSwitch = () => {
    if (!antiCheatLive) return;
    setLockedUntil(Date.now() + SWITCH_LOCK_SECONDS * 1000);
    if (user && quiz) {
      saveQuizProgress(quiz.id, user.uid, latestAnswersRef.current, latestIndexRef.current).catch(() => {});
    }
  };

  // Mark that a switch-away happened; we'll start the timer when the user RETURNS
  const markSwitchAway = () => {
    if (!antiCheatLive) return;
    pendingSwitchLockRef.current = true;
    if (user && quiz) {
      saveQuizProgress(quiz.id, user.uid, latestAnswersRef.current, latestIndexRef.current).catch(() => {});
    }
  };

  // Apply the pending 60s lock when user returns
  const applyPendingSwitchLock = () => {
    if (!antiCheatLive) return;
    if (pendingSwitchLockRef.current) {
      pendingSwitchLockRef.current = false;
      lockForSwitch();
    }
  };

  useEffect(() => {
    if (!requireFocusMode) return;
    requestFullscreen();
  }, [requireFocusMode]);

  useEffect(() => {
    if (!requireFocusMode) return;
    const onFirstPointer = async () => {
      if (!document.fullscreenElement) await requestFullscreen();
      window.removeEventListener("pointerdown", onFirstPointer, true);
    };
    window.addEventListener("pointerdown", onFirstPointer, true);
    return () => window.removeEventListener("pointerdown", onFirstPointer, true);
  }, [requireFocusMode]);

  useEffect(() => {
    if (!requireFocusMode) return;
    const onFsChange = () => {
      const fs = !!document.fullscreenElement;
      setIsFullscreen(fs);
      if (!fs) lockIndefinitely();
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [requireFocusMode, antiCheatLive]);

  useEffect(() => {
    if (!antiCheatActive) return;

    const onVisibility = () => {
      if (document.hidden) {
        // User left → queue lock to start on return
        markSwitchAway();
      } else {
        // User returned → start the 60s lock now
        applyPendingSwitchLock();
      }
    };

    const onBlur = () => {
      // Leaving or de-focusing → queue lock
      markSwitchAway();
    };

    const onFocus = () => {
      // Returned focus → start lock if queued
      applyPendingSwitchLock();
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // after Submit / Exit the page may leave freely (a "Leave site?" box here kept students on the quiz)
      if (suppressRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [antiCheatActive, antiCheatLive]);

  useEffect(() => {
    if (!antiCheatActive) return;
    const id = setInterval(() => setNowTs(Date.now()), 300);
    return () => clearInterval(id);
  }, [antiCheatActive]);

  // ❗️تعديل: منع التحديد بالكامل بما يشمل الموبايل
  useEffect(() => {
    if (!antiCheatActive) return;
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("contextmenu", stop);
    document.addEventListener("copy", stop as EventListener);
    document.addEventListener("cut", stop as EventListener);
    document.addEventListener("paste", stop as EventListener);
    document.addEventListener("selectstart", stop as EventListener); // ⬅️ جديد
    document.addEventListener("dragstart", stop as EventListener);   // ⬅️ جديد
    return () => {
      document.removeEventListener("contextmenu", stop);
      document.removeEventListener("copy", stop as EventListener);
      document.removeEventListener("cut", stop as EventListener);
      document.removeEventListener("paste", stop as EventListener);
      document.removeEventListener("selectstart", stop as EventListener);
      document.removeEventListener("dragstart", stop as EventListener);
    };
  }, [antiCheatActive]);

  // ====== load quiz data ======
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      try {
        const quizData = role === "admin" ? await getQuiz(initialQuiz.id) : await getQuizForUser(initialQuiz.id, user.uid);
        setQuiz(quizData);
        if (!quizData) {
          setInitialTimeLeft(null);
          setTimeLeft(null);
          setRestoredAnswers(null);
          setQuestionOrder(null);
          setInitialIndex(0);
          return;
        }
        const allIds = quizData.questions.map(q => q.id);
        if (quizData.timeLimit && !isPractice && role !== "admin") {
          const session: QuizSession = await startOrResumeActiveSession(
            quizData.id,
            user.uid,
            allIds,
            !!quizData.shuffleQuestions
          );
          setRestoredAnswers(session.answersByQuestionId || {});
          setQuestionOrder(session.order ?? allIds);
          setInitialIndex(session.currentIndex ?? 0);
          latestAnswersRef.current = session.answersByQuestionId || {};
          latestIndexRef.current = session.currentIndex ?? 0;
          const total = quizData.timeLimit * 60;
          const elapsed = Math.floor((Date.now() - session.startedAt) / 1000);
          const remaining = Math.max(total - elapsed, 0);
          setInitialTimeLeft(remaining);
          setTimeLeft(remaining);
        } else {
          const fresh = quizData.timeLimit ? quizData.timeLimit * 60 : null;
          setInitialTimeLeft(fresh);
          setTimeLeft(fresh);
          setRestoredAnswers(null);
          setQuestionOrder(allIds);
          setInitialIndex(0);
        }
      } catch (e) {
        console.error("Failed to load quiz:", e);
        setQuiz(null);
        setInitialTimeLeft(null);
        setTimeLeft(null);
        setRestoredAnswers(null);
        setQuestionOrder(null);
        setInitialIndex(0);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuiz.id, user, role, isPractice]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const timePercentage = useMemo(() => {
    if (!quiz?.timeLimit || timeLeft === null) return 0;
    return (timeLeft / (quiz.timeLimit * 60)) * 100;
  }, [quiz?.timeLimit, timeLeft]);

  const isTimeLow = timeLeft !== null && quiz?.timeLimit ? timeLeft < quiz.timeLimit * 60 * 0.1 : false;

  const queueSave = (answersByQuestionId: Record<string, string | string[]>, currentIndex: number) => {
    latestAnswersRef.current = answersByQuestionId;
    latestIndexRef.current = currentIndex;
    if (isPractice || role === "admin" || !user || !quiz) return;
    pendingRef.current = { answersByQuestionId, currentIndex };
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      const payload = pendingRef.current;
      saveTimerRef.current = null;
      if (!payload) return;
      try {
        await saveQuizProgress(quiz.id, user.uid, payload.answersByQuestionId, payload.currentIndex);
      } catch (e) {
        console.warn("saveQuizProgress failed:", e);
      }
    }, DEBOUNCE_MS);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const finalizeWithNoGuards = async (fn: () => Promise<void>) => {
    suppressRef.current = true;
    pendingSwitchLockRef.current = false;
    setLockedUntil(null);
    setSuppressGuards(true);
    await exitFullscreen();
    await fn();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Loading Quiz...</p>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Quiz Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p>The quiz you are looking for does not exist or has been removed.</p>
            <Button asChild className="mt-4">
              <Link href="/dashboard/quizzes">Return to Quizzes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-screen flex-col bg-secondary",
        antiCheatActive && "select-none",
        mobileNoSelect && "mobile-no-select",
        !isDesktop && "text-[15px] leading-snug md:text-base md:leading-normal"
      )}
    >
      {/* ⬅️ ستايل Global لمنع الاختيارات على الجوال فقط في الوضع العادي */}
      {mobileNoSelect && (
        <style jsx global>{`
          .mobile-no-select,
          .mobile-no-select * {
            -webkit-user-select: none !important;
            -moz-user-select: none !important;
            user-select: none !important;
            -webkit-touch-callout: none !important;
          }
        `}</style>
      )}

      <header className="sticky top-0 z-10 flex min-h-16 flex-col justify-center border-b bg-background/95 px-3 py-2 backdrop-blur sm:min-h-20 md:px-6">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <h1 className="min-w-0 truncate font-bold font-headline text-primary text-base sm:text-lg md:text-xl">{quiz.title}</h1>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            {isPractice && (
              <Badge variant="outline" className="border-blue-500 px-2 text-blue-500" title="Practice Mode">
                <Beaker className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Practice Mode</span>
              </Badge>
            )}
            {timeLeft !== null && (
              <div className="flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1.5 text-sm font-medium tabular-nums text-accent-foreground sm:gap-2 sm:px-3">
                <Clock className="h-4 w-4" />
                <span>{formatTime(timeLeft)}</span>
              </div>
            )}
            <Button asChild variant="outline" size="sm" className="sm:h-10 sm:px-4">
              <Link
                href="/dashboard"
                onClick={async (e) => {
                  e.preventDefault();
                  await finalizeWithNoGuards(async () => {
                    router.push("/dashboard");
                  });
                }}
              >
                Exit Quiz
              </Link>
            </Button>
          </div>
        </div>
        {quiz.timeLimit && timeLeft !== null && (
          <Progress
            value={timePercentage}
            className="w-full mt-2 h-2"
            indicatorClassName={cn("bg-orange-400 transition-all", isTimeLow && "bg-destructive")}
          />
        )}
      </header>

      <main className={cn("flex flex-1 items-start justify-center p-2 sm:items-center sm:p-4", antiCheatLive && isTimedLock && "pointer-events-none blur-sm")}>
        <QuizInterface
          quizData={quiz}
          isPractice={isPractice}
          initialTimeLeft={initialTimeLeft}
          initialAnswersByQuestionId={restoredAnswers ?? {}}
          initialIndex={initialIndex}
          questionOrder={questionOrder ?? quiz.questions.map(q => q.id)}
          onTimeUpdate={setTimeLeft}
          onAnswerChange={queueSave}
          onSubmitFinalize={async (result) => {
            if (!user || submittingRef.current) return;
            submittingRef.current = true;
            setSubmitting(true);
            // no autosave after the attempt is handed in
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
            pendingRef.current = null;
            const resultsUrl = `/quiz/${quiz.id}/results?practice=${isPractice}`;
            try {
              await finalizeWithNoGuards(async () => {
                if (!resultSavedRef.current) {
                  await submitQuizResult(quiz.id, user.uid, result);
                  resultSavedRef.current = true;
                }
                // closing the in-progress session must never keep the student from their result
                if (!isPractice) {
                  try {
                    await finalizeQuizAttempt(quiz.id, user.uid);
                  } catch (e) {
                    console.warn("finalizeQuizAttempt failed:", e);
                  }
                }
              });
            } catch (e) {
              console.error("submitQuizResult failed:", e);
              suppressRef.current = false;
              setSuppressGuards(false);
              submittingRef.current = false;
              setSubmitting(false);
              toast({
                variant: "destructive",
                title: "Your answers were not sent",
                description: "Check your internet connection, then press Submit again. Your answers are kept.",
              });
              throw e;
            }
            router.replace(resultsUrl);
            // if the in-app navigation does not happen (e.g. the site was updated while the quiz
            // was open), load the results page directly
            setTimeout(() => {
              if (window.location.pathname === `/quiz/${quiz.id}`) window.location.assign(resultsUrl);
            }, 3000);
          }}
        />
      </main>

      {submitting && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
          <div className="flex items-center gap-3 rounded-xl border bg-card px-5 py-4 shadow-xl">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="font-medium">Submitting your answers…</p>
          </div>
        </div>
      )}

      {antiCheatLive && requireFocusMode && !isFullscreen && !isTimedLock && (
        <div className="fixed inset-0 z-30 bg-background/90 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MonitorUp className="h-5 w-5" />
                Focus mode required
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>
                  The exam is paused because you left <span className="font-semibold">Full Screen</span>. Please return to continue.
                </p>
                <p dir="rtl">
                  تم إيقاف الامتحان مؤقتًا لأنك خرجت من <span className="font-semibold">وضع ملء الشاشة</span>. الرجاء العودة لمتابعة الحل.
                </p>
              </div>
              <Button onClick={requestFullscreen} className="w-full">
                Back to full screen mode
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {antiCheatLive && isTimedLock && (
        <div className="fixed inset-0 z-30 bg-background/90 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="max-w-md w-full shadow-2xl">
            <CardHeader className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-destructive" />
                <CardTitle>Exam locked for {remainingLock}s</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>You switched tabs/windows or minimized the exam. Please wait until the timer ends.</p>
                <p dir="rtl">قمت بتبديل التبويب/النافذة أو تصغير صفحة الامتحان. الرجاء الانتظار حتى نهاية العداد.</p>
                <p className="text-center font-medium">{remainingLock}s</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
