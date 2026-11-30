// Al-Salam system\src\components\dashboard\batch-grades-dashboard.tsx
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  query as fsQuery,
  where,
} from "firebase/firestore";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  RefreshCcw,
  Users,
  BarChart3,
  AlertTriangle,
} from "lucide-react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";

import type { QuizResult } from "@/lib/types";

/**
 * BatchGradesDashboard
 * ------------------------------------------------------------
 * Admin-only dashboard block to sit ABOVE the quizzes list.
 * Detects the most recently active quiz in the last N hours
 * for a selected class (batch), shows who took it + who missed it,
 * and renders a clean, copy-friendly table with scores.
 */
export function BatchGradesDashboard() {
  const { toast } = useToast();

  // ---------- Types / State ----------
  type ClassItem = { id: string; name: string };

  type Row = {
    uid: string;
    name: string;
    email: string;
    attempts: number; // kept in data, not shown
    lastAttemptAt?: number;
    scorePercent?: number; // latest attempt
    status: "Taken" | "Not Attempted";
  };

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState<string>("");

  const [hours, setHours] = useState<number>(6);

  const [quizId, setQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [roster, setRoster] = useState<Row[]>([]);

  // "latest" = most recent quiz in the last N hours; "history" = every exam of the batch
  const [tab, setTab] = useState<"latest" | "history">("latest");

  type HistoryStudent = {
    uid: string;
    name: string;
    email: string;
    percent?: number; // latest official attempt
    attempts: number;
  };
  type HistoryRow = {
    students: HistoryStudent[]; // whole batch: takers (by score) then missing
    quizId: string;
    title: string;
    deleted: boolean;
    date: number; // first official attempt by anyone in the batch
    taken: number;
    avg: number | null; // average of each student's latest attempt
    high: number | null;
    low: number | null;
  };
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([]);
  const [historyStudents, setHistoryStudents] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyLoadedFor, setHistoryLoadedFor] = useState<string | null>(null);
  const historyReq = useRef(0);
  const [expandedQuiz, setExpandedQuiz] = useState<string | null>(null);

  const cutoffMs = useMemo(() => Date.now() - hours * 3600 * 1000, [hours]);

  // ---------- Data helpers ----------
  const fetchClasses = async () => {
    const snap = await getDocs(collection(db, "classes"));
    const list: ClassItem[] = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }))
      .sort((a, b) =>
        String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, {
          sensitivity: "base",
        })
      );

    setClasses(list);
    if (!classId && list.length) setClassId(list[0].id);
  };

  const fetchRoster = async (cid: string) => {
    const q = fsQuery(collection(db, "users"), where("classId", "==", cid));
    const snap = await getDocs(q);
    const students: Row[] = snap.docs.map((d) => {
      const data = d.data() as any;
      return {
        uid: d.id,
        name: data.name ?? "",
        email: data.email ?? "",
        attempts: 0,
        status: "Not Attempted",
      } as Row;
    });
    setRoster(students);
    return students;
  };

  const readLatestFromResults = (
    results?: QuizResult[]
  ): { when?: number; percent?: number } => {
    if (!Array.isArray(results) || results.length === 0) return {};
    const sorted = [...results].sort(
      (a: any, b: any) => (b?.date ?? 0) - (a?.date ?? 0)
    );
    const latest = sorted[0] as any;
    const when = typeof latest?.date === "number" ? latest.date : undefined;
    const percent =
      typeof latest?.score === "number" &&
      typeof latest?.total === "number" &&
      latest.total > 0
        ? Math.round((latest.score / latest.total) * 100)
        : undefined;
    return { when, percent };
  };

  const detectMostRecentQuizInWindow = async (students: Row[]) => {
    type Seen = { latestWhen: number; quizId: string };
    const seenByQuiz = new Map<string, number>();

    await Promise.all(
      students.map(async (s) => {
        const subSnap = await getDocs(collection(db, `users/${s.uid}/quizzes`));
        subSnap.forEach((qd) => {
          const data = qd.data() as { results?: QuizResult[] };
          const { when } = readLatestFromResults(data?.results);
          if (when && when >= cutoffMs) {
            const prev = seenByQuiz.get(qd.id) ?? 0;
            if (when > prev) seenByQuiz.set(qd.id, when);
          }
        });
      })
    );

    if (seenByQuiz.size === 0)
      return { id: null as string | null, title: "" };

    let best: Seen = { latestWhen: -1, quizId: "" };
    for (const [id, when] of seenByQuiz) {
      if (when > best.latestWhen) best = { quizId: id, latestWhen: when };
    }

    const qRef = doc(db, "quizzes", best.quizId);
    const qSnap = await getDoc(qRef);
    const title = qSnap.exists()
      ? String((qSnap.data() as any)?.title ?? best.quizId)
      : best.quizId;

    return { id: best.quizId, title };
  };

  const buildRowsForQuiz = async (students: Row[], qid: string) => {
    const rows: Row[] = [];
    let sum = 0;
    let scored = 0;

    await Promise.all(
      students.map(async (s) => {
        const snap = await getDoc(doc(db, `users/${s.uid}/quizzes/${qid}`));
        if (!snap.exists()) {
          rows.push({ ...s, status: "Not Attempted", attempts: 0 });
          return;
        }
        const data = snap.data() as { results?: QuizResult[] };
        const results = Array.isArray(data?.results) ? data.results : [];
        const { when, percent } = readLatestFromResults(results);
        const row: Row = {
          ...s,
          attempts: results.length, // not shown, retained
          lastAttemptAt: when,
          scorePercent: percent,
          status: results.length > 0 ? "Taken" : "Not Attempted",
        };
        rows.push(row);
        if (typeof percent === "number") {
          sum += percent;
          scored += 1;
        }
      })
    );

    rows.sort((a, b) => {
      const sa = a.status === "Taken" ? 0 : 1;
      const sb = b.status === "Taken" ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (b.scorePercent ?? -1) - (a.scorePercent ?? -1);
    });

    const attemptedCount = rows.filter((r) => r.status === "Taken").length;
    const notAttemptedCount = rows.length - attemptedCount;
    const avg = scored ? Math.round(sum / scored) : null;

    return { rows, attemptedCount, notAttemptedCount, avg };
  };

  const load = async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const students = await fetchRoster(classId);
      if (students.length === 0) {
        setQuizId(null);
        setQuizTitle("");
        setRoster([]);
        return;
      }
      const detected = await detectMostRecentQuizInWindow(students);
      setQuizId(detected.id);
      setQuizTitle(detected.title);

      if (!detected.id) {
        setRoster(
          students.map((s) => ({ ...s, attempts: 0, status: "Not Attempted" }))
        );
        return;
      }

      const { rows } = await buildRowsForQuiz(students, detected.id);
      setRoster(rows);
    } catch (e: any) {
      console.error(e);
      toast({
        title: "Failed to load batch grades",
        description: String(e?.message ?? e),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  /** Every exam the batch has taken: one row per quiz. */
  const loadHistory = async () => {
    if (!classId) return;
    const cid = classId;
    const myReq = ++historyReq.current;
    setHistoryLoading(true);

    try {
      const [rosterSnap, quizzesSnap] = await Promise.all([
        getDocs(fsQuery(collection(db, "users"), where("classId", "==", cid))),
        getDocs(collection(db, "quizzes")),
      ]);

      const titles = new Map<string, string>();
      quizzesSnap.forEach((d) =>
        titles.set(d.id, String((d.data() as { title?: string })?.title ?? d.id))
      );

      const batch = rosterSnap.docs.map((sd) => {
        const data = sd.data() as { name?: string; email?: string };
        return { uid: sd.id, name: data.name ?? "", email: data.email ?? "" };
      });

      const byQuiz = new Map<
        string,
        {
          date: number;
          taken: number;
          percents: number[];
          scores: Map<string, { percent?: number; attempts: number }>;
        }
      >();

      await Promise.all(
        rosterSnap.docs.map(async (sd) => {
          const sub = await getDocs(collection(db, `users/${sd.id}/quizzes`));
          sub.forEach((qd) => {
            const raw = (qd.data() as { results?: QuizResult[] })?.results;
            const results = (Array.isArray(raw) ? raw : []).filter(
              (r) => !r?.isPractice && typeof r?.date === "number"
            );
            if (!results.length) return;

            const firstAt = Math.min(...results.map((r) => r.date));
            const { percent } = readLatestFromResults(results);

            const entry = byQuiz.get(qd.id) ?? {
              date: firstAt,
              taken: 0,
              percents: [] as number[],
              scores: new Map<string, { percent?: number; attempts: number }>(),
            };
            entry.date = Math.min(entry.date, firstAt);
            entry.taken += 1;
            if (typeof percent === "number") entry.percents.push(percent);
            entry.scores.set(sd.id, { percent, attempts: results.length });
            byQuiz.set(qd.id, entry);
          });
        })
      );

      const rows: HistoryRow[] = [...byQuiz.entries()]
        .map(([quizId, e]) => ({
          quizId,
          title: titles.get(quizId) ?? "Deleted quiz",
          deleted: !titles.has(quizId),
          date: e.date,
          taken: e.taken,
          avg: e.percents.length
            ? Math.round(e.percents.reduce((a, b) => a + b, 0) / e.percents.length)
            : null,
          high: e.percents.length ? Math.max(...e.percents) : null,
          low: e.percents.length ? Math.min(...e.percents) : null,
          students: batch
            .map((s) => ({
              ...s,
              percent: e.scores.get(s.uid)?.percent,
              attempts: e.scores.get(s.uid)?.attempts ?? 0,
            }))
            .sort((a, b) => {
              const ta = a.attempts > 0 ? 0 : 1;
              const tb = b.attempts > 0 ? 0 : 1;
              if (ta !== tb) return ta - tb;
              return (b.percent ?? -1) - (a.percent ?? -1);
            }),
        }))
        .sort((a, b) => b.date - a.date);

      if (myReq !== historyReq.current) return;
      setHistoryRows(rows);
      setHistoryStudents(rosterSnap.size);
      setExpandedQuiz(null);
      setHistoryLoadedFor(cid);
    } catch (e: any) {
      if (myReq !== historyReq.current) return;
      console.error(e);
      toast({
        title: "Failed to load batch history",
        description: String(e?.message ?? e),
        variant: "destructive",
      });
    } finally {
      if (myReq === historyReq.current) setHistoryLoading(false);
    }
  };

  const exportHistoryCsv = () => {
    const lines = [
      ["Exam", "Date", "Took", "Students", "Average %", "Highest %", "Lowest %"].join(","),
      ...historyRows.map((r) =>
        [
          safeCsv(r.title),
          format(r.date, "yyyy-MM-dd"),
          r.taken,
          historyStudents,
          r.avg ?? "",
          r.high ?? "",
          r.low ?? "",
        ].join(",")
      ),
    ];
    const blob = new Blob(["﻿" + lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `batch-history-${classId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // ---------- Effects ----------
  useEffect(() => {
    fetchClasses().catch((e) => console.error(e));
  }, []);

  useEffect(() => {
    if (classId && tab === "latest") load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, hours, tab]);

  // Load history only when its tab is open, and only once per class (Refresh reloads).
  useEffect(() => {
    if (tab === "history" && classId && historyLoadedFor !== classId) loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, classId]);

  // ---------- Derived ----------
  const attemptedCount = useMemo(
    () => roster.filter((r) => r.status === "Taken").length,
    [roster]
  );
  const notAttemptedCount = useMemo(
    () => roster.length - attemptedCount,
    [roster, attemptedCount]
  );
  const avgScore = useMemo(() => {
    const s = roster.filter((r) => typeof r.scorePercent === "number");
    if (!s.length) return null as number | null;
    const sum = s.reduce((acc, r) => acc + (r.scorePercent as number), 0);
    return Math.round(sum / s.length);
  }, [roster]);

  // ---------- CSV ----------
  const exportCsv = () => {
    const lines = [
      ["Name", "Email", "Status", "Score %", "Quiz"].join(","),
      ...roster.map((r) =>
        [
          safeCsv(r.name),
          safeCsv(r.email),
          r.status,
          r.scorePercent ?? "",
          safeCsv(quizTitle || ""),
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `batch-${classId}-${quizId ?? "no-quiz"}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const safeCsv = (s?: string) =>
    (s ?? "").includes(",") || (s ?? "").includes("\n")
      ? `"${(s ?? "").replace(/"/g, '""')}"`
      : s ?? "";

  const totalCols = useMemo(() => (quizId ? 6 : 5), [quizId]);

  // New: background color chip (text remains default)
  const scoreBgClass = (val: number) =>
  val >= 80
    ? "bg-green-300 dark:bg-green-700 border border-green-400 dark:border-green-600"
    : val >= 60
    ? "bg-yellow-300 dark:bg-yellow-700 border border-yellow-400 dark:border-yellow-600"
    : "bg-red-300 dark:bg-red-700 border border-red-400 dark:border-red-600";


  // ---------- UI ----------
  return (
    <Card className="border-2 border-[rgba(32,43,96,0.15)]">
      <CardHeader className="pb-2">
        {/* Title + actions */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <CardTitle className="text-2xl flex items-center gap-2">
              <BarChart3 className="h-6 w-6" /> Batch activity
            </CardTitle>
            <Tabs value={tab} onValueChange={(v) => setTab(v as "latest" | "history")}>
              <TabsList>
                <TabsTrigger value="latest">Latest</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={tab === "latest" ? load : loadHistory}
              disabled={tab === "latest" ? loading : historyLoading}
            >
              {(tab === "latest" ? loading : historyLoading) ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCcw className="h-4 w-4" />
              )}
              <span className="ml-2">Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={tab === "latest" ? exportCsv : exportHistoryCsv}
              disabled={tab === "latest" ? !roster.length : !historyRows.length}
            >
              Export CSV
            </Button>
          </div>
        </div>

        {/* Controls row: Class | Hours | Detected quiz */}
        <div
          className={`mt-3 grid grid-cols-1 gap-2 md:gap-3 items-end ${
            tab === "latest"
              ? "md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.6fr)]"
              : "md:grid-cols-[minmax(0,22rem)]"
          }`}
        >
          {/* Class select */}
          <div className="grid gap-1">
            <Label className="text-xs md:text-sm">Select batch (class)</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose class…" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Hours (narrow) */}
          <div className={`grid gap-1 ${tab === "latest" ? "" : "hidden"}`}>
            <Label className="text-xs md:text-sm">Last (hours)</Label>
            <Input
              className="w-20 md:w-24 text-center"
              type="number"
              min={1}
              max={72}
              value={hours}
              onChange={(e) =>
                setHours(Math.max(1, Math.min(72, Number(e.target.value) || 1)))
              }
            />
          </div>

          {/* Detected quiz (compact) */}
          <div className={`grid gap-1 ${tab === "latest" ? "" : "hidden"}`}>
            <Label className="text-xs md:text-sm">Detected quiz</Label>
            {quizId ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="shrink-0">
                  {quizTitle}
                </Badge>
                <Button asChild variant="ghost" size="sm" className="px-2 shrink-0">
                  <Link href={`/dashboard/quizzes/${quizId}/analytics`}>
                    Open analytics
                  </Link>
                </Button>
                <span className="text-xs text-muted-foreground">
                  in the last {hours}h
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <AlertTriangle className="h-4 w-4" />
                No quiz activity detected in the last {hours}h
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      {tab === "history" ? (
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Exam</th>
                  <th className="text-left px-3 py-2 font-semibold">Date</th>
                  <th className="text-left px-3 py-2 font-semibold">Took</th>
                  <th className="text-left px-3 py-2 font-semibold">Average</th>
                  <th className="text-left px-3 py-2 font-semibold hidden md:table-cell">
                    High / Low
                  </th>
                  <th className="text-left px-3 py-2 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {historyLoading ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      <Loader2 className="inline h-5 w-5 animate-spin mr-2" /> Loading…
                    </td>
                  </tr>
                ) : historyRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      This batch has not taken any exams yet.
                    </td>
                  </tr>
                ) : (
                  historyRows.map((r) => (
                    <React.Fragment key={r.quizId}>
                    <tr
                      className="
  group border-t last:border-b border-border
  hover:border-t-2 hover:border-b-2 last:hover:border-b-2
  hover:border-foreground/60 dark:hover:border-foreground/50
  transition-[border-width,border-color] duration-150
"
                    >
                      <td className="px-3 py-2">
                        <span className="group-hover:font-semibold">{r.title}</span>
                        {r.deleted ? (
                          <Badge variant="secondary" className="ml-2">
                            Deleted
                          </Badge>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                        <span className="group-hover:font-semibold">
                          {format(r.date, "d MMM yyyy")}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="group-hover:font-semibold">
                          {r.taken}/{historyStudents}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {typeof r.avg === "number" ? (
                          <span
                            className={`inline-flex items-center justify-center h-7 w-10 md:w-12 rounded-md ${scoreBgClass(
                              r.avg
                            )} group-hover:font-semibold`}
                          >
                            {r.avg}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground group-hover:font-semibold">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 hidden md:table-cell text-muted-foreground">
                        <span className="group-hover:font-semibold">
                          {r.high != null && r.low != null ? `${r.high}% / ${r.low}%` : "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <Button
                          variant={expandedQuiz === r.quizId ? "secondary" : "ghost"}
                          size="sm"
                          className="px-2"
                          onClick={() =>
                            setExpandedQuiz((prev) => (prev === r.quizId ? null : r.quizId))
                          }
                        >
                          {expandedQuiz === r.quizId ? "Hide" : "View"}
                        </Button>
                      </td>
                    </tr>

                    {expandedQuiz === r.quizId ? (
                      <tr className="bg-muted/20">
                        <td colSpan={6} className="p-3">
                          <div className="rounded-md border overflow-x-auto bg-background">
                            <table className="w-full text-sm">
                              <thead className="bg-muted/50">
                                <tr>
                                  <th className="text-left px-3 py-2 font-semibold">Student</th>
                                  <th className="text-left px-3 py-2 font-semibold hidden md:table-cell">
                                    Email
                                  </th>
                                  <th className="text-left px-3 py-2 font-semibold">Status</th>
                                  <th className="text-left px-3 py-2 font-semibold">Score</th>
                                  <th className="text-left px-3 py-2 font-semibold">Attempts</th>
                                </tr>
                              </thead>
                              <tbody>
                                {r.students.map((s) => (
                                  <tr
                                    key={s.uid}
                                    className="
  group border-t last:border-b border-border
  hover:border-t-2 hover:border-b-2 last:hover:border-b-2
  hover:border-foreground/60 dark:hover:border-foreground/50
  transition-[border-width,border-color] duration-150
"
                                  >
                                    <td className="px-3 py-2">
                                      <span className="group-hover:font-semibold">
                                        {s.name || "—"}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 hidden md:table-cell text-muted-foreground">
                                      <span className="block max-w-[360px] truncate group-hover:font-semibold">
                                        {s.email}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2">
                                      <Badge variant={s.attempts > 0 ? "default" : "secondary"}>
                                        {s.attempts > 0 ? "Taken" : "Not Attempted"}
                                      </Badge>
                                    </td>
                                    <td className="px-3 py-2">
                                      {typeof s.percent === "number" ? (
                                        <span
                                          className={`inline-flex items-center justify-center h-7 w-10 md:w-12 rounded-md ${scoreBgClass(
                                            s.percent
                                          )} group-hover:font-semibold`}
                                        >
                                          {s.percent}%
                                        </span>
                                      ) : (
                                        <span className="text-muted-foreground group-hover:font-semibold">
                                          —
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-muted-foreground">
                                      <span className="group-hover:font-semibold">
                                        {s.attempts > 0 ? s.attempts : "—"}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      ) : null}

      <CardContent className={tab === "latest" ? "" : "hidden"}>
        {/* Summary tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SummaryTile
            label="Students"
            value={roster.length}
            icon={<Users className="h-4 w-4" />}
          />
          <SummaryTile label="Attempted" value={attemptedCount} />
          <SummaryTile label="Missing" value={notAttemptedCount} />
          <SummaryTile
            label="Average"
            value={avgScore != null ? `${avgScore}%` : "—"}
          />
        </div>

        <Separator className="my-4" />

        {/* Table */}
        <div className="rounded-md border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-3 py-2 font-semibold">Student</th>
                <th className="text-left px-3 py-2 font-semibold hidden md:table-cell">
                  Email
                </th>
                <th className="text-left px-3 py-2 font-semibold">Quiz</th>
                <th className="text-left px-3 py-2 font-semibold">Status</th>
                <th className="text-left px-3 py-2 font-semibold">Score</th>
                {quizId ? (
                  <th className="text-left px-3 py-2 font-semibold">Details</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={totalCols}
                    className="p-6 text-center text-muted-foreground"
                  >
                    <Loader2 className="inline h-5 w-5 animate-spin mr-2" />{" "}
                    Loading…
                  </td>
                </tr>
              ) : roster.length === 0 ? (
                <tr>
                  <td
                    colSpan={totalCols}
                    className="p-6 text-center text-muted-foreground"
                  >
                    No students in this class.
                  </td>
                </tr>
              ) : (
                roster.map((r) => (
                  <tr
                    key={r.uid}
className="
  group border-t last:border-b border-border
  hover:border-t-2 hover:border-b-2 last:hover:border-b-2
  hover:border-foreground/60 dark:hover:border-foreground/50
  transition-[border-width,border-color] duration-150
"

                  >
                    <td className="px-3 py-2">
                      <span className="group-hover:font-semibold">{r.name}</span>
                    </td>
                    <td className="px-3 py-2 hidden md:table-cell text-muted-foreground">
                      <span className="block max-w-[360px] truncate group-hover:font-semibold">
                        {r.email}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      <span className="group-hover:font-semibold">
                        {quizTitle || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant={r.status === "Taken" ? "default" : "secondary"}
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      {typeof r.scorePercent === "number" ? (
                        <span
                          className={`inline-flex items-center justify-center h-7 w-10 md:w-12 rounded-md ${scoreBgClass(
                            r.scorePercent
                          )} group-hover:font-semibold`}
                        >
                          {r.scorePercent}%
                        </span>
                      ) : (
                        <span className="text-muted-foreground group-hover:font-semibold">
                          —
                        </span>
                      )}
                    </td>
                    {quizId ? (
                      <td className="px-3 py-2">
                        {r.status === "Taken" ? (
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="px-2"
                          >
                            <Link href={`/dashboard/students/${r.uid}`}>View</Link>
                          </Button>
                        ) : (
                          <span className="text-muted-foreground group-hover:font-semibold">
                            —
                          </span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------- Small helper -------------------- */
function SummaryTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border bg-card/60 p-3 text-center">
      <div className="text-xs text-muted-foreground flex items-center justify-center gap-2">
        {icon ?? null}
        <span className="leading-none">{label}</span>
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
