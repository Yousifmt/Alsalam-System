"use client";

/**
 * BatchLabsDashboard — admin block above the labs list.
 * Pick a batch → see which student did which lab (status + score),
 * download one student's PDF report, or every report as a ZIP.
 */

import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, query as fsQuery, where } from "firebase/firestore";
import { CheckCircle2, Download, FileArchive, FlaskConical, History, Loader2, RefreshCcw, Users } from "lucide-react";

import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { LABS } from "@/lib/labs";
import { batchReportsZip, batchZipName, downloadBlob, fmtDateTime, labRows, reportFileName, reportPdf, type LabRow, type ReportInput } from "@/lib/labs/lab-report";
import { getMyLabHistory, getMyLabsProgress } from "@/services/lab-service";

type ClassItem = { id: string; name: string };
type StudentRow = ReportInput & { rows: LabRow[]; completed: number; avg: number | null; last: number };

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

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

export function BatchLabsDashboard() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState("");
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);

  const batchName = classes.find((c) => c.id === classId)?.name ?? "";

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

  const load = async (cid = classId) => {
    if (!cid) return;
    setLoading(true);
    try {
      const batch = classes.find((c) => c.id === cid)?.name ?? "";
      const roster = await getDocs(fsQuery(collection(db, "users"), where("classId", "==", cid)));
      const rows = await Promise.all(
        roster.docs
          .filter((d) => (d.data() as { role?: string }).role !== "admin")
          .map(async (d) => {
            const data = d.data() as { name?: string; email?: string };
            const [progress, history] = await Promise.all([getMyLabsProgress(d.id), getMyLabHistory(d.id).catch(() => ({}))]);
            const input: ReportInput = { student: { uid: d.id, name: data.name ?? "", email: data.email ?? "", batch }, progress, history };
            const r = labRows(input);
            const done = r.filter((x) => x.status === "Completed");
            return {
              ...input,
              rows: r,
              completed: r.filter((x) => x.status === "Completed" || x.before).length,
              avg: done.length ? Math.round(done.reduce((a, x) => a + pct(x.score ?? 0, x.max ?? 0), 0) / done.length) : null,
              last: Math.max(0, ...r.map((x) => x.lastActivity ?? 0), ...r.map((x) => x.before?.last ?? 0)),
            } as StudentRow;
          })
      );
      // most active first, then by name
      rows.sort((a, b) => b.completed - a.completed || b.last - a.last || a.student.name.localeCompare(b.student.name));
      setStudents(rows);
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Failed to load lab activity", description: String((e as Error)?.message ?? e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (classId && classes.length) load(classId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, classes.length]);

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

  const stats = useMemo(() => {
    const started = students.filter((s) => s.rows.some((r) => r.status !== "Not started" || r.before)).length;
    const completions = students.reduce((a, s) => a + s.completed, 0);
    const avgs = students.map((s) => s.avg).filter((v): v is number => v !== null);
    return {
      started,
      completions,
      avg: avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null,
      perLab: LABS.map((_, i) => students.filter((s) => s.rows[i].status === "Completed" || s.rows[i].before).length),
    };
  }, [students]);

  return (
    <Card className="border-2 border-[rgba(32,43,96,0.15)]">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-2xl">
            <FlaskConical className="h-6 w-6" /> Batch lab activity
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load()} disabled={loading || !!zipProgress}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
              <span className="ml-2">Refresh</span>
            </Button>
            <Button size="sm" onClick={downloadAll} disabled={loading || !students.length || !!zipProgress}>
              {zipProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
              <span className="ml-2">
                {zipProgress ? `Preparing ${zipProgress.done}/${zipProgress.total}…` : "Download all reports (ZIP)"}
              </span>
            </Button>
          </div>
        </div>

        <div className="mt-3 grid max-w-sm gap-1">
          <Label className="text-xs md:text-sm">Select batch (class)</Label>
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger>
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
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Students" value={students.length} icon={<Users className="h-4 w-4" />} />
          <Tile label="Started a lab" value={stats.started} />
          <Tile label="Labs completed" value={stats.completions} />
          <Tile label="Average score" value={stats.avg !== null ? `${stats.avg}%` : "—"} />
        </div>

        <Separator className="my-4" />

        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Student</th>
                {LABS.map((lab, i) => (
                  <th key={lab.id} className="px-3 py-2 text-left font-semibold" title={lab.title}>
                    Lab {i + 1}
                    <div className="text-[10px] font-normal text-muted-foreground">
                      {stats.perLab[i]}/{students.length} done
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
                    No students in this batch.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.student.uid} className="group border-t border-border transition-colors hover:bg-muted/30">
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
                      <Button variant="outline" size="sm" className="px-2" onClick={() => downloadOne(s)} disabled={busyUid === s.student.uid || !!zipProgress}>
                        {busyUid === s.student.uid ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        <span className="ml-1.5 hidden lg:inline">PDF</span>
                      </Button>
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
