"use client";

/* =========================================================
 * Final Revision: review for the mock exam (90 random
 * questions from the 720-question bank).
 *
 * The bank is grouped into "question families" (one idea,
 * many wordings). Students play 8 missions (two lessons each).
 * Each family shows ONE question; after answering, the clue
 * words in the question light up, with the rule and the usual
 * mix-up. Wrong families come back at the end of the mission
 * with different wording ("second chance") and stay in the
 * mistakes notebook until answered right twice.
 * ========================================================= */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ArrowRight,
  BookA,
  BookOpenCheck,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Flame,
  KeyRound,
  Layers,
  Loader2,
  Moon,
  NotebookPen,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Target,
  Timer,
  TriangleAlert,
  Trophy,
  X,
  Zap,
} from "lucide-react";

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
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import {
  CLEAR_AFTER,
  clueHits,
  clueRegex,
  emptyState,
  FAMILIES,
  familyById,
  isRight,
  isTrap,
  makeItem,
  MISSIONS,
  missionFamilies,
  missionMinutes,
  missionProgress,
  MOCK_SIZE,
  newer,
  nextMission,
  pickQuestion,
  QUESTION,
  rankFor,
  readiness,
  recordAnswer,
  shuffle,
  SPRINT_SIZE,
  sprintItems,
  starsFor,
  weakFamilies,
  withSummary,
  xpFor,
  type Family,
  type Item,
  type Mission,
  type RevisionState,
} from "@/lib/revision/engine";
import { LESSONS } from "@/lib/activities/lessons";
import { abbrevsIn, type Abbrev } from "@/lib/revision/glossary";
import { getRevision, readLocalRevision, saveRevision, writeLocalRevision } from "@/services/revision-service";

const NAVY = "bg-gradient-to-br from-[hsl(230_55%_16%)] via-[hsl(231_50%_24%)] to-[hsl(232_45%_34%)]";
const LETTERS = "ABCDEF";
const lessonTitle = (n: number) => LESSONS.find((l) => l.n === n)?.title ?? `Lesson ${n}`;

type RunKind = "mission" | "notebook" | "sprint";
type Log = { fam: string; qn: number; picked: number[]; right: boolean; retry: boolean; trap: boolean; dodged: boolean; ph: "main" | "retry" };
type Run = {
  kind: RunKind;
  mission?: Mission;
  items: Item[];
  idx: number;
  phase: "main" | "retry";
  log: Log[];
  streak: number;
  bestStreak: number;
  xp: number;
  started: number;
};
type Screen = { k: "hub" } | { k: "play"; run: Run } | { k: "break"; run: Run; missed: string[] } | { k: "result"; run: Run } | { k: "notebook" };
type SaveState = "idle" | "saving" | "saved" | "local";

/* =========================================================
 * Root
 * ========================================================= */

export function RevisionApp() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<RevisionState>(emptyState);
  const [loaded, setLoaded] = useState(false);
  const [save, setSave] = useState<SaveState>("idle");
  const [screen, setScreen] = useState<Screen>({ k: "hub" });
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    if (!authLoading && !user) router.replace("/");
  }, [authLoading, user, router]);

  // load: the newer of this device's copy and the account's copy
  useEffect(() => {
    if (!user) return;
    const local = readLocalRevision(user.uid);
    getRevision(user.uid)
      .catch(() => null)
      .then((remote) => setState(newer(local, remote) ?? emptyState()))
      .finally(() => setLoaded(true));
  }, [user]);

  const flush = useCallback(() => {
    if (!user || !dirty.current) return;
    dirty.current = false;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setSave("saving");
    // offline, Firestore keeps the write pending: say it's on this device after 8 s
    const slow = setTimeout(() => setSave((v) => (v === "saving" ? "local" : v)), 8000);
    saveRevision(user.uid, withSummary(latest.current))
      .then(() => setSave("saved"))
      .catch(() => setSave("local"))
      .finally(() => clearTimeout(slow));
  }, [user]);

  // save: this device at once, the account 1.2 s after the last change
  useEffect(() => {
    if (!user || !loaded || !dirty.current) return;
    writeLocalRevision(user.uid, withSummary(state));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1200);
  }, [state, user, loaded, flush]);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const update = useCallback((fn: (s: RevisionState) => RevisionState) => {
    dirty.current = true;
    setState(fn);
  }, []);

  /* ---------- starting runs ---------- */

  const itemFor = (s: RevisionState, f: Family) => makeItem(f.id, pickQuestion(f, s.fam[f.id], s.fam[f.id]?.seen.at(-1)));
  const newRun = (kind: RunKind, items: Item[], mission?: Mission): Run => ({
    kind,
    mission,
    items,
    idx: 0,
    phase: "main",
    log: [],
    streak: 0,
    bestStreak: 0,
    xp: 0,
    started: Date.now(),
  });

  const startMission = (m: Mission) => {
    // lesson order, families shuffled inside each lesson
    const fams = [m.lessons[0], m.lessons[1]].flatMap((ch) => shuffle(missionFamilies(m).filter((f) => f.ch === ch)));
    setScreen({ k: "play", run: newRun("mission", fams.map((f) => itemFor(state, f)), m) });
  };
  const startNotebook = () => {
    const fams = shuffle(weakFamilies(state));
    if (fams.length) setScreen({ k: "play", run: newRun("notebook", fams.map((f) => itemFor(state, f))) });
  };
  const startSprint = () => setScreen({ k: "play", run: newRun("sprint", sprintItems()) });

  /* ---------- answering ---------- */

  const answer = (run: Run, picked: number[]): Log => {
    const item = run.items[run.idx];
    const q = QUESTION.get(item.qn)!;
    const f = familyById.get(item.fam)!;
    const right = isRight(q, picked);
    const trap = !right && picked.some((p) => !q.a.includes(p) && isTrap(f, q.o[p]));
    const dodged = right && item.order.some((i) => !q.a.includes(i) && isTrap(f, q.o[i]));
    const retry = run.phase === "retry" || run.kind === "notebook";
    const streak = right ? run.streak + 1 : 0;
    const gain = right ? (run.kind === "sprint" ? 5 : xpFor(streak, retry)) : 0;
    const log: Log = { fam: f.id, qn: q.n, picked, right, retry, trap, dodged, ph: run.phase };
    update((s) => {
      const n = recordAnswer(s, f.id, q.n, right);
      return { ...n, xp: n.xp + gain, bestStreak: Math.max(n.bestStreak, streak) };
    });
    setScreen({
      k: "play",
      run: { ...run, log: [...run.log, log], streak, bestStreak: Math.max(run.bestStreak, streak), xp: run.xp + gain },
    });
    return log;
  };

  const finish = (run: Run) => {
    if (run.kind === "mission" && run.mission) {
      const main = run.log.filter((l) => l.ph === "main");
      const right = main.filter((l) => l.right).length;
      const pct = main.length ? Math.round((right / main.length) * 100) : 0;
      const stars = starsFor(right, main.length);
      const id = run.mission.id;
      update((s) => {
        const prev = s.mis[id];
        return {
          ...s,
          mis: { ...s.mis, [id]: { stars: Math.max(prev?.stars ?? 0, stars), best: Math.max(prev?.best ?? 0, pct), plays: (prev?.plays ?? 0) + 1 } },
          at: Date.now(),
        };
      });
    }
    if (run.kind === "sprint") {
      const right = run.log.filter((l) => l.right).length;
      update((s) => ({ ...s, sprint: { best: Math.max(s.sprint.best, right), plays: s.sprint.plays + 1 }, at: Date.now() }));
    }
    setScreen({ k: "result", run });
  };

  const next = (run: Run) => {
    if (run.idx + 1 < run.items.length) return setScreen({ k: "play", run: { ...run, idx: run.idx + 1 } });
    if (run.kind === "mission" && run.phase === "main") {
      const missed = [...new Set(run.log.filter((l) => !l.right).map((l) => l.fam))];
      if (missed.length) return setScreen({ k: "break", run, missed });
    }
    finish(run);
  };

  const startRetry = (run: Run, missed: string[]) => {
    const items = shuffle(missed).map((id) => {
      const used = run.log.filter((l) => l.fam === id).map((l) => l.qn);
      const f = familyById.get(id)!;
      return makeItem(id, pickQuestion(f, state.fam[id], used.at(-1)));
    });
    setScreen({ k: "play", run: { ...run, items, idx: 0, phase: "retry", streak: 0 } });
  };

  if (authLoading || !user || !loaded) {
    return (
      <div className="rev-soft flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="rev-soft min-h-dvh bg-background bg-[radial-gradient(1200px_600px_at_50%_-200px,hsl(230_60%_95%),transparent)] text-foreground dark:bg-[radial-gradient(1000px_500px_at_50%_-200px,hsl(230_30%_24%),transparent)]">
      {screen.k === "play" ? (
        <Player
          key={`${screen.run.phase}-${screen.run.idx}-${screen.run.started}`}
          run={screen.run}
          onAnswer={(picked) => answer(screen.run, picked)}
          onNext={(run) => next(run)}
          onExit={() => setScreen({ k: "hub" })}
        />
      ) : (
        <>
          <TopBar xp={state.xp} save={save} onHome={screen.k !== "hub" ? () => setScreen({ k: "hub" }) : undefined} />
          <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
            {screen.k === "hub" && (
              <Hub state={state} onMission={startMission} onNotebook={() => setScreen({ k: "notebook" })} onSprint={startSprint} />
            )}
            {screen.k === "break" && (
              <SecondChance run={screen.run} missed={screen.missed} onGo={() => startRetry(screen.run, screen.missed)} onSkip={() => finish(screen.run)} />
            )}
            {screen.k === "result" && (
              <Result
                run={screen.run}
                state={state}
                onHome={() => setScreen({ k: "hub" })}
                onMission={startMission}
                onNotebook={startNotebook}
                onSprint={startSprint}
              />
            )}
            {screen.k === "notebook" && <Notebook state={state} onPractice={startNotebook} onHome={() => setScreen({ k: "hub" })} />}
          </main>
        </>
      )}
    </div>
  );
}

/* =========================================================
 * Shared bits
 * ========================================================= */

function TopBar({ xp, save, onHome }: { xp: number; save: SaveState; onHome?: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        {onHome ? (
          <Button variant="ghost" size="sm" className="-ml-2 gap-1.5" onClick={onHome}>
            <ArrowLeft className="h-4 w-4" /> Missions
          </Button>
        ) : (
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
            <Link href="/dashboard/activities">
              <ArrowLeft className="h-4 w-4" /> Activities
            </Link>
          </Button>
        )}
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 font-semibold">
          <Target className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate">Final Revision</span>
        </div>
        <SaveBadge save={save} />
        <span className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
          <Zap className="h-3.5 w-3.5" /> {xp} XP
        </span>
        <ThemeToggle />
      </div>
    </header>
  );
}

/** light / dark switch: follows the device until the student picks one (saved for the whole site) */
function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-full" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={label} title={label}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? "sun" : "moon"}
          initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="flex"
        >
          {dark ? <Sun className="h-[18px] w-[18px] text-amber-300" /> : <Moon className="h-[18px] w-[18px] text-[hsl(230_50%_35%)]" />}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}

/** a burst that waits for the third star to land */
function DelayedBurst() {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 950);
    return () => clearTimeout(t);
  }, []);
  return go ? <Burst count={18} className="left-1/2 top-1/2" /> : null;
}

/* ---------- streaks ---------- */

const STREAK_MARKS = [3, 5, 8, 12, 16, 20, 25];
function streakTier(n: number) {
  if (n >= 12) return { name: "Legendary", badge: "bg-gradient-to-r from-fuchsia-500 to-violet-500 text-white shadow-md shadow-fuchsia-500/40" };
  if (n >= 8) return { name: "Unstoppable", badge: "bg-gradient-to-r from-rose-500 to-fuchsia-500 text-white shadow-md shadow-rose-500/40" };
  if (n >= 5) return { name: "On fire", badge: "bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/40" };
  if (n >= 3) return { name: "Hot streak", badge: "bg-orange-500 text-white shadow-sm shadow-orange-500/30" };
  return null;
}
const PRAISE = ["Correct!", "Nice!", "Spot on!", "Exactly!", "Well done!"];

/** a short burst of dots: transforms + opacity only, unmounts itself, skipped for reduced motion */
function Burst({ count = 14, className }: { count?: number; className?: string }) {
  const reduce = useReducedMotion();
  const [alive, setAlive] = useState(true);
  const dots = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const d = 38 + Math.random() * 34;
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, c: ["#f59e0b", "#f97316", "#f43f5e", "#10b981", "#facc15", "#8b5cf6"][i % 6], s: 5 + Math.round(Math.random() * 4) };
      }),
    [count],
  );
  useEffect(() => {
    const t = setTimeout(() => setAlive(false), 1000);
    return () => clearTimeout(t);
  }, []);
  if (reduce || !alive) return null;
  return (
    <span aria-hidden className={cn("pointer-events-none absolute h-0 w-0", className)}>
      {dots.map((d, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: d.s, height: d.s, background: d.c, left: -d.s / 2, top: -d.s / 2 }}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
          animate={{ x: d.x, y: d.y, scale: 1, opacity: 0 }}
          transition={{ duration: 0.85, ease: [0.2, 0.7, 0.3, 1] }}
        />
      ))}
    </span>
  );
}

function SaveBadge({ save }: { save: SaveState }) {
  if (save === "idle") return null;
  const map = {
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: "Saving…" },
    saved: { icon: <Cloud className="h-3.5 w-3.5" />, text: "Saved" },
    local: { icon: <CloudOff className="h-3.5 w-3.5" />, text: "Saved on this device" },
  } as const;
  const m = map[save];
  return (
    <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex" title={m.text}>
      {m.icon} {m.text}
    </span>
  );
}

function Ring({ pct, size = 132, stroke = 11, children }: { pct: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-white/[.12]" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#revRing)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * Math.min(100, pct)) / 100 }}
          transition={{ duration: 1.1, ease: "easeOut" }}
        />
        <defs>
          <linearGradient id="revRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(32 98% 60%)" />
            <stop offset="100%" stopColor="hsl(45 96% 62%)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

function Stars({ n, size = "h-4 w-4", animate = false }: { n: number; size?: string; animate?: boolean }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3].map((i) => (
        <motion.span
          key={i}
          initial={animate ? { scale: 0, rotate: -40 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: animate ? 0.25 + i * 0.22 : 0, type: "spring", stiffness: 260, damping: 14 }}
        >
          <Star className={cn(size, i <= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30")} />
        </motion.span>
      ))}
    </span>
  );
}

function NeedPips({ need }: { need: number }) {
  const done = CLEAR_AFTER - need;
  return (
    <span className="flex items-center gap-1" title={`${done} of ${CLEAR_AFTER} right answers`}>
      {Array.from({ length: CLEAR_AFTER }, (_, i) => (
        <span key={i} className={cn("h-2 w-2 rounded-full", i < done ? "bg-emerald-500" : "bg-muted-foreground/25")} />
      ))}
    </span>
  );
}

/** a family's rule card (used on results and in the notebook) */
function RuleCard({ f, status, need, defaultOpen = false }: { f: Family; status?: "ok" | "weak"; need?: number; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("rounded-xl border bg-card", status === "weak" ? "border-rose-300/60 dark:border-rose-500/30" : "border-border/70")}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
            status === "ok" ? "bg-emerald-500 text-white" : status === "weak" ? "bg-rose-500 text-white" : "bg-muted text-muted-foreground",
          )}
        >
          {status === "ok" ? <Check className="h-4 w-4" strokeWidth={3} /> : status === "weak" ? <X className="h-4 w-4" strokeWidth={3} /> : f.ch}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{f.title}</span>
          <span className="block text-[11px] text-muted-foreground">Lesson {f.ch} · {f.q.length} questions in the bank</span>
        </span>
        {status === "weak" && need !== undefined && <NeedPips need={need} />}
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-2 border-t px-3.5 py-3 text-sm">
              <ul className="space-y-1">
                {f.rule.map((r) => (
                  <li key={r} className="flex gap-2">
                    <BookOpenCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
              {f.trap && (
                <p className="flex gap-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[13px] text-amber-900 dark:text-amber-200">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    <b>Usual mix-up:</b> {f.trap.o[0]} — {f.trap.why}
                  </span>
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* =========================================================
 * Hub (mission map)
 * ========================================================= */

function Hub({ state, onMission, onNotebook, onSprint }: { state: RevisionState; onMission: (m: Mission) => void; onNotebook: () => void; onSprint: () => void }) {
  const r = readiness(state);
  const rank = rankFor(r.pct);
  const weak = weakFamilies(state).length;
  const upNext = nextMission(state);
  const started = Object.keys(state.fam).length > 0;

  return (
    <div className="space-y-8">
      {/* readiness banner */}
      <section className={cn("relative overflow-hidden rounded-3xl p-5 text-white shadow-xl shadow-[hsl(230_50%_25%/0.25)] sm:p-7", NAVY)}>
        <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 left-10 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <Ring pct={r.pct}>
            <span className="text-3xl font-black tabular-nums">{r.pct}%</span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-white/70">mock ready</span>
          </Ring>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-[hsl(230_55%_16%)]">{rank.name}</span>
              <span className="text-xs text-white/70">Mock exam: {MOCK_SIZE} random questions from the bank</span>
            </div>
            <h1 className="text-2xl font-black leading-tight sm:text-3xl">
              {started ? (
                <>
                  You&apos;d get about <span className="text-accent">{r.predicted}</span> / {MOCK_SIZE} right today
                </>
              ) : (
                <>Get ready for the mock exam</>
              )}
            </h1>
            <p className="max-w-xl text-sm text-white/75">
              The bank&apos;s 720 questions boil down to {FAMILIES.length} ideas. Learn each idea once and every wording of it is yours.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
              <MiniStat icon={<Layers className="h-4 w-4" />} label="Families mastered" value={`${r.mastered}/${r.total}`} />
              <MiniStat icon={<NotebookPen className="h-4 w-4" />} label="In notebook" value={String(weak)} />
              <MiniStat icon={<Flame className="h-4 w-4" />} label="Best streak" value={String(state.bestStreak)} />
              <MiniStat icon={<Timer className="h-4 w-4" />} label="Best sprint" value={state.sprint.plays ? `${state.sprint.best}/${SPRINT_SIZE}` : "—"} />
            </div>
          </div>

          <div className="flex flex-col gap-2 md:w-56">
            {upNext ? (
              <Button size="lg" className="h-12 rounded-xl bg-accent text-base font-bold text-[hsl(230_55%_16%)] shadow-lg hover:bg-accent/90" onClick={() => onMission(upNext)}>
                <Play className="mr-1.5 h-5 w-5 fill-current" /> {started ? "Continue" : "Start"}: Mission {upNext.n}
              </Button>
            ) : (
              <div className="rounded-xl bg-white/10 px-3 py-2.5 text-center text-sm font-semibold">
                <Trophy className="mx-auto mb-1 h-5 w-5 text-accent" /> All 8 missions played
              </div>
            )}
            <Button variant="secondary" className="h-10 rounded-xl bg-white/[.12] text-white hover:bg-white/20" onClick={onNotebook}>
              <NotebookPen className="mr-1.5 h-4 w-4" /> Mistakes notebook
              {weak > 0 && <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 text-xs font-bold">{weak}</span>}
            </Button>
            <Button variant="secondary" className="h-10 rounded-xl bg-white/[.12] text-white hover:bg-white/20" onClick={onSprint}>
              <Timer className="mr-1.5 h-4 w-4" /> Mock sprint · {SPRINT_SIZE} Q
            </Button>
          </div>
        </div>
      </section>

      {/* how it works */}
      <section className="grid gap-3 sm:grid-cols-3">
        <HowStep n={1} icon={<Target className="h-4 w-4" />} title="Answer one question per idea" text="Each card is a real question from the bank." />
        <HowStep n={2} icon={<KeyRound className="h-4 w-4" />} title="See the clue light up" text="The words that give the answer away are highlighted, with the rule." />
        <HowStep n={3} icon={<RotateCcw className="h-4 w-4" />} title="Mistakes come back" text="Reworded, until you get them right twice." />
      </section>

      {/* missions */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-lg font-bold">Missions</h2>
          <span className="text-xs text-muted-foreground">About {MISSIONS.reduce((n, m) => n + missionMinutes(m), 0)} minutes in total</span>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {MISSIONS.map((m) => (
            <MissionCard key={m.id} m={m} state={state} isNext={upNext?.id === m.id} onPlay={() => onMission(m)} />
          ))}
        </ol>
      </section>
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
      <div className="flex items-center gap-1.5 text-[11px] text-white/70">
        {icon} {label}
      </div>
      <div className="text-lg font-bold tabular-nums">{value}</div>
    </div>
  );
}

function HowStep({ n, icon, title, text }: { n: number; icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card p-3.5 shadow-sm">
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[hsl(230_50%_28%)] to-[hsl(230_55%_16%)] text-accent">
        {icon}
        <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-[hsl(230_55%_16%)]">{n}</span>
      </span>
      <div className="min-w-0">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{text}</div>
      </div>
    </div>
  );
}

function MissionCard({ m, state, isNext, onPlay }: { m: Mission; state: RevisionState; isNext: boolean; onPlay: () => void }) {
  const p = missionProgress(state, m);
  const ms = state.mis[m.id];
  const pct = Math.round((p.mastered / p.total) * 100);
  const done = !!ms?.plays;
  return (
    <li
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.08)]",
        isNext ? "border-accent/60 ring-2 ring-accent/30" : done ? "border-emerald-400/50" : "border-border/70 hover:border-accent/40",
      )}
    >
      <div className={cn("relative min-h-[104px] px-4 pb-3 pt-4 text-white", NAVY)}>
        <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-accent/25 blur-2xl" />
        <div className="relative flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">Mission {m.n}</div>
            <div className="text-base font-bold leading-snug">{m.title}</div>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-lg font-black ring-1 ring-white/15">
            {done ? <Check className="h-5 w-5 text-emerald-300" strokeWidth={3} /> : m.n}
          </span>
        </div>
        <div className="relative mt-1 text-xs text-white/70">
          Lessons {m.lessons[0]}–{m.lessons[1]}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1 text-xs text-muted-foreground">
          <div className="line-clamp-1">{lessonTitle(m.lessons[0])}</div>
          <div className="line-clamp-1">{lessonTitle(m.lessons[1])}</div>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {p.total} families · ~{missionMinutes(m)} min
          </span>
          <Stars n={ms?.stars ?? 0} />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
            <span>{p.mastered} mastered</span>
            {p.weak > 0 && <span className="text-rose-600">{p.weak} in notebook</span>}
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} />
          </div>
        </div>
        <Button size="sm" className={cn("mt-auto rounded-xl", isNext && "bg-accent text-[hsl(230_55%_16%)] hover:bg-accent/90")} variant={done && !isNext ? "outline" : "default"} onClick={onPlay}>
          {done ? <RotateCcw className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
          {done ? "Play again" : "Start"}
        </Button>
      </div>
    </li>
  );
}

/* =========================================================
 * Player (one question at a time)
 * ========================================================= */

function Player({ run, onAnswer, onNext, onExit }: { run: Run; onAnswer: (picked: number[]) => Log; onNext: (run: Run) => void; onExit: () => void }) {
  const item = run.items[run.idx];
  const q = QUESTION.get(item.qn)!;
  const f = familyById.get(item.fam)!;
  const multi = q.a.length > 1;
  const sprint = run.kind === "sprint";
  const [picked, setPicked] = useState<number[]>([]);
  const [log, setLog] = useState<Log | null>(null);
  const [leave, setLeave] = useState(false);
  const revealed = !!log && !sprint;

  // the run as it is after this answer (the parent keeps the real copy)
  const runRef = useRef(run);
  runRef.current = run;

  const submit = useCallback(
    (sel: number[]) => {
      if (log) return;
      setPicked(sel);
      setLog(onAnswer(sel));
    },
    [log, onAnswer],
  );

  const choose = useCallback(
    (i: number) => {
      if (log) return;
      if (sprint) return setPicked((p) => (multi ? (p.includes(i) ? p.filter((x) => x !== i) : p.length < q.a.length ? [...p, i] : p) : [i]));
      if (!multi) return submit([i]);
      setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length < q.a.length ? [...p, i] : p));
    },
    [log, sprint, multi, q.a.length, submit],
  );

  const canCheck = !log && picked.length === q.a.length;
  const goNext = useCallback(() => onNext(runRef.current), [onNext]);

  const primary = useCallback(() => {
    if (sprint) {
      if (!log && picked.length === q.a.length) {
        setLog(onAnswer(picked));
      }
      return;
    }
    if (!log && multi && canCheck) return submit(picked);
    if (log) goNext();
  }, [sprint, log, picked, q.a.length, onAnswer, multi, canCheck, submit, goNext]);

  // in a sprint, move on as soon as the answer is recorded
  useEffect(() => {
    if (sprint && log) goNext();
  }, [sprint, log, goNext]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (leave || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const byNum = "123456".indexOf(k);
      const byLetter = "abcdef".indexOf(k);
      const pos = byNum >= 0 ? byNum : byLetter;
      if (pos >= 0 && pos < item.order.length) {
        e.preventDefault();
        choose(item.order[pos]);
      } else if (e.key === "Enter") {
        e.preventDefault();
        primary();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item.order, choose, primary, leave]);

  const total = run.items.length;
  const title =
    run.kind === "mission" ? (run.phase === "retry" ? "Second chance" : `Mission ${run.mission?.n} · ${run.mission?.title}`) : run.kind === "notebook" ? "Mistakes notebook" : "Mock sprint";

  const reduce = useReducedMotion();
  const tier = sprint ? null : streakTier(run.streak);
  const milestone = revealed && !!log?.right && (STREAK_MARKS.includes(run.streak) || (run.streak > 25 && run.streak % 5 === 0));
  const praise = PRAISE[q.n % PRAISE.length];

  const phaseLogs = run.log.filter((l) => l.ph === run.phase);
  const hits = revealed ? clueHits(f, q.q) : [];
  const trapShown = revealed && f.trap ? item.order.find((i) => !q.a.includes(i) && isTrap(f, q.o[i])) : undefined;
  const pickedTrap = revealed && log?.trap ? picked.find((p) => !q.a.includes(p) && isTrap(f, q.o[p])) : undefined;
  const abbrs = useMemo(() => abbrevsIn([q.q, ...q.o, ...f.rule, f.trap?.why ?? ""]), [q, f]);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-3 px-4">
          <Button variant="ghost" size="icon" className="-ml-2 shrink-0" onClick={() => (run.log.length ? setLeave(true) : onExit())} aria-label="Leave">
            <X className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={cn("truncate font-semibold", run.phase === "retry" && "text-rose-600")}>{title}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {run.idx + 1} / {total}
              </span>
            </div>
            <div className="mt-1.5 flex gap-0.5">
              {run.items.map((_, i) => {
                const done = phaseLogs[i];
                return (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      done ? (sprint ? "bg-sky-500" : done.right ? "bg-emerald-500" : "bg-rose-500") : i === run.idx ? "bg-accent" : "bg-muted",
                    )}
                  />
                );
              })}
            </div>
          </div>
          {!sprint && (
            <motion.span
              key={run.streak}
              initial={{ scale: run.streak ? 1.35 : 1 }}
              animate={{ scale: 1 }}
              className={cn("relative flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold", tier?.badge ?? "bg-muted text-muted-foreground")}
              title={tier ? `${tier.name}: ${run.streak} in a row` : "Streak"}
            >
              <motion.span
                className="flex"
                animate={tier && !reduce ? { rotate: [-6, 6, -6], scale: [1, 1.15, 1] } : undefined}
                transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
              >
                <Flame className={cn("h-3.5 w-3.5", tier && "fill-yellow-200/70")} />
              </motion.span>
              {run.streak}
              {milestone && <Burst count={10} className="left-1/2 top-1/2" />}
            </motion.span>
          )}
          <span className="hidden shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-bold text-amber-700 min-[380px]:flex dark:text-amber-300">
            <Zap className="h-3.5 w-3.5" /> +{run.xp}
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-32 pt-5">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          {/* question card */}
          <div
            className={cn(
              "relative rounded-2xl border bg-card p-4 shadow-sm transition-colors sm:p-6",
              revealed && log?.right && "border-emerald-400/70 shadow-emerald-500/10",
              revealed && log?.right && tier && "shadow-lg shadow-orange-500/15 ring-2 ring-orange-400/30",
              revealed && log && !log.right && "border-rose-400/70",
            )}
          >
            {/* streak milestone: a quick ribbon + dots, then it stays as a small chip */}
            <AnimatePresence>
              {milestone && tier && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 380, damping: 18 }}
                  className="pointer-events-none absolute inset-x-0 -top-3.5 z-10 flex justify-center"
                >
                  <span className={cn("relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-black uppercase tracking-wide", tier.badge)}>
                    <Flame className="h-3.5 w-3.5 fill-yellow-200/70" /> {tier.name} · {run.streak} in a row
                    <Burst className="left-1/2 top-1/2" />
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-[hsl(230_55%_16%)] px-2.5 py-0.5 text-white dark:bg-white/15">Lesson {f.ch}</span>
              {revealed && (
                <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="rounded-full bg-amber-400/25 px-2.5 py-0.5 text-amber-900 dark:text-amber-200">
                  {f.title}
                </motion.span>
              )}
              {multi && <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-sky-700 dark:text-sky-300">Select {q.a.length}</span>}
              {run.phase === "retry" && <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-rose-700 dark:text-rose-300">New wording</span>}
            </div>

            <p className="text-[15px] leading-relaxed sm:text-base">
              <Highlighted text={q.q} f={f} on={revealed} />
            </p>

            <div className="mt-4 space-y-2">
              {item.order.map((oi, pos) => {
                const isPicked = picked.includes(oi);
                const correct = q.a.includes(oi);
                const state = !revealed ? (isPicked ? "picked" : "idle") : correct ? (isPicked ? "right" : "missed") : isPicked ? "wrong" : "dim";
                return (
                  <motion.button
                    key={oi}
                    type="button"
                    disabled={!!log && !sprint}
                    onClick={() => choose(oi)}
                    animate={state === "wrong" ? { x: [0, -6, 6, -4, 4, 0] } : state === "right" ? { scale: [1, 1.02, 1] } : {}}
                    transition={{ duration: 0.4 }}
                    className={cn(
                      "group flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors sm:text-[15px]",
                      state === "idle" && "border-border/80 hover:border-accent/60 hover:bg-accent/5",
                      state === "picked" && "border-sky-500 bg-sky-500/10",
                      state === "right" && "border-emerald-500 bg-emerald-500/[.12]",
                      state === "missed" && "border-emerald-500 border-dashed bg-emerald-500/5",
                      state === "wrong" && "border-rose-500 bg-rose-500/10",
                      state === "dim" && "border-border/60 opacity-60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                        state === "right" || state === "missed"
                          ? "bg-emerald-500 text-white"
                          : state === "wrong"
                          ? "bg-rose-500 text-white"
                          : state === "picked"
                          ? "bg-sky-500 text-white"
                          : "bg-muted text-muted-foreground group-hover:bg-accent/20",
                      )}
                    >
                      {state === "right" || state === "missed" ? <Check className="h-4 w-4" strokeWidth={3} /> : state === "wrong" ? <X className="h-4 w-4" strokeWidth={3} /> : LETTERS[pos]}
                    </span>
                    <span className="min-w-0 flex-1 pt-0.5">{q.o[oi]}</span>
                    {revealed && oi === trapShown && (
                      <span className="mt-0.5 shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">mix-up</span>
                    )}
                  </motion.button>
                );
              })}
            </div>

            {/* +XP pop */}
            <AnimatePresence>
              {revealed && log?.right && (
                <motion.span
                  initial={{ opacity: 0, y: 6, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1, 0], y: -34, scale: 1 }}
                  transition={{ duration: 1.3 }}
                  className="pointer-events-none absolute right-4 top-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-sm font-black text-[hsl(230_55%_16%)] shadow"
                >
                  +{xpFor(run.streak, log.retry)} XP
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* explanation */}
          <AnimatePresence>
            {revealed && log && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-4 space-y-3">
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold",
                    log.right ? "bg-emerald-500/[.12] text-emerald-800 dark:text-emerald-300" : "bg-rose-500/10 text-rose-800 dark:text-rose-300",
                  )}
                >
                  {log.right ? <Sparkles className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                  {log.right
                    ? tier
                      ? `${praise} ${run.streak} in a row 🔥`
                      : praise
                    : run.kind === "mission" && run.phase === "main"
                    ? "Not this time — this idea comes back at the end with new wording."
                    : "Not this time — it stays in your notebook."}
                </div>

                <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                  {hits.length > 0 && (
                    <div className="mb-3">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                        <KeyRound className="h-3.5 w-3.5" /> The clue
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {hits.map((h) => (
                          <span key={h} className="rounded-md bg-yellow-300 px-2 py-0.5 text-sm font-bold text-stone-900 shadow-sm shadow-yellow-500/20">
                            {h}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                    <BookOpenCheck className="h-3.5 w-3.5" /> The rule · {f.title}
                  </div>
                  <ul className="space-y-1.5 text-sm">
                    {f.rule.map((r) => (
                      <li key={r} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                  {f.trap && (log.trap || trapShown !== undefined) && (
                    <div
                      className={cn(
                        "mt-3 flex gap-2 rounded-xl px-3 py-2 text-sm",
                        log.trap ? "bg-rose-500/10 text-rose-900 dark:text-rose-200" : "bg-amber-500/10 text-amber-900 dark:text-amber-200",
                      )}
                    >
                      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <b>
                          {log.trap && pickedTrap !== undefined
                            ? `You picked “${q.o[pickedTrap]}” — the usual mix-up.`
                            : log.right && trapShown !== undefined
                            ? `You dodged “${q.o[trapShown]}” — the usual mix-up!`
                            : trapShown !== undefined
                            ? `Watch out for “${q.o[trapShown]}”.`
                            : "Watch the usual mix-up."}
                        </b>{" "}
                        {f.trap.why}
                      </span>
                    </div>
                  )}
                  <AbbrevList list={abbrs} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>

      {/* bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
          <span className="hidden text-xs text-muted-foreground sm:block">
            {revealed ? "Enter ↵ for the next one" : multi ? `Pick ${q.a.length}, then check` : "Keys 1–4 or A–D work too"}
          </span>
          <div className="ml-auto flex gap-2">
            {sprint ? (
              <Button size="lg" className="h-11 min-w-36 rounded-xl" disabled={picked.length !== q.a.length || !!log} onClick={primary}>
                {run.idx + 1 === total ? "Finish" : "Next"} <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : revealed ? (
              <Button size="lg" className="h-11 min-w-36 rounded-xl bg-[hsl(230_55%_16%)] text-white hover:bg-[hsl(230_55%_22%)] dark:bg-accent dark:text-[hsl(230_55%_16%)] dark:hover:bg-accent/90" onClick={goNext} autoFocus>
                {run.idx + 1 === total ? "Finish" : "Next"} <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : multi ? (
              <Button size="lg" className="h-11 min-w-36 rounded-xl" disabled={!canCheck} onClick={() => submit(picked)}>
                Check <Check className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <span className="py-2.5 text-sm text-muted-foreground">Tap an answer</span>
            )}
          </div>
        </div>
      </div>

      <AlertDialog open={leave} onOpenChange={setLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave this {run.kind === "sprint" ? "sprint" : run.kind === "notebook" ? "practice" : "mission"}?</AlertDialogTitle>
            <AlertDialogDescription>
              {run.kind === "sprint"
                ? "This sprint won't get a score."
                : "Every answer so far is saved and counts. The mission's stars are only given when you finish it."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep going</AlertDialogCancel>
            <AlertDialogAction onClick={onExit}>Leave</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** every abbreviation in the question, its options and the rule: full name + one line */
function AbbrevList({ list }: { list: Abbrev[] }) {
  if (!list.length) return null;
  return (
    <div className="mt-4 border-t border-border/70 pt-3">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
        <BookA className="h-3.5 w-3.5" /> Abbreviations
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        {list.map((a) => (
          <div key={a.k} className="rounded-xl border border-violet-500/15 bg-violet-500/[.05] px-3 py-2">
            <dt className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="rounded-md bg-violet-600 px-1.5 py-px text-xs font-black tracking-wide text-white dark:bg-violet-500">{a.k}</span>
              <span className="text-sm font-semibold leading-snug">{a.full}</span>
            </dt>
            <dd className="mt-1 text-[13px] leading-snug text-muted-foreground">{a.what}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** the question text with the family's clue words highlighted (after answering) */
function Highlighted({ text, f, on }: { text: string; f: Family; on: boolean }) {
  const parts = useMemo(() => {
    const re = clueRegex(f);
    if (!re) return [{ t: text, hit: false }];
    const out: { t: string; hit: boolean }[] = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (!m[0]) continue;
      const i = m.index ?? 0;
      if (i > last) out.push({ t: text.slice(last, i), hit: false });
      out.push({ t: m[0], hit: true });
      last = i + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last), hit: false });
    return out;
  }, [text, f]);

  return (
    <>
      {parts.map((p, i) =>
        p.hit && on ? (
          <motion.mark
            key={i}
            // the yellow sweeps in, the text turns dark, then two soft glow pulses
            initial={{ backgroundSize: "0% 100%", boxShadow: "0 0 0 0px rgba(250,204,21,0)" }}
            animate={{
              backgroundSize: "100% 100%",
              color: "#1c1917",
              boxShadow: ["0 0 0 0px rgba(250,204,21,0.85)", "0 0 0 7px rgba(250,204,21,0)"],
            }}
            transition={{
              default: { duration: 0.45, delay: 0.1 + i * 0.03, ease: "easeOut" },
              boxShadow: { duration: 0.8, delay: 0.5, repeat: 1, ease: "easeOut" },
            }}
            className="rounded-[5px] bg-[linear-gradient(#fde047,#facc15)] bg-no-repeat px-1 py-px font-bold text-inherit [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
          >
            {p.t}
          </motion.mark>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </>
  );
}

/* =========================================================
 * Between the main round and the second chance
 * ========================================================= */

function SecondChance({ run, missed, onGo, onSkip }: { run: Run; missed: string[]; onGo: () => void; onSkip: () => void }) {
  const main = run.log.filter((l) => l.ph === "main");
  const right = main.filter((l) => l.right).length;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl space-y-5 pt-6 text-center">
      <div className={cn("relative overflow-hidden rounded-3xl p-6 text-white shadow-xl", NAVY)}>
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-rose-400/25 blur-3xl" />
        <RotateCcw className="relative mx-auto h-10 w-10 text-accent" />
        <h2 className="relative mt-3 text-2xl font-black">Second chance</h2>
        <p className="relative mt-1 text-sm text-white/80">
          First round: <b>{right}</b> / {main.length} right. {missed.length} {missed.length === 1 ? "idea" : "ideas"} to fix — same idea, different question.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {missed.map((id) => (
          <span key={id} className="rounded-full border border-rose-300/60 bg-rose-500/10 px-3 py-1 text-sm font-medium text-rose-800 dark:text-rose-200">
            {familyById.get(id)?.title}
          </span>
        ))}
      </div>
      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        <Button size="lg" className="h-12 rounded-xl bg-accent px-8 text-base font-bold text-[hsl(230_55%_16%)] hover:bg-accent/90" onClick={onGo} autoFocus>
          <Play className="mr-1.5 h-5 w-5 fill-current" /> Fix them now
        </Button>
        <Button size="lg" variant="ghost" className="h-12 rounded-xl" onClick={onSkip}>
          Later (keep them in the notebook)
        </Button>
      </div>
    </motion.div>
  );
}

/* =========================================================
 * Results
 * ========================================================= */

function Result({
  run,
  state,
  onHome,
  onMission,
  onNotebook,
  onSprint,
}: {
  run: Run;
  state: RevisionState;
  onHome: () => void;
  onMission: (m: Mission) => void;
  onNotebook: () => void;
  onSprint: () => void;
}) {
  const weak = weakFamilies(state).length;
  const r = readiness(state);

  if (run.kind === "sprint") {
    const right = run.log.filter((l) => l.right).length;
    const est = Math.round((right / SPRINT_SIZE) * MOCK_SIZE);
    const mins = Math.max(1, Math.round((Date.now() - run.started) / 60000));
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <ResultBanner
          icon={<Timer className="h-9 w-9 text-accent" />}
          title={`${right} / ${SPRINT_SIZE}`}
          sub={`At this rate you'd score about ${est} / ${MOCK_SIZE} on the mock · ${mins} min`}
        />
        <div className="space-y-2">
          <h3 className="text-sm font-bold">Review the sprint</h3>
          {run.items.map((it, i) => {
            const l = run.log[i];
            const q = QUESTION.get(it.qn)!;
            return <SprintReview key={i} n={i + 1} q={q} picked={l?.picked ?? []} right={!!l?.right} f={familyById.get(it.fam)!} />;
          })}
        </div>
        <ResultActions>
          <Button className="rounded-xl" onClick={onSprint}>
            <RotateCcw className="mr-1.5 h-4 w-4" /> Another sprint
          </Button>
          {weak > 0 && (
            <Button variant="outline" className="rounded-xl" onClick={onNotebook}>
              <NotebookPen className="mr-1.5 h-4 w-4" /> Practice notebook ({weak})
            </Button>
          )}
          <Button variant="ghost" className="rounded-xl" onClick={onHome}>
            Back to missions
          </Button>
        </ResultActions>
      </div>
    );
  }

  const main = run.kind === "mission" ? run.log.filter((l) => l.ph === "main") : run.log;
  const fixed = run.kind === "mission" ? run.log.filter((l) => l.ph === "retry" && l.right).length : 0;
  const right = main.filter((l) => l.right).length;
  const pct = main.length ? Math.round((right / main.length) * 100) : 0;
  const stars = run.kind === "mission" ? starsFor(right, main.length) : 0;
  const dodged = run.log.filter((l) => l.dodged).length;
  const fams = [...new Set(run.log.map((l) => l.fam))].map((id) => familyById.get(id)!);
  const nextM = run.mission ? MISSIONS.find((m) => m.n === run.mission!.n + 1) : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ResultBanner
        icon={
          run.kind === "mission" ? (
            <span className="relative">
              <Stars n={stars} size="h-9 w-9" animate />
              {stars === 3 && <DelayedBurst />}
            </span>
          ) : (
            <NotebookPen className="h-9 w-9 text-accent" />
          )
        }
        title={run.kind === "mission" ? `Mission ${run.mission?.n} complete` : "Notebook practice done"}
        sub={
          run.kind === "mission"
            ? `${right} / ${main.length} right first time (${pct}%)${fixed ? ` · ${fixed} fixed on the second chance` : ""}`
            : `${right} / ${main.length} right · ${weak} still in the notebook`
        }
      >
        <div className="mt-4 grid grid-cols-3 gap-2 text-left">
          <MiniStat icon={<Zap className="h-4 w-4" />} label="XP earned" value={`+${run.xp}`} />
          <MiniStat icon={<Flame className="h-4 w-4" />} label="Best streak" value={String(run.bestStreak)} />
          <MiniStat icon={<TriangleAlert className="h-4 w-4" />} label="Mix-ups dodged" value={String(dodged)} />
        </div>
        <div className="mt-3 text-sm text-white/80">
          Mock readiness now <b className="text-accent">{r.pct}%</b> · about {r.predicted} / {MOCK_SIZE}
        </div>
      </ResultBanner>

      <div className="space-y-2">
        <h3 className="text-sm font-bold">The ideas in this round</h3>
        <p className="text-xs text-muted-foreground">Tap one to read its rule again. Red ones are waiting in your mistakes notebook.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {fams
            .sort((a, b) => Number(state.fam[a.id]?.st === "ok") - Number(state.fam[b.id]?.st === "ok"))
            .map((f) => (
              <RuleCard key={f.id} f={f} status={state.fam[f.id]?.st} need={state.fam[f.id]?.need} />
            ))}
        </div>
      </div>

      <ResultActions>
        {run.kind === "mission" && nextM && (
          <Button className="rounded-xl bg-accent font-bold text-[hsl(230_55%_16%)] hover:bg-accent/90" onClick={() => onMission(nextM)}>
            Mission {nextM.n} <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        )}
        {weak > 0 && (
          <Button variant="outline" className="rounded-xl" onClick={onNotebook}>
            <NotebookPen className="mr-1.5 h-4 w-4" /> Practice notebook ({weak})
          </Button>
        )}
        <Button variant="ghost" className="rounded-xl" onClick={onHome}>
          Back to missions
        </Button>
      </ResultActions>
    </div>
  );
}

function ResultBanner({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children?: ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("relative overflow-hidden rounded-3xl p-6 text-center text-white shadow-xl shadow-[hsl(230_50%_25%/0.25)]", NAVY)}
    >
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/25 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" />
      <div className="relative flex justify-center">{icon}</div>
      <h2 className="relative mt-3 text-2xl font-black sm:text-3xl">{title}</h2>
      <p className="relative mt-1 text-sm text-white/80">{sub}</p>
      <div className="relative">{children}</div>
    </motion.section>
  );
}

function ResultActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-t pt-5 sm:flex-row sm:justify-center">{children}</div>;
}

function SprintReview({ n, q, picked, right, f }: { n: number; q: { q: string; o: string[]; a: number[] }; picked: number[]; right: boolean; f: Family }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("rounded-xl border bg-card", right ? "border-border/70" : "border-rose-300/60 dark:border-rose-500/30")}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left">
        <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white", right ? "bg-emerald-500" : "bg-rose-500")}>
          {right ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm">
            <b className="text-muted-foreground">{n}.</b> {q.q}
          </span>
          {!right && (
            <span className="mt-0.5 block text-xs text-emerald-700 dark:text-emerald-400">Answer: {q.a.map((i) => q.o[i]).join(" + ")}</span>
          )}
        </span>
        <ChevronDown className={cn("mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-2 border-t px-3.5 py-3 text-sm">
          <p className="leading-relaxed">
            <Highlighted text={q.q} f={f} on />
          </p>
          <ul className="space-y-1">
            {q.o.map((o, i) => (
              <li
                key={i}
                className={cn(
                  "rounded-lg px-2.5 py-1",
                  q.a.includes(i) ? "bg-emerald-500/[.12] font-medium" : picked.includes(i) ? "bg-rose-500/10 line-through decoration-rose-500/60" : "text-muted-foreground",
                )}
              >
                {o}
              </li>
            ))}
          </ul>
          <div className="rounded-lg bg-sky-500/[.08] px-2.5 py-2">
            <div className="mb-1 text-xs font-bold text-sky-700 dark:text-sky-300">{f.title}</div>
            <ul className="space-y-0.5 text-[13px]">
              {f.rule.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          </div>
          <AbbrevList list={abbrevsIn([q.q, ...q.o, ...f.rule, f.trap?.why ?? ""])} />
        </div>
      )}
    </div>
  );
}

/* =========================================================
 * Mistakes notebook
 * ========================================================= */

function Notebook({ state, onPractice, onHome }: { state: RevisionState; onPractice: () => void; onHome: () => void }) {
  const weak = weakFamilies(state);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-lg shadow-rose-500/25">
            <NotebookPen className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Mistakes notebook</h1>
            <p className="text-sm text-muted-foreground">Each idea leaves after {CLEAR_AFTER} right answers in a row — with a new question each time.</p>
          </div>
        </div>
        {weak.length > 0 && (
          <Button size="lg" className="rounded-xl bg-accent font-bold text-[hsl(230_55%_16%)] hover:bg-accent/90" onClick={onPractice}>
            <Play className="mr-1.5 h-4 w-4 fill-current" /> Practice all {weak.length}
          </Button>
        )}
      </div>

      {weak.length === 0 ? (
        <div className="rounded-3xl border border-dashed p-10 text-center">
          <Trophy className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-3 text-lg font-bold">Your notebook is empty</h2>
          <p className="mt-1 text-sm text-muted-foreground">Ideas you miss in a mission or a sprint will wait for you here.</p>
          <Button variant="outline" className="mt-4 rounded-xl" onClick={onHome}>
            Back to missions
          </Button>
        </div>
      ) : (
        MISSIONS.map((m) => {
          const list = weak.filter((f) => f.ch >= m.lessons[0] && f.ch <= m.lessons[1]);
          if (!list.length) return null;
          return (
            <section key={m.id} className="space-y-2">
              <h2 className="text-sm font-bold">
                Mission {m.n} · {m.title}
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {list.map((f) => (
                  <RuleCard key={f.id} f={f} status="weak" need={state.fam[f.id]?.need} />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
