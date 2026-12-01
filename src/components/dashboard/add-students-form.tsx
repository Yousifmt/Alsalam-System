"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CheckCircle2, Copy, Download, KeyRound, Loader2, Plus, Printer, Trash2, UserPlus, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/client-auth";
import { useAuth } from "@/context/auth-context";
import { createClass, deleteClass, getClasses, type ClassItem } from "@/services/class-service";

type Row = { id: number; name: string; email: string; password: string };
type Field = "name" | "email" | "password";
type Result = { name: string; email: string; ok: boolean; password?: string; uid?: string; error?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;
const START_ROWS = 5;
const NEW_BATCH = "__new__";
/** a new batch is named "B05-Security+": only the number is typed (B01…B09, then B10, B11…) */
const batchNameFor = (n: string) => (n ? `B${n.padStart(2, "0")}-Security+` : "");
const FIELDS: Field[] = ["name", "email", "password"];

let nextId = 1;
const blank = (): Row => ({ id: nextId++, name: "", email: "", password: "" });
const isEmpty = (r: Row) => !r.name.trim() && !r.email.trim() && !r.password.trim();

/** Pasted text (a spreadsheet, or lines like "name, email, password") → cells. */
function parsePasted(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (l.includes("\t") ? l.split("\t") : l.split(/[,;]/)).map((c) => c.trim()));
}

const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;

export function AddStudentsForm() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [newBatch, setNewBatch] = useState("");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState("none");
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: START_ROWS }, blank));
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsKey, setNeedsKey] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [batchName, setBatchName] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const tableEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getClasses()
      .then(setClasses)
      .catch((e) => console.error(e));
  }, []);

  const filled = rows.filter((r) => !isEmpty(r));
  const ready = filled.filter((r) => r.name.trim() && EMAIL_RE.test(r.email.trim()) && (!r.password.trim() || r.password.trim().length >= MIN_PASSWORD));
  const incomplete = filled.length - ready.length;

  const created = results?.filter((r) => r.ok) ?? [];
  const failed = results?.filter((r) => !r.ok) ?? [];

  const setCell = (id: number, f: Field, v: string) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [f]: v } : r)));
    setRowErrors((e) => (e[id] ? { ...e, [id]: "" } : e));
  };

  const addRows = (n = 1) => {
    setRows((rs) => [...rs, ...Array.from({ length: n }, blank)]);
    setTimeout(() => tableEnd.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
  };

  const removeRow = (id: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.id !== id) : [blank()]));

  /** Pasting several lines (a column block from a spreadsheet) fills the table from the row you pasted into. */
  const onPaste = (e: React.ClipboardEvent, rowId: number, field: Field) => {
    const text = e.clipboardData.getData("text");
    if (!/[\r\n\t]/.test(text.trim())) return; // a single value: normal paste
    e.preventDefault();
    const grid = parsePasted(text);
    if (grid.length === 0) return;
    const startCol = FIELDS.indexOf(field);
    setRows((rs) => {
      const out = [...rs];
      let at = out.findIndex((r) => r.id === rowId);
      grid.forEach((cells) => {
        if (at >= out.length) out.push(blank());
        const row = { ...out[at] };
        cells.forEach((c, i) => {
          const f = FIELDS[startCol + i];
          if (f) row[f] = c;
        });
        out[at] = row;
        at++;
      });
      return out;
    });
    toast({ title: `Pasted ${grid.length} line${grid.length === 1 ? "" : "s"}` });
  };

  const submit = async () => {
    setError("");
    setNeedsKey(false);
    setRowErrors({});
    if (incomplete > 0) {
      setError("Some rows need a name and a valid email (and a password of at least 6 characters, or leave it empty to create one).");
      return;
    }
    // a new batch is created together with its students
    const wantsNew = classId === NEW_BATCH;
    const batchTitle = batchNameFor(newBatch);
    if (wantsNew) {
      if (!batchTitle) {
        setError("Type the batch number.");
        return;
      }
      if (classes.some((c) => c.name.trim().toLowerCase() === batchTitle.toLowerCase())) {
        setError("A batch with this name already exists. Choose it from the list instead.");
        return;
      }
    }
    setBusy(true);
    let madeClassId: string | null = null;
    try {
      const sent = ready;
      if (wantsNew) madeClassId = await createClass(batchTitle, user?.uid);
      const res = await authFetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          students: sent.map((r) => ({ name: r.name, email: r.email, password: r.password })),
          classId: madeClassId ?? (classId === "none" ? "" : classId),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (madeClassId) await deleteClass(madeClassId).catch(() => {}); // nothing was created: no empty batch left behind
        setNeedsKey(!!data.setup);
        setError(data.error ?? "Could not create the accounts.");
        return;
      }
      const list = data.results as Result[];
      if (madeClassId) {
        if (list.some((r) => r.ok)) {
          // the batch now exists: select it, so the next students you add go into the same batch
          setClasses((cs) => [...cs, { id: madeClassId!, name: batchTitle }].sort((a, b) => a.name.localeCompare(b.name)));
          setClassId(madeClassId);
          setNewBatch("");
        } else {
          await deleteClass(madeClassId).catch(() => {});
        }
      }
      setResults((prev) => [...(prev ?? []), ...list]);
      setBatchName(data.className ?? null);

      // the students that were created leave the table; the ones that failed stay, with the reason
      const failedByEmail = new Map(list.filter((r) => !r.ok).map((r) => [r.email, r.error ?? "Failed"]));
      const keep = rows.filter((r) => !isEmpty(r) && failedByEmail.has(r.email.trim().toLowerCase()));
      const errs: Record<number, string> = {};
      keep.forEach((r) => (errs[r.id] = failedByEmail.get(r.email.trim().toLowerCase()) ?? ""));
      setRows(keep.length ? keep : Array.from({ length: START_ROWS }, blank));
      setRowErrors(errs);
    } catch (e) {
      if (madeClassId) await deleteClass(madeClassId).catch(() => {});
      setError((e as Error).message || "Could not create the accounts.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    } catch {
      toast({ variant: "destructive", title: "Could not copy" });
    }
  };

  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";
  const copyAll = () => copy("all", created.map((r) => `${r.name}\t${r.email}\t${r.password}`).join("\n"));

  const downloadCsv = () => {
    const lines = ["Name,Email,Password,Batch", ...created.map((r) => [r.name, r.email, r.password ?? "", batchName ?? ""].map(csvCell).join(","))];
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `student-logins${batchName ? `-${batchName.replace(/[^\w-]+/g, "_")}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cellCls = (r: Row, f: Field) => {
    const v = r[f].trim();
    const bad =
      !isEmpty(r) &&
      ((f === "name" && !v) || (f === "email" && !EMAIL_RE.test(v)) || (f === "password" && v !== "" && v.length < MIN_PASSWORD));
    return `h-10 ${f === "password" ? "font-mono" : ""} ${bad ? "border-destructive/60 focus-visible:ring-destructive/40" : ""}`;
  };

  return (
    <div className="space-y-6">
      {/* ---------- the form (hidden when printing) ---------- */}
      <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm print:hidden sm:p-6">
        <div className="grid gap-5">
          <div className="grid gap-3 sm:max-w-sm">
            <div className="grid gap-1.5">
            <Label htmlFor="batch">Batch</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger id="batch">
                <SelectValue placeholder="No batch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NEW_BATCH}>+ New batch…</SelectItem>
                <SelectItem value="none">No batch (assign later)</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            </div>
            {classId === NEW_BATCH && (
              <div className="grid gap-1.5">
                <Label htmlFor="new-batch">New batch number</Label>
                <div className="flex items-center overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2" dir="ltr">
                  <span className="select-none bg-muted px-3 py-2 text-base font-semibold text-muted-foreground md:text-sm">B</span>
                  <input
                    id="new-batch"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    value={newBatch}
                    onChange={(e) => setNewBatch(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    placeholder="05"
                    autoFocus
                    autoComplete="off"
                    className="w-16 bg-transparent px-2 py-2 text-center text-base font-semibold outline-none md:text-sm"
                  />
                  <span className="select-none bg-muted px-3 py-2 text-base font-semibold text-muted-foreground md:text-sm">-Security+</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {newBatch ? (
                    <>
                      The batch will be called <b className="text-foreground" dir="ltr">{batchNameFor(newBatch)}</b> and is created together with the students below.
                    </>
                  ) : (
                    "Type only the number, the rest is added for you."
                  )}
                </p>
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
              <Label>Students</Label>
              <span className="text-xs text-muted-foreground">Leave the password empty to have one created for you.</span>
            </div>

            {/* column titles (wide screens) */}
            <div className="hidden gap-2 px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[2rem_1fr_1.3fr_1fr_2.5rem]">
              <span />
              <span>Name</span>
              <span>Email</span>
              <span>Password</span>
              <span />
            </div>

            <div className="space-y-2 sm:space-y-1.5">
              {rows.map((r, i) => (
                <div key={r.id}>
                  <div className="grid grid-cols-[1fr_auto] items-start gap-2 rounded-xl border bg-muted/20 p-2.5 sm:grid-cols-[2rem_1fr_1.3fr_1fr_2.5rem] sm:border-0 sm:bg-transparent sm:p-0">
                    <span className="hidden h-10 items-center justify-center text-xs font-semibold text-muted-foreground sm:flex">{i + 1}</span>
                    <div className="col-span-1 grid gap-2 sm:contents">
                      <Input
                        aria-label={`Student ${i + 1} name`}
                        placeholder="Name"
                        value={r.name}
                        onChange={(e) => setCell(r.id, "name", e.target.value)}
                        onPaste={(e) => onPaste(e, r.id, "name")}
                        className={cellCls(r, "name")}
                        autoComplete="off"
                      />
                      <Input
                        aria-label={`Student ${i + 1} email`}
                        type="email"
                        dir="ltr"
                        placeholder="Email"
                        value={r.email}
                        onChange={(e) => setCell(r.id, "email", e.target.value)}
                        onPaste={(e) => onPaste(e, r.id, "email")}
                        className={cellCls(r, "email")}
                        autoComplete="off"
                      />
                      <Input
                        aria-label={`Student ${i + 1} password`}
                        dir="ltr"
                        placeholder="Password (optional)"
                        value={r.password}
                        onChange={(e) => setCell(r.id, "password", e.target.value)}
                        onPaste={(e) => onPaste(e, r.id, "password")}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (i === rows.length - 1) addRows(1);
                          }
                        }}
                        className={cellCls(r, "password")}
                        autoComplete="off"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRow(r.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Remove row ${i + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {rowErrors[r.id] && (
                    <p className="mt-1 flex items-center gap-1.5 px-1 text-xs text-destructive sm:ml-8">
                      <XCircle className="h-3.5 w-3.5 shrink-0" /> {rowErrors[r.id]}
                    </p>
                  )}
                </div>
              ))}
              <div ref={tableEnd} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={() => addRows(1)}>
                <Plus className="mr-1.5 h-4 w-4" /> Add row
              </Button>
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={() => addRows(10)}>
                <Plus className="mr-1.5 h-4 w-4" /> Add 10 rows
              </Button>
              <span className="text-xs text-muted-foreground">Tip: copy name, email and password columns from a spreadsheet and paste into the first cell.</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={submit} disabled={busy || ready.length === 0} className="rounded-xl">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
              {busy ? "Creating…" : ready.length > 1 ? `Create ${ready.length} accounts` : "Create account"}
            </Button>
            <span className="text-sm text-muted-foreground">
              {ready.length} ready{incomplete ? ` · ${incomplete} incomplete` : ""}
            </span>
          </div>

          {error && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <div className="flex items-start gap-2">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  {error}
                  {needsKey && (
                    <div className="mt-2 text-muted-foreground">
                      Add the Firebase admin key in <code>.env</code> (and in Vercel), then restart the server.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---------- the logins that were created ---------- */}
      {results && (
        <div className="rounded-2xl border border-border/70 bg-card shadow-sm print:border-0 print:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5">
            <div>
              <h2 className="flex items-center gap-2 font-headline text-lg font-bold">
                <KeyRound className="h-5 w-5 text-accent" />
                Student logins{batchName ? ` · ${batchName}` : ""}
              </h2>
              <p className="text-sm text-muted-foreground">
                {created.length} created{failed.length ? ` · ${failed.length} not created` : ""}. Site: <span dir="ltr">{siteUrl}</span>
              </p>
            </div>
            {created.length > 0 && (
              <div className="flex flex-wrap gap-2 print:hidden">
                <Button variant="outline" size="sm" className="rounded-xl" onClick={copyAll}>
                  {copied === "all" ? <Check className="mr-1.5 h-4 w-4 text-emerald-600" /> : <Copy className="mr-1.5 h-4 w-4" />}
                  Copy all
                </Button>
                <Button variant="outline" size="sm" className="rounded-xl" onClick={downloadCsv}>
                  <Download className="mr-1.5 h-4 w-4" /> CSV
                </Button>
                <Button size="sm" className="rounded-xl" onClick={() => window.print()}>
                  <Printer className="mr-1.5 h-4 w-4" /> Print
                </Button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-semibold">Name</th>
                  <th className="px-4 py-2 font-semibold">Email</th>
                  <th className="px-4 py-2 font-semibold">Password</th>
                  <th className="w-10 px-2 py-2 print:hidden" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {created.map((r, i) => (
                  <tr key={r.uid ?? i}>
                    <td className="px-4 py-2.5 font-medium">{r.name}</td>
                    <td className="px-4 py-2.5" dir="ltr">
                      {r.email}
                    </td>
                    <td className="px-4 py-2.5" dir="ltr">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[13px] font-semibold">{r.password}</span>
                    </td>
                    <td className="px-2 py-2.5 print:hidden">
                      <button
                        type="button"
                        onClick={() => copy(`row-${i}`, `${r.email}\t${r.password}`)}
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Copy login for ${r.name}`}
                      >
                        {copied === `row-${i}` ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="print:hidden">
        <Button asChild variant="ghost" size="sm" className="-ml-2 rounded-full text-muted-foreground hover:text-foreground">
          <Link href="/dashboard">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to students
          </Link>
        </Button>
      </div>
    </div>
  );
}
