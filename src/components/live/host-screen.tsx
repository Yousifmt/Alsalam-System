"use client";

/**
 * Live Arena — the HOST screen (admin, shown on the projector).
 * lobby → [intro → question → reveal → leaderboard] × N → podium → ended
 * Keyboard: Space / Enter = the main button (works with a presentation clicker).
 */

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { onSnapshot, query, where } from "firebase/firestore";
import { ArrowLeft, ArrowRight, Download, Flame, Loader2, Music, Play, SkipForward, Trophy, Users, Volume2, VolumeX, Zap } from "lucide-react";

import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import { getLiveSet } from "@/lib/live/sets";
import { ranked } from "@/lib/live/scoring";
import type { LiveAnswer, LiveGame, LivePlayer } from "@/lib/live/types";
import {
  answersCol,
  deleteLiveGame,
  endLiveGame,
  gameRef,
  openQuestion,
  playersCol,
  readGame,
  revealQuestion,
  setLobbyCount,
  showLeaderboard,
  showPodium,
  startIntro,
} from "@/services/live-service";
import { Avatar } from "@/components/live/avatar";
import { ArenaBackground, ArenaLogo, Confetti, CountUp, LivePill, TimerRing, shortName } from "@/components/live/arena-ui";
import { Exhibit, HostAnswerArea, HostRevealCenter, KindBadge, KindHint, QuestionText } from "@/components/live/kinds";
import { isMusicOn, isMuted, music, setMusicOn, setMuted, sfx, unlockAudio } from "@/components/live/sfx";
import { LivePreviewContext } from "@/components/live/preview";
import { useLiveWake } from "@/components/live/use-wake";

const INTRO_MS = 3800;
/** the question is sent this long before the get-ready bar ends, so it lands right as the bar finishes */
const SEND_EARLY_MS = 300;
type AuthUser = NonNullable<ReturnType<typeof useAuth>["user"]>;

export function HostScreen({ gameId }: { gameId: string }) {
  const preview = useContext(LivePreviewContext);
  const auth = useAuth();
  const previewUser = useMemo(() => (preview ? ({ uid: "preview" } as AuthUser) : null), [preview]);
  const user = previewUser ?? auth.user;
  const role = preview ? "admin" : auth.role;
  const loading = preview ? false : auth.loading;
  const router = useRouter();
  const { toast } = useToast();
  const [game, setGame] = useState<LiveGame | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [answers, setAnswers] = useState<LiveAnswer[]>([]);
  const [muted, setMutedState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const set = game ? getLiveSet(game.setId) : undefined;
  const status = game?.status;
  const cur = game?.current ?? -1;
  const isAdmin = role === "admin";

  useEffect(() => setMutedState(isMuted()), []);
  useLiveWake();
  const [musicOn, setMusicOnState] = useState(true);
  useEffect(() => setMusicOnState(isMusicOn()), []);

  // preview: fixed data, no database
  useEffect(() => {
    if (!preview) return;
    setGame(preview.game);
    setPlayers(preview.players);
    setAnswers(preview.answers ?? []);
  }, [preview]);

  // only admins host
  useEffect(() => {
    if (loading || preview) return;
    if (!user) router.replace("/");
    else if (role && role !== "admin") router.replace("/dashboard/activities");
  }, [loading, user, role, router, preview]);

  /* ---------------- live data ---------------- */

  useEffect(() => {
    if (!user || !isAdmin || preview) return;
    return onSnapshot(
      gameRef(gameId),
      (s) => {
        const g = readGame(s);
        setNotFound(!g);
        setGame(g);
      },
      (e) => {
        console.error(e);
        setNotFound(true);
      },
    );
  }, [gameId, user, isAdmin, preview]);

  useEffect(() => {
    if (!user || !isAdmin || preview) return;
    return onSnapshot(playersCol(gameId), (s) => setPlayers(s.docs.map((d) => d.data() as LivePlayer)));
  }, [gameId, user, isAdmin, preview]);

  useEffect(() => {
    if (!user || !isAdmin || preview || status !== "question" || cur < 0) return;
    setAnswers([]);
    return onSnapshot(query(answersCol(gameId), where("q", "==", cur)), (s) => setAnswers(s.docs.map((d) => d.data() as LiveAnswer)));
  }, [gameId, user, isAdmin, status, cur, preview]);

  /* ---------------- sounds for events ---------------- */

  const prevPlayers = useRef(0);
  const lastJoinSound = useRef(0);
  useEffect(() => {
    // one "pop" per ~150 ms at most: 60 students joining together don't pile up 60 sounds
    if (players.length > prevPlayers.current && status === "lobby" && prevPlayers.current > 0 && Date.now() - lastJoinSound.current > 150) {
      lastJoinSound.current = Date.now();
      sfx.join();
    }
    prevPlayers.current = players.length;
  }, [players.length, status]);

  // The phones don't watch the players list (every join would go to every phone: 60 × 60
  // updates in a rush). The host publishes the head-count instead, at most every ~1.5 s.
  const countRef = useRef(0);
  countRef.current = players.length;
  const countTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentCount = useRef(-1);
  useEffect(() => {
    if (preview || status !== "lobby" || countTimer.current || players.length === sentCount.current) return;
    countTimer.current = setTimeout(() => {
      countTimer.current = null;
      sentCount.current = countRef.current;
      setLobbyCount(gameId, countRef.current).catch(() => {});
    }, 1500);
  }, [players.length, status, preview, gameId]);
  useEffect(() => () => {
    if (countTimer.current) clearTimeout(countTimer.current);
  }, []);

  const prevAnswers = useRef(0);
  useEffect(() => {
    if (answers.length > prevAnswers.current && status === "question") sfx.blip();
    prevAnswers.current = answers.length;
  }, [answers.length, status]);

  const prevStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!status || prevStatus.current === `${status}-${cur}`) return;
    const first = prevStatus.current === undefined;
    prevStatus.current = `${status}-${cur}`;
    if (first) return;
    if (status === "intro") sfx.whoosh();
    if (status === "question") sfx.count(true);
    if (status === "reveal") sfx.reveal();
  }, [status, cur]);

  /* ---------------- flow ---------------- */

  const act = useCallback(
    async (fn: () => Promise<void>) => {
      if (preview) return;
      unlockAudio();
      setBusy(true);
      try {
        await fn();
      } catch (e) {
        console.error(e);
        toast({ variant: "destructive", title: "Something went wrong", description: String((e as Error)?.message ?? e) });
      } finally {
        setBusy(false);
      }
    },
    [toast, preview],
  );

  // intro → the question opens by itself
  const statusRef = useRef(status);
  statusRef.current = status;
  const introDone = useRef(-1);
  useEffect(() => {
    if (!game || !set || preview || status !== "intro" || introDone.current === cur) return;
    const i = cur;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // weak Wi-Fi: if the question could not be opened, try again (never leave the class on "get ready")
    const open = (tries: number) => {
      // already opened from another host screen? then leave it (keeps the first start time)
      if (statusRef.current !== "intro") return;
      openQuestion(game.id, set, i).catch((e) => {
        console.error(e);
        if (tries < 30) retry = setTimeout(() => open(tries + 1), 1500);
      });
    };
    const t = setTimeout(() => {
      introDone.current = i;
      open(0);
    }, INTRO_MS - SEND_EARLY_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(retry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, cur, set]);

  // the question clock (local, so no device clock matters). Nothing here redraws the screen
  // every tick: the ring counts down by itself, and timeouts play the ticks and close the question.
  const [qT0, setQT0] = useState<number | null>(null);
  useEffect(() => {
    setQT0(status === "question" ? Date.now() : null);
  }, [status, cur]);
  const qTime = game?.q?.time ?? 20;
  const endsAt = qT0 ? qT0 + qTime * 1000 : null;

  // close the question: time is up, or everyone answered
  const revealedFor = useRef(-1);
  const doReveal = useCallback(async () => {
    if (!game || !set || preview || game.status !== "question" || revealedFor.current === game.current) return;
    revealedFor.current = game.current;
    try {
      await revealQuestion(game, set);
    } catch (e) {
      revealedFor.current = -1;
      console.error(e);
      toast({ variant: "destructive", title: "Could not mark the answers", description: String((e as Error)?.message ?? e) });
    }
  }, [game, set, toast, preview]);
  const revealRef = useRef(doReveal);
  revealRef.current = doReveal;

  // tick… tick… for the last 5 seconds, then the gong and the answer
  useEffect(() => {
    if (status !== "question" || !endsAt || preview) return;
    const now = Date.now();
    const ts: ReturnType<typeof setTimeout>[] = [];
    for (let s = 5; s >= 1; s--) {
      const at = endsAt - s * 1000 - now;
      if (at > 0) ts.push(setTimeout(() => sfx.tick(s <= 3), at));
    }
    ts.push(
      setTimeout(
        () => {
          if (revealedFor.current !== cur) sfx.gong();
          void revealRef.current();
        },
        // 2 s after the time is up: answers from phones on slow Wi-Fi still arrive in time
        Math.max(0, endsAt + 2000 - now),
      ),
    );
    return () => ts.forEach(clearTimeout);
  }, [status, endsAt, cur, preview]);

  const allIn = players.length > 0 && answers.length >= players.length;
  useEffect(() => {
    if (status !== "question" || !allIn) return;
    const t = setTimeout(() => void revealRef.current(), 700);
    return () => clearTimeout(t);
  }, [status, allIn]);

  const primary = useCallback(() => {
    if (!game || !set || busy) return;
    if (status === "lobby" && players.length > 0) return act(() => startIntro(game.id, set, 0));
    if (status === "intro") return act(() => openQuestion(game.id, set, cur)); // Space/Enter: open it now
    if (status === "question") return act(doReveal);
    if (status === "reveal") return act(() => (cur < game.total - 1 ? showLeaderboard(game.id) : showPodium(game.id, players)));
    if (status === "leaderboard") return act(() => startIntro(game.id, set, cur + 1));
  }, [game, set, busy, status, players, act, doReveal, cur]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "Enter") && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        void primary();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [primary]);

  const finish = () => act(() => endLiveGame(gameId, players));
  const endNow = () => {
    if (confirm("End this game now for everyone?")) void finish();
  };
  // nothing has been played in the lobby, so closing it simply removes it
  const [leaving, setLeaving] = useState(false);
  const closeLobby = () => {
    if (!confirm("Close this lobby? Students waiting in it will see that it has closed.")) return;
    setLeaving(true);
    void act(async () => {
      try {
        await deleteLiveGame(gameId);
        router.replace("/dashboard/activities");
      } catch (e) {
        setLeaving(false);
        throw e;
      }
    });
  };

  // background music: calm in the lobby/leaderboard, faster while a question is open,
  // silent for the reveal and the podium so their sounds stand out
  useEffect(() => {
    if (preview || muted || !musicOn) return music.stop();
    if (status === "question") music.play("question");
    else if (status === "lobby" || status === "intro" || status === "leaderboard") music.play("lobby");
    else music.stop();
  }, [status, muted, musicOn, preview]);
  useEffect(() => () => music.stop(), []);

  /* ---------------- render ---------------- */

  if (loading || leaving || (!game && !notFound)) {
    return (
      <div className="relative isolate flex h-dvh items-center justify-center overflow-hidden text-white">
        <ArenaBackground />
        <Loader2 className="h-10 w-10 animate-spin text-[#f7861e]" />
      </div>
    );
  }
  if (!game || !set) {
    return (
      <div className="relative isolate flex h-dvh flex-col items-center justify-center gap-4 overflow-hidden text-white">
        <ArenaBackground />
        <p className="text-xl font-bold">This game no longer exists.</p>
        <Link href="/dashboard/activities" className="rounded-xl bg-white/10 px-4 py-2 hover:bg-white/20">
          Back to Activities
        </Link>
      </div>
    );
  }

  const ranks = ranked(players);

  return (
    <div className="relative isolate flex h-dvh flex-col overflow-hidden text-white">
      <ArenaBackground />

      {/* top bar */}
      <header className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/dashboard/activities" className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Back to Activities">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <ArenaLogo size="sm" />
        {game.open && <LivePill />}
        <span className="hidden truncate text-sm text-white/70 sm:inline">
          {game.title} · {game.className}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm font-bold">
            <Users className="h-4 w-4" /> {players.length}
          </span>
          <button
            onClick={() => {
              const m = !muted;
              setMuted(m);
              setMutedState(m);
              if (!m) unlockAudio();
            }}
            className="rounded-full bg-white/10 p-2 hover:bg-white/20"
            aria-label={muted ? "Sound on" : "Sound off"}
            title={muted ? "Sound on" : "Sound off"}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={() => {
              const m = !musicOn;
              setMusicOn(m);
              setMusicOnState(m);
              if (m) unlockAudio();
            }}
            className="relative rounded-full bg-white/10 p-2 hover:bg-white/20"
            aria-label={musicOn ? "Music off" : "Music on"}
            title={musicOn ? "Music off" : "Music on"}
          >
            <Music className={`h-4 w-4 ${musicOn ? "" : "opacity-50"}`} />
            {!musicOn && <span aria-hidden className="absolute left-1/2 top-1/2 h-0.5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded bg-current" />}
          </button>
          {game.status === "lobby" && (
            <button onClick={closeLobby} className="rounded-full px-3 py-1 text-xs font-semibold text-white/60 hover:bg-white/10 hover:text-white">
              Close lobby
            </button>
          )}
          {game.status !== "ended" && game.status !== "lobby" && (
            <button onClick={endNow} className="rounded-full px-3 py-1 text-xs font-semibold text-white/60 hover:bg-white/10 hover:text-white">
              End game
            </button>
          )}
        </div>
      </header>

      <main className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 pb-5 sm:px-8">
        <AnimatePresence mode="wait">
          {/* ================= LOBBY ================= */}
          {status === "lobby" && (
            <motion.section key="lobby" exit={{ opacity: 0, scale: 0.97 }} className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
              <div className="flex flex-col justify-center gap-6">
                <div>
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                    <ArenaLogo size="lg" />
                  </motion.div>
                  <h1 className="mt-3 font-headline text-3xl font-black sm:text-4xl">{game.title}</h1>
                  <p className="mt-1 text-white/70">{game.lesson}</p>
                </div>
                <div className="rounded-3xl border border-white/15 bg-white/10 p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#f7861e]">How to join</p>
                  <ol className="mt-3 space-y-2 text-lg font-semibold">
                    <li>
                      <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#f7861e] text-sm font-black">1</span>
                      Log in and open <b>Activities</b>
                    </li>
                    <li>
                      <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#f7861e] text-sm font-black">2</span>
                      Tap <b>JOIN</b> on the <span className="text-rose-300">LIVE</span> card
                    </li>
                  </ol>
                  <p className="mt-3 text-sm text-white/60">Open to: {game.className}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <motion.button
                    whileHover={{ scale: players.length ? 1.04 : 1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void primary()}
                    disabled={!players.length || busy}
                    className="inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#f7861e] to-amber-400 px-8 py-4 text-2xl font-black text-[#0d1338] shadow-2xl shadow-orange-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Play className="h-7 w-7 fill-current" />} Start
                  </motion.button>
                  <span className="text-sm text-white/60">{set.questions.length} questions · Space = next</span>
                </div>
              </div>

              <div className="relative flex min-h-[20rem] flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-5 lg:max-h-[calc(100dvh-6.5rem)]">
                <div className="mb-4 flex items-end justify-between">
                  <p className="font-headline text-xl font-black">Players in the arena</p>
                  <motion.span key={players.length} initial={{ scale: 1.6, color: "#f7861e" }} animate={{ scale: 1, color: "#ffffff" }} className="font-headline text-5xl font-black tabular-nums">
                    {players.length}
                  </motion.span>
                </div>
                {players.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white/60">
                    <div className="flex gap-2">
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="arena-hop h-3 w-3 rounded-full bg-[#f7861e]" style={{ animationDelay: `${i * 0.15}s` }} />
                      ))}
                    </div>
                    Waiting for players…
                  </div>
                ) : (
                  <div className="thin-scroll -mr-2 flex min-h-0 flex-wrap content-start gap-x-3 gap-y-4 overflow-y-auto pr-2">
                    <AnimatePresence>
                      {[...players]
                        .sort((a, b) => (a.joinedAt?.toMillis?.() ?? 0) - (b.joinedAt?.toMillis?.() ?? 0))
                        .map((p, idx, all) => (
                          <motion.div
                            key={p.uid}
                            initial={{ scale: 0, rotate: -25, opacity: 0 }}
                            animate={{ scale: 1, rotate: 0, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 380, damping: 18 }}
                            className="flex w-20 flex-col items-center"
                          >
                            {/* only the newest arrivals bob — 30 moving at once weighed down the projector */}
                            <Avatar id={p.avatar} size={60} bob={idx >= all.length - 6} />
                            <span className="mt-1 w-full truncate text-center text-xs font-bold">{p.name.split(" ")[0]}</span>
                          </motion.div>
                        ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </motion.section>
          )}

          {/* ================= INTRO ================= */}
          {status === "intro" && game.intro && (
            <motion.section key={`intro-${cur}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.05, transition: { duration: 0.12 } }} className="flex flex-1 flex-col items-center justify-center text-center">
              <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-sm font-bold uppercase tracking-[0.35em] text-[#f7861e]">
                Question
              </motion.p>
              <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }} className="font-headline font-black leading-none">
                <span className="text-[9rem] sm:text-[12rem]">{game.intro.n}</span>
                <span className="text-4xl text-white/50 sm:text-5xl"> / {game.total}</span>
              </motion.div>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-2 rounded-full bg-white/10 px-4 py-1.5 text-lg font-semibold">
                {game.intro.topic}
              </motion.p>
              <div className="mt-6">
                <KindHint kind={game.intro.kind} tf={game.intro.tf} big />
              </div>
              {game.intro.double && (
                <motion.div
                  initial={{ scale: 0, rotate: -10 }}
                  animate={{ scale: [0, 1.25, 1], rotate: 0 }}
                  transition={{ delay: 0.5, duration: 0.6 }}
                  className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-yellow-300 to-amber-500 px-6 py-3 text-3xl font-black text-[#0d1338] shadow-2xl shadow-amber-500/40"
                >
                  <Zap className="h-8 w-8 fill-current" /> DOUBLE POINTS
                </motion.div>
              )}
              <div className="mt-10 h-2 w-72 overflow-hidden rounded-full bg-white/15">
                <motion.div className="h-full rounded-full bg-[#f7861e]" initial={{ width: "100%" }} animate={{ width: "0%" }} transition={{ duration: (INTRO_MS - SEND_EARLY_MS) / 1000, ease: "linear" }} />
              </div>
            </motion.section>
          )}

          {/* ================= QUESTION / REVEAL ================= */}
          {(status === "question" || status === "reveal") && game.q && (
            <motion.section key={`q-${cur}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col gap-4">
              <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rounded-3xl bg-white px-5 py-5 text-center shadow-2xl sm:px-8">
                <p className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#f7861e]">
                  <KindBadge q={game.q} dark />
                  {game.q.topic} · Question {cur + 1}/{game.total}
                  {game.q.double && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[#0d1338]">⚡ Double points</span>}
                </p>
                <h2 className="mt-2 font-headline text-2xl font-black leading-tight text-[#0d1338] sm:text-3xl lg:text-4xl">
                  <QuestionText text={game.q.text} fill={status === "reveal" && game.reveal?.correct !== undefined && game.q.kind === "blank" ? game.q.options?.[game.reveal.correct] : null} />
                </h2>
              </motion.div>
              {game.q.exhibit && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mx-auto w-full max-w-4xl">
                  <Exhibit text={game.q.exhibit} />
                </motion.div>
              )}

              <div className="grid flex-1 grid-cols-1 items-center gap-4 md:grid-cols-[auto_minmax(0,1fr)_auto]">
                {/* left */}
                <div className="flex justify-center">
                  {status === "question" ? (
                    <TimerRing endsAt={endsAt} remaining={preview?.remaining} total={qTime} size={150} />
                  ) : (
                    game.reveal && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className="flex h-[150px] w-[150px] flex-col items-center justify-center rounded-full bg-white/10 ring-4 ring-white/15">
                        <span className="font-headline text-4xl font-black">
                          {game.reveal.answered ? Math.round((game.reveal.correctCount / Math.max(1, players.length)) * 100) : 0}%
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-wider text-white/60">got it right</span>
                      </motion.div>
                    )
                  )}
                </div>

                {/* center */}
                <div className="min-h-[12rem]">{status === "question" ? <AnsweredCloud players={players} answers={answers} /> : game.reveal && <HostRevealCenter q={game.q} reveal={game.reveal} />}</div>

                {/* right */}
                <div className="flex justify-center">
                  {status === "question" ? (
                    <div className="flex h-[150px] w-[150px] flex-col items-center justify-center rounded-3xl bg-white/10 ring-1 ring-white/15">
                      <motion.span key={answers.length} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="font-headline text-6xl font-black tabular-nums">
                        {answers.length}
                      </motion.span>
                      <span className="text-sm font-semibold text-white/60">of {players.length} answered</span>
                    </div>
                  ) : (
                    game.reveal && (
                      <motion.div initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="w-[180px] rounded-3xl bg-gradient-to-br from-amber-300 to-[#f7861e] p-4 text-center text-[#0d1338] shadow-xl">
                        <Zap className="mx-auto h-7 w-7 fill-current" />
                        <p className="mt-1 text-[11px] font-black uppercase tracking-wider">Fastest correct</p>
                        <p className="truncate font-headline text-lg font-black">{game.reveal.fastest ? game.reveal.fastest.name.split(" ")[0] : "Nobody"}</p>
                        {game.reveal.fastest && <p className="font-mono text-sm font-bold">{(game.reveal.fastest.ms / 1000).toFixed(1)} s</p>}
                      </motion.div>
                    )
                  )}
                </div>
              </div>

              {/* answers */}
              <HostAnswerArea q={game.q} reveal={status === "reveal" ? game.reveal : null} />

              <div className="flex justify-end">
                {status === "question" ? (
                  <button onClick={() => void primary()} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20">
                    <SkipForward className="h-4 w-4" /> Skip
                  </button>
                ) : (
                  <NextButton onClick={() => void primary()} busy={busy} label={cur < game.total - 1 ? "Leaderboard" : "Final results"} />
                )}
              </div>
            </motion.section>
          )}

          {/* ================= LEADERBOARD ================= */}
          {status === "leaderboard" && (
            <motion.section key={`lb-${cur}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
              <div className="text-center">
                <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#f7861e]">After question {cur + 1} of {game.total}</p>
                <h2 className="font-headline text-4xl font-black sm:text-5xl">Leaderboard</h2>
              </div>
              <Leaderboard players={players} />
              <div className="mt-auto flex justify-end">
                <NextButton onClick={() => void primary()} busy={busy} label="Next question" />
              </div>
            </motion.section>
          )}

          {/* ================= PODIUM / ENDED ================= */}
          {(status === "podium" || status === "ended") && (
            <motion.section key="podium" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-1 flex-col gap-6">
              <Podium top={ranks.slice(0, 3)} instant={status === "ended"} onDone={() => setShowResults(true)} />
              {(showResults || status === "ended") && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto w-full max-w-4xl space-y-4">
                  <ResultsTable players={ranks} total={game.total} title={game.title} />
                  <div className="flex flex-wrap justify-end gap-2">
                    {status === "podium" ? (
                      <button onClick={() => void finish()} disabled={busy} className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f7861e] to-amber-400 px-6 py-3 text-lg font-black text-[#0d1338] shadow-xl">
                        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trophy className="h-5 w-5" />} Finish & close game
                      </button>
                    ) : (
                      <Link href="/dashboard/activities" className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-6 py-3 font-bold hover:bg-white/20">
                        <ArrowLeft className="h-5 w-5" /> Back to Activities
                      </Link>
                    )}
                  </div>
                </motion.div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

/* =================================================================== pieces */

function NextButton({ onClick, busy, label }: { onClick: () => void; busy: boolean; label: string }) {
  return (
    <motion.button
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f7861e] to-amber-400 px-6 py-3 text-xl font-black text-[#0d1338] shadow-xl shadow-orange-500/30"
    >
      {label} {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-6 w-6" />}
    </motion.button>
  );
}

/** the players who already answered pop into the middle */
function AnsweredCloud({ players, answers }: { players: LivePlayer[]; answers: LiveAnswer[] }) {
  const byUid = useMemo(() => new Map(players.map((p) => [p.uid, p])), [players]);
  const done = answers.map((a) => byUid.get(a.uid)).filter((p): p is LivePlayer => !!p);
  return (
    <div className="flex h-full min-h-[12rem] flex-wrap content-center items-center justify-center gap-2 rounded-3xl border border-dashed border-white/15 p-4">
      {done.length === 0 && <p className="text-white/50">Answers will pop in here…</p>}
      <AnimatePresence>
        {done.map((p) => (
          <motion.div key={p.uid} initial={{ scale: 0, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 420, damping: 16 }}>
            <Avatar id={p.avatar} size={42} bob={false} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** top 5: rows start in the old order, then slide into the new one while scores count up */
function Leaderboard({ players }: { players: LivePlayer[] }) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      setAfter(true);
      sfx.swoosh();
    }, 1100);
    return () => clearTimeout(t);
  }, []);
  const byPrev = [...players].filter((p) => (p.prevRank ?? 99) <= 5).sort((a, b) => (a.prevRank ?? 99) - (b.prevRank ?? 99));
  const byNow = [...players].filter((p) => (p.rank ?? 99) <= 5).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const rows = after ? byNow : byPrev.length ? byPrev : byNow;

  const climber = [...players].filter((p) => p.rank && p.prevRank && p.prevRank - p.rank > 0).sort((a, b) => (b.prevRank! - b.rank!) - (a.prevRank! - a.rank!))[0];
  const hot = [...players].filter((p) => (p.streak ?? 0) >= 3).sort((a, b) => (b.streak ?? 0) - (a.streak ?? 0))[0];

  return (
    <>
      <ol className="space-y-2.5">
        <AnimatePresence initial={false}>
          {rows.map((p) => {
            const rank = after ? p.rank ?? 0 : p.prevRank ?? p.rank ?? 0;
            const delta = (p.prevRank ?? 0) - (p.rank ?? 0);
            const was = (p.score ?? 0) - (p.lastPoints ?? 0);
            const medal = rank === 1 ? "from-amber-300 to-yellow-500 text-[#0d1338]" : rank === 2 ? "from-slate-200 to-slate-400 text-[#0d1338]" : rank === 3 ? "from-orange-300 to-orange-600 text-white" : "from-white/20 to-white/10 text-white";
            return (
              <motion.li
                key={p.uid}
                layout
                initial={{ opacity: 0, x: -40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 40 }}
                transition={{ layout: { type: "spring", stiffness: 260, damping: 26 }, duration: 0.35 }}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-3 py-2.5 shadow-lg sm:gap-4 sm:px-4"
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-headline text-xl font-black ${medal}`}>{rank}</span>
                <Avatar id={p.avatar} size={44} bob={false} mood={p.lastCorrect ? "happy" : p.lastAnswered ? "sad" : "cool"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-bold" title={p.name}>{shortName(p.name, 28)}</span>
                  <span className="flex items-center gap-2 text-xs text-white/60">
                    {(p.streak ?? 0) >= 2 && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-orange-300">
                        <Flame className="h-3.5 w-3.5 fill-current" /> {p.streak}
                      </span>
                    )}
                    {after && delta !== 0 && <span className={`font-bold ${delta > 0 ? "text-emerald-300" : "text-rose-300"}`}>{delta > 0 ? `▲ ${delta}` : `▼ ${-delta}`}</span>}
                  </span>
                </span>
                {after && (p.lastPoints ?? 0) > 0 && (
                  <motion.span initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-full bg-emerald-500/90 px-2 py-0.5 text-xs font-black">
                    +{p.lastPoints}
                  </motion.span>
                )}
                <span className="w-24 text-right font-headline text-2xl font-black">{after ? <CountUp from={was} to={p.score ?? 0} duration={1.2} /> : was.toLocaleString()}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
      {after && (climber || hot) && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="flex flex-wrap justify-center gap-3">
          {climber && (
            <span className="rounded-2xl bg-emerald-500/20 px-4 py-2 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/40">
              🚀 Biggest climber: {climber.name.split(" ")[0]} ▲{climber.prevRank! - climber.rank!}
            </span>
          )}
          {hot && (
            <span className="rounded-2xl bg-orange-500/20 px-4 py-2 text-sm font-bold text-orange-200 ring-1 ring-orange-400/40">
              🔥 On fire: {hot.name.split(" ")[0]} — {hot.streak} in a row
            </span>
          )}
        </motion.div>
      )}
    </>
  );
}

/** the podium: 3rd, then 2nd, then the champion — with a drumroll before each */
function Podium({ top, instant, onDone }: { top: LivePlayer[]; instant: boolean; onDone: () => void }) {
  const [step, setStep] = useState(instant ? 4 : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (instant) {
      done.current();
      return;
    }
    const ts = [
      setTimeout(() => sfx.drumroll(1.6), 700),
      setTimeout(() => {
        setStep(1);
        sfx.hit();
      }, 2400),
      setTimeout(() => sfx.drumroll(1.8), 3500),
      setTimeout(() => {
        setStep(2);
        sfx.hit();
      }, 5400),
      setTimeout(() => sfx.drumroll(2.4), 6600),
      setTimeout(() => {
        setStep(3);
        sfx.fanfare();
      }, 9100),
      setTimeout(() => {
        setStep(4);
        done.current();
      }, 11200),
    ];
    return () => ts.forEach(clearTimeout);
  }, [instant]);

  const caption = ["🥁 The results are in…", "🥉 Third place", "🥈 Second place", "🏆 Your champion!", "🏆 Your champion!"][step];
  const places = [
    { place: 2, p: top[1], h: 150, at: 2, block: "from-slate-200 to-slate-400", text: "text-slate-700" },
    { place: 1, p: top[0], h: 220, at: 3, block: "from-amber-200 via-amber-400 to-yellow-600", text: "text-amber-900" },
    { place: 3, p: top[2], h: 110, at: 1, block: "from-orange-300 to-orange-700", text: "text-orange-950" },
  ];

  return (
    <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center">
      <AnimatePresence mode="wait">
        <motion.h2 key={caption} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} className="font-headline text-3xl font-black sm:text-5xl">
          {caption}
        </motion.h2>
      </AnimatePresence>

      {step >= 3 && (
        <>
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-20 h-[30rem] w-[30rem] -translate-x-1/2">
            <div className="arena-spin h-full w-full rounded-full bg-[conic-gradient(from_0deg,transparent,rgba(251,191,36,0.18),transparent_30%,transparent_50%,rgba(56,189,248,0.14),transparent_80%)]" />
          </div>
          {!instant && <Confetti count={60} spread={1300} height={800} />}
        </>
      )}

      <div className="relative mt-6 flex w-full items-end justify-center gap-3 sm:gap-6">
        {places.map(({ place, p, h, at, block, text }) => {
          const shown = step >= at;
          return (
            <div key={place} className="flex w-1/3 min-w-0 max-w-[13rem] flex-col items-center">
              <div className="flex min-h-[9.5rem] w-full flex-col items-center justify-end">
                <AnimatePresence>
                  {shown && p && (
                    <motion.div initial={{ y: -260, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 13 }} className="flex w-full min-w-0 flex-col items-center">
                      <Avatar id={p.avatar} size={place === 1 ? 96 : 76} crown={place === 1} mood="happy" />
                      <span className="mt-1 block w-full truncate px-1 text-center text-base font-black sm:text-lg" title={p.name}>
                        {shortName(p.name)}
                      </span>
                      <span className="font-mono text-sm font-bold text-amber-200">
                        <CountUp to={p.score ?? 0} duration={1.4} /> pts
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <motion.div
                className={`mt-2 flex w-full items-start justify-center rounded-t-2xl bg-gradient-to-b pt-3 shadow-2xl ${block}`}
                initial={{ height: 0 }}
                animate={{ height: shown ? h : 14 }}
                transition={{ type: "spring", stiffness: 140, damping: 18 }}
              >
                {shown && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: "spring" }} className={`font-headline text-5xl font-black ${text}`}>
                    {place}
                  </motion.span>
                )}
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ResultsTable({ players, total, title }: { players: LivePlayer[]; total: number; title: string }) {
  const csv = () => {
    const rows = [
      ["Rank", "Name", "Score", "Correct", "Best streak", "Avg time (s)"].join(","),
      ...players.map((p, i) =>
        [i + 1, `"${p.name.replace(/"/g, '""')}"`, p.score ?? 0, `${p.correct ?? 0}/${total}`, p.bestStreak ?? 0, p.correct ? ((p.totalMs ?? 0) / p.correct / 1000).toFixed(1) : ""].join(","),
      ),
    ];
    const blob = new Blob(["﻿" + rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${title.replace(/[^\w-]+/g, "_")}_results.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.06]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <p className="font-headline text-lg font-black">Full results</p>
        <button onClick={csv} className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-sm font-bold hover:bg-white/20">
          <Download className="h-4 w-4" /> CSV
        </button>
      </div>
      <div className="max-h-[22rem] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-[#141c4f] text-left text-xs uppercase tracking-wider text-white/60">
            <tr>
              <th className="px-4 py-2">#</th>
              <th className="px-2 py-2">Player</th>
              <th className="px-2 py-2 text-right">Score</th>
              <th className="px-2 py-2 text-right">Correct</th>
              <th className="hidden px-2 py-2 text-right sm:table-cell">Best streak</th>
              <th className="hidden px-4 py-2 text-right sm:table-cell">Avg time</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p, i) => (
              <tr key={p.uid} className="border-t border-white/5">
                <td className="px-4 py-2 font-black">{i + 1}</td>
                <td className="px-2 py-2">
                  <span className="flex items-center gap-2">
                    <Avatar id={p.avatar} size={28} bob={false} />
                    <span className="block max-w-[12rem] truncate font-semibold sm:max-w-[20rem]" title={p.name}>{p.name}</span>
                  </span>
                </td>
                <td className="px-2 py-2 text-right font-mono font-bold">{(p.score ?? 0).toLocaleString()}</td>
                <td className="px-2 py-2 text-right">
                  {p.correct ?? 0}/{total}
                </td>
                <td className="hidden px-2 py-2 text-right sm:table-cell">{p.bestStreak ?? 0}</td>
                <td className="hidden px-4 py-2 text-right sm:table-cell">{p.correct ? `${((p.totalMs ?? 0) / p.correct / 1000).toFixed(1)} s` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
