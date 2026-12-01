"use client";

/**
 * BatchActivitiesDashboard — admin block above the activities list. Same layout as the quizzes block:
 *  - Latest: the activity the batch worked on most recently (inside the last N hours) is found
 *    automatically; every student of the batch is listed with their status and score.
 *    It is live: a paper shows up the moment a student submits (or saves progress).
 *  - History: every activity the batch has worked on, with average / high / low and a
 *    per-student list on "View".
 * A student's marked paper downloads as a PDF; the shown papers as a ZIP.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getDocs, onSnapshot, query as fsQuery, where } from "firebase/firestore";
import { format } from "date-fns";
import { AlertTriangle, ClipboardPen, Download, FileArchive, Loader2, RefreshCcw, Users } from "lucide-react";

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
import { ACTIVITIES, isCurrentActivity, lessonLabel } from "@/lib/activities";
import { downloadBlob } from "@/lib/labs/lab-report";
import { activityPaperPdf, activityPapersZip, paperFileName, papersZipName, type PaperStudent } from "@/components/activities/activity-pdf";
import { fmtDate } from "@/components/activities/activity-paper";
import type { ActivityDefinition, ActivityProgress } from "@/lib/activities/types";
import type { ActivityDraft } from "@/services/activity-service";

type ClassItem = { id: string; name: string };
/** everything one student has done on activities (all of them: switching view needs no new reads) */
type Entry = { student: PaperStudent; results: Record<string, ActivityProgress>; drafts: Record<string, ActivityDraft> };
type Row = { student: PaperStudent; progress: ActivityProgress | null; draft: ActivityDraft | null; last: number };

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const titleOf = (d: ActivityDefinition) => `${lessonLabel(d.lessons)} — ${d.title.replace(/^Individual Activity:\s*/, "")}`;
const scoreOf = (r: Row) => (r.progress ? pct(r.progress.score, r.progress.maxScore) : undefined);

/** this student's state on one activity (answers to an older version of it don't count) */
function stateOf(e: Entry, def: ActivityDefinition): Row {
  const p = e.results[def.id];
  const progress = isCurrentActivity(def, p) ? p : null;
  const d = e.drafts[def.id];
  const draft = !progress && d && d.version === def.version && d.answered > 0 ? d : null;
  return { student: e.student, progress, draft, last: Math.max(progress?.submittedAt ?? 0, draft?.updatedAt ?? 0) };
}

/** submitted first (best score first), then in progress (furthest first), then by name */
const byProgress = (a: Row, b: Row) =>
  Number(!!b.progress) - Number(!!a.progress) ||
  (b.progress?.score ?? 0) - (a.progress?.score ?? 0) ||
  Number(!!b.draft) - Number(!!a.draft) ||
  (b.draft?.answered ?? 0) - (a.draft?.answered ?? 0) ||
  a.student.name.localeCompare(b.student.name);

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

export function BatchActivitiesDashboard() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState("");
  const [hours, setHours] = useState(6);
  const [tab, setTab] = useState<"latest" | "history">("latest");
  /**
   * Live data: the batch's students are read once, then every student's submitted papers and
   * saved progress are WATCHED, so changes show up at once (no refresh needed).
   */
  type Person = { uid: string; name: string; email: string };
  const [people, setPeople] = useState<Person[]>([]);
  const [resultsBy, setResultsBy] = useState<Record<string, Record<string, ActivityProgress>>>({});
  const [draftsBy, setDraftsBy] = useState<Record<string, Record<string, ActivityDraft>>>({});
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
      toast({ variant: "destructive", title: "Failed to load activity results", description: String((e as Error)?.message ?? e) });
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

  // watch every student's submitted papers and saved progress
  useEffect(() => {
    setResultsBy({});
    setDraftsBy({});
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
      watch<ActivityProgress>(`users/${p.uid}/activities`, (uid, m) => setResultsBy((prev) => ({ ...prev, [uid]: m })));
      watch<ActivityDraft>(`users/${p.uid}/activityDrafts`, (uid, m) => setDraftsBy((prev) => ({ ...prev, [uid]: m })));
    }
    return () => unsubs.forEach((u) => u());
  }, [people]);

  // if a watch never answers, stop showing the spinner after a while
  useEffect(() => {
    if (!(rosterLoading || ready < people.length * 2)) return;
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, [rosterLoading, ready, people.length]);

  const entries = useMemo<Entry[]>(
    () =>
      people.map((p) => ({
        student: { uid: p.uid, name: p.name, email: p.email, batch: batchName },
        results: resultsBy[p.uid] ?? {},
        drafts: draftsBy[p.uid] ?? {},
      })),
    [people, resultsBy, draftsBy, batchName],
  );

  /** the activity somebody in this batch touched most recently inside the last N hours */
  const detected = useMemo(() => {
    let best: { def: ActivityDefinition; last: number; people: number } | null = null;
    for (const def of ACTIVITIES) {
      const touched = entries.map((e) => stateOf(e, def)).filter((s) => s.last >= cutoff);
      if (!touched.length) continue;
      const last = Math.max(...touched.map((s) => s.last));
      if (!best || last > best.last) best = { def, last, people: touched.length };
    }
    return best;
  }, [entries, cutoff]);

  /* ---------- latest ---------- */
  const rows = useMemo(() => (detected ? entries.map((e) => stateOf(e, detected.def)).sort(byProgress) : []), [entries, detected]);
  const submitted = useMemo(() => rows.filter((r): r is Row & { progress: ActivityProgress } => !!r.progress), [rows]);
  const inProgress = rows.filter((r) => r.draft).length;
  const avg = submitted.length ? Math.round(submitted.reduce((a, r) => a + pct(r.progress.score, r.progress.maxScore), 0) / submitted.length) : null;

  /* ---------- history: every activity the batch has worked on ---------- */
  const history = useMemo(() => {
    return ACTIVITIES.map((def) => {
      const students = entries.map((e) => stateOf(e, def));
      const done = students.filter((s) => s.progress);
      const scores = done.map((s) => pct(s.progress!.score, s.progress!.maxScore));
      return {
        def,
        students: students.sort(byProgress),
        taken: done.length,
        working: students.filter((s) => s.draft).length,
        date: Math.max(0, ...students.map((s) => s.last)),
        avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        high: scores.length ? Math.max(...scores) : null,
        low: scores.length ? Math.min(...scores) : null,
      };
    })
      .filter((h) => h.taken > 0 || h.working > 0)
      .sort((a, b) => b.date - a.date);
  }, [entries]);

  const downloadOne = async (def: ActivityDefinition, r: Row & { progress: ActivityProgress }) => {
    setBusyUid(r.student.uid);
    try {
      downloadBlob(await activityPaperPdf(def, r), paperFileName(def, r.student));
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the PDF", description: String((e as Error)?.message ?? e) });
    } finally {
      setBusyUid(null);
    }
  };

  const downloadAll = async (def: ActivityDefinition, list: (Row & { progress: ActivityProgress })[]) => {
    if (!list.length) return;
    setZipProgress({ done: 0, total: list.length });
    try {
      const zip = await activityPapersZip(def, list, (done, total) => setZipProgress({ done, total }));
      downloadBlob(zip, papersZipName(def, batchName || classId));
      toast({ title: "Papers downloaded", description: `${list.length} papers for ${batchName}.` });
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the papers", description: String((e as Error)?.message ?? e) });
    } finally {
      setZipProgress(null);
    }
  };

  const exportCsv = () => {
    const lines =
      tab === "latest"
        ? [
            ["Name", "Email", "Status", "Score %", "Activity"].join(","),
            ...rows.map((r) =>
              [r.student.name, r.student.email, r.progress ? "Submitted" : r.draft ? `In progress ${r.draft.answered}/${r.draft.total}` : "Not started", scoreOf(r) ?? "", detected ? titleOf(detected.def) : ""]
                .map(csvCell)
                .join(","),
            ),
          ]
        : [
            ["Activity", "Last activity", "Submitted", "Students", "Average %", "High %", "Low %"].join(","),
            ...history.map((h) => [titleOf(h.def), h.date ? format(h.date, "d MMM yyyy") : "", h.taken, entries.length, h.avg ?? "", h.high ?? "", h.low ?? ""].map(csvCell).join(",")),
          ];
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `activities-${tab}-${batchName || classId}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const busy = loading || !!zipProgress;
  const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const StatusBadge = ({ r }: { r: Row }) =>
    r.progress ? (
      <Badge>Submitted</Badge>
    ) : r.draft ? (
      <span
        title={`Last saved ${fmtDate(r.draft.updatedAt)}`}
        className="rounded-md border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
      >
        In progress · {r.draft.answered}/{r.draft.total}
      </span>
    ) : (
      <Badge variant="secondary">Not started</Badge>
    );

  const ScoreChip = ({ v }: { v?: number }) =>
    typeof v === "number" ? (
      <span className={`inline-flex h-7 w-10 items-center justify-center rounded-md md:w-12 ${scoreBg(v)}`}>{v}%</span>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  const PdfButton = ({ def, r }: { def: ActivityDefinition; r: Row }) => (
    <Button
      variant="outline"
      size="sm"
      className="px-2"
      onClick={() => r.progress && downloadOne(def, { ...r, progress: r.progress })}
      disabled={!r.progress || busyUid === r.student.uid || !!zipProgress}
      title={r.progress ? "Download the marked paper" : "Not submitted yet"}
    >
      {busyUid === r.student.uid ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      <span className="ml-1.5 hidden lg:inline">PDF</span>
    </Button>
  );

  const rowCls = "group border-t last:border-b border-border transition-colors hover:bg-muted/30";

  return (
    <Card className="border-2 border-[rgba(32,43,96,0.15)]">
      <CardHeader className="pb-2">
        {/* Title + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="flex items-center gap-2 text-2xl">
              <ClipboardPen className="h-6 w-6" /> Batch activity results
            </CardTitle>
            <Tabs value={tab} onValueChange={(v) => setTab(v as "latest" | "history")}>
              <TabsList>
                <TabsTrigger value="latest">Latest</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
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
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={tab === "latest" ? !rows.length : !history.length}>
              Export CSV
            </Button>
            {tab === "latest" && detected && (
              <Button size="sm" onClick={() => downloadAll(detected.def, submitted)} disabled={busy || !submitted.length}>
                {zipProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
                <span className="ml-2">{zipProgress ? `Preparing ${zipProgress.done}/${zipProgress.total}…` : "Download papers (ZIP)"}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Controls: Class | Hours | Detected activity */}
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
            <Label className="text-xs md:text-sm">Detected activity</Label>
            {detected ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="shrink-0">
                  {titleOf(detected.def)}
                </Badge>
                <Button asChild variant="ghost" size="sm" className="shrink-0 px-2">
                  <Link href={`/activity/${detected.def.id}`}>Open</Link>
                </Button>
                <span className="text-xs text-muted-foreground">
                  {detected.people} student{detected.people === 1 ? "" : "s"} in the last {hours}h
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4" />
                No activity detected in the last {hours}h
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      {/* ---------------- History ---------------- */}
      {tab === "history" ? (
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Activity</th>
                  <th className="px-3 py-2 text-left font-semibold">Last activity</th>
                  <th className="px-3 py-2 text-left font-semibold">Submitted</th>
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
                      This batch has not worked on any activity yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <React.Fragment key={h.def.id}>
                      <tr className={rowCls}>
                        <td className="px-3 py-2 font-medium">{titleOf(h.def)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{h.date ? format(h.date, "d MMM yyyy") : "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {h.taken}/{entries.length}
                          {h.working > 0 && <span className="ml-1.5 text-xs text-amber-600">+{h.working} working</span>}
                        </td>
                        <td className="px-3 py-2">
                          <ScoreChip v={h.avg ?? undefined} />
                        </td>
                        <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">{h.high != null && h.low != null ? `${h.high}% / ${h.low}%` : "—"}</td>
                        <td className="px-3 py-2">
                          <Button variant={expanded === h.def.id ? "secondary" : "ghost"} size="sm" className="px-2" onClick={() => setExpanded((p) => (p === h.def.id ? null : h.def.id))}>
                            {expanded === h.def.id ? "Hide" : "View"}
                          </Button>
                        </td>
                      </tr>
                      {expanded === h.def.id && (
                        <tr className="bg-muted/20">
                          <td colSpan={6} className="p-3">
                            <div className="mb-2 flex justify-end">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy || h.taken === 0}
                                onClick={() => downloadAll(h.def, h.students.filter((s): s is Row & { progress: ActivityProgress } => !!s.progress))}
                              >
                                {zipProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
                                <span className="ml-2">{zipProgress ? `Preparing ${zipProgress.done}/${zipProgress.total}…` : "Download papers (ZIP)"}</span>
                              </Button>
                            </div>
                            <div className="overflow-x-auto rounded-md border bg-background">
                              <table className="w-full text-sm">
                                <thead className="bg-muted/50">
                                  <tr>
                                    <th className="px-3 py-2 text-left font-semibold">Student</th>
                                    <th className="hidden px-3 py-2 text-left font-semibold md:table-cell">Email</th>
                                    <th className="px-3 py-2 text-left font-semibold">Status</th>
                                    <th className="px-3 py-2 text-left font-semibold">Score</th>
                                    <th className="px-3 py-2 text-left font-semibold">Paper</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {h.students.map((s) => (
                                    <tr key={s.student.uid} className={rowCls}>
                                      <td className="px-3 py-2" dir="auto">
                                        {s.student.name || "—"}
                                      </td>
                                      <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">
                                        <span className="block max-w-[360px] truncate">{s.student.email}</span>
                                      </td>
                                      <td className="px-3 py-2">
                                        <StatusBadge r={s} />
                                      </td>
                                      <td className="px-3 py-2">
                                        <ScoreChip v={scoreOf(s)} />
                                      </td>
                                      <td className="px-3 py-2">
                                        <PdfButton def={h.def} r={s} />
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
      ) : null}

      {/* ---------------- Latest ---------------- */}
      <CardContent className={tab === "latest" ? "" : "hidden"}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Tile label="Students" value={entries.length} icon={<Users className="h-4 w-4" />} />
          <Tile label="Submitted" value={submitted.length} />
          <Tile label="In progress" value={inProgress} />
          <Tile label="Not started" value={detected ? rows.length - submitted.length - inProgress : "—"} />
          <Tile label="Average" value={avg != null ? `${avg}%` : "—"} />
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
                <th className="px-3 py-2 text-left font-semibold">Paper</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    <Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> Loading…
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    No students in this class.
                  </td>
                </tr>
              ) : !detected ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    Nobody in this batch worked on an activity in the last {hours}h. Open the History tab to see earlier ones.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.student.uid} className={rowCls}>
                    <td className="px-3 py-2" dir="auto">
                      {r.student.name || "—"}
                    </td>
                    <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">
                      <span className="block max-w-[360px] truncate">{r.student.email}</span>
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge r={r} />
                    </td>
                    <td className="px-3 py-2">
                      <ScoreChip v={scoreOf(r)} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{r.last ? fmtDate(r.last) : "—"}</td>
                    <td className="px-3 py-2">
                      <PdfButton def={detected.def} r={r} />
                    </td>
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
