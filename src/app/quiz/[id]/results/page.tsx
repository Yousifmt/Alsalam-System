"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

import {
  CheckCircle,
  XCircle,
  ArrowLeft,
  RefreshCw,
  Loader2,
  Beaker,
} from "lucide-react";

import type { Quiz, QuizResult, Question, ScoringConfig } from "@/lib/types";
import { useAuth } from "@/context/auth-context";
import {
  getQuizForUser,
  getQuiz,
  getLatestPracticeAttempt,
} from "@/services/quiz-service";

/* ========================= Score Meta + Thresholds ========================= */

type ScoreMode = "percent" | "comptia900";
type ScoreStatus = "pass" | "warn" | "fail";

type GradStops = { from: string; mid: string; to: string };

function getGradStops(status: ScoreStatus): GradStops {
  if (status === "pass")
    return { from: "#22c55e", mid: "#16a34a", to: "#22c55e" };
  if (status === "warn")
    return { from: "#f59e0b", mid: "#facc15", to: "#eab308" };
  return { from: "#ef4444", mid: "#f97316", to: "#dc2626" };
}

function getTextGradientStyle(status: ScoreStatus) {
  const g = getGradStops(status);
  return {
    backgroundImage: `linear-gradient(90deg,${g.from} 0%,${g.mid} 60%,${g.to} 100%)`,
  } as const;
}

function computeScoreMeta(
  latestScore: number,
  latestTotal: number,
  scoring?: ScoringConfig
) {
  const raw = latestTotal > 0 ? latestScore / latestTotal : 0;
  const pct100 = Math.round(raw * 100);
  const pts900 = Math.round(raw * 900);

  const mode: ScoreMode =
    !scoring || scoring.mode === "percent" ? "percent" : "comptia900";

  let status: ScoreStatus;
  if (mode === "percent") {
    if (pct100 >= 80) status = "pass";
    else if (pct100 >= 70) status = "warn";
    else status = "fail";
  } else {
    if (pts900 >= 750) status = "pass";
    else if (pts900 >= 700) status = "warn";
    else status = "fail";
  }

  // Per your requirement: warn is yellow bar, but text is still "Failed"
  const labelText = status === "pass" ? "Pass" : "Failed";
  const subtitle =
    status === "pass"
      ? "Great Score!"
      : status === "warn"
      ? "Almost there"
      : "Try again";

  const main = String(mode === "percent" ? pct100 : pts900);
  const suffix = mode === "percent" ? "%" : "";

  const detail =
    mode === "percent"
      ? `You answered ${latestScore} out of ${latestTotal} questions correctly (${pct100}%).`
      : `You answered ${latestScore} out of ${latestTotal} (${pct100}%).`;

  return {
    raw,
    pct100,
    pts900,
    mode,
    status,
    labelText,
    subtitle,
    main,
    suffix,
    detail,
    badgeExtra: mode === "comptia900" ? `${pts900}/900` : (null as string | null),
  };
}

/* ========================= Pro Gauge (Screenshot-Style) ========================= */

function GradeGauge({
  value,
  mode,
  status,
  minOverride,
}: {
  value: number;
  mode: ScoreMode;
  status: ScoreStatus;
  minOverride?: number;
}) {
  // ✅ FIX: default left label is always 0 (no 300 anymore)
  const min = typeof minOverride === "number" ? minOverride : 0;

  const max = mode === "comptia900" ? 900 : 100;

  const clamped = Math.min(max, Math.max(min, value));
  const progress = (clamped - min) / Math.max(1, max - min);

  const cx = 150;
  const cy = 150;
  const r = 110;
  const strokeW = 18;
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;

  const theta = Math.PI * (1 - progress);
  const pointerOut = 16;
  const tipX = cx + (r + pointerOut) * Math.cos(theta);
  const tipY = cy - (r + pointerOut) * Math.sin(theta);

  const triW = 10;
  const triH = 10;
  const angleDeg = (theta * 180) / Math.PI;

  const grad = getGradStops(status);

  return (
    <div className="mx-auto w-[380px] max-w-full">
      <svg viewBox="0 0 300 210" className="w-full h-auto">
        <defs>
          <linearGradient
            id="arcGrad"
            x1="0"
            y1="0"
            x2="300"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={grad.from} />
            <stop offset="60%" stopColor={grad.mid} />
            <stop offset="100%" stopColor={grad.to} />
          </linearGradient>
        </defs>

        <path
          d={d}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={strokeW}
          strokeLinecap="round"
          pathLength={100}
          opacity={0.45}
        />

        <path
          d={d}
          fill="none"
          stroke="url(#arcGrad)"
          strokeWidth={strokeW}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${progress * 100} 100`}
        />

        

        <text
          x={cx - r}
          y={195}
          textAnchor="middle"
          className="fill-muted-foreground"
          style={{ fontSize: 14 }}
        >
          {min}
        </text>
        <text
          x={cx + r}
          y={195}
          textAnchor="middle"
          className="fill-muted-foreground"
          style={{ fontSize: 14 }}
        >
          {max}
        </text>
      </svg>
    </div>
  );
}

/* ========================= Option Row ========================= */

const AnswerOption = ({
  option,
  isUserAnswer,
  isCorrectAnswer,
}: {
  option: string;
  isUserAnswer: boolean;
  isCorrectAnswer: boolean;
}) => {
  const isCorrectSelection = isUserAnswer && isCorrectAnswer;
  const isWrongSelection = isUserAnswer && !isCorrectAnswer;

  return (
    <div className="flex items-center text-sm ml-6">
      {isCorrectSelection ? (
        <CheckCircle className="h-4 w-4 mr-2 text-green-500 flex-shrink-0" />
      ) : isWrongSelection ? (
        <XCircle className="h-4 w-4 mr-2 text-red-500 flex-shrink-0" />
      ) : isCorrectAnswer ? (
        <CheckCircle className="h-4 w-4 mr-2 text-green-500/50 flex-shrink-0" />
      ) : (
        <div className="h-4 w-4 mr-2" />
      )}
      <span
        className={`${isUserAnswer ? "font-semibold" : ""} ${
          isCorrectAnswer ? "text-green-700 dark:text-green-400" : ""
        }`}
      >
        {option}
      </span>
    </div>
  );
};

/* ========================= Page ========================= */

export default function ResultsPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const id = params.id as string;
  const fromPractice = searchParams.get("practice") === "true";

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [masterQuiz, setMasterQuiz] = useState<Quiz | null>(null);
  const [latestResult, setLatestResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [isNavigating, setIsNavigating] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !user) {
      setLoading(false);
      return;
    }

    const fetchResults = async () => {
      try {
        const masterQuizData = await getQuiz(id);
        setMasterQuiz(masterQuizData);

        if (fromPractice) {
          const practiceAttempt = await getLatestPracticeAttempt(id, user.uid);
          setLatestResult(practiceAttempt);
          setQuiz(masterQuizData);
        } else {
          const currentQuiz = await getQuizForUser(id, user.uid);
          setQuiz(currentQuiz);

          if (currentQuiz?.results?.length) {
            const sortedResults = [...currentQuiz.results].sort(
              (a, b) => b.date - a.date
            );
            setLatestResult(sortedResults[0]);
          }
        }
      } catch (err) {
        console.error("Failed to load quiz results", err);
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, [id, user, fromPractice]);

  const handleNavigation = (path: string, type: "retake" | "back") => {
    setIsNavigating(type);
    router.push(path);
  };

  const findOriginalQuestion = (questionText: string): Question | undefined => {
    return masterQuiz?.questions.find((q) => q.question === questionText);
  };

  const scoreMeta = useMemo(() => {
    if (!masterQuiz || !latestResult) return null;
    return computeScoreMeta(latestResult.score, latestResult.total, masterQuiz.scoring);
  }, [masterQuiz, latestResult]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="ml-2">Loading results...</p>
      </div>
    );
  }

  if (!masterQuiz || !latestResult || !scoreMeta) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Result Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p>The result for this quiz could not be found. It might not have been completed yet.</p>
            <Button asChild className="mt-4">
              <Link href="/dashboard/quizzes">Return to Quizzes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { title, scoring } = masterQuiz;

  const allResultsSorted = fromPractice
    ? [latestResult]
    : quiz?.results
    ? [...quiz.results].sort((a, b) => b.date - a.date)
    : [];

  // ✅ Label color rule: Pass green, Failed red (never yellow)
  const labelColorClass =
    scoreMeta.status === "pass"
      ? "text-emerald-600 dark:text-emerald-400"
      : "text-rose-600 dark:text-rose-400";

  const gaugeValue =
    scoreMeta.mode === "percent" ? scoreMeta.pct100 : scoreMeta.pts900;

  // ✅ FIX: left label should be 0, so always pass 0
  const minOverride = 0;

  return (
    <div className="min-h-screen bg-secondary p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <Card className="shadow-2xl">
          <CardHeader className="text-center border-b">
            <p className="text-sm text-muted-foreground">Results for</p>
            <CardTitle className="text-3xl font-bold font-headline">{title}</CardTitle>
            <CardDescription>Great job on completing the quiz!</CardDescription>
          </CardHeader>

          <CardContent className="space-y-8 pt-6">
            {fromPractice && (
              <Alert
                variant="default"
                className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800"
              >
                <Beaker className="h-4 w-4 text-blue-500" />
                <AlertTitle className="text-blue-800 dark:text-blue-300">
                  Practice Mode Results
                </AlertTitle>
                <AlertDescription className="text-blue-700 dark:text-blue-400">
                  You are viewing the results of a practice attempt. This score has not been saved to your official record.
                </AlertDescription>
              </Alert>
            )}

            {/* ========================= Latest Attempt ========================= */}
            <div className="p-8 bg-background rounded-2xl border shadow-sm">
              <div className="mx-auto max-w-[520px] text-center">
                <div className="relative mx-auto w-[380px] max-w-full">
                  <GradeGauge
                    value={gaugeValue}
                    mode={scoreMeta.mode}
                    status={scoreMeta.status}
                    minOverride={minOverride}
                  />

                  {/* Overlay inside arc */}
                  <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-full px-6">
                    <div className="mx-auto w-full max-w-[260px] text-center">
                      <div className="pt-16">
                        <div
                          className="relative inline-block bg-clip-text text-transparent"
                          style={getTextGradientStyle(scoreMeta.status)}
                        >
                          <span
                            className="font-extrabold tracking-tight"
                            style={{ fontSize: "100px", lineHeight: "0.95" }}
                          >
                            {scoreMeta.main}
                          </span>

                          {scoreMeta.suffix ? (
                            <span
                              className="absolute font-extrabold"
                              style={{
                                fontSize: "20px",
                                lineHeight: "1",
                                right: "-12px",
                                bottom: "10px",
                              }}
                            >
                              {scoreMeta.suffix}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-3">
                        <p className={`text-lg font-semibold ${labelColorClass}`}>
                          {scoreMeta.labelText}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {scoreMeta.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-6 text-muted-foreground">{scoreMeta.detail}</p>
              </div>
            </div>

            {/* ========================= Attempts History ========================= */}
            <Accordion type="single" collapsible className="w-full" defaultValue="attempt-history">
              <AccordionItem value="attempt-history">
                <AccordionTrigger className="text-xl font-bold font-headline">
                  Review Attempts
                </AccordionTrigger>
                <AccordionContent className="pt-4 space-y-2">
                  <Accordion type="multiple" className="w-full space-y-2">
                    {allResultsSorted.map((result, index) => {
                      const pct = Math.round((result.score / result.total) * 100);
                      const meta = computeScoreMeta(result.score, result.total, scoring);

                      return (
                        <AccordionItem
                          value={`attempt-${index}`}
                          key={result.date}
                          className="bg-background/50 rounded-lg px-4 border"
                        >
                          <AccordionTrigger className="py-3 hover:no-underline">
                            <div className="flex justify-between items-center w-full">
                              <div className="font-medium">
                                Attempt {allResultsSorted.length - index}
                                <span className="ml-2 text-sm text-muted-foreground">
                                  ({new Date(result.date).toLocaleString()})
                                </span>
                              </div>
                              <Badge>
                                {pct}%{meta.badgeExtra ? ` • ${meta.badgeExtra}` : ""}
                              </Badge>
                            </div>
                          </AccordionTrigger>

                          <AccordionContent className="pt-2 pb-4 space-y-4">
                            {result.answeredQuestions.map((item, qIndex) => {
                              const originalQuestion = findOriginalQuestion(item.question);
                              if (!originalQuestion) return null;

                              const userAnswerArray = Array.isArray(item.userAnswer)
                                ? item.userAnswer
                                : [item.userAnswer];

                              const correctAnswerArray = Array.isArray(originalQuestion.answer)
                                ? originalQuestion.answer
                                : [originalQuestion.answer];

                              return (
                                <div
                                  key={qIndex}
                                  className={`p-3 rounded-lg border-l-4 ${
                                    item.isCorrect
                                      ? "border-green-500 bg-green-500/10"
                                      : "border-red-500 bg-red-500/10"
                                  }`}
                                >
                                  <div className="flex items-start justify-between">
                                    <p className="font-semibold">
                                      {qIndex + 1}. {item.question}
                                    </p>
                                    {item.isCorrect ? (
                                      <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 ml-2" />
                                    ) : (
                                      <XCircle className="h-5 w-5 text-red-500 flex-shrink-0 ml-2" />
                                    )}
                                  </div>

                                  <div className="mt-2 text-sm space-y-1">
                                    <p className="font-medium">Options:</p>
                                    {originalQuestion.options.map((opt) => (
                                      <AnswerOption
                                        key={opt}
                                        option={opt}
                                        isUserAnswer={userAnswerArray.includes(opt)}
                                        isCorrectAnswer={correctAnswerArray.includes(opt)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </AccordionContent>
                        </AccordionItem>
                      );
                    })}
                  </Accordion>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>

          <CardFooter className="flex justify-between border-t pt-6">
            <Button
              variant="outline"
              onClick={() => handleNavigation("/dashboard/quizzes", "back")}
              disabled={!!isNavigating}
            >
              {isNavigating === "back" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowLeft className="mr-2" />
              )}
              Back to Quizzes
            </Button>

            <Button
              onClick={() => handleNavigation(`/quiz/${id}/start`, "retake")}
              disabled={!!isNavigating}
            >
              {isNavigating === "retake" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2" />
              )}
              Retake Quiz
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
