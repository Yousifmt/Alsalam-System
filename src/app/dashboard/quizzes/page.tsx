"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/auth-context";

import { BatchGradesDashboard } from "@/components/dashboard/batch-grades-dashboard";
import { PageHeader } from "@/components/dashboard/page-header";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import {
  PlusCircle,
  ArrowRight,
  History,
  BarChart,
  Percent,
  Edit,
  Loader2,
  GripVertical,
  Shield,
  Cpu,
  MoreVertical,
  EyeOff,
  Eye,
  Trash2,
  RefreshCcw,
  KeyRound,
  Archive,
  ArchiveRestore,
  MessageSquareWarning,
  Clock3,
  ShieldCheck,
  ClipboardList,
  ListChecks,
  CheckCircle2,
  ArrowUpToLine,
  ArrowDownToLine,
  Check,
  SquareCheckBig,
  X,
} from "lucide-react";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { orderBetween, orderKey, renumber, sortByQuizOrder } from "@/lib/quiz-order";

import type { Quiz, QuizAppeal, QuizResult } from "@/lib/types";
import {
  getQuizzesForUser,
  getQuizzes,
  getAllResultsForQuiz,
  saveQuizOrder,
  updateQuizFields,
  updateQuizzesFields,
  deleteQuiz,
  deleteQuizzes,
} from "@/services/quiz-service";
import { toast } from "@/hooks/use-toast";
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

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { groupByCourseTag as groupByCourseSafe, normalizeQuizCourse } from "@/utils/quizzes";


/* ────────────────────────────────────────────────────────────────
   Types / constants
──────────────────────────────────────────────────────────────── */
type CourseTag = "security+" | "a+" | "unassigned";
type StudentCourseTag = "security+" | "a+";
type AdminFilter = "all" | "security+" | "a+" | "hidden";

type APlusCore = "core1" | "core2" | "unassigned";
const CORE_ORDER: APlusCore[] = ["core1", "core2", "unassigned"];

type AdminAPlusFilter = "all" | "core1" | "core2" | "unassigned";
type BulkAction = "archive" | "unarchive" | "hide" | "unhide" | "delete";

const COURSE_PASSWORDS: Record<StudentCourseTag, string> = {
  "security+": "sy0-701",
  "a+": "202-1201",
};

const ADMIN_OVERRIDE_CODE = "353535";
const AVG_CONCURRENCY = 6;

/* ────────────────────────────────────────────────────────────────
   Utils
──────────────────────────────────────────────────────────────── */
function normalizeStudentCourseTag(x: any): StudentCourseTag | null {
  const v = (x ?? "").toString().trim().toLowerCase();
  return v === "security+" || v === "a+" ? (v as StudentCourseTag) : null;
}

const isArchived = (q: any) => {
  if (q?.archived === true) return true;
  const s = (q?.status ?? q?.state ?? q?.lifecycle ?? "")
    .toString()
    .trim()
    .toLowerCase();
  return s === "archived" || s === "archive" || q?.isArchived === true || q?.deleted === true;
};

const isHidden = (q: any) => q?.hidden === true;

const courseOf = (q: any): CourseTag => (q?.course as CourseTag) ?? "unassigned";
const coreOf = (q: any): APlusCore => (q?.core as APlusCore) ?? "unassigned";

function computeAverage(results: any[]) {
  if (!results?.length) return null;
  const avg = results.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) / results.length;
  return Math.round(avg);
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const i = nextIndex++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }

  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, () => worker());
  await Promise.all(workers);
  return out;
}

function getLatestAppealFromQuiz(quiz: Quiz): QuizAppeal | null {
  const appeals = (quiz.results ?? [])
    .flatMap((result) => result.appeals ?? [])
    .sort((a, b) => b.createdAt - a.createdAt);

  return appeals[0] ?? null;
}

function getAppealSummary(quiz: Quiz): {
  hasAppeal: boolean;
  pendingCount: number;
  latestAppeal: QuizAppeal | null;
} {
  const allAppeals = (quiz.results ?? []).flatMap((result: QuizResult) => result.appeals ?? []);
  const pendingCount = allAppeals.filter((appeal) => appeal.status === "pending").length;
  const latestAppeal = getLatestAppealFromQuiz(quiz);

  return {
    hasAppeal: allAppeals.length > 0,
    pendingCount,
    latestAppeal,
  };
}

/* ────────────────────────────────────────────────────────────────
   Drag to reorder (admin): works in the grid, by mouse, touch or keyboard
──────────────────────────────────────────────────────────────── */
function SortableQuiz({
  id,
  title,
  selectMode,
  selected,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  selectMode: boolean;
  selected: boolean;
  onToggle: (id: string, shift: boolean) => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: selectMode });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative h-full rounded-2xl transition-shadow ${isDragging ? "z-20 scale-[1.02] opacity-90 shadow-2xl ring-2 ring-accent" : ""} ${
        selected ? "ring-[3px] ring-accent ring-offset-2 ring-offset-background" : ""
      }`}
    >
      {selectMode ? (
        // the whole card becomes one big checkbox
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select ${title}`}
          onClick={(e) => onToggle(id, e.shiftKey)}
          className={`absolute inset-0 z-20 rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            selected ? "bg-accent/10" : "hover:bg-foreground/[.03]"
          }`}
        >
          <span
            // sits exactly over the course icon in the cover
            className={`absolute left-5 top-4 flex h-11 w-11 items-center justify-center rounded-xl border-2 shadow-sm transition-colors ${
              selected ? "border-accent bg-accent text-white" : "border-white/60 bg-[hsl(230_50%_22%)] text-transparent"
            }`}
          >
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
        </button>
      ) : (
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          type="button"
          className="absolute right-4 top-4 z-10 inline-flex h-7 w-7 cursor-grab touch-none items-center justify-center rounded-full bg-white/10 text-white/80 ring-1 ring-white/20 transition hover:bg-white/20 hover:text-white active:cursor-grabbing"
          aria-label="Drag to reorder"
          title="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}
      {children}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Bulk action bar (admin, select mode): fixed at the bottom, works on phones
──────────────────────────────────────────────────────────────── */
function BulkBar({
  count,
  total,
  busy,
  canArchive,
  canUnarchive,
  canHide,
  canUnhide,
  onSelectAll,
  onClear,
  onAction,
  onDone,
}: {
  count: number;
  total: number;
  busy: BulkAction | null;
  canArchive: boolean;
  canUnarchive: boolean;
  canHide: boolean;
  canUnhide: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onAction: (a: BulkAction) => void;
  onDone: () => void;
}) {
  const none = count === 0;
  const act = (a: BulkAction, label: string, Icon: ChipIcon, show: boolean, danger = false) =>
    show ? (
      <Button
        key={a}
        size="sm"
        variant={danger ? "destructive" : "secondary"}
        className="h-9 rounded-xl"
        disabled={none || !!busy}
        onClick={() => onAction(a)}
      >
        {busy === a ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Icon className="mr-1.5 h-4 w-4" />}
        {label}
      </Button>
    ) : null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 p-3 sm:bottom-4 sm:flex sm:justify-center sm:p-0">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl border border-border/70 bg-background/95 p-3 shadow-2xl shadow-[hsl(230_50%_25%/0.25)] backdrop-blur sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <span className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-accent px-2 text-sm font-black text-white">{count}</span>
          <span className="text-sm font-semibold">selected</span>
          <span className="ml-auto flex gap-1 sm:ml-1">
            {count < total ? (
              <Button variant="ghost" size="sm" className="h-8 rounded-lg px-2 text-xs" onClick={onSelectAll} disabled={!!busy}>
                Select all ({total})
              </Button>
            ) : null}
            {count > 0 && (
              <Button variant="ghost" size="sm" className="h-8 rounded-lg px-2 text-xs" onClick={onClear} disabled={!!busy}>
                Clear
              </Button>
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {act("archive", "Archive", Archive, canArchive || none)}
          {act("unarchive", "Unarchive", ArchiveRestore, canUnarchive)}
          {act("hide", "Hide", EyeOff, canHide || none)}
          {act("unhide", "Unhide", Eye, canUnhide)}
          {act("delete", "Delete", Trash2, true, true)}
          <Button size="sm" variant="ghost" className="h-9 rounded-xl" onClick={onDone} disabled={!!busy} aria-label="Leave select mode">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Quiz card pieces
──────────────────────────────────────────────────────────────── */
type ChipIcon = React.ComponentType<{ className?: string }>;

/** The card itself: rounded, lifts on hover. */
function QuizCardFrame({ children, dimmed }: { children: ReactNode; dimmed?: boolean }) {
  return (
    <div
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-accent/40 hover:shadow-xl hover:shadow-[hsl(230_50%_25%/0.10)] ${
        dimmed ? "opacity-80" : ""
      }`}
    >
      {children}
    </div>
  );
}

/** The navy band at the top of a quiz card with the course icon. */
function QuizCover({ course, children }: { course: CourseTag; children?: ReactNode }) {
  const Icon = course === "security+" ? Shield : course === "a+" ? Cpu : ClipboardList;
  return (
    <div className="relative h-[5.5rem] shrink-0 overflow-hidden bg-gradient-to-br from-[hsl(230_55%_16%)] via-[hsl(230_50%_25%)] to-[hsl(232_45%_36%)] px-5 pt-4 text-white">
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-accent/25 blur-2xl transition-opacity duration-300 group-hover:opacity-100 md:opacity-70" />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:14px_14px]" />
      <Icon aria-hidden className="pointer-events-none absolute -bottom-5 right-4 h-20 w-20 text-white/[0.06]" />
      <div className="relative flex items-start justify-between gap-2">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-accent ring-1 ring-white/20 backdrop-blur">
          <Icon className="h-5 w-5" />
        </span>
        {children}
      </div>
    </div>
  );
}

function CoverChip({ children, tone }: { children: ReactNode; tone?: "amber" | "red" }) {
  const cls =
    tone === "amber"
      ? "bg-amber-400/20 text-amber-100 ring-amber-300/40"
      : tone === "red"
      ? "bg-red-500/25 text-red-100 ring-red-300/40"
      : "bg-white/10 text-white ring-white/20";
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ring-1 ${cls}`}>{children}</span>;
}

function MetaChip({ icon: Icon, children, strong, spin }: { icon?: ChipIcon; children: ReactNode; strong?: boolean; spin?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        strong ? "bg-accent/10 font-semibold text-accent ring-1 ring-accent/25" : "bg-muted/70 text-muted-foreground"
      }`}
    >
      {Icon && <Icon className={`h-3.5 w-3.5 ${spin ? "animate-spin" : ""}`} />}
      {children}
    </span>
  );
}

function QuizCardFooter({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2 border-t border-border/60 bg-muted/25 px-5 py-3.5">{children}</div>;
}

/* ────────────────────────────────────────────────────────────────
   Skeletons & layout helpers
──────────────────────────────────────────────────────────────── */
function QuizCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
      <Skeleton className="h-[5.5rem] rounded-none" />
      <div className="space-y-2 p-5">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <div className="flex gap-2 pt-3">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      </div>
      <div className="border-t p-4">
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{children}</div>;
}

function SectionDivider({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="my-6 flex items-center gap-3">
      <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        {label}
      </span>
      <span className="h-px flex-1 bg-gradient-to-r from-border to-transparent" />
      {children}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Wrapper
──────────────────────────────────────────────────────────────── */
export default function QuizzesClient() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="h-8 w-40 bg-muted rounded" />
              <div className="mt-2 h-4 w-64 bg-muted rounded" />
            </div>
            <div className="h-10 w-40 bg-muted rounded" />
          </div>
          <Grid>
            {[...Array(3)].map((_, i) => (
              <QuizCardSkeleton key={i} />
            ))}
          </Grid>
        </div>
      }
    >
      <QuizzesPageInner />
    </Suspense>
  );
}

/* ────────────────────────────────────────────────────────────────
   Page
──────────────────────────────────────────────────────────────── */
function QuizzesPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const choose = searchParams.get("choose") === "1";

  const { role, user } = useAuth();
  const roleIsAdmin = role === "admin";
  const roleReady = role === "admin" || role === "student";
  const userId = user?.uid ?? null;

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);

  const [averageScores, setAverageScores] = useState<Record<string, number | null>>({});
  const [adminAveragesLoading, setAdminAveragesLoading] = useState(false);

  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  // bulk select (admin)
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState<BulkAction | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const lastPicked = useRef<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const [studentCourse, setStudentCourse] = useState<StudentCourseTag | null>(null);

  const [showInitialChooser, setShowInitialChooser] = useState(false);
  const [pendingCourse, setPendingCourse] = useState<StudentCourseTag | null>(null);
  const [courseCodeInput, setCourseCodeInput] = useState("");
  const [initialSubmitting, setInitialSubmitting] = useState(false);

  const [showReassignPanel, setShowReassignPanel] = useState(false);
  const [adminCodeInput, setAdminCodeInput] = useState("");
  const [reassignCourse, setReassignCourse] = useState<StudentCourseTag | null>(null);
  const [reassignSubmitting, setReassignSubmitting] = useState(false);

  const [adminFilter, setAdminFilter] = useState<AdminFilter>("all");
  const [adminAPlusFilter, setAdminAPlusFilter] = useState<AdminAPlusFilter>("all");

  type StudentAPlusFilter = "all" | "core1" | "core2";
  const [studentAPlusFilter, setStudentAPlusFilter] = useState<StudentAPlusFilter>("all");

  const avgJobId = useRef(0);

  useEffect(() => {
    if (choose) setShowInitialChooser(true);
  }, [choose]);

  useEffect(() => {
    if (adminFilter !== "a+") setAdminAPlusFilter("all");
  }, [adminFilter]);

  // a different view shows different quizzes: start the selection again
  useEffect(() => {
    setSelected(new Set());
    lastPicked.current = null;
  }, [adminFilter, adminAPlusFilter]);

  // Esc leaves select mode
  useEffect(() => {
    if (!selectMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirmBulkDelete) {
        setSelectMode(false);
        setSelected(new Set());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectMode, confirmBulkDelete]);

  useEffect(() => {
    if (!roleReady || !userId) return;

    const run = async () => {
      setLoading(true);
      try {
        const fetched = roleIsAdmin ? await getQuizzes() : await getQuizzesForUser(userId);
        const normalized = (fetched ?? []).map(normalizeQuizCourse);
        setQuizzes(normalized);

        if (roleIsAdmin) {
          const myJob = ++avgJobId.current;
          setAdminAveragesLoading(true);

          void (async () => {
            try {
              const list = normalized;
              const pairs = await mapWithConcurrency(
                list,
                AVG_CONCURRENCY,
                async (q) => {
                  const results = await getAllResultsForQuiz(q.id);
                  return { id: q.id, avg: computeAverage(results) as number | null };
                },
              );

              if (avgJobId.current !== myJob) return;

              const next: Record<string, number | null> = {};
              for (const p of pairs) next[p.id] = p.avg;
              setAverageScores(next);
            } catch (e) {
              console.error("Failed to compute averages:", e);
            } finally {
              if (avgJobId.current === myJob) setAdminAveragesLoading(false);
            }
          })();
        } else {
          const snap = await getDoc(doc(db, "users", userId));
          const data: any = snap.exists() ? snap.data() : {};
          const current = normalizeStudentCourseTag(data.courseTag);
          const locked = !!data.courseLocked;

          if (current) {
            setStudentCourse(current);
            setShowInitialChooser(false);
          } else {
            setStudentCourse(null);
            setShowInitialChooser(true);
          }

          if (!current && choose) setShowInitialChooser(true);

          if (locked && current) setShowInitialChooser(false);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    run();

    return () => {
      avgJobId.current += 1;
    };
  }, [roleReady, roleIsAdmin, userId, choose]);

  /* ── Filters ─────────────────────────────────────────────── */

  const adminQuizzes = useMemo(() => {
    if (adminFilter === "hidden") return quizzes.filter((q) => isHidden(q));
    const base = quizzes.filter((q) => !isHidden(q));
    if (adminFilter === "all") return base;
    return base.filter((q) => courseOf(q) === (adminFilter as CourseTag));
  }, [quizzes, adminFilter]);

  const studentQuizzes = useMemo(() => {
    const base = quizzes.filter((q) => !isArchived(q) && !isHidden(q));
    let filtered: Quiz[];

    if (!studentCourse) {
      filtered = base.filter((q) => courseOf(q) === "unassigned");
    } else {
      filtered = base.filter((q) => {
        const c: CourseTag = courseOf(q);
        return c === "unassigned" || c === studentCourse;
      });
    }

    return sortQuizzes(filtered);
  }, [quizzes, studentCourse]);

  /* ── Sorting & Grouping ───────────────────────────────────── */

  function sortQuizzes(arr: Quiz[]): Quiz[] {
    return sortByQuizOrder(arr);
  }

  function groupByCourseTagSafeWrapper(arr: Quiz[]): Record<CourseTag, Quiz[]> {
    const grouped = groupByCourseSafe(arr);
    return {
      "security+": sortQuizzes(grouped["security+"]),
      "a+": sortQuizzes(grouped["a+"]),
      unassigned: sortQuizzes(grouped["unassigned"]),
    };
  }

  function groupAPlusByCore(arr: Quiz[]): Record<APlusCore, Quiz[]> {
    const groups: Record<APlusCore, Quiz[]> = { core1: [], core2: [], unassigned: [] };
    for (const q of arr) groups[coreOf(q)].push(q);
    for (const key of CORE_ORDER) groups[key] = sortQuizzes(groups[key]);
    return groups;
  }

  /* ── DnD (admin) ─────────────────────────────────────────── */

  function buildAdminDroppableMap(list: Quiz[]): Record<string, Quiz[]> {
    if (adminFilter === "a+") {
      const grouped = groupAPlusByCore(list);
      const fullMap: Record<string, Quiz[]> = {
        "a+-core1": grouped.core1,
        "a+-core2": grouped.core2,
        "a+-unassigned": grouped.unassigned,
      };

      if (adminAPlusFilter === "all") return fullMap;

      return {
        "a+-core1": adminAPlusFilter === "core1" ? fullMap["a+-core1"] : [],
        "a+-core2": adminAPlusFilter === "core2" ? fullMap["a+-core2"] : [],
        "a+-unassigned": adminAPlusFilter === "unassigned" ? fullMap["a+-unassigned"] : [],
      };
    }

    const byCourse = groupByCourseTagSafeWrapper(list);
    return {
      "security+": byCourse["security+"],
      "a+": byCourse["a+"],
      unassigned: byCourse["unassigned"],
    };
  }

  function droppableOrderForAdmin(): string[] {
    if (adminFilter === "a+") {
      if (adminAPlusFilter === "core1") return ["a+-core1"];
      if (adminAPlusFilter === "core2") return ["a+-core2"];
      if (adminAPlusFilter === "unassigned") return ["a+-unassigned"];
      return ["a+-core1", "a+-core2", "a+-unassigned"];
    }

    if (adminFilter === "security+") return ["security+"];
    if (adminFilter === "hidden") return ["security+", "a+", "unassigned"];
    return ["security+", "a+", "unassigned"];
  }

  function labelForDroppable(id: string): string {
    if (id === "security+") return "SECURITY+";
    if (id === "a+") return "A+";
    if (id === "unassigned") return "UNASSIGNED COURSE";
    if (id === "a+-core1") return "A+ — CORE 1";
    if (id === "a+-core2") return "A+ — CORE 2";
    if (id === "a+-unassigned") return "A+ — UNASSIGNED CORE";
    return id.toUpperCase();
  }

  /**
   * Move one quiz inside its section. Only the moved quiz is saved: it gets an
   * order halfway between its new neighbours (the whole section is renumbered
   * only in the rare case there is no gap left). The screen updates at once and
   * goes back if the save fails.
   */
  async function moveQuiz(list: Quiz[], from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const next = arrayMove(list, from, to);
    const before = to > 0 ? orderKey(next[to - 1]) : undefined;
    const after = to < next.length - 1 ? orderKey(next[to + 1]) : undefined;
    const o = orderBetween(before, after);
    const updates = o === null ? renumber(next) : [{ id: next[to].id, order: o }];

    const newOrder = new Map(updates.map((u) => [u.id, u.order]));
    const oldOrder = new Map(list.filter((q) => newOrder.has(q.id)).map((q) => [q.id, q.order]));
    const apply = (m: Map<string, unknown>) =>
      setQuizzes((prev) => prev.map((q) => (m.has(q.id) ? ({ ...q, order: m.get(q.id) } as Quiz) : q)));

    apply(newOrder);
    setSavingOrder((n) => n + 1);
    try {
      if (updates.length === 1) await updateQuizFields(updates[0].id, { order: updates[0].order });
      else await saveQuizOrder(updates);
    } catch (e) {
      console.error("Failed to save order:", e);
      apply(oldOrder);
      alert("Couldn't save the new order. Please try again.");
    } finally {
      setSavingOrder((n) => n - 1);
    }
  }

  function onSectionDragEnd(list: Quiz[], e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = list.findIndex((q) => q.id === active.id);
    const to = list.findIndex((q) => q.id === over.id);
    void moveQuiz(list, from, to);
  }

  /* ── Bulk select (admin) ──────────────────────────────────── */

  /** the quizzes on screen, in screen order */
  function visibleAdminList(): Quiz[] {
    const map = buildAdminDroppableMap(adminQuizzes);
    return droppableOrderForAdmin().flatMap((id) => map[id] ?? []);
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelected(new Set());
    lastPicked.current = null;
  }

  /** click toggles one quiz; shift+click selects the whole range from the last one */
  function toggleSelected(id: string, shift: boolean) {
    const list = visibleAdminList().map((q) => q.id);
    setSelected((prev) => {
      const next = new Set(prev);
      const a = lastPicked.current ? list.indexOf(lastPicked.current) : -1;
      const b = list.indexOf(id);
      if (shift && a >= 0 && b >= 0) {
        const on = !prev.has(id);
        for (const x of list.slice(Math.min(a, b), Math.max(a, b) + 1)) {
          if (on) next.add(x);
          else next.delete(x);
        }
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    lastPicked.current = id;
  }

  /** select (or clear) a group of quizzes, e.g. one section or everything on screen */
  function setGroupSelected(ids: string[], on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  const selectedQuizzes = quizzes.filter((q) => selected.has(q.id));

  async function runBulk(action: BulkAction) {
    // only the quizzes the action changes
    const targets = selectedQuizzes.filter((q) =>
      action === "archive"
        ? !isArchived(q)
        : action === "unarchive"
        ? isArchived(q)
        : action === "hide"
        ? !isHidden(q)
        : action === "unhide"
        ? isHidden(q)
        : true,
    );
    const ids = targets.map((q) => q.id);
    if (!ids.length) return;

    const patch: Record<Exclude<BulkAction, "delete">, Partial<Quiz>> = {
      archive: { status: "Archived", archived: true } as Partial<Quiz>,
      unarchive: { status: "Not Started", archived: false } as Partial<Quiz>,
      hide: { hidden: true } as Partial<Quiz>,
      unhide: { hidden: false } as Partial<Quiz>,
    };

    setBulkBusy(action);
    try {
      if (action === "delete") {
        await deleteQuizzes(ids);
        const gone = new Set(ids);
        setQuizzes((prev) => prev.filter((q) => !gone.has(q.id)));
      } else {
        await updateQuizzesFields(ids, patch[action]);
        const hit = new Set(ids);
        setQuizzes((prev) => prev.map((q) => (hit.has(q.id) ? (normalizeQuizCourse({ ...q, ...patch[action] } as Quiz) as Quiz) : q)));
      }
      const verb = { archive: "Archived", unarchive: "Unarchived", hide: "Hidden", unhide: "Unhidden", delete: "Deleted" }[action];
      toast({ title: `${verb} ${ids.length} quiz${ids.length === 1 ? "" : "zes"}` });
      setSelected(new Set());
      lastPicked.current = null;
    } catch (e) {
      console.error(`Bulk ${action} failed:`, e);
      toast({ variant: "destructive", title: "Something went wrong", description: "Some changes may not have been saved. Refresh the page and try again." });
    } finally {
      setBulkBusy(null);
      setConfirmBulkDelete(false);
    }
  }

  /* ── Course flows ─────────────────────────────────────────── */

  async function confirmInitialCourse() {
    if (!pendingCourse || !userId) return;
    setInitialSubmitting(true);
    try {
      const expected = COURSE_PASSWORDS[pendingCourse].toLowerCase().trim();
      const given = courseCodeInput.toLowerCase().trim();
      if (expected !== given) {
        setInitialSubmitting(false);
        return alert("Invalid course code.");
      }

      await setDoc(
        doc(db, "users", userId),
        {
          courseTag: pendingCourse,
          courseLocked: true,
          courseSetAt: serverTimestamp(),
        },
        { merge: true },
      );

      setStudentCourse(pendingCourse);
      setShowInitialChooser(false);
      setPendingCourse(null);
      setCourseCodeInput("");
      router.refresh();
    } catch (e) {
      console.error(e);
      alert("Failed to set course. Please try again.");
    } finally {
      setInitialSubmitting(false);
    }
  }

  async function confirmReassignCourse() {
    if (!userId || !reassignCourse) return;
    setReassignSubmitting(true);
    try {
      if (adminCodeInput.trim() !== ADMIN_OVERRIDE_CODE) {
        setReassignSubmitting(false);
        return alert("Admin code is incorrect.");
      }

      await setDoc(
        doc(db, "users", userId),
        {
          courseTag: reassignCourse,
          courseLocked: true,
          courseReassignedAt: serverTimestamp(),
          courseOverride: true,
        },
        { merge: true },
      );

      setStudentCourse(reassignCourse);
      setShowReassignPanel(false);
      setReassignCourse(null);
      setAdminCodeInput("");
      router.refresh();
    } catch (e) {
      console.error(e);
      alert("Failed to re-assign course.");
    } finally {
      setReassignSubmitting(false);
    }
  }

  function openReassignPanel() {
    setShowReassignPanel(true);
    setReassignCourse(null);
    setAdminCodeInput("");
  }

  /* ── Actions ──────────────────────────────────────────────── */

  function StatusBadge({ quiz }: { quiz: Quiz }) {
    const status =
      (quiz as any)?.archived === true
        ? "Archived"
        : quiz.results && quiz.results.length > 0
        ? "Completed"
        : (quiz as any).status === "Not Started"
        ? "Not Submitted"
        : (quiz as any).status;

    const tone =
      status === "Completed"
        ? "bg-emerald-400/20 text-emerald-100 ring-emerald-300/40"
        : status === "Archived"
        ? "bg-amber-400/20 text-amber-100 ring-amber-300/40"
        : "bg-white/10 text-white/90 ring-white/20";
    return (
      <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ring-1 ${tone}`}>
        {status === "Completed" ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
        {status}
      </span>
    );
  }

  function StudentAppealBadge({ quiz }: { quiz: Quiz }) {
    const { hasAppeal, pendingCount, latestAppeal } = getAppealSummary(quiz);

    if (!hasAppeal || !latestAppeal) return null;

    if (pendingCount > 0) {
      return (
        <Badge className="bg-amber-500 hover:bg-amber-500 text-black gap-1 whitespace-nowrap">
          <Clock3 className="h-3.5 w-3.5" />
          Pending Appeal
        </Badge>
      );
    }

    return (
      <Badge variant="outline" className="gap-1 border-emerald-500 text-emerald-600 whitespace-nowrap">
        <ShieldCheck className="h-3.5 w-3.5" />
        Appeal Replied
      </Badge>
    );
  }

  async function handleHide(quizId: string) {
    try {
      setLoadingAction(`hide-${quizId}`);
      await updateQuizFields(quizId, { hidden: true });
    } finally {
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quizId ? (normalizeQuizCourse({ ...q, hidden: true } as any) as any) : q,
        ),
      );
      setLoadingAction(null);
    }
  }

  async function handleUnhide(quizId: string) {
    try {
      setLoadingAction(`unhide-${quizId}`);
      await updateQuizFields(quizId, { hidden: false });
    } finally {
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quizId ? (normalizeQuizCourse({ ...q, hidden: false } as any) as any) : q,
        ),
      );
      setLoadingAction(null);
    }
  }

  async function handleDelete(quizId: string) {
    try {
      setLoadingAction(`delete-${quizId}`);
      await deleteQuiz(quizId);
    } finally {
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      setLoadingAction(null);
    }
  }

  async function handleArchive(quizId: string) {
    try {
      setLoadingAction(`archive-${quizId}`);
      await updateQuizFields(quizId, { status: "Archived", archived: true } as any);
    } finally {
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quizId
            ? (normalizeQuizCourse({ ...q, status: "Archived", archived: true } as any) as any)
            : q,
        ),
      );
      setLoadingAction(null);
    }
  }

  async function handleUnarchive(quizId: string) {
    try {
      setLoadingAction(`unarchive-${quizId}`);
      await updateQuizFields(quizId, { status: "Not Started", archived: false } as any);
    } finally {
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quizId
            ? (normalizeQuizCourse({ ...q, status: "Not Started", archived: false } as any) as any)
            : q,
        ),
      );
      setLoadingAction(null);
    }
  }

  function AdminQuizCard({
    quiz,
    average,
    onTop,
    onBottom,
  }: {
    quiz: Quiz;
    average: number | null | undefined;
    onTop?: () => void;
    onBottom?: () => void;
  }) {
    const isActionLoading = (action: string) => loadingAction === `${action}-${quiz.id}`;
    const archived = isArchived(quiz);
    const course = courseOf(quiz);

    return (
      <QuizCardFrame dimmed={archived || isHidden(quiz)}>
        <QuizCover course={course}>
          <div className="mr-8 flex flex-wrap items-center justify-end gap-1.5">
            {course !== "unassigned" && <CoverChip>{course.toUpperCase()}</CoverChip>}
            {archived && <CoverChip tone="amber">Archived</CoverChip>}
            {isHidden(quiz) && <CoverChip tone="red">Hidden</CoverChip>}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white/80 ring-1 ring-white/20 transition hover:bg-white/20 hover:text-white"
                  aria-label="More actions"
                  title="More actions"
                >
                  {loadingAction?.endsWith(quiz.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="bottom">
                {onTop && (
                  <DropdownMenuItem onClick={onTop} className="cursor-pointer">
                    <ArrowUpToLine className="mr-2 h-4 w-4" />
                    Move to top
                  </DropdownMenuItem>
                )}
                {onBottom && (
                  <DropdownMenuItem onClick={onBottom} className="cursor-pointer">
                    <ArrowDownToLine className="mr-2 h-4 w-4" />
                    Move to bottom
                  </DropdownMenuItem>
                )}
                {(onTop || onBottom) && <DropdownMenuSeparator />}
                {archived ? (
                  <DropdownMenuItem onClick={() => handleUnarchive(quiz.id)} className="cursor-pointer">
                    <ArchiveRestore className="mr-2 h-4 w-4" />
                    Unarchive
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => handleArchive(quiz.id)} className="cursor-pointer">
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                )}

                {isHidden(quiz) ? (
                  <DropdownMenuItem onClick={() => handleUnhide(quiz.id)} className="cursor-pointer">
                    <Eye className="mr-2 h-4 w-4" />
                    Unhide
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => handleHide(quiz.id)} className="cursor-pointer">
                    <EyeOff className="mr-2 h-4 w-4" />
                    Hide
                  </DropdownMenuItem>
                )}

                <DropdownMenuItem
                  onClick={() => {
                    if (confirm("Delete this quiz? This will permanently remove it and all results. This cannot be undone.")) {
                      handleDelete(quiz.id);
                    }
                  }}
                  className="cursor-pointer text-red-600 focus:text-red-700"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </QuizCover>

        <div className="flex flex-1 flex-col px-5 pb-4 pt-4">
          <h3 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight">{quiz.title}</h3>
          {quiz.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{quiz.description}</p> : null}

          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
            <MetaChip icon={ListChecks}>{quiz.questions.length} Questions</MetaChip>
            {average !== null && average !== undefined ? (
              <MetaChip icon={Percent} strong>
                {average}% Avg. Score
              </MetaChip>
            ) : adminAveragesLoading ? (
              <MetaChip icon={Loader2} spin>
                Calculating…
              </MetaChip>
            ) : (
              <MetaChip>No attempts yet</MetaChip>
            )}
          </div>
        </div>

        <QuizCardFooter>
          <Button
            onClick={() => {
              setLoadingAction(`analytics-${quiz.id}`);
              router.push(`/dashboard/quizzes/${quiz.id}/analytics`);
            }}
            variant="outline"
            className="flex-1 rounded-xl"
            disabled={isActionLoading("analytics")}
          >
            {isActionLoading("analytics") ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BarChart className="mr-2 h-4 w-4" />}
            Analytics
          </Button>

          <Button
            onClick={() => {
              setLoadingAction(`edit-${quiz.id}`);
              router.push(`/dashboard/quizzes/${quiz.id}/edit`);
            }}
            className="flex-1 rounded-xl"
            disabled={isActionLoading("edit")}
          >
            {isActionLoading("edit") ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Edit className="mr-2 h-4 w-4" />}
            Edit Quiz
          </Button>
        </QuizCardFooter>
      </QuizCardFrame>
    );
  }

  function StudentQuizCard({ quiz }: { quiz: Quiz }) {
    const hasAttempts = !!quiz.results && quiz.results.length > 0;
    const appealSummary = getAppealSummary(quiz);
    const best = hasAttempts
      ? Math.max(...quiz.results!.map((r) => (r.total ? Math.round((r.score / r.total) * 100) : 0)))
      : null;

    return (
      <QuizCardFrame>
        <QuizCover course={courseOf(quiz)}>
          <StatusBadge quiz={quiz} />
        </QuizCover>

        <div className="flex flex-1 flex-col px-5 pb-4 pt-4">
          <h3 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight">{quiz.title}</h3>
          {quiz.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{quiz.description}</p> : null}

          <div className="mt-auto space-y-3 pt-4">
            {best !== null && (
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">Best score</span>
                  <span className="font-bold tabular-nums">{best}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${best >= 70 ? "bg-gradient-to-r from-emerald-500 to-emerald-400" : "bg-gradient-to-r from-accent to-amber-300"}`}
                    style={{ width: `${best}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <MetaChip icon={ListChecks}>{quiz.questions.length} Questions</MetaChip>
              {hasAttempts ? (
                <MetaChip icon={History}>
                  {quiz.results?.length} attempt{quiz.results?.length === 1 ? "" : "s"}
                </MetaChip>
              ) : null}
            </div>

            {appealSummary.hasAppeal ? (
              <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3 py-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <MessageSquareWarning className="h-4 w-4 text-amber-500" />
                  <span>Appeal Status</span>
                </div>
                <StudentAppealBadge quiz={quiz} />
              </div>
            ) : null}
          </div>
        </div>

        <QuizCardFooter>
          {hasAttempts ? (
            <>
              <Button asChild className="flex-1 rounded-xl" variant="outline">
                <Link href={`/quiz/${quiz.id}/results`}>
                  <BarChart className="mr-2 h-4 w-4" />
                  Results
                </Link>
              </Button>
              <Button asChild className="flex-1 rounded-xl">
                <Link href={`/quiz/${quiz.id}/start`}>
                  Retake Quiz
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </>
          ) : (
            <Button asChild className="w-full rounded-xl bg-accent text-accent-foreground shadow-md shadow-accent/25 hover:bg-accent/90">
              <Link href={`/quiz/${quiz.id}/start`}>
                Start Quiz
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Button>
          )}
        </QuizCardFooter>
      </QuizCardFrame>
    );
  }

  /* ── Render ──────────────────────────────────────────────── */

  return (
    <div className="space-y-6">
      {roleIsAdmin && <BatchGradesDashboard />}

      <PageHeader
        icon={ClipboardList}
        eyebrow={roleIsAdmin ? "Manage" : "Practice"}
        title="Quizzes"
        description={roleIsAdmin ? "Manage your quizzes here." : "Your course quizzes"}
        actions={
          <>
            {roleIsAdmin ? (
              <Button asChild className="rounded-xl bg-accent text-accent-foreground shadow-md shadow-accent/25 hover:bg-accent/90">
                <Link href="/dashboard/quizzes/new">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Create New Quiz
                </Link>
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="rounded-full px-3 py-1">
                  Current course:&nbsp;
                  <span className="font-semibold">
                    {studentCourse ? studentCourse.toUpperCase() : "UNASSIGNED"}
                  </span>
                </Badge>

                <Button variant="outline" size="sm" onClick={openReassignPanel}>
                  <RefreshCcw className="mr-2 h-4 w-4" />
                  Re-assign
                </Button>
              </div>
            )}
          </>
        }
      />

      {roleIsAdmin && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant={adminFilter === "all" ? "default" : "outline"} onClick={() => setAdminFilter("all")}>
              All
            </Button>
            <Button variant={adminFilter === "security+" ? "default" : "outline"} onClick={() => setAdminFilter("security+")}>
              <Shield className="mr-2 h-4 w-4" />
              Security+
            </Button>
            <Button variant={adminFilter === "a+" ? "default" : "outline"} onClick={() => setAdminFilter("a+")}>
              <Cpu className="mr-2 h-4 w-4" />
              A+
            </Button>
            <Button variant={adminFilter === "hidden" ? "default" : "outline"} onClick={() => setAdminFilter("hidden")}>
              Hidden
            </Button>
          </div>

          {adminFilter === "a+" && (
            <Card className="border-dashed">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Cpu className="h-4 w-4" />
                  A+ view
                </CardTitle>
                <CardDescription>Filter A+ quizzes by core (same layout style as the student view).</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={adminAPlusFilter === "all" ? "default" : "outline"}
                    onClick={() => setAdminAPlusFilter("all")}
                  >
                    All cores
                  </Button>
                  <Button
                    variant={adminAPlusFilter === "core1" ? "default" : "outline"}
                    onClick={() => setAdminAPlusFilter("core1")}
                  >
                    Core 1
                  </Button>
                  <Button
                    variant={adminAPlusFilter === "core2" ? "default" : "outline"}
                    onClick={() => setAdminAPlusFilter("core2")}
                  >
                    Core 2
                  </Button>
                  <Button
                    variant={adminAPlusFilter === "unassigned" ? "default" : "outline"}
                    onClick={() => setAdminAPlusFilter("unassigned")}
                  >
                    Unassigned
                  </Button>

                  <Badge variant="outline" className="ml-auto">
                    Drag & drop reordering stays enabled
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {!roleIsAdmin && showInitialChooser && (
        <Card>
          <CardHeader>
            <CardTitle>Choose your course</CardTitle>
            <CardDescription>Select your track and enter the course code to lock it.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant={pendingCourse === "security+" ? "default" : "outline"} onClick={() => setPendingCourse("security+")}>
                Security+
              </Button>
              <Button variant={pendingCourse === "a+" ? "default" : "outline"} onClick={() => setPendingCourse("a+")}>
                A+
              </Button>
            </div>

            {pendingCourse && (
              <div className="flex items-center gap-2">
                <input
                  value={courseCodeInput}
                  onChange={(e) => setCourseCodeInput(e.target.value)}
                  placeholder="Enter course code"
                  className="w-full rounded-md border px-3 py-2"
                />
                <Button onClick={confirmInitialCourse} disabled={initialSubmitting || !courseCodeInput.trim()}>
                  {initialSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Confirm
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!roleIsAdmin && showReassignPanel && (
        <Card>
          <CardHeader>
            <CardTitle>Re-assign Course</CardTitle>
            <CardDescription>Admin authorization required. Enter the admin code, then choose the new course.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" />
              <input
                value={adminCodeInput}
                onChange={(e) => setAdminCodeInput(e.target.value)}
                placeholder="Admin code"
                className="w-full rounded-md border px-3 py-2"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant={reassignCourse === "security+" ? "default" : "outline"} onClick={() => setReassignCourse("security+")}>
                Security+
              </Button>
              <Button variant={reassignCourse === "a+" ? "default" : "outline"} onClick={() => setReassignCourse("a+")}>
                A+
              </Button>
            </div>
          </CardContent>
          <CardFooter className="flex items-center gap-2">
            <Button onClick={confirmReassignCourse} disabled={reassignSubmitting || !reassignCourse || !adminCodeInput.trim()}>
              {reassignSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Apply
            </Button>
            <Button variant="outline" onClick={() => setShowReassignPanel(false)}>
              Cancel
            </Button>
          </CardFooter>
        </Card>
      )}

      {loading ? (
        <Grid>
          {[...Array(3)].map((_, i) => (
            <QuizCardSkeleton key={i} />
          ))}
        </Grid>
      ) : roleIsAdmin ? (
        (() => {
          const map = buildAdminDroppableMap(adminQuizzes);
          const order = droppableOrderForAdmin();

          return (
            <div className={`space-y-2 ${selectMode ? "pb-28" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {selectMode ? (
                    <>
                      <SquareCheckBig className="h-3.5 w-3.5" />
                      Tap quizzes to select them. Shift+click selects a range. Esc to finish.
                    </>
                  ) : (
                    <>
                      <GripVertical className="h-3.5 w-3.5" />
                      Drag a quiz by its handle to move it, or use its ⋮ menu → Move to top / bottom. New quizzes appear first.
                    </>
                  )}
                  {savingOrder > 0 && (
                    <span className="ml-1 inline-flex items-center gap-1 font-medium text-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" /> Saving order…
                    </span>
                  )}
                </p>
                {adminQuizzes.length > 0 && (
                  <Button
                    variant={selectMode ? "default" : "outline"}
                    size="sm"
                    className="rounded-xl"
                    onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
                  >
                    {selectMode ? <X className="mr-1.5 h-4 w-4" /> : <SquareCheckBig className="mr-1.5 h-4 w-4" />}
                    {selectMode ? "Done" : "Select"}
                  </Button>
                )}
              </div>
              {order.map((dropId) => {
                const list = map[dropId] ?? [];
                if (list.length === 0) return null;

                return (
                  <div key={dropId} className="w-full">
                    <SectionDivider label={labelForDroppable(dropId)}>
                      {selectMode && (() => {
                        const ids = list.map((q) => q.id);
                        const all = ids.every((id) => selected.has(id));
                        return (
                          <Button variant="ghost" size="sm" className="h-7 rounded-lg px-2 text-xs" onClick={() => setGroupSelected(ids, !all)}>
                            {all ? "Clear section" : `Select section (${ids.length})`}
                          </Button>
                        );
                      })()}
                    </SectionDivider>
                    <DndContext id={`quizzes-${dropId}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => onSectionDragEnd(list, e)}>
                      <SortableContext items={list.map((q) => q.id)} strategy={rectSortingStrategy}>
                        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                          {list.map((quiz, index) => (
                            <SortableQuiz
                              key={quiz.id}
                              id={quiz.id}
                              title={quiz.title}
                              selectMode={selectMode}
                              selected={selected.has(quiz.id)}
                              onToggle={toggleSelected}
                            >
                              <AdminQuizCard
                                quiz={quiz}
                                average={averageScores[quiz.id]}
                                onTop={index > 0 ? () => void moveQuiz(list, index, 0) : undefined}
                                onBottom={index < list.length - 1 ? () => void moveQuiz(list, index, list.length - 1) : undefined}
                              />
                            </SortableQuiz>
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  </div>
                );
              })}

              {selectMode && (
                <BulkBar
                  count={selected.size}
                  total={visibleAdminList().length}
                  busy={bulkBusy}
                  canArchive={selectedQuizzes.some((q) => !isArchived(q))}
                  canUnarchive={selectedQuizzes.some((q) => isArchived(q))}
                  canHide={selectedQuizzes.some((q) => !isHidden(q))}
                  canUnhide={selectedQuizzes.some((q) => isHidden(q))}
                  onSelectAll={() => setGroupSelected(visibleAdminList().map((q) => q.id), true)}
                  onClear={() => setSelected(new Set())}
                  onAction={(a) => (a === "delete" ? setConfirmBulkDelete(true) : void runBulk(a))}
                  onDone={exitSelectMode}
                />
              )}

              <AlertDialog open={confirmBulkDelete} onOpenChange={(o) => !bulkBusy && setConfirmBulkDelete(o)}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Delete {selectedQuizzes.length} quiz{selectedQuizzes.length === 1 ? "" : "zes"}?
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                      <div className="space-y-2">
                        <p>This permanently removes them and all their results. It cannot be undone.</p>
                        <ul className="max-h-40 list-disc space-y-0.5 overflow-auto pl-5 text-foreground">
                          {selectedQuizzes.map((q) => (
                            <li key={q.id} className="truncate">
                              {q.title}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={!!bulkBusy}>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-red-600 text-white hover:bg-red-700"
                      disabled={!!bulkBusy}
                      onClick={(e) => {
                        e.preventDefault(); // keep the dialog open until it's done
                        void runBulk("delete");
                      }}
                    >
                      {bulkBusy === "delete" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          );
        })()
      ) : !showInitialChooser && studentQuizzes.length > 0 ? (
        (() => {
          if (studentCourse === "a+") {
            const allAPlus = studentQuizzes.filter((q) => courseOf(q) === "a+");
            const grouped = groupAPlusByCore(allAPlus);

            const core1List = grouped.core1;
            const core2List = grouped.core2;
            const coreUnassigned = grouped.unassigned;

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant={studentAPlusFilter === "all" ? "default" : "outline"} onClick={() => setStudentAPlusFilter("all")}>
                    All quizzes
                  </Button>
                  <Button variant={studentAPlusFilter === "core1" ? "default" : "outline"} onClick={() => setStudentAPlusFilter("core1")}>
                    Core 1
                  </Button>
                  <Button variant={studentAPlusFilter === "core2" ? "default" : "outline"} onClick={() => setStudentAPlusFilter("core2")}>
                    Core 2
                  </Button>
                </div>

                {studentAPlusFilter === "all" && (
                  <div className="space-y-8">
                    <SectionDivider label="A+ — ALL CORES" />

                    {core1List.length > 0 && (
                      <>
                        <SectionDivider label="CORE 1" />
                        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                          {core1List.map((quiz) => (
                            <StudentQuizCard key={quiz.id} quiz={quiz} />
                          ))}
                        </div>
                      </>
                    )}

                    {core2List.length > 0 && (
                      <>
                        <SectionDivider label="CORE 2" />
                        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                          {core2List.map((quiz) => (
                            <StudentQuizCard key={quiz.id} quiz={quiz} />
                          ))}
                        </div>
                      </>
                    )}

                    {coreUnassigned.length > 0 && (
                      <>
                        <SectionDivider label="UNASSIGNED CORE" />
                        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                          {coreUnassigned.map((quiz) => (
                            <StudentQuizCard key={quiz.id} quiz={quiz} />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {studentAPlusFilter === "core1" && (
                  <div>
                    <SectionDivider label="A+ — CORE 1" />
                    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                      {core1List.length ? core1List.map((q) => <StudentQuizCard key={q.id} quiz={q} />) : (
                        <Card className="md:col-span-2 xl:col-span-3">
                          <CardHeader><CardTitle>No Core 1 quizzes yet</CardTitle></CardHeader>
                        </Card>
                      )}
                    </div>
                  </div>
                )}

                {studentAPlusFilter === "core2" && (
                  <div>
                    <SectionDivider label="A+ — CORE 2" />
                    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                      {core2List.length ? core2List.map((q) => <StudentQuizCard key={q.id} quiz={q} />) : (
                        <Card className="md:col-span-2 xl:col-span-3">
                          <CardHeader><CardTitle>No Core 2 quizzes yet</CardTitle></CardHeader>
                        </Card>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          }

          return (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {studentQuizzes.map((quiz) => (
                <StudentQuizCard key={quiz.id} quiz={quiz} />
              ))}
            </div>
          );
        })()
      ) : (
        !roleIsAdmin &&
        !showInitialChooser && (
          <Card>
            <CardHeader>
              <CardTitle>No Quizzes Available</CardTitle>
              <CardDescription>There are no quizzes for your course yet. Please check back later.</CardDescription>
            </CardHeader>
          </Card>
        )
      )}
    </div>
  );
}