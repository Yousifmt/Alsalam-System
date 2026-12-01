"use client";

/**
 * BatchLabsDashboard — admin block above the labs list. Same layout as the quizzes block:
 *  - Latest: the lab the batch worked on most recently (inside the last N hours) is found
 *    automatically; every student of the batch is listed with their status and score.
 *    It is live: a result shows up the moment a student works on or finishes a lab.
 *  - History: every lab the batch has worked on, with average / high / low and a
 *    per-student list on "View".
 *  - Overview: every student against every lab, in one table.
 * One student's PDF report, or every report as a ZIP.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getDocs, onSnapshot, query as fsQuery, where } from "firebase/firestore";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, Download, FileArchive, FlaskConical, History, Loader2, RefreshCcw, Users } from "lucide-react";

import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { LABS } from "@/lib/labs";
import { batchReportsZip, batchZipName, downloadBlob, fmtDateTime, labRows, reportFileName, reportPdf, type LabRow, type ReportInput } from "@/lib/labs/lab-report";
import type { LabProgress } from "@/lib/labs/types";
import type { LabHistory } from "@/services/lab-service";

type ClassItem = { id: string; name: string };
type StudentRow = ReportInput & { rows: LabRow[]; completed: number; avg: number | null; last: number };
type Tab = "latest" | "history" | "overview";

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** when this lab was last worked on (an earlier "done before" run is history, not live activity) */
const touchedOf = (r: LabRow) => Math.max(r.lastActivity ?? 0, r.completedAt ?? 0);
/** finished at some point (now, or in an earlier run) */
const finished = (r: LabRow) => r.status === "Completed" || !!r.before;
/** the score that counts: this run when finished, else the best earlier run */
const doneScore = (r: LabRow): number | undefined =>
  r.status === "Completed" ? pct(r.score ?? 0, r.max ?? 0) : r.before ? pct(r.before.best, r.before.max) : undefined;
const shownScore = (r: LabRow): number | undefined => doneScore(r) ?? (r.status === "In progress" && r.max ? pct(r.score ?? 0, r.max) : undefined);

const scoreBg = (v: number) =>
  v >= 80
    ? "bg-green-300 dark:bg-green-700 border border-green-400 dark:border-green-600"
    : v >= 60
    ? "bg-yellow-300 dark:bg-yellow-700 border border-yellow-400 dark:border-yellow-600"
    : "bg-red-300 dark:bg-red-700 border border-red-400 dark:border-red-600";

const csvCell = (s: string | number | undefined) => {
  const v = String(s ?? "");
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};

function Cell({ r }: { r: LabRow }) {
  if (r.status === "Completed")
    return (
      <span title={`Completed ${fmtDateTime(r.completedAt)}`} className="inline-flex items-center gap-1 rounded-md border border-emerald-400 bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" /> {pct(r.score ?? 0, r.max ?? 0)}%
      </span>
    );
  if (r.status === "In progress")
    return (
      <span title={`Last activity ${fmtDateTime(r.lastActivity)}`} className="inline-flex flex-col items-start">
        <span className="rounded-md border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
          {r.partsDone}/{r.parts} parts
        </span>
        {r.before && (
          <span className="mt-0.5 flex items-center gap-0.5 text-[10px] text-emerald-700 dark:text-emerald-400">
            <History className="h-3 w-3" /> done before
          </span>
        )}
      </span>
    );
  if (r.before)
    return (
      <span title={`Completed before ${fmtDateTime(r.before.last)}`} className="inline-flex items-center gap-1 rounded-md border border-emerald-400/60 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-400">
        <History className="h-3.5 w-3.5" /> done before
      </span>
    );
  return <span className="text-muted-foreground">—</span>;
}

function StatusBadge({ r }: { r: LabRow }) {
  if (r.status === "Completed") return <Badge>Completed</Badge>;
  if (r.status === "In progress")
    return (
      <span
        title={`Last activity ${fmtDateTime(r.lastActivity)}`}
        className="rounded-md border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
      >
        In progress · {r.partsDone}/{r.parts}
      </span>
    );
  if (r.before)
    return (
      <span title={`Completed before ${fmtDateTime(r.before.last)}`} className="inline-flex items-center gap-1 rounded-md border border-emerald-400/60 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <History className="h-3 w-3" /> Done before
      </span>
    );
  return <Badge variant="secondary">Not started</Badge>;
}

function ScoreChip({ v }: { v?: number }) {
  return typeof v === "number" ? (
    <span className={`inline-flex h-7 w-10 items-center justify-center rounded-md md:w-12 ${scoreBg(v)}`}>{v}%</span>
  ) : (
    <span className="text-muted-foreground">—</span>
  );
}

export function BatchLabsDashboard() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState("");
  const [hours, setHours] = useState(6);
  const [tab, setTab] = useState<Tab>("latest");
  /**
   * Live data: the batch's students are read once, then every student's lab progress and
   * finished-lab history are WATCHED, so changes show up at once (no refresh needed).
   */
  type Person = { uid: string; name: string; email: string };
  const [people, setPeople] = useState<Person[]>([]);
  const [progressBy, setProgressBy] = useState<Record<string, Record<string, LabProgress>>>({});
  const [historyBy, setHistoryBy] = useState<Record<string, Record<string, LabHistory>>>({});
  const [ready, setReady] = useState(0); // first answers received (two watches per student)
  const [rosterLoading, setRosterLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const loading = (rosterLoading || ready < people.length * 2) && !slow;
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);

  const batchName = classes.find((c) => c.id === classId)?.name ?? "";
  const cutoff = now - hours * 3600 * 1000;

  useEffect(() => {
    getDocs(collection(db, "classes"))
      .then((snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, name: String((d.data() as { name?: string }).name ?? d.id) }))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
        setClasses(list);
        if (list.length) setClassId((prev) => prev || list[0].id);
      })
      .catch((e) => console.error(e));
  }, []);

  /** Reads the batch's students again (the watching restarts for the new list). */
  const load = async () => {
    if (!classId) return;
    setRosterLoading(true);
    setSlow(false);
    try {
      const roster = await getDocs(fsQuery(collection(db, "users"), where("classId", "==", classId)));
      setPeople(
        roster.docs
          .filter((d) => (d.data() as { role?: string }).role !== "admin")
          .map((d) => {
            const data = d.data() as { name?: string; email?: string };
            return { uid: d.id, name: data.name ?? "", email: data.email ?? "" };
          }),
      );
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Failed to load lab activity", description: String((e as Error)?.message ?? e) });
    } finally {
      setRosterLoading(false);
    }
  };

  useEffect(() => {
    if (classId && classes.length) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, classes.length]);

  // moves the "last N hours" window forward as time passes (no reads)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // watch every student's lab progress and finished-lab history
  useEffect(() => {
    setProgressBy({});
    setHistoryBy({});
    setReady(0);
    setExpanded(null);
    if (people.length === 0) return;
    const unsubs: (() => void)[] = [];
    for (const p of people) {
      const watch = <T,>(path: string, put: (uid: string, m: Record<string, T>) => void) => {
        let first = true;
        unsubs.push(
          onSnapshot(
            collection(db, path),
            (snap) => {
              const m: Record<string, T> = {};
              snap.forEach((d) => (m[d.id] = d.data() as T));
              put(p.uid, m);
              if (first) {
                first = false;
                setReady((n) => n + 1);
              } else {
                setLastEventAt(Date.now());
              }
            },
            (err) => {
              console.error(err);
              if (first) {
                first = false;
                setReady((n) => n + 1);
              }
            },
          ),
        );
      };
      watch<LabProgress>(`users/${p.uid}/labs`, (uid, m) => setProgressBy((prev) => ({ ...prev, [uid]: m })));
      watch<LabHistory>(`users/${p.uid}/labHistory`, (uid, m) => setHistoryBy((prev) => ({ ...prev, [uid]: m })));
    }
    return () => unsubs.forEach((u) => u());
  }, [people]);

  // if a watch never answers, stop showing the spinner after a while
  useEffect(() => {
    if (!(rosterLoading || ready < people.length * 2)) return;
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, [rosterLoading, ready, people.length]);

  const students = useMemo<StudentRow[]>(() => {
    const rows = people.map((p) => {
      const input: ReportInput = {
        student: { uid: p.uid, name: p.name, email: p.email, batch: batchName },
        progress: progressBy[p.uid] ?? {},
        history: historyBy[p.uid] ?? {},
      };
      const r = labRows(input);
      const done = r.filter((x) => x.status === "Completed");
      return {
        ...input,
        rows: r,
        completed: r.filter(finished).length,
        avg: done.length ? Math.round(done.reduce((a, x) => a + pct(x.score ?? 0, x.max ?? 0), 0) / done.length) : null,
        last: Math.max(0, ...r.map((x) => x.lastActivity ?? 0), ...r.map((x) => x.before?.last ?? 0)),
      } as StudentRow;
    });
    rows.sort((a, b) => b.completed - a.completed || b.last - a.last || a.student.name.localeCompare(b.student.name));
    return rows;
  }, [people, progressBy, historyBy, batchName]);

  /** the lab somebody in this batch worked on most recently inside the last N hours */
  const detected = useMemo(() => {
    let best: { i: number; last: number; people: number } | null = null;
    LABS.forEach((_, i) => {
      const touched = students.map((s) => touchedOf(s.rows[i])).filter((t) => t >= cutoff);
      if (!touched.length) return;
      const last = Math.max(...touched);
      if (!best || last > best.last) best = { i, last, people: touched.length };
    });
    return best as { i: number; last: number; people: number } | null;
  }, [students, cutoff]);

  /* ---------- latest ---------- */
  const latest = useMemo(() => {
    if (!detected) return [];
    return students
      .map((s) => ({ s, r: s.rows[detected.i] }))
      .sort(
        (a, b) =>
          Number(finished(b.r)) - Number(finished(a.r)) ||
          (doneScore(b.r) ?? -1) - (doneScore(a.r) ?? -1) ||
          touchedOf(b.r) - touchedOf(a.r) ||
          a.s.student.name.localeCompare(b.s.student.name),
      );
  }, [students, detected]);
  const latestCompleted = latest.filter((x) => x.r.status === "Completed").length;
  const latestWorking = latest.filter((x) => x.r.status === "In progress").length;
  const latestAvgs = latest.filter((x) => x.r.status === "Completed").map((x) => pct(x.r.score ?? 0, x.r.max ?? 0));
  const latestAvg = latestAvgs.length ? Math.round(latestAvgs.reduce((a, b) => a + b, 0) / latestAvgs.length) : null;

  /* ---------- history: every lab the batch has worked on ---------- */
  const history = useMemo(() => {
    return LABS.map((lab, i) => {
      const list = students.map((s) => ({ s, r: s.rows[i] }));
      const done = list.filter((x) => finished(x.r));
      const scores = done.map((x) => doneScore(x.r)).filter((v): v is number => v !== undefined);
      return {
        lab,
        i,
        list: list.sort((a, b) => Number(finished(b.r)) - Number(finished(a.r)) || (doneScore(b.r) ?? -1) - (doneScore(a.r) ?? -1) || a.s.student.name.localeCompare(b.s.student.name)),
        done: done.length,
        working: list.filter((x) => x.r.status === "In progress").length,
        date: Math.max(0, ...list.map((x) => Math.max(touchedOf(x.r), x.r.before?.last ?? 0))),
        avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        high: scores.length ? Math.max(...scores) : null,
        low: scores.length ? Math.min(...scores) : null,
      };
    })
      .filter((h) => h.done > 0 || h.working > 0)
      .sort((a, b) => b.date - a.date);
  }, [students]);

  /* ---------- overview ---------- */
  const perLab = useMemo(() => LABS.map((_, i) => students.filter((s) => finished(s.rows[i])).length), [students]);

  const downloadOne = async (s: StudentRow) => {
    setBusyUid(s.student.uid);
    try {
      downloadBlob(await reportPdf(s), reportFileName(s.student));
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the report", description: String((e as Error)?.message ?? e) });
    } finally {
      setBusyUid(null);
    }
  };

  const downloadAll = async () => {
    if (!students.length) return;
    setZipProgress({ done: 0, total: students.length });
    try {
      const zip = await batchReportsZip(students, (done, total) => setZipProgress({ done, total }));
      downloadBlob(zip, batchZipName(batchName || classId));
      toast({ title: "Reports downloaded", description: `${students.length} reports for ${batchName}.` });
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the reports", description: String((e as Error)?.message ?? e) });
    } finally {
      setZipProgress(null);
    }
  };

  const exportCsv = () => {
    const lines =
      tab === "latest"
        ? [
            ["Name", "Email", "Status", "Score %", "Lab"].join(","),
            ...latest.map(({ s, r }) =>
              [s.student.name, s.student.email, r.status === "Not started" && r.before ? "Done before" : r.status, shownScore(r) ?? "", detected ? LABS[detected.i].title : ""].map(csvCell).join(","),
            ),
          ]
        : tab === "history"
        ? [
            ["Lab", "Last activity", "Completed", "Students", "Average %", "High %", "Low %"].join(","),
            ...history.map((h) => [h.lab.title, h.date ? format(h.date, "d MMM yyyy") : "", h.done, students.length, h.avg ?? "", h.high ?? "", h.low ?? ""].map(csvCell).join(",")),
          ]
        : [
            ["Name", "Email", ...LABS.map((_, i) => `Lab ${i + 1}`), "Completed"].join(","),
            ...students.map((s) => [s.student.name, s.student.email, ...s.rows.map((r) => (finished(r) ? `${doneScore(r) ?? ""}%` : r.status === "In progress" ? `${r.partsDone}/${r.parts}` : "")), s.completed].map(csvCell).join(",")),
          ];
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `labs-${tab}-${batchName || classId}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const busy = loading || !!zipProgress;
  const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const rowCls = "group border-t last:border-b border-border transition-colors hover:bg-muted/30";

  const ReportButton = ({ s }: { s: StudentRow }) => (
    <Button variant="outline" size="sm" className="px-2" onClick={() => downloadOne(s)} disabled={busyUid === s.student.uid || !!zipProgress} title="Download the PDF report">
      {busyUid === s.student.uid ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      <span className="ml-1.5 hidden lg:inline">PDF</span>
    </Button>
  );

  return (
    <Card className="border-2 border-[rgba(32,43,96,0.15)]">
      <CardHeader className="pb-2">
        {/* Title + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="flex items-center gap-2 text-2xl">
              <FlaskConical className="h-6 w-6" /> Batch lab activity
            </CardTitle>
            <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
              <TabsList>
                <TabsTrigger value="latest">Latest</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
                <TabsTrigger value="overview">Overview</TabsTrigger>
              </TabsList>
            </Tabs>
            {tab === "latest" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Live{lastEventAt ? ` · ${time(lastEventAt)}` : ""}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={busy} title="Read the batch's students again">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
              <span className="ml-2">Refresh</span>
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!students.length}>
              Export CSV
            </Button>
            <Button size="sm" onClick={downloadAll} disabled={busy || !students.length}>
              {zipProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
              <span className="ml-2">{zipProgress ? `Preparing ${zipProgress.done}/${zipProgress.total}…` : "Download all reports (ZIP)"}</span>
            </Button>
          </div>
        </div>

        {/* Controls: Class | Hours | Detected lab */}
        <div className={`mt-3 grid grid-cols-1 items-end gap-2 md:gap-3 ${tab === "latest" ? "md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.6fr)]" : "md:grid-cols-[minmax(0,22rem)]"}`}>
          <div className="grid gap-1">
            <Label className="text-xs md:text-sm">Select batch (class)</Label>
            <Select value={classId} onValueChange={setClassId} disabled={busy}>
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

          <div className={`grid gap-1 ${tab === "latest" ? "" : "hidden"}`}>
            <Label className="text-xs md:text-sm">Last (hours)</Label>
            <Input
              className="w-20 text-center md:w-24"
              type="number"
              min={1}
              max={72}
              value={hours}
              onChange={(e) => setHours(Math.max(1, Math.min(72, Number(e.target.value) || 1)))}
            />
          </div>

          <div className={`grid gap-1 ${tab === "latest" ? "" : "hidden"}`}>
            <Label className="text-xs md:text-sm">Detected lab</Label>
            {detected ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="shrink-0">
                  Lab {detected.i + 1} — {LABS[detected.i].title}
                </Badge>
                <Button asChild variant="ghost" size="sm" className="shrink-0 px-2">
                  <Link href={`/lab/${LABS[detected.i].id}`}>Preview</Link>
                </Button>
                <span className="text-xs text-muted-foreground">
                  {detected.people} student{detected.people === 1 ? "" : "s"} in the last {hours}h
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4" />
                No lab activity detected in the last {hours}h
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      {/* ---------------- History ---------------- */}
      {tab === "history" && (
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Lab</th>
                  <th className="px-3 py-2 text-left font-semibold">Last activity</th>
                  <th className="px-3 py-2 text-left font-semibold">Completed</th>
                  <th className="px-3 py-2 text-left font-semibold">Average</th>
                  <th className="hidden px-3 py-2 text-left font-semibold md:table-cell">High / Low</th>
                  <th className="px-3 py-2 text-left font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      <Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> Loading…
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      This batch has not worked on any lab yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <React.Fragment key={h.lab.id}>
                      <tr className={rowCls}>
                        <td className="px-3 py-2 font-medium">
                          Lab {h.i + 1} — {h.lab.title}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{h.date ? format(h.date, "d MMM yyyy") : "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {h.done}/{students.length}
                          {h.working > 0 && <span className="ml-1.5 text-xs text-amber-600">+{h.working} working</span>}
                        </td>
                        <td className="px-3 py-2">
                          <ScoreChip v={h.avg ?? undefined} />
                        </td>
                        <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">{h.high != null && h.low != null ? `${h.high}% / ${h.low}%` : "—"}</td>
                        <td className="px-3 py-2">
                          <Button variant={expanded === h.lab.id ? "secondary" : "ghost"} size="sm" className="px-2" onClick={() => setExpanded((p) => (p === h.lab.id ? null : h.lab.id))}>
                            {expanded === h.lab.id ? "Hide" : "View"}
                          </Button>
                        </td>
                      </tr>
                      {expanded === h.lab.id && (
                        <tr className="bg-muted/20">
                          <td colSpan={6} className="p-3">
                            <div className="overflow-x-auto rounded-md border bg-background">
                              <table className="w-full text-sm">
                                <thead className="bg-muted/50">
                                  <tr>
                                    <th className="px-3 py-2 text-left font-semibold">Student</th>
                                    <th className="hidden px-3 py-2 text-left font-semibold md:table-cell">Email</th>
                                    <th className="px-3 py-2 text-left font-semibold">Status</th>
                                    <th className="px-3 py-2 text-left font-semibold">Score</th>
                                    <th className="px-3 py-2 text-left font-semibold">Report</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {h.list.map(({ s, r }) => (
                                    <tr key={s.student.uid} className={rowCls}>
                                      <td className="px-3 py-2" dir="auto">
                                        {s.student.name || "—"}
                                      </td>
                                      <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">
                                        <span className="block max-w-[360px] truncate">{s.student.email}</span>
                                      </td>
                                      <td className="px-3 py-2">
                                        <StatusBadge r={r} />
                                      </td>
                                      <td className="px-3 py-2">
                                        <ScoreChip v={shownScore(r)} />
                                      </td>
                                      <td className="px-3 py-2">
                                        <ReportButton s={s} />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      )}

      {/* ---------------- Overview ---------------- */}
      {tab === "overview" && (
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Student</th>
                  {LABS.map((lab, i) => (
                    <th key={lab.id} className="px-3 py-2 text-left font-semibold" title={lab.title}>
                      Lab {i + 1}
                      <div className="text-[10px] font-normal text-muted-foreground">
                        {perLab[i]}/{students.length} done
                      </div>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-left font-semibold">Completed</th>
                  <th className="px-3 py-2 text-left font-semibold">Last activity</th>
                  <th className="px-3 py-2 text-left font-semibold">Report</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={LABS.length + 4} className="p-6 text-center text-muted-foreground">
                      <Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> Loading…
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={LABS.length + 4} className="p-6 text-center text-muted-foreground">
                      No students in this class.
                    </td>
                  </tr>
                ) : (
                  students.map((s) => (
                    <tr key={s.student.uid} className={rowCls}>
                      <td className="px-3 py-2">
                        <div className="font-medium" dir="auto">
                          {s.student.name || "—"}
                        </div>
                        <div className="max-w-[240px] truncate text-xs text-muted-foreground">{s.student.email}</div>
                      </td>
                      {s.rows.map((r) => (
                        <td key={r.id} className="px-3 py-2">
                          <Cell r={r} />
                        </td>
                      ))}
                      <td className="px-3 py-2 font-semibold">
                        {s.completed}/{LABS.length}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{s.last ? fmtDateTime(s.last) : "—"}</td>
                      <td className="px-3 py-2">
                        <ReportButton s={s} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      )}

      {/* ---------------- Latest ---------------- */}
      {tab === "latest" && (
        <CardContent>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile label="Students" value={students.length} icon={<Users className="h-4 w-4" />} />
            <Tile label="Completed" value={detected ? latestCompleted : "—"} />
            <Tile label="In progress" value={detected ? latestWorking : "—"} />
            <Tile label="Not started" value={detected ? latest.length - latestCompleted - latestWorking : "—"} />
            <Tile label="Average" value={latestAvg != null ? `${latestAvg}%` : "—"} />
          </div>

          <Separator className="my-4" />

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Student</th>
                  <th className="hidden px-3 py-2 text-left font-semibold md:table-cell">Email</th>
                  <th className="px-3 py-2 text-left font-semibold">Status</th>
                  <th className="px-3 py-2 text-left font-semibold">Score</th>
                  <th className="px-3 py-2 text-left font-semibold">Last activity</th>
                  <th className="px-3 py-2 text-left font-semibold">Report</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      <Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> Loading…
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      No students in this class.
                    </td>
                  </tr>
                ) : !detected ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      Nobody in this batch worked on a lab in the last {hours}h. Open the History tab to see earlier ones.
                    </td>
                  </tr>
                ) : (
                  latest.map(({ s, r }) => (
                    <tr key={s.student.uid} className={rowCls}>
                      <td className="px-3 py-2" dir="auto">
                        {s.student.name || "—"}
                      </td>
                      <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">
                        <span className="block max-w-[360px] truncate">{s.student.email}</span>
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge r={r} />
                      </td>
                      <td className="px-3 py-2">
                        <ScoreChip v={shownScore(r)} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{touchedOf(r) ? fmtDateTime(touchedOf(r)) : "—"}</td>
                      <td className="px-3 py-2">
                        <ReportButton s={s} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function Tile({ label, value, icon }: { label: string; value: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="rounded-md border bg-card/60 p-3 text-center">
      <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
        {icon ?? null}
        <span className="leading-none">{label}</span>
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
