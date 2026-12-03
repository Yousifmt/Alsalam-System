"use client";

/**
 * Live Arena entry points on the Activities page:
 *  - LiveArenaPanel  (admin)   pick a question set + batch, open a lobby, manage live and past games
 *  - LiveGameBanner  (student) a "LIVE" card appears by itself when a game is open for their batch
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { getDocsFromServer, limit, onSnapshot, orderBy, query, where, type DocumentData, type DocumentSnapshot, type Timestamp } from "firebase/firestore";
import { ArrowRight, ChevronDown, History, Loader2, Play, Power, Radio, Timer, Trash2, Trophy, Users } from "lucide-react";

import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import { LIVE_SETS } from "@/lib/live/sets";
import type { LiveGame, LiveSet } from "@/lib/live/types";
import { clearLiveHistory, closeLiveGame, createLiveGame, deleteLiveGame, endAllLiveGames, gamesCol, kickFirestore, playersCol, readGame } from "@/services/live-service";
import { useLiveWake } from "@/components/live/use-wake";
import { getClasses, type ClassItem } from "@/services/class-service";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { Avatar } from "@/components/live/avatar";
import { ArenaLogo, LivePill } from "@/components/live/arena-ui";

const fmt = (g: LiveGame) => (g.createdAt?.toDate ? g.createdAt.toDate().toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const totalTime = (s: LiveSet) => Math.round((s.questions.reduce((a, q) => a + q.time, 0) + s.questions.length * 18) / 60);
const newest = (a: LiveGame, b: LiveGame) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
const name = (g: LiveGame) => `${g.title} · ${g.className}`;
const ago = (t?: Timestamp | null) => {
  const m = t?.toMillis ? Math.round((Date.now() - t.toMillis()) / 60000) : 0;
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};
const stage = (g: LiveGame) =>
  g.status === "lobby" ? "Waiting in the lobby" : g.status === "podium" ? "On the podium" : `Question ${Math.max(1, g.current + 1)} of ${g.total}`;

type Confirm = { title: string; body: string; cta: string; done: string; run: () => Promise<unknown> };
/** fixed data for a visual check: nothing is read from or written to the database */
type PanelDemo = { live: LiveGame[]; past: LiveGame[]; counts: Record<string, number> };

/* ------------------------------------------------------------------ admin */

export function LiveArenaPanel({ demo }: { demo?: PanelDemo } = {}) {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [target, setTarget] = useState("all");
  const [opening, setOpening] = useState<string | null>(null);
  const [live, setLive] = useState<LiveGame[]>(demo?.live ?? []);
  const [past, setPast] = useState<LiveGame[]>(demo?.past ?? []);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [working, setWorking] = useState(false);
  /** closed until the admin opens it (it sits under the batch dashboard) */
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (demo) return;
    getClasses()
      .then(setClasses)
      .catch((e) => console.error(e));
  }, [demo]);

  // every game that is still open — however old — so a forgotten lobby can always be closed
  useEffect(() => {
    if (demo) return;
    return onSnapshot(
      query(gamesCol(), where("open", "==", true)),
      (s) => setLive(s.docs.map((d) => readGame(d)).filter((g): g is LiveGame => !!g).sort(newest)),
      (e) => console.error(e),
    );
  }, [demo]);

  // finished games
  useEffect(() => {
    if (demo) return;
    return onSnapshot(
      query(gamesCol(), orderBy("createdAt", "desc"), limit(40)),
      (s) => setPast(s.docs.map((d) => readGame(d)).filter((g): g is LiveGame => !!g && !g.open)),
      (e) => console.error(e),
    );
  }, [demo]);

  const open = async (set: LiveSet) => {
    if (!user) return;
    setOpening(set.id);
    try {
      const cls = classes.find((c) => c.id === target);
      const id = await createLiveGame(set, user.uid, { classId: target, className: target === "all" ? "All students" : cls?.name ?? "Batch" });
      router.push(`/live/host/${id}`);
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "Could not open the lobby", description: String((e as Error)?.message ?? e) });
      setOpening(null);
    }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    if (demo) return setConfirm(null);
    setWorking(true);
    try {
      await confirm.run();
      toast({ title: confirm.done });
      setConfirm(null);
    } catch (e) {
      console.error(e);
      toast({ variant: "destructive", title: "That did not work", description: String((e as Error)?.message ?? e) });
    } finally {
      setWorking(false);
    }
  };

  const endOne = (g: LiveGame) =>
    setConfirm({
      title: "End this game?",
      body: `“${name(g)}” ends now for everyone. Students see “Game closed”, and the scores so far stay in the history.`,
      cta: "End game",
      done: "Game ended",
      run: () => closeLiveGame(g.id),
    });
  const deleteOne = (g: LiveGame) =>
    setConfirm({
      title: "Delete this game?",
      body:
        g.status === "lobby"
          ? `“${name(g)}” hasn't started, so nothing is lost. Students waiting in the lobby will see that it has closed.`
          : `“${name(g)}” is removed for good, with its players, answers and scores.${g.open ? " Students playing it will see that it has closed." : ""}`,
      cta: "Delete",
      done: "Game deleted",
      run: () => deleteLiveGame(g.id),
    });
  const endAll = () =>
    setConfirm({
      title: `End all ${live.length} live games?`,
      body: "Lobbies that never started are removed. Started games end for everyone and keep their scores in the history.",
      cta: "End all",
      done: "All live games ended",
      run: endAllLiveGames,
    });
  const clearAll = () =>
    setConfirm({
      title: "Clear the history?",
      body: "Every finished game and its results are deleted for good. Live games are not touched.",
      cta: "Delete all",
      done: "History cleared",
      run: clearLiveHistory,
    });

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#141c4f] via-[#0d1338] to-[#070b22] p-5 text-white shadow-xl sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#f7861e]/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ArenaLogo />
            {live.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-black">
                <Radio className="h-3 w-3" /> {live.length} live
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-white/70">A live, competitive quiz on the big screen.</p>
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#f7861e] to-amber-400 px-4 py-2 text-sm font-black text-[#0d1338] shadow-lg shadow-orange-500/20"
        >
          {expanded ? "Close" : "Open Live Arena"}
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>

      {expanded && (
        <>
          <div className="relative mt-5 flex flex-wrap items-center gap-2">
            <Label className="text-xs text-white/70">Open to</Label>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger className="w-56 border-white/20 bg-white/10 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All students</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* one tile per lesson: a click opens the lobby */}
          <div className="relative mt-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-white/60">Pick a lesson · 10 questions each</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {LIVE_SETS.map((s, i) => (
                <motion.button
                  key={s.id}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => void open(s)}
                  disabled={!!opening}
                  title={s.blurb}
                  className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left transition-colors hover:border-[#f7861e]/60 hover:bg-white/10 disabled:opacity-60"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f7861e] to-amber-400 font-headline text-lg font-black text-[#0d1338]">
                    {opening === s.id ? <Loader2 className="h-5 w-5 animate-spin" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm font-bold leading-snug">{s.lesson.split(" · ")[1] ?? s.title}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-[11px] text-white/55">
                      <Timer className="h-3 w-3" /> ~{totalTime(s)} min
                    </span>
                  </span>
                  <Play className="h-4 w-4 shrink-0 fill-current text-white/30 transition-colors group-hover:text-[#f7861e]" />
                </motion.button>
              ))}
            </div>
          </div>

          <div className="relative mt-4 grid gap-3 lg:grid-cols-2">
            {/* live now */}
            <div className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-2 flex min-h-[1.75rem] items-center gap-2">
                <Radio className="h-4 w-4 text-rose-300" />
                <p className="text-xs font-bold uppercase tracking-wider text-white/60">Live now</p>
                {live.length > 0 && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-black leading-none">{live.length}</span>}
                {live.length > 1 && (
                  <button onClick={endAll} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-rose-200 hover:bg-rose-500/20">
                    <Power className="h-3.5 w-3.5" /> End all
                  </button>
                )}
              </div>
              {live.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-1 py-4 text-center">
                  <p className="text-sm text-white/50">No live games. Students don&apos;t see a LIVE card.</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {live.map((g) => (
                    <LiveRow key={g.id} g={g} demoCount={demo?.counts[g.id]} onEnd={() => endOne(g)} onDelete={() => deleteOne(g)} />
                  ))}
                </ul>
              )}
            </div>

            {/* history */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-2 flex min-h-[1.75rem] items-center gap-2">
                <History className="h-4 w-4 text-white/50" />
                <p className="text-xs font-bold uppercase tracking-wider text-white/60">History</p>
                {past.length > 0 && (
                  <>
                    <span className="text-xs text-white/40">{past.length}</span>
                    <button onClick={clearAll} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-white/60 hover:bg-rose-500/20 hover:text-rose-200">
                      <Trash2 className="h-3.5 w-3.5" /> Clear history
                    </button>
                  </>
                )}
              </div>
              {past.length === 0 ? (
                <p className="py-4 text-center text-sm text-white/50">Finished games and their results will appear here.</p>
              ) : (
                <>
                  <ul className="thin-scroll grid max-h-[13.5rem] gap-1 overflow-y-auto pr-1">
                    {past.map((g) => (
                      <li key={g.id} className="group flex items-center gap-1 rounded-xl hover:bg-white/10">
                        <Link href={`/live/host/${g.id}`} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5" title="See the results">
                          <Trophy className={`h-4 w-4 shrink-0 ${g.closedEarly ? "text-white/30" : "text-amber-300"}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{name(g)}</span>
                            <span className="block truncate text-[11px] text-white/50">
                              {fmt(g)}
                              {g.winner ? ` · 🏆 ${g.winner.name} (${g.winner.score.toLocaleString()})` : ""}
                              {g.playerCount ? ` · ${g.playerCount} players` : ""}
                              {g.closedEarly ? " · ended early" : ""}
                            </span>
                          </span>
                        </Link>
                        <button
                          onClick={() => deleteOne(g)}
                          className="mr-1 rounded-lg p-2 text-white/40 hover:bg-rose-500/20 hover:text-rose-200"
                          aria-label={`Delete ${name(g)}`}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>

        </>
      )}

      <AlertDialog
        open={!!confirm}
        onOpenChange={(o) => {
          if (!o && !working) setConfirm(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={working}
              onClick={(e) => {
                e.preventDefault();
                void runConfirm();
              }}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {working && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {confirm?.cta}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/** one open game: where it is, how many are in it, and the controls */
function LiveRow({ g, demoCount, onEnd, onDelete }: { g: LiveGame; demoCount?: number; onEnd: () => void; onDelete: () => void }) {
  const [count, setCount] = useState<number | null>(demoCount ?? null);
  useEffect(() => {
    if (demoCount !== undefined) return;
    return onSnapshot(
      playersCol(g.id),
      (s) => setCount(s.size),
      () => setCount(null),
    );
  }, [g.id, demoCount]);
  return (
    <li className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10">
      <div className="flex items-start gap-2">
        <LivePill />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name(g)}</p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-white/55">
            <span>{stage(g)}</span>·
            <span className="inline-flex items-center gap-0.5">
              <Users className="h-3 w-3" /> {count ?? "…"}
            </span>
            ·<span>opened {ago(g.createdAt)}</span>
          </p>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Link href={`/live/host/${g.id}`} className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#f7861e] to-amber-400 px-3 py-1.5 text-xs font-black text-[#0d1338]">
          Open <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        {g.status !== "lobby" && (
          <button onClick={onEnd} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20">
            <Power className="h-3.5 w-3.5" /> End
          </button>
        )}
        <button onClick={onDelete} className="ml-auto inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20">
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </button>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ student */

export function LiveGameBanner({ demo }: { demo?: LiveGame[] } = {}) {
  const { user, profile } = useAuth();
  const [games, setGames] = useState<LiveGame[]>(demo ?? []);
  const classId = profile?.classId;
  /** bumped to start the live listener again after it stopped with an error */
  const [retry, setRetry] = useState(0);
  useLiveWake();

  useEffect(() => {
    if (!user || demo) return;
    const targets = classId ? [classId, "all"] : ["all"];
    // only OPEN games (usually none or one), then this student's batch — tiny reads
    const q = query(gamesCol(), where("open", "==", true));
    const show = (docs: DocumentSnapshot<DocumentData>[]) =>
      setGames(
        docs
          .map((d) => readGame(d))
          .filter((g): g is LiveGame => !!g && g.open && g.status !== "ended" && targets.includes(g.classId))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
      );
    let again: ReturnType<typeof setTimeout> | undefined;
    const stop = onSnapshot(
      q,
      (s) => show(s.docs),
      (e) => {
        // a listener that errors stops for good: start it again (and wake the connection)
        console.error(e);
        void kickFirestore();
        again = setTimeout(() => setRetry((r) => r + 1), 3000);
      },
    );
    // safety net: if the live update is missed (weak Wi-Fi), the LIVE card still appears within seconds
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      getDocsFromServer(q)
        .then((s) => show(s.docs))
        // can't reach the server: restart the connection so the live updates come back
        .catch(() => void kickFirestore());
    }, 8000);
    return () => {
      stop();
      clearInterval(t);
      if (again) clearTimeout(again);
    };
  }, [user, classId, demo, retry]);

  if (!games.length) return null;
  return (
    <div className="space-y-3">
      {games.slice(0, 2).map((g) => (
        <motion.div
          key={g.id}
          initial={{ opacity: 0, y: -12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#141c4f] via-[#1d2766] to-[#0d1338] p-5 text-white shadow-2xl ring-2 ring-[#f7861e]/60"
        >
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full" style={{ background: "radial-gradient(closest-side, rgba(247,134,30,0.4), transparent)" }} />
          <div className="relative flex flex-wrap items-center gap-4">
            <div className="hidden -space-x-3 sm:flex">
              {[2, 17, 7].map((a) => (
                <Avatar key={a} id={a} size={52} />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <LivePill />
                <span className="text-xs font-bold uppercase tracking-wider text-white/60">Live Arena</span>
              </div>
              <p className="mt-1 font-headline text-2xl font-black">{g.title}</p>
              <p className="text-sm text-white/70">
                <Radio className="mr-1 inline h-4 w-4 text-rose-300" />
                {g.status === "lobby" ? "The lobby is open — join before it starts!" : "The game has started — you can still jump in!"}
              </p>
            </div>
            <Link href={`/live/${g.id}`}>
              <motion.span
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                style={{ animation: "arena-callout 1.4s ease-out infinite" }}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f7861e] to-amber-400 px-7 py-3 text-xl font-black text-[#0d1338]"
              >
                JOIN <ArrowRight className="h-5 w-5" />
              </motion.span>
            </Link>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
