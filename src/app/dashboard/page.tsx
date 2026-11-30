"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";

import { Button } from "@/components/ui/button";
import { ArrowRight, Award, BarChart2, CalendarDays, FileText, Loader2, PlusCircle, Sparkles, TrendingUp, Users, Zap } from "lucide-react";
import { IconTile, SectionTitle } from "@/components/dashboard/page-header";

import { StudentStats } from "@/components/dashboard/student-stats";
import { StudentList } from "@/components/dashboard/student-list";
import { getQuizzesForUser } from "@/services/quiz-service";

type LatestAttempt = {
  date: number;
  score: number;
  total: number;
  quizTitle: string;
  quizId: string;
};

const adminActions = [
  {
    title: "Create New Quiz",
    description: "Build a quiz from scratch with various question types.",
    href: "/dashboard/quizzes/new",
    icon: PlusCircle,
    cta: "Create Quiz",
  },
  {
    title: "AI Quiz Generator",
    description: "Automatically generate a quiz from a PDF document.",
    href: "/dashboard/ai-quiz-generator",
    icon: Sparkles,
    cta: "Generate with AI",
  },
  {
    title: "Upload a File",
    description: "Share documents with students and manage access.",
    href: "/dashboard/files",
    icon: FileText,
    cta: "Upload File",
  },
];

export default function DashboardPage() {
  const { role, user, loading: authLoading, profile } = useAuth();

  // Student KPIs
  const [latestAttempt, setLatestAttempt] = useState<LatestAttempt | null>(null);
  const [avgScore, setAvgScore] = useState<number | null>(null);
  const [attemptsCount, setAttemptsCount] = useState<number>(0);

  const [loadingBlock, setLoadingBlock] = useState(true);

  // Greeting from DB name -> displayName -> email local-part
  const fallbackName =
    user?.displayName?.trim() || (user?.email ? user.email.split("@")[0] : "") || "User";
  const displayName = (profile?.name && String(profile.name)) || fallbackName;

  const welcomeMessage = role === "admin" ? "Welcome, Administrator!" : `Welcome, ${displayName}!`;

  useEffect(() => {
    if (authLoading) return;

    const loadStudentKpis = async () => {
      setLoadingBlock(true);
      try {
        if (!user) {
          setLatestAttempt(null);
          setAvgScore(null);
          setAttemptsCount(0);
          return;
        }

        // Fetch this student's quizzes + results
        const quizzes = await getQuizzesForUser(user.uid);

        // Collect all OFFICIAL (non-practice) attempts
        type R = { score: number; total: number; date: number; quizTitle: string; quizId: string };
        const official: R[] = [];

        for (const q of quizzes) {
          const officialResults = (q.results || []).filter((r) => !r.isPractice);
          for (const r of officialResults) {
            official.push({
              score: r.score,
              total: r.total,
              date: r.date,
              quizTitle: q.title,
              quizId: q.id,
            });
          }
        }

        // Latest attempt
        let mostRecent: LatestAttempt | null = null;
        for (const r of official) {
          if (!mostRecent || r.date > mostRecent.date) {
            mostRecent = {
              date: r.date,
              score: r.score,
              total: r.total,
              quizTitle: r.quizTitle,
              quizId: r.quizId,
            };
          }
        }
        setLatestAttempt(mostRecent);

        // Average score across all official attempts
        setAttemptsCount(official.length);
        if (official.length > 0) {
          const avg =
            (official.reduce((acc, r) => acc + r.score / r.total, 0) / official.length) * 100;
          setAvgScore(avg);
        } else {
          setAvgScore(null);
        }
      } catch (e) {
        console.error("Failed to load student KPIs:", e);
        setLatestAttempt(null);
        setAvgScore(null);
        setAttemptsCount(0);
      } finally {
        setLoadingBlock(false);
      }
    };

    if (role === "student") {
      loadStudentKpis();
    } else {
      setLoadingBlock(false);
    }
  }, [authLoading, role, user]);

  if (authLoading || loadingBlock) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  const latestPct = latestAttempt ? Math.round((latestAttempt.score / latestAttempt.total) * 100) : null;
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-10">
      {/* ---------- Welcome hero ---------- */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[hsl(230_55%_16%)] via-[hsl(230_50%_25%)] to-[hsl(232_45%_34%)] p-6 text-white shadow-xl shadow-[hsl(230_50%_25%/0.25)] md:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
          <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-[hsl(220_80%_60%/0.18)] blur-3xl" />
          <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
        </div>

        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              <CalendarDays className="h-3.5 w-3.5" /> {today}
            </p>
            <h1 className="mt-2 font-headline text-3xl font-bold tracking-tight md:text-4xl">{welcomeMessage}</h1>
            <p className="mt-2 text-white/70">
              {role === "admin"
                ? "Manage your students, quizzes and course material from one place."
                : "Here's a quick overview of your learning hub. Keep going: every quiz gets you closer."}
            </p>
            {role === "student" && (
              <div className="mt-5 flex flex-wrap gap-2">
                <Button asChild className="rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/30 hover:bg-accent/90">
                  <Link href="/dashboard/quizzes">
                    Go to quizzes <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="rounded-full border-white/25 bg-white/5 text-white hover:bg-white/15 hover:text-white">
                  <Link href="/dashboard/activities">Activities</Link>
                </Button>
              </div>
            )}
          </div>

          {role === "student" && user && (
            <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-auto lg:min-w-[30rem]">
              <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                  <Award className="h-4 w-4 text-accent" /> Latest attempt
                </div>
                {latestAttempt ? (
                  <>
                    <div className="mt-2 text-4xl font-bold tabular-nums">{latestPct}%</div>
                    <div className="mt-1 truncate text-sm font-medium text-white/85">{latestAttempt.quizTitle}</div>
                    <div className="text-xs text-white/50">{new Date(latestAttempt.date).toLocaleString()}</div>
                  </>
                ) : (
                  <div className="mt-3 text-sm text-white/60">No official quiz attempts recorded yet.</div>
                )}
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60">
                  <BarChart2 className="h-4 w-4 text-accent" /> Average score
                </div>
                {avgScore !== null ? (
                  <>
                    <div className="mt-2 text-4xl font-bold tabular-nums">{Math.round(avgScore)}%</div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent to-amber-300"
                        style={{ width: `${Math.min(100, Math.round(avgScore))}%` }}
                      />
                    </div>
                    <div className="mt-1.5 text-xs text-white/50">
                      Based on {attemptsCount} attempt{attemptsCount === 1 ? "" : "s"}
                    </div>
                  </>
                ) : (
                  <div className="mt-3 text-sm text-white/60">No attempts yet to compute an average.</div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---------- Student view ---------- */}
      {role === "student" && user && (
        <section>
          <SectionTitle icon={TrendingUp} title="Your Progress" />
          <StudentStats userId={user.uid} />
        </section>
      )}

      {/* ---------- Admin view ---------- */}
      {role === "admin" && (
        <>
          <section>
            <SectionTitle icon={Zap} title="Quick Actions" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {adminActions.map((action) => (
                <Link
                  key={action.title}
                  href={action.href}
                  className="group relative flex items-start gap-4 overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.08)]"
                >
                  <span
                    aria-hidden
                    className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-accent/0 via-accent to-accent/0 opacity-0 transition-opacity group-hover:opacity-100"
                  />
                  <IconTile icon={action.icon} className="h-11 w-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{action.title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{action.description}</span>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                      {action.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle icon={Users} title="Student Overview" />
            <StudentList />
          </section>
        </>
      )}
    </div>
  );
}
