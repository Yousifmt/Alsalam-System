"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getStudent, type Student } from "@/services/user-service";
import { getQuizzesForUser, getQuiz } from "@/services/quiz-service";
import { replyToQuizAppeal } from "@/services/quiz-appeal-service";
import type { Question, Quiz, QuizResult, QuizAppeal } from "@/lib/types";
import {
  Loader2,
  ArrowLeft,
  BarChart,
  History,
  CheckCircle,
  XCircle,
  Award,
  FilePen,
  List,
  ShieldCheck,
  MessageSquareWarning,
  Send,
  Clock3,
} from "lucide-react";
import { StudentStats } from "@/components/dashboard/student-stats";
import { StudentAccountCard } from "@/components/dashboard/student-account-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useLoading } from "@/context/loading-context";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";

type CourseTag = "security+" | "a+" | "unassigned";
type APlusCore = "core1" | "core2" | "unassigned";

function normalizeCourseTag(x: any): CourseTag {
  const v = (x ?? "").toString().trim().toLowerCase();
  if (v === "security+" || v === "a+") return v as CourseTag;
  return "unassigned";
}

function normalizeAPlusCore(x: any): APlusCore {
  const v = (x ?? "").toString().trim().toLowerCase();
  if (v === "core1" || v === "core2") return v as APlusCore;
  return "unassigned";
}

const courseOf = (q: any): CourseTag => normalizeCourseTag(q?.course);
const coreOf = (q: any): APlusCore => normalizeAPlusCore(q?.core);

function coreLabel(core: APlusCore) {
  if (core === "core1") return "CORE 1";
  if (core === "core2") return "CORE 2";
  return "UNASSIGNED CORE";
}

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
        } whitespace-pre-wrap break-words`}
      >
        {option}
      </span>
    </div>
  );
};

interface LatestAttempt extends QuizResult {
  quizTitle: string;
}

function toPercent(score: number, total: number) {
  return total > 0 ? Math.round((score / total) * 100) : 0;
}

function getPendingAppealsCount(result: QuizResult) {
  return (result.appeals ?? []).filter((appeal) => appeal.status === "pending").length;
}

function getQuizPendingAppealsCount(quiz: Quiz) {
  return (quiz.results ?? []).reduce((sum, result) => sum + getPendingAppealsCount(result), 0);
}

function getLatestAppeal(result: QuizResult): QuizAppeal | null {
  const appeals = result.appeals ?? [];
  if (!appeals.length) return null;
  return [...appeals].sort((a, b) => b.createdAt - a.createdAt)[0];
}

function updateAppealReplyInQuizzes(
  quizzes: Quiz[],
  quizId: string,
  resultDate: number,
  appealId: string,
  replyMessage: string,
  repliedBy: string,
  repliedByName?: string | null
): Quiz[] {
  return quizzes.map((quiz) => {
    if (quiz.id !== quizId) return quiz;

    return {
      ...quiz,
      results: (quiz.results ?? []).map((result) => {
        if (result.date !== resultDate) return result;

        return {
          ...result,
          appeals: (result.appeals ?? []).map((appeal) =>
            appeal.id === appealId
              ? {
                  ...appeal,
                  status: "replied",
                  adminReply: {
                    message: replyMessage,
                    repliedAt: Date.now(),
                    repliedBy,
                    repliedByName: repliedByName ?? null,
                  },
                }
              : appeal
          ),
        };
      }),
    };
  });
}

function AppealReplyCard({
  quizId,
  quizTitle,
  result,
  appeal,
  studentId,
  adminId,
  adminName,
  onReplySaved,
}: {
  quizId: string;
  quizTitle: string;
  result: QuizResult;
  appeal: QuizAppeal;
  studentId: string;
  adminId: string;
  adminName?: string | null;
  onReplySaved: (payload: {
    quizId: string;
    resultDate: number;
    appealId: string;
    replyMessage: string;
    repliedBy: string;
    repliedByName?: string | null;
  }) => void;
}) {
  const { toast } = useToast();
  const [reply, setReply] = useState(appeal.adminReply?.message ?? "");
  const [saving, setSaving] = useState(false);

  const canReply = !appeal.adminReply && reply.trim().length > 0;

  const handleReply = async () => {
    const clean = reply.trim();
    if (!clean || saving) return;

    try {
      setSaving(true);

      await replyToQuizAppeal({
        quizId,
        studentId,
        resultDate: result.date,
        appealId: appeal.id,
        replyMessage: clean,
        quizTitle,
        repliedBy: adminId,
        repliedByName: adminName ?? null,
      });

      onReplySaved({
        quizId,
        resultDate: result.date,
        appealId: appeal.id,
        replyMessage: clean,
        repliedBy: adminId,
        repliedByName: adminName ?? null,
      });
      toast({ title: "Reply sent", description: "The student can now see your reply." });
    } catch (error) {
      console.error("Failed to reply to appeal", error);
      toast({
        variant: "destructive",
        title: "Failed to send reply",
        description: error instanceof Error ? error.message : "Please try again later.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border bg-muted/25 p-4 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <MessageSquareWarning className="h-5 w-5 text-amber-500" />
          <h4 className="font-semibold">Student Appeal</h4>
        </div>

        {appeal.status === "pending" ? (
          <Badge className="bg-amber-500 hover:bg-amber-500 gap-1 text-black">
            <Clock3 className="h-3.5 w-3.5" />
            Pending
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 border-emerald-500 text-emerald-600">
            <ShieldCheck className="h-3.5 w-3.5" />
            Replied
          </Badge>
        )}
      </div>

      <div className="rounded-lg border bg-background p-4">
        <p className="text-xs text-muted-foreground mb-2">
          Submitted on {new Date(appeal.createdAt).toLocaleString()}
        </p>
        <p className="whitespace-pre-wrap break-words text-sm">{appeal.message}</p>
      </div>

      {appeal.adminReply ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-xs text-muted-foreground mb-2">
            Replied on {new Date(appeal.adminReply.repliedAt).toLocaleString()}
          </p>
          <p className="whitespace-pre-wrap break-words text-sm">
            {appeal.adminReply.message}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <Textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Write your reply to the student..."
            className="min-h-[120px]"
          />
          <div className="flex justify-end">
            <Button onClick={handleReply} disabled={!canReply || saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Send Reply
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [student, setStudent] = useState<Student | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [masterQuizzes, setMasterQuizzes] = useState<Record<string, Quiz>>({});
  const [latestAttempt, setLatestAttempt] = useState<LatestAttempt | null>(null);
  const [avgScore, setAvgScore] = useState<number | null>(null);
  const [attemptsCount, setAttemptsCount] = useState<number>(0);

  const [loading, setLoading] = useState(true);
  const { setIsLoading } = useLoading();
  const { user, profile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const [studentData, quizzesData] = await Promise.all([
          getStudent(id),
          getQuizzesForUser(id),
        ]);
        setStudent(studentData);

        const attemptedQuizzes = (quizzesData ?? [])
          .map((q) => ({
            ...q,
            course: normalizeCourseTag((q as any).course),
            core: normalizeAPlusCore((q as any).core),
            results: q.results?.filter((r) => !r.isPractice) || [],
          }))
          .filter((q) => q.results.length > 0);

        setQuizzes(attemptedQuizzes);

        let mostRecent: LatestAttempt | null = null;
        attemptedQuizzes.forEach((quiz) => {
          quiz.results.forEach((result) => {
            if (!mostRecent || result.date > mostRecent.date) {
              mostRecent = { ...result, quizTitle: quiz.title };
            }
          });
        });
        setLatestAttempt(mostRecent);

        let sumFractions = 0;
        let count = 0;
        attemptedQuizzes.forEach((q) =>
          q.results.forEach((r) => {
            if (!(r.total > 0)) return;
            sumFractions += r.score / r.total;
            count += 1;
          }),
        );
        setAttemptsCount(count);
        setAvgScore(count > 0 ? (sumFractions / count) * 100 : null);

        const masterQuizData: Record<string, Quiz> = {};
        const masters = await Promise.all(
          attemptedQuizzes.map((quiz) => getQuiz(quiz.id))
        );
        masters.forEach((master, i) => {
          if (master) {
            masterQuizData[attemptedQuizzes[i].id] = master;
          }
        });
        setMasterQuizzes(masterQuizData);
      } catch (error) {
        console.error("Failed to fetch student details:", error);
        setStudent(null);
        setAvgScore(null);
        setAttemptsCount(0);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleBackClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsLoading(true);
    router.push("/dashboard");
  };

  const totalPendingAppeals = useMemo(() => {
    return quizzes.reduce((sum, quiz) => sum + getQuizPendingAppealsCount(quiz), 0);
  }, [quizzes]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-bold">Student Not Found</h1>
        <p>The requested student could not be found.</p>
        <Button asChild variant="link" className="mt-4" onClick={handleBackClick}>
          <Link href="/dashboard">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  const findOriginalQuestion = (
    quizId: string,
    questionText: string,
  ): Question | undefined => {
    const masterQuiz = masterQuizzes[quizId];
    return masterQuiz?.questions.find((q) => q.question === questionText);
  };

  const handleReplySaved = ({
    quizId,
    resultDate,
    appealId,
    replyMessage,
    repliedBy,
    repliedByName,
  }: {
    quizId: string;
    resultDate: number;
    appealId: string;
    replyMessage: string;
    repliedBy: string;
    repliedByName?: string | null;
  }) => {
    setQuizzes((prev) =>
      updateAppealReplyInQuizzes(
        prev,
        quizId,
        resultDate,
        appealId,
        replyMessage,
        repliedBy,
        repliedByName
      )
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-start sm:justify-between">
          <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
            <Link href="/dashboard" onClick={handleBackClick}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to All Students
            </Link>
          </Button>

          <div className="flex flex-col w-full gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href={`/dashboard/students/${id}/evaluations`}>
                <List className="mr-2 h-4 w-4" />
                View Evaluations
              </Link>
            </Button>
            <Button asChild className="w-full sm:w-auto">
              <Link href={`/dashboard/students/${id}/evaluation`}>
                <FilePen className="mr-2 h-4 w-4" />
                New Daily Evaluation
              </Link>
            </Button>
            <Button asChild className="w-full sm:w-auto">
              <Link href={`/dashboard/students/${id}/final-evaluation`}>
                <ShieldCheck className="mr-2 h-4 w-4" />
                New Final Evaluation
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold font-headline break-words">
            {student.name}
          </h1>

          {totalPendingAppeals > 0 && (
            <Badge className="bg-rose-600 hover:bg-rose-600 gap-1">
              <MessageSquareWarning className="h-3.5 w-3.5" />
              {totalPendingAppeals} pending appeal{totalPendingAppeals === 1 ? "" : "s"}
            </Badge>
          )}
        </div>

        <p className="text-muted-foreground break-words">{student.email}</p>
      </div>

      <div className="flex flex-wrap gap-6 items-stretch">
        <div className="w-full sm:w-[22rem]">
          <Card className="h-full flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="text-accent" /> Last Quiz Attempt
              </CardTitle>
              <CardDescription>Most recent official quiz submission.</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              {latestAttempt ? (
                <>
                  <p className="text-5xl font-bold text-primary">
                    {toPercent(latestAttempt.score, latestAttempt.total)}%
                  </p>
                  <p className="text-lg font-semibold mt-2">{latestAttempt.quizTitle}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(latestAttempt.date).toLocaleString()}
                  </p>
                </>
              ) : (
                <div className="text-muted-foreground py-8">
                  No official quiz attempts have been recorded yet.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="w-full sm:w-[22rem]">
          <Card className="h-full flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart className="text-accent" /> Average Score
              </CardTitle>
              <CardDescription>Across official (non-practice) attempts.</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              {avgScore !== null ? (
                <>
                  <p className="text-5xl font-bold text-primary">{Math.round(avgScore)}%</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Based on {attemptsCount} attempt{attemptsCount === 1 ? "" : "s"}
                  </p>
                </>
              ) : (
                <div className="text-muted-foreground py-8">
                  No attempts yet to compute an average.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="w-full sm:w-[22rem]">
          <StudentAccountCard
            uid={student.uid}
            name={student.name}
            email={student.email}
            onEmailChanged={(email) => setStudent((s) => (s ? { ...s, email } : s))}
          />
        </div>
      </div>

      <div>
        <StudentStats userId={id} />
      </div>

      <div>
        <h2 className="text-2xl font-bold font-headline mb-4">Official Quiz History</h2>
        {quizzes.length > 0 ? (
          <div className="space-y-4">
            {quizzes.map((quiz) => {
              const quizPendingAppeals = getQuizPendingAppealsCount(quiz);

              return (
                <Card key={quiz.id}>
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2 break-words">
                      <span className="mr-1">{quiz.title}</span>

                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        {courseOf(quiz) !== "unassigned" && (
                          <Badge variant="outline" className="whitespace-nowrap">
                            {courseOf(quiz).toUpperCase()}
                          </Badge>
                        )}

                        {courseOf(quiz) === "a+" && (
                          <Badge variant="outline" className="whitespace-nowrap">
                            {coreLabel(coreOf(quiz))}
                          </Badge>
                        )}

                        {quizPendingAppeals > 0 && (
                          <Badge className="bg-rose-600 hover:bg-rose-600 gap-1">
                            <MessageSquareWarning className="h-3.5 w-3.5" />
                            {quizPendingAppeals} pending
                          </Badge>
                        )}
                      </span>
                    </CardTitle>

                    <CardDescription className="break-words">
                      {quiz.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <Accordion type="single" collapsible className="w-full">
                      <AccordionItem value="item-1">
                        <AccordionTrigger>
                          <div className="flex items-center gap-2">
                            <History className="h-5 w-5 text-accent" />
                            {quiz.results?.length} Attempt{quiz.results?.length === 1 ? "" : "s"}
                          </div>
                        </AccordionTrigger>

                        <AccordionContent className="pt-4 space-y-2">
                          <Accordion type="multiple" className="w-full space-y-2">
                            {[...(quiz.results || [])]
                              .sort((a, b) => b.date - a.date)
                              .map((result, index) => {
                                const pendingCount = getPendingAppealsCount(result);
                                const latestAppeal = getLatestAppeal(result);

                                return (
                                  <AccordionItem
                                    value={`attempt-${index}`}
                                    key={result.date}
                                    className="bg-secondary rounded-lg px-4 border-b-0"
                                  >
                                    <AccordionTrigger className="py-3 hover:no-underline">
                                      <div className="flex flex-col gap-2 w-full sm:flex-row sm:items-center sm:justify-between">
                                        <div className="font-medium text-left">
                                          Attempt {quiz.results!.length - index}
                                          <span className="ml-2 text-sm text-muted-foreground">
                                            ({new Date(result.date).toLocaleString()})
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-2">
                                          {pendingCount > 0 && (
                                            <Badge className="bg-amber-500 hover:bg-amber-500 text-black gap-1">
                                              <Clock3 className="h-3.5 w-3.5" />
                                              Appeal Pending
                                            </Badge>
                                          )}

                                          {pendingCount === 0 && latestAppeal?.adminReply && (
                                            <Badge
                                              variant="outline"
                                              className="gap-1 border-emerald-500 text-emerald-600"
                                            >
                                              <ShieldCheck className="h-3.5 w-3.5" />
                                              Replied
                                            </Badge>
                                          )}

                                          <Badge>
                                            {toPercent(result.score, result.total)}%
                                          </Badge>
                                        </div>
                                      </div>
                                    </AccordionTrigger>

                                    <AccordionContent className="pt-2 pb-4 space-y-4">
                                      {result.answeredQuestions.map((item, qIndex) => {
                                        const originalQuestion = findOriginalQuestion(
                                          quiz.id,
                                          item.question,
                                        );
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
                                            <div className="flex items-start justify-between gap-2">
                                              <p className="font-semibold whitespace-pre-wrap break-words">
                                                {qIndex + 1}. {item.question}
                                              </p>
                                              {item.isCorrect ? (
                                                <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                                              ) : (
                                                <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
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

                                      {(result.appeals ?? []).length > 0 ? (
                                        <>
                                          <Separator />
                                          <div className="space-y-4">
                                            {(result.appeals ?? [])
                                              .slice()
                                              .sort((a, b) => b.createdAt - a.createdAt)
                                              .map((appeal) => (
                                                <AppealReplyCard
                                                  key={appeal.id}
                                                  quizId={quiz.id}
                                                  quizTitle={quiz.title}
                                                  result={result}
                                                  appeal={appeal}
                                                  studentId={id}
                                                  adminId={user?.uid ?? "admin"}
                                                  adminName={profile?.name ?? user?.displayName ?? "Admin"}
                                                  onReplySaved={handleReplySaved}
                                                />
                                              ))}
                                          </div>
                                        </>
                                      ) : null}
                                    </AccordionContent>
                                  </AccordionItem>
                                );
                              })}
                          </Accordion>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              <BarChart className="h-12 w-12 mx-auto mb-4" />
              <p>This student has not attempted any quizzes yet.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}