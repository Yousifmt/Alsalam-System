"use client";

/* =========================================================
 * The student's activity page: full screen (no sidebar),
 * A4 sheets with zoom. One attempt: Submit is enabled once
 * every question is answered. On submit the sheets zoom out
 * to show the whole paper, then the marks appear one by one,
 * top to bottom, and the view zooms back in.
 * ========================================================= */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Download, Eye, Loader2, PenLine, RotateCcw, Send, Shrink, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ActivityPaper, SHEET_H, SHEET_W, sheetsOf, stackSize, type Carry, type Dnd } from "@/components/activities/activity-paper";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { activityLabel, isCurrentActivity } from "@/lib/activities";
import { answeredCount, gradeActivity, modelAnswers, questionCount, type Grade } from "@/lib/activities/grading";
import { downloadBlob } from "@/lib/labs/lab-report";
import type { ActivityDefinition, ActivityProgress, Answers } from "@/lib/activities/types";
import {
  deleteActivityDraft,
  getActivityDraft,
  getActivityProgress,
  saveActivityDraft,
  saveActivityProgress,
  type ActivityDraft,
} from "@/services/activity-service";

const MIN_Z = 0.3;
const MAX_Z = 1.75;
const STEP_MS = 230; // marking: time between two questions
const MARGIN = 40; // space around the sheets inside the viewer
const MARGIN_PHONE = 12; // …and on a narrow (phone) screen
const marginFor = (w: number) => (w < 640 ? MARGIN_PHONE : MARGIN);

type Layout = "row" | "column";
const clampZ = (z: number) => Math.min(MAX_Z, Math.max(MIN_Z, Math.round(z * 100) / 100));
const draftKey = (uid: string, def: ActivityDefinition) => `activity-draft:${uid}:${def.id}:v${def.version}`;

/** this device's copy of the unsent answers */
type LocalDraft = { answers: Answers; updatedAt: number; scroll: number };
function readLocalDraft(uid: string, def: ActivityDefinition): LocalDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(uid, def));
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (o && typeof o === "object" && "answers" in o && "updatedAt" in o) return o as LocalDraft;
    return { answers: o as Answers, updatedAt: 0, scroll: 0 }; // older format: just the answers
  } catch {
    return null;
  }
}

export function ActivityRunner({ def }: { def: ActivityDefinition }) {
  const { user, role, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  /**
   * the interactive model answer (every box filled, an "i" with the reason on each). The admin
   * always sees it; a student may open it on activities that allow it (def.studentModel).
   * null until the address (?model=1) has been read.
   */
  const [modelView, setModelView] = useState<boolean | null>(null);
  useEffect(() => {
    setModelView(!!def.studentModel && new URLSearchParams(window.location.search).get("model") === "1");
  }, [def.studentModel]);
  const showModel = isAdmin || modelView === true;
  const uid = user?.uid ?? "guest";
  const studentName = profile?.name ?? user?.displayName ?? user?.email ?? "";

  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Answers>({});
  const [grade, setGrade] = useState<Grade | null>(null);
  const [progress, setProgress] = useState<ActivityProgress | null>(null);
  const [saving, setSaving] = useState(false);
  /** work-in-progress saving: "saved" = in the account, "local" = only on this device */
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "local">("idle");
  /** the last submitted result while a new attempt is being solved (retake-able activities) */
  const previous = useRef<ActivityProgress | null>(null);
  const answersRef = useRef<Answers>({});
  const scrollFrac = useRef(0);
  const restoreScroll = useRef<number | null>(null);
  const savedCloud = useRef("");
  const savedScroll = useRef(0);
  const [confirm, setConfirm] = useState(false);
  const [armed, setArmed] = useState<Carry | null>(null);
  /** how many questions have been marked so far (top to bottom) */
  const [revealed, setRevealed] = useState(0);
  /** submit → zoom out → marking → zoom back */
  const [marking, setMarking] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [layout, setLayout] = useState<Layout>("column");
  const scrollRef = useRef<HTMLDivElement>(null);
  /** the box holding the scaled sheets (for pinch-zoom anchoring) */
  const paperRef = useRef<HTMLDivElement>(null);
  /** a two-finger pinch is in progress: no zoom animation, keep the pinch point still */
  const [pinching, setPinching] = useState(false);
  const pinchAnchor = useRef<{ px: number; py: number; mx: number; my: number } | null>(null);
  /** show "pinch to zoom" once on touch screens */
  const [touchHint, setTouchHint] = useState(false);
  const viewBefore = useRef<{ zoom: number; layout: Layout }>({ zoom: 1, layout: "column" });
  const userZoomed = useRef(false);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const total = questionCount(def); // questions to answer (marks can be more)
  const answered = answeredCount(def, answers);
  const pages = sheetsOf(def).length;
  const order = useMemo(() => def.sections.flatMap((s) => s.questions.map((q) => q.id)), [def]);
  const allMarked = !!grade && revealed >= order.length;
  const locked = !!grade || marking;
  const stack = stackSize(pages, layout);

  // not signed in → back to the login page
  useEffect(() => {
    if (!authLoading && !user) router.replace("/");
  }, [authLoading, user, router]);

  // load: admin → the model answer; student → a saved submission (review it), otherwise the unsent draft
  useEffect(() => {
    if (!user || modelView === null) return;
    if (isAdmin || modelView) {
      const model = modelAnswers(def);
      setAnswers(model);
      setGrade(gradeActivity(def, model));
      setRevealed(order.length);
      setLoading(false);
      return;
    }
    // (back from the model answer) start clean, then load this student's own paper
    setLoading(true);
    setGrade(null);
    setRevealed(0);
    setAnswers({});
    setProgress(null);
    previous.current = null;
    let alive = true;
    (async () => {
      try {
        // a failed read must not show a blank paper over a submitted result: keep trying (weak Wi-Fi)
        let p: ActivityProgress | null = null;
        for (let tries = 0; ; tries++) {
          try {
            p = await getActivityProgress(def.id, user.uid);
            break;
          } catch (e) {
            console.error("Failed to load the activity result, retrying", e);
            await new Promise((r) => setTimeout(r, Math.min(10_000, 1_500 * (tries + 1))));
            if (!alive) return;
          }
        }
        if (!alive) return;
        const again = def.retake && new URLSearchParams(window.location.search).get("again") === "1";
        if (isCurrentActivity(def, p) && again) {
          // "Try again" from the Activities list: start a new attempt right away
          previous.current = p;
          const local = readLocalDraft(user.uid, def);
          if (local && Object.keys(local.answers).length) setAnswers(local.answers);
        } else if (isCurrentActivity(def, p)) {
          setProgress(p);
          setAnswers(p.answers ?? {});
          setGrade(gradeActivity(def, p.answers ?? {}));
          setRevealed(order.length);
        } else {
          // continue where they left off: the newer of this device's copy and the account's copy
          const local = readLocalDraft(user.uid, def);
          let cloud: ActivityDraft | null = null;
          try {
            cloud = await getActivityDraft(def.id, user.uid);
          } catch (e) {
            console.error(e);
          }
          if (!alive) return;
          if (cloud && cloud.version !== def.version) cloud = null;
          savedCloud.current = JSON.stringify(cloud?.answers ?? {});
          const best = local && (!cloud || local.updatedAt >= cloud.updatedAt) ? local : cloud;
          if (best && Object.keys(best.answers).length) {
            setAnswers(best.answers);
            restoreScroll.current = best.scroll ?? 0;
            const n = answeredCount(def, best.answers);
            if (n > 0) {
              setSaveState("saved");
              toast({ title: "Welcome back! 👋", description: `Your answers were restored — ${n} of ${total} answered. Carry on where you stopped.` });
            }
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, isAdmin, modelView, def, order.length]);

  /* ---------- keep the unsent answers: on this device at once, in the account a moment later ---------- */

  const writeLocal = useCallback(() => {
    if (!user) return;
    const d: LocalDraft = { answers: answersRef.current, updatedAt: Date.now(), scroll: scrollFrac.current };
    localStorage.setItem(draftKey(user.uid, def), JSON.stringify(d));
  }, [user, def]);

  const pushCloud = useCallback(async () => {
    if (!user) return;
    const a = answersRef.current;
    const json = JSON.stringify(a);
    if (!Object.keys(a).length || (json === savedCloud.current && Math.abs(scrollFrac.current - savedScroll.current) < 0.05)) return;
    setSaveState("saving");
    try {
      await saveActivityDraft(user.uid, {
        activityId: def.id,
        version: def.version,
        answers: a,
        answered: answeredCount(def, a),
        total,
        scroll: scrollFrac.current,
        updatedAt: Date.now(),
      });
      savedCloud.current = json;
      savedScroll.current = scrollFrac.current;
      setSaveState("saved");
    } catch (e) {
      console.error(e);
      setSaveState("local"); // still kept on this device
    }
  }, [user, def, total]);

  const canDraft = !!user && !grade && !marking && !loading && !isAdmin && !progress;
  useEffect(() => {
    answersRef.current = answers;
    if (!canDraft) return;
    writeLocal();
    const t = setTimeout(pushCloud, 1500);
    return () => clearTimeout(t);
  }, [answers, canDraft, writeLocal, pushCloud]);

  /** a student switches between solving and the model answer (their unsent answers are kept) */
  const switchView = (toModel: boolean) => {
    if (canDraft) {
      writeLocal();
      void pushCloud();
    }
    const url = new URL(window.location.href);
    if (toModel) url.searchParams.set("model", "1");
    else url.searchParams.delete("model");
    window.history.replaceState(null, "", url.toString());
    scrollRef.current?.scrollTo({ top: 0 });
    setModelView(toModel);
  };

  // leaving the page or switching tabs: save right away
  useEffect(() => {
    if (!canDraft) return;
    const flush = () => {
      writeLocal();
      void pushCloud();
    };
    const onVis = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, [canDraft, writeLocal, pushCloud]);

  // back to the spot they had reached
  useEffect(() => {
    if (loading || restoreScroll.current === null) return;
    const frac = restoreScroll.current;
    restoreScroll.current = null;
    const id = setTimeout(() => {
      const el = scrollRef.current;
      if (el) el.scrollTo({ top: frac * Math.max(0, el.scrollHeight - el.clientHeight), behavior: "smooth" });
    }, 350);
    return () => clearTimeout(id);
  }, [loading]);

  /* ---------- zoom ---------- */

  const viewport = () => {
    const el = scrollRef.current;
    const w = el?.clientWidth ?? SHEET_W + MARGIN;
    const m = marginFor(w);
    return { w: w - m, h: (el?.clientHeight ?? SHEET_H + m) - m };
  };

  /** one sheet wide, sheets one under another */
  const fitWidth = useCallback(() => clampZ(Math.min(1, viewport().w / SHEET_W)), []);

  /** every sheet fully in view: side by side or stacked, whichever is bigger */
  const fitWhole = (): { zoom: number; layout: Layout } => {
    const v = viewport();
    const z = (l: Layout) => {
      const s = stackSize(pages, l);
      return Math.min(v.w / s.w, v.h / s.h);
    };
    const best: Layout = z("row") >= z("column") ? "row" : "column";
    return { zoom: Math.max(0.15, Math.min(1, z(best))), layout: best };
  };

  // start at "fit width"; follow window resizes until the student zooms by hand
  useEffect(() => {
    const onResize = () => {
      if (userZoomed.current) return;
      setLayout("column");
      setZoom(fitWidth());
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fitWidth]);

  const zoomBy = useCallback((d: number) => {
    userZoomed.current = true;
    setZoom((z) => clampZ(z + d));
  }, []);

  // ctrl / pinch + wheel zooms the paper, not the browser
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 0.1 : -0.1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  // two-finger pinch zooms the paper (phones and tablets); the point under the fingers stays put
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || marking) return;
    let start: { d: number; z: number } | null = null;
    const mid = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !paperRef.current) return;
      const z = zoomRef.current;
      const m = mid(e.touches);
      const r = paperRef.current.getBoundingClientRect();
      start = { d: dist(e.touches) || 1, z };
      pinchAnchor.current = { px: (m.x - r.left) / z, py: (m.y - r.top) / z, mx: m.x, my: m.y };
      setPinching(true);
    };
    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const m = mid(e.touches);
      if (pinchAnchor.current) pinchAnchor.current = { ...pinchAnchor.current, mx: m.x, my: m.y };
      userZoomed.current = true;
      setZoom(clampZ((start.z * dist(e.touches)) / start.d));
    };
    const onEnd = (e: TouchEvent) => {
      if (!start || e.touches.length >= 2) return;
      start = null;
      pinchAnchor.current = null;
      setPinching(false);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [marking, loading]);

  // after each pinch step, scroll so the pinched point is back under the fingers
  useLayoutEffect(() => {
    const a = pinchAnchor.current;
    const el = scrollRef.current;
    if (!a || !el || !paperRef.current) return;
    const r = paperRef.current.getBoundingClientRect();
    el.scrollLeft += r.left + a.px * zoom - a.mx;
    el.scrollTop += r.top + a.py * zoom - a.my;
  }, [zoom]);

  // touch screens: a short "pinch to zoom" hint, once per visit
  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    try {
      if (sessionStorage.getItem("activity-pinch-hint")) return;
      sessionStorage.setItem("activity-pinch-hint", "1");
    } catch {
      /* ignore */
    }
    setTouchHint(true);
    const t = setTimeout(() => setTouchHint(false), 3500);
    return () => clearTimeout(t);
  }, [loading]);

  const showWhole = () => {
    const w = fitWhole();
    setLayout(w.layout);
    setZoom(w.zoom);
    scrollRef.current?.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  };

  /* ---------- answering ---------- */

  const setAnswer = (id: string, v: string) => !locked && setAnswers((a) => ({ ...a, [id]: v }));

  // a word / stamp can only sit in one place: moving it clears its old place
  const place = (secId: string, qid: string, id: string) => {
    if (locked) return;
    const s = def.sections.find((x) => x.id === secId);
    if (!s) return;
    setAnswers((a) => {
      const next = { ...a };
      if (id) for (const q of s.questions) if (q.id !== qid && next[q.id] === id) next[q.id] = "";
      next[qid] = id;
      return next;
    });
  };
  const dnd: Dnd = { armed, arm: setArmed, place, locked };

  /* ---------- submit + marking ---------- */

  const submit = async () => {
    setConfirm(false);
    if (grade || marking || progress || answered < total) return; // one attempt only
    const g = gradeActivity(def, answers);
    setArmed(null);
    setMarking(true);

    // 1) zoom out until the whole paper is in view
    viewBefore.current = { zoom, layout };
    showWhole();

    // 2) then mark, top to bottom (see the effect below)
    setTimeout(() => {
      setRevealed(0);
      setGrade(g);
    }, 900);

    if (!user || isAdmin) return;
    const now = Date.now();
    const next: ActivityProgress = {
      activityId: def.id,
      version: def.version,
      userId: user.uid,
      userName: studentName || null,
      answers,
      score: g.score,
      maxScore: g.max,
      attempts: (previous.current?.attempts ?? 0) + 1,
      bestScore: Math.max(g.score, previous.current?.bestScore ?? 0),
      firstSubmittedAt: previous.current?.firstSubmittedAt ?? now,
      submittedAt: now,
    };
    await persist(next);
  };

  /** save the result; the draft is removed only once the result is safely stored (weak Wi-Fi: retry) */
  const persist = async (next: ActivityProgress) => {
    if (!user) return;
    setSaving(true);
    try {
      await saveActivityProgress(next);
      setProgress(next);
      localStorage.removeItem(draftKey(user.uid, def));
      deleteActivityDraft(user.uid, def.id).catch((e) => console.error(e)); // submitted: no draft any more
    } catch (e) {
      console.error(e);
      toast({
        variant: "destructive",
        title: "Your result was not saved",
        description: "Check your internet connection, then press Save again.",
        action: (
          <ToastAction altText="Save again" onClick={() => void persist(next)}>
            Save again
          </ToastAction>
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  /** a retake-able activity: clear the paper and start a new attempt (the result is replaced on the next submit) */
  const tryAgain = () => {
    if (!def.retake || !progress) return;
    previous.current = progress;
    setProgress(null);
    setGrade(null);
    setRevealed(0);
    setAnswers({});
    setSaveState("idle");
    scrollRef.current?.scrollTo({ top: 0 });
    toast({ title: "New attempt", description: "The paper is clear — solve it again. Your best score is kept." });
  };

  // one question after another
  useEffect(() => {
    if (!grade || revealed >= order.length) return;
    // a long paper (e.g. 70 PBQ boxes) is marked faster, so marking never takes more than ~8 s
    const t = setTimeout(() => setRevealed((n) => n + 1), Math.min(STEP_MS, Math.round(8000 / Math.max(1, order.length))));
    return () => clearTimeout(t);
  }, [grade, revealed, order.length]);

  // all marked → back to the student's view so they can read the reasons
  useEffect(() => {
    if (!marking || !allMarked) return;
    const t = setTimeout(() => {
      setLayout(viewBefore.current.layout);
      setZoom(viewBefore.current.zoom);
      setMarking(false);
    }, 1800);
    return () => clearTimeout(t);
  }, [marking, allMarked]);

  // admin: the model answer as a printable PDF (answer key)
  const [pdfBusy, setPdfBusy] = useState(false);
  const downloadModel = async () => {
    setPdfBusy(true);
    try {
      const { modelAnswerPdf, modelAnswerFileName } = await import("@/components/activities/activity-pdf");
      downloadBlob(await modelAnswerPdf(def), modelAnswerFileName(def));
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not create the PDF", description: String((e as Error)?.message ?? e) });
    } finally {
      setPdfBusy(false);
    }
  };

  const pct = grade ? Math.round((grade.score / grade.max) * 100) : 0;
  const left = total - answered;
  const canSubmit = !loading && !locked && left === 0;
  const zoomAnim = pinching ? "0s" : marking ? "0.8s cubic-bezier(.4,0,.2,1)" : "0.25s ease-out";

  const endSlot = (
    <div className="mt-6 flex flex-col items-center gap-1.5">
      {!grade && !marking ? (
        <>
          <Button onClick={() => setConfirm(true)} disabled={!canSubmit} className="bg-[#16164f] hover:bg-[#16164f]/90">
            <Send className="mr-2 h-4 w-4" /> Submit my answers
          </Button>
          <span className="text-xs text-slate-400">{left ? `Answer all questions to submit — ${left} left` : "All answered — ready to submit"}</span>
        </>
      ) : allMarked && !isAdmin && def.retake ? (
        <>
          <Button onClick={tryAgain} disabled={saving} variant="outline">
            <RotateCcw className="mr-2 h-4 w-4" /> Try again
          </Button>
          <span className="text-xs text-slate-400">
            {progress && progress.attempts > 1 ? `Attempt ${progress.attempts} · best ${progress.bestScore}/${progress.maxScore}` : "You can solve this activity again as many times as you like."}
          </span>
        </>
      ) : allMarked && !isAdmin ? (
        <span className="flex items-center gap-1.5 text-xs text-slate-400">
          <Eye className="h-3.5 w-3.5" /> Submitted — this activity has one attempt.
        </span>
      ) : null}
    </div>
  );

  return (
    <>
      <div className="flex h-dvh flex-col bg-muted/30">
        {/* ── top bar ── */}
        <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background px-3 py-2 sm:gap-x-4 sm:px-4">
          <Button asChild variant="ghost" size="sm" className="-ml-2 px-2 sm:px-3" aria-label="Back to activities">
            <Link href="/dashboard/activities">
              <ArrowLeft className="h-4 w-4 sm:mr-1" /> <span className="hidden sm:inline">Activities</span>
            </Link>
          </Button>
          <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:flex-none sm:basis-auto">
            <h1 className="truncate font-headline text-base font-bold leading-tight sm:text-lg">{def.title.replace(/^Individual Activity:\s*/, "")}</h1>
            <p className="truncate text-xs text-muted-foreground">
              {activityLabel(def)} · {def.durationMin} min · {def.mode}
            </p>
          </div>

          <div className="min-w-[7.5rem] flex-1">
            {showModel ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="shrink-0 rounded-full bg-sky-600 px-2.5 py-0.5 font-semibold text-white">Model answer</span>
                <span className="hidden sm:inline">
                  Tap the <b className="font-serif italic text-sky-600">i</b> next to a mark to see why
                </span>
              </div>
            ) : !grade && !marking ? (
              <div className="max-w-xs">
                <div className="flex justify-between gap-2 whitespace-nowrap text-xs text-muted-foreground">
                  <span>
                    Answered <b className="text-foreground">{answered}</b> / {total}
                  </span>
                  {saveState === "saving" ? (
                    <span className="flex items-center gap-1">
                      <Loader2 className="h-3 w-3 animate-spin" /> Saving…
                    </span>
                  ) : saveState === "saved" ? (
                    <span className="flex items-center gap-1 text-emerald-600" title="Your progress is saved to your account — you can leave and continue later">
                      <Check className="h-3 w-3" /> Saved
                    </span>
                  ) : saveState === "local" ? (
                    <span className="text-amber-600" title="Couldn't reach the server — your answers are kept on this device">
                      Saved on this device
                    </span>
                  ) : (
                    left > 0 && <span>{left} left</span>
                  )}
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-muted">
                  <motion.div className="h-1.5 rounded-full bg-primary" animate={{ width: `${(answered / total) * 100}%` }} />
                </div>
              </div>
            ) : marking || !allMarked ? (
              <div className="flex items-center gap-2 text-sm font-medium text-[#f7861e]">
                <motion.span animate={{ rotate: [0, -12, 0, 12, 0] }} transition={{ repeat: Infinity, duration: 0.8 }}>
                  <PenLine className="h-4 w-4" />
                </motion.span>
                Marking your paper…
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`rounded-full px-2.5 py-0.5 font-semibold text-white ${pct >= 50 ? "bg-emerald-600" : "bg-red-600"}`}>
                  {grade.score}/{grade.max} · {pct}%
                </span>
                Submitted — tap the ! marks to see why
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              </div>
            )}
          </div>

          {/* zoom */}
          <div className="flex items-center rounded-md border bg-background">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(-0.1)} disabled={marking || zoom <= MIN_Z} aria-label="Zoom out">
              <ZoomOut className="h-4 w-4" />
            </Button>
            <button
              type="button"
              onClick={() => {
                userZoomed.current = false;
                setLayout("column");
                setZoom(fitWidth());
              }}
              disabled={marking}
              title="Fit to width"
              className="w-11 text-center text-xs font-semibold tabular-nums hover:text-primary sm:w-12"
            >
              {Math.round(zoom * 100)}%
            </button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(0.1)} disabled={marking || zoom >= MAX_Z} aria-label="Zoom in">
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden h-8 w-8 border-l sm:inline-flex"
              onClick={() => {
                userZoomed.current = true;
                showWhole();
              }}
              disabled={marking}
              title="Show the whole paper"
              aria-label="Show the whole paper"
            >
              <Shrink className="h-4 w-4" />
            </Button>
          </div>

          {/* a student on an activity with an open model answer: switch between solving and the model answer */}
          {!isAdmin && def.studentModel && (
            <Button
              size="sm"
              variant="outline"
              className={`px-2.5 sm:px-3 ${showModel ? "" : "border-sky-300 text-sky-700 hover:bg-sky-50 hover:text-sky-800"}`}
              onClick={() => switchView(!showModel)}
              disabled={loading || marking}
              aria-label={showModel ? "Back to my paper" : "Model answer"}
            >
              {showModel ? <PenLine className="h-4 w-4 sm:mr-1.5" /> : <Eye className="h-4 w-4 sm:mr-1.5" />}
              <span className="hidden sm:inline">{showModel ? "My paper" : "Model answer"}</span>
            </Button>
          )}

          {showModel ? (
            <Button size="sm" variant="outline" className="px-2.5 sm:px-3" onClick={downloadModel} disabled={pdfBusy || loading} aria-label="Model answer (PDF)">
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin sm:mr-1.5" /> : <Download className="h-4 w-4 sm:mr-1.5" />}
              <span className="hidden sm:inline">Model answer (PDF)</span>
            </Button>
          ) : def.retake && allMarked && !marking ? (
            <Button size="sm" variant="outline" className="px-2.5 sm:px-3" onClick={tryAgain} disabled={saving} aria-label="Try again">
              <RotateCcw className="h-4 w-4 sm:mr-1.5" /> <span className="hidden sm:inline">Try again</span>
            </Button>
          ) : !grade && !marking ? (
            <Button size="sm" className="px-2.5 sm:px-3" onClick={() => setConfirm(true)} disabled={!canSubmit} title={left ? `Answer all questions first (${left} left)` : undefined} aria-label="Submit">
              <Send className="h-4 w-4 sm:mr-1.5" /> <span className="hidden sm:inline">Submit</span>
            </Button>
          ) : null}
        </header>

        {/* ── the A4 sheets ── */}
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const room = el.scrollHeight - el.clientHeight;
            scrollFrac.current = room > 0 ? el.scrollTop / room : 0; // remembered with the draft
          }}
          className="relative min-h-0 flex-1 overflow-auto overscroll-contain bg-slate-200/70 dark:bg-slate-900"
          style={{ touchAction: "pan-x pan-y" }}
        >
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div ref={paperRef} className="relative mx-auto my-3 sm:my-5" style={{ width: stack.w * zoom, height: stack.h * zoom, transition: `width ${zoomAnim}, height ${zoomAnim}` }}>
              <div className="absolute left-0 top-0 origin-top-left" style={{ width: stack.w, transform: `scale(${zoom})`, transition: `transform ${zoomAnim}` }}>
                <ActivityPaper
                  def={def}
                  answers={answers}
                  grade={grade}
                  revealed={revealed}
                  locked={locked}
                  seed={`${uid}:${def.id}`}
                  dnd={dnd}
                  setAnswer={setAnswer}
                  layout={layout}
                  endSlot={showModel ? undefined : endSlot}
                  model={showModel}
                />
              </div>
            </div>
          )}
        </div>
        {touchHint && (
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-full bg-[#16164f]/90 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur"
            >
              Pinch with two fingers to zoom the paper
            </motion.div>
          </div>
        )}
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your answers?</AlertDialogTitle>
            <AlertDialogDescription>
              {isAdmin
                ? "Preview mode — nothing is saved."
                : def.retake
                ? "After you submit, the paper is marked. You can try the activity again afterwards."
                : "You have one attempt. After you submit, the paper is marked and your answers can't be changed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Check again</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Submit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
