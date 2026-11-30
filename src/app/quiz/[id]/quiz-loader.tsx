"use client";

// Loads the quiz in the browser, as the signed-in user, so the Firestore
// rules can check who is asking (the server has no user identity).

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { QuizDisplay } from "@/components/quiz/quiz-display";
import { getQuiz } from "@/services/quiz-service";
import { useAuth } from "@/context/auth-context";
import type { Quiz } from "@/lib/types";

export function QuizLoader({ id, isPractice }: { id: string; isPractice: boolean }) {
  const { user, loading } = useAuth();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setState("missing");
      return;
    }
    let alive = true;
    getQuiz(id)
      .then((q) => {
        if (!alive) return;
        setQuiz(q);
        setState(q ? "ready" : "missing");
      })
      .catch((e) => {
        console.error("Failed to load quiz:", e);
        if (alive) setState("missing");
      });
    return () => {
      alive = false;
    };
  }, [id, user, loading]);

  if (state === "loading") {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  if (state === "missing" || !quiz) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-2 text-center">
        <p className="font-semibold">Quiz not found or not available.</p>
        <Link href={user ? "/dashboard/quizzes" : "/"} className="text-sm text-primary underline">
          {user ? "Back to quizzes" : "Log in"}
        </Link>
      </div>
    );
  }
  return <QuizDisplay quiz={quiz} isPractice={isPractice} />;
}
