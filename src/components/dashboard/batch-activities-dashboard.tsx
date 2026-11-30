"use client";

/**
 * BatchActivitiesDashboard — admin block above the activities list.
 * Pick a batch and an activity → see who submitted it and their score,
 * download one student's marked paper as a PDF, or every paper as a ZIP.
 */

import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, query as fsQuery, where } from "firebase/firestore";
import { ClipboardPen, Download, FileArchive, Loader2, RefreshCcw, Users } from "lucide-react";

import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { ACTIVITIES, getActivity, isCurrentActivity, lessonLabel } from "@/lib/activities";
import { downloadBlob } from "@/lib/labs/lab-report";
import { activityPaperPdf, activityPapersZip, paperFileName, papersZipName, type PaperStudent } from "@/components/activities/activity-pdf";
import { fmtDate } from "@/components/activities/activity-paper";
import type { ActivityProgress } from "@/lib/activities/types";
import { getActivityDraft, getActivityProgress, type ActivityDraft } from "@/services/activity-service";

type ClassItem = { id: string; name: string };
type Row = { student: PaperStudent; progress: ActivityProgress | null; draft: ActivityDraft | null };

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function BatchActivitiesDashboard() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState("");
  const [activityId, setActivityId] = useState(ACTIVITIES[0]?.id ?? "");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);

  const def = getActivity(activityId);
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

  const load = async () => {
    if (!classId || !def) return;
    setLoading(true);
    try {
      const batch = classes.find((c) => c.id === classId)?.name ?? "";
      const roster = await getDocs(fsQuery(collection(db, "users"), where("classId", "==", classId)));
      const list = await Promise.all(
        roster.docs
          .filter((d) => (d.data() as { role?: string }).role !== "admin")
          .map(async (d) => {
            const data = d.data() as { name?: string; email?: string };
            const p = await getActivityProgress(def.id, d.id).catch(() => null);
            const progress = isCurrentActivity(def, p) ? p : null; // answers to an older version don't count
            // not submitted yet: how far have they got?
            const draft = progress ? null : await getActivityDraft(def.id, d.id).catch(() => null);
            return {
              student: { uid: d.id, name: data.name ?? "", email: data.email ?? "", batch },
              progress,
              draft: draft && draft.version === def.version && draft.answered > 0 ? draft : null,
            } as Row;
          }),
      );
      // submitted first (best score first), then by name
      // submitted first (best score first), then in progress (furthest first), then by name
      list.sort(
        (a, b) =>
          Number(!!b.progress) - Number(!!a.progress) ||
          (b.progress?.score ?? 0) - (a.progress?.score ?? 0) ||
          Number(!!b.draft) - Number(!!a.draft) ||
          (b.draft?.answered ?? 0) - (a.draft?.answered ?? 0) ||
          a.student.name.localeCompare(b.student.name),
      );
      setRows(list);
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Failed to load activity results", description: String((e as Error)?.message ?? e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (classId && classes.length && def) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, classes.length, activityId]);

  const submitted = useMemo(() => rows.filter((r): r is Row & { progress: ActivityProgress } => !!r.progress), [rows]);

  const stats = useMemo(() => {
    const scores = submitted.map((r) => pct(r.progress.score, r.progress.maxScore));
    return {
      avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      top: scores.length ? Math.max(...scores) : null,
    };
  }, [submitted]);

  const downloadOne = async (r: Row & { progress: ActivityProgress }) => {
    if (!def) return;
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

  const downloadAll = async () => {
    if (!def || !submitted.length) return;
    setZipProgress({ done: 0, total: submitted.length });
    try {
      const zip = await activityPapersZip(def, submitted, (done, total) => setZipProgress({ done, total }));
      downloadBlob(zip, papersZipName(def, batchName || classId));
      toast({ title: "Papers downloaded", description: `${submitted.length} papers for ${batchName}.` });
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the papers", description: String((e as Error)?.message ?? e) });
    } finally {
      setZipProgress(null);
    }
  };

  const busy = loading || !!zipProgress;

  return (
    <Card className="border-2 border-[rgba(32,43,96,0.15)]">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-2xl">
            <ClipboardPen className="h-6 w-6" /> Batch activity results
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={busy}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
              <span className="ml-2">Refresh</span>
            </Button>
            <Button size="sm" onClick={downloadAll} disabled={busy || !submitted.length}>
              {zipProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
              <span className="ml-2">{zipProgress ? `Preparing ${zipProgress.done}/${zipProgress.total}…` : "Download all papers (ZIP)"}</span>
            </Button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-3xl">
          <div className="grid gap-1">
            <Label className="text-xs md:text-sm">Batch (class)</Label>
            <Select value={classId} onValueChange={setClassId} disabled={busy}>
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
          <div className="grid gap-1">
            <Label className="text-xs md:text-sm">Activity</Label>
            <Select value={activityId} onValueChange={setActivityId} disabled={busy}>
              <SelectTrigger>
                <SelectValue placeholder="Choose activity…" />
              </SelectTrigger>
              <SelectContent>
                {ACTIVITIES.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {lessonLabel(a.lessons)} — {a.title.replace(/^Individual Activity:\s*/, "")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Tile label="Students" value={rows.length} icon={<Users className="h-4 w-4" />} />
          <Tile label="Submitted" value={`${submitted.length} / ${rows.length}`} />
          <Tile label="In progress" value={rows.filter((r) => r.draft).length} />
          <Tile label="Average score" value={stats.avg !== null ? `${stats.avg}%` : "—"} />
          <Tile label="Highest score" value={stats.top !== null ? `${stats.top}%` : "—"} />
        </div>

        <Separator className="my-4" />

        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Student</th>
                <th className="px-3 py-2 text-left font-semibold">Status</th>
                <th className="px-3 py-2 text-left font-semibold">Score</th>
                <th className="px-3 py-2 text-left font-semibold">Submitted</th>
                <th className="px-3 py-2 text-left font-semibold">Paper</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-muted-foreground">
                    <Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-muted-foreground">
                    No students in this batch.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const p = r.progress;
                  const sc = p ? pct(p.score, p.maxScore) : 0;
                  return (
                    <tr key={r.student.uid} className="border-t border-border transition-colors hover:bg-muted/30">
                      <td className="px-3 py-2">
                        <div className="font-medium" dir="auto">
                          {r.student.name || "—"}
                        </div>
                        <div className="max-w-[240px] truncate text-xs text-muted-foreground">{r.student.email}</div>
                      </td>
                      <td className="px-3 py-2">
                        {p ? (
                          <span className="rounded-md border border-emerald-400 bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                            Submitted
                          </span>
                        ) : r.draft ? (
                          <span
                            title={`Last saved ${fmtDate(r.draft.updatedAt)}`}
                            className="rounded-md border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                          >
                            In progress · {r.draft.answered}/{r.draft.total}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not started</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {p ? (
                          <span className={`font-semibold ${sc >= 75 ? "text-emerald-600" : sc >= 50 ? "text-amber-600" : "text-red-600"}`}>
                            {p.score}/{p.maxScore} <span className="text-xs font-normal text-muted-foreground">({sc}%)</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{p ? fmtDate(p.submittedAt) : "—"}</td>
                      <td className="px-3 py-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="px-2"
                          onClick={() => p && downloadOne({ ...r, progress: p })}
                          disabled={!p || busyUid === r.student.uid || !!zipProgress}
                          title={p ? "Download the marked paper" : "Not submitted yet"}
                        >
                          {busyUid === r.student.uid ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                          <span className="ml-1.5 hidden lg:inline">PDF</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })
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
