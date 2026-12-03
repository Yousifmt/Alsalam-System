"use client";

/**
 * Live Arena — the PLAYER screen (a student's phone or laptop).
 * join (pick a character) → lobby → [get ready → answer → result → rank] × N → final place.
 * The question arrives through the game document WITHOUT its answer; the server stamps
 * the time of each answer, and only the host can write scores.
 */

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { doc, getDoc, getDocFromServer, onSnapshot } from "firebase/firestore";
import { ArrowLeft, Check, Clock, Flame, Loader2, Trophy, X, Zap } from "lucide-react";

import { db } from "@/lib/firebase";
import { useAuth } from "@/context/auth-context";
import { ranked } from "@/lib/live/scoring";
import type { AnswerValue, LiveGame, LivePlayer } from "@/lib/live/types";
import { gameRef, joinLiveGame, playerRef, playersCol, readGame, sendLiveAnswer } from "@/services/live-service";
import { AVATAR_COUNT, AVATAR_NAMES, Avatar, FEMALE_AVATARS, MALE_AVATARS } from "@/components/live/avatar";
import { ArenaBackground, ArenaLogo, Confetti, CountUp, LivePill, shortName, useSecondsLeft } from "@/components/live/arena-ui";
import { AnswerSummary, Exhibit, KindBadge, KindHint, PlayerAnswer, QuestionText, answerIcon, rightAnswerText, type MyAnswer } from "@/components/live/kinds";
import { LivePreviewContext } from "@/components/live/preview";

/** the host's podium takes this long; players wait before seeing their place (no spoilers) */
const PODIUM_SUSPENSE_MS = 11500;
/** how often a phone double-checks the game with the server, in case a live update was missed */
const SAFETY_CHECK_MS = 5000;
type AuthUser = NonNullable<ReturnType<typeof useAuth>["user"]>;

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* not supported */
  }
};
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const hashAvatar = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATAR_COUNT;

export function PlayerScreen({ gameId }: { gameId: string }) {
  const preview = useContext(LivePreviewContext);
  const auth = useAuth();
  const previewUser = useMemo(() => (preview ? ({ uid: preview.uid ?? "preview" } as AuthUser) : null), [preview]);
  const user = previewUser ?? auth.user;
  const profile = preview ? { name: preview.players.find((p) => p.uid === preview.uid)?.name ?? "Player" } : auth.profile;
  const loading = preview ? false : auth.loading;
  const router = useRouter();
  const uid = user?.uid ?? "";
  const name = profile?.name || user?.displayName || user?.email?.split("@")[0] || "Player";

  const [game, setGame] = useState<LiveGame | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [me, setMe] = useState<LivePlayer | null>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [avatar, setAvatar] = useState(0);
  const [picking, setPicking] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");
  /** my answer to the current question */
  const [mine, setMine] = useState<(MyAnswer & { q: number; ms: number | null }) | null>(null);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    if (!loading && !user && !preview) router.replace("/");
  }, [loading, user, router, preview]);

  // preview: fixed data, no database
  useEffect(() => {
    if (!preview) return;
    setGame(preview.game);
    setPlayers(preview.players);
    const m = preview.players.find((p) => p.uid === preview.uid) ?? null;
    setMe(m);
    setMeLoaded(true);
    if (m) setAvatar(m.avatar);
    setMine(preview.mine ?? null);
    if (preview.podiumWaited) setPodiumWaited(true);
  }, [preview]);
  useEffect(() => {
    if (uid) setAvatar(hashAvatar(uid));
  }, [uid]);

  /* ---------------- live data ---------------- */
  useEffect(() => {
    if (!uid || preview) return;
    return onSnapshot(
      gameRef(gameId),
      (s) => {
        const g = readGame(s);
        setNotFound(!g);
        setGame(g);
      },
      () => setNotFound(true),
    );
  }, [gameId, uid, preview]);

  useEffect(() => {
    if (!uid || preview) return;
    return onSnapshot(
      playerRef(gameId, uid),
      (s) => {
        setMe(s.exists() ? (s.data() as LivePlayer) : null);
        setMeLoaded(true);
        if (s.exists()) setAvatar((s.data() as LivePlayer).avatar);
      },
      () => setMeLoaded(true),
    );
  }, [gameId, uid, preview]);

  const status = game?.status;
  const cur = game?.current ?? -1;

  // the other players are only watched in the lobby (to count them). During the game the
  // host's ranking list in the game document is used: far less data on every phone.
  useEffect(() => {
    if (!uid || !me || preview || status !== "lobby") return;
    return onSnapshot(playersCol(gameId), (s) => setPlayers(s.docs.map((d) => d.data() as LivePlayer)));
  }, [gameId, uid, !!me, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const statusRef = useRef(status);
  statusRef.current = status;
  // safety net: if this phone missed a live update (weak Wi-Fi), it catches up within a few seconds
  useEffect(() => {
    if (!uid || preview) return;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      getDocFromServer(gameRef(gameId))
        .then((s) => {
          const g = readGame(s);
          if (!g) return;
          setGame((prev) => (!prev || prev.status !== g.status || prev.current !== g.current || (!prev.reveal && !!g.reveal) || (!prev.board && !!g.board) ? g : prev));
        })
        .catch(() => {});
      // my own score only changes when an answer is revealed
      if (!["reveal", "leaderboard", "podium", "ended"].includes(statusRef.current ?? "")) return;
      getDocFromServer(playerRef(gameId, uid))
        .then((s) => {
          if (!s.exists()) return;
          const p = s.data() as LivePlayer;
          setMe((prev) => (!prev || prev.answered !== p.answered || prev.score !== p.score || prev.rank !== p.rank ? p : prev));
        })
        .catch(() => {});
    }, SAFETY_CHECK_MS);
    return () => clearInterval(t);
  }, [gameId, uid, preview]);

  // came back after a refresh during a question: was it already answered?
  useEffect(() => {
    if (!uid || preview || status !== "question" || cur < 0 || mine?.q === cur) return;
    getDoc(doc(db, "liveGames", gameId, "answers", `${cur}_${uid}`))
      .then((s) => {
        if (!s.exists()) return;
        const d = s.data() as { choice?: number; value?: AnswerValue };
        setMine({ q: cur, choice: d.choice, value: d.value, ms: null });
      })
      .catch(() => {});
  }, [gameId, uid, status, cur]); // eslint-disable-line react-hooks/exhaustive-deps

  // local question clock: the small timer bar counts down by itself; one timeout marks the end
  const qTime = game?.q?.time ?? 20;
  const [t0, setT0] = useState<number | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  useEffect(() => {
    setTimeUp(false);
    if (status !== "question") return setT0(null);
    const start = Date.now();
    setT0(start);
    setSendError("");
    const t = setTimeout(() => setTimeUp(true), qTime * 1000);
    return () => clearTimeout(t);
  }, [status, cur, qTime]);

  // podium suspense: wait for the big screen before showing the final place
  const [podiumWaited, setPodiumWaited] = useState(false);
  useEffect(() => {
    if (status !== "podium" || preview) return;
    const t = setTimeout(() => setPodiumWaited(true), PODIUM_SUSPENSE_MS);
    return () => clearTimeout(t);
  }, [status, preview]);

  // a little buzz for the result
  useEffect(() => {
    if (status !== "reveal" || !me) return;
    if (me.lastCorrect) vibrate([40, 40, 60]);
    else vibrate(160);
  }, [status, cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const answeredNow = mine?.q === cur;

  const answer = async (a: MyAnswer) => {
    if (!game || preview || status !== "question" || answeredNow || timeUp) return;
    const ms = t0 ? Date.now() - t0 : null;
    setMine({ q: cur, ...a, ms });
    vibrate(30);
    try {
      await sendLiveAnswer(gameId, cur, uid, a);
    } catch (e) {
      console.error(e);
      setSendError("Your answer did not reach the game. Check your connection.");
      setMine(null);
    }
  };

  const join = async () => {
    setJoining(true);
    setJoinError("");
    try {
      await joinLiveGame(gameId, uid, name, avatar);
      setPicking(false);
      vibrate(30);
    } catch (e) {
      console.error(e);
      setJoinError("Could not join this game. It may be for another batch, or it has ended.");
    } finally {
      setJoining(false);
    }
  };

  // everyone in rank order: the host's list, or (lobby / preview) the players themselves
  const order = useMemo(() => game?.board ?? ranked(players).map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, score: p.score ?? 0 })), [game?.board, players]);
  const ahead = me?.rank && me.rank > 1 ? order[me.rank - 2] : undefined;
  const playerCount = Math.max(order.length, players.length);

  /* ---------------- render ---------------- */

  const shell = (children: React.ReactNode, tone: "navy" | "win" | "lose" | "neutral" = "navy") => (
    <div className="relative isolate flex h-dvh flex-col overflow-hidden text-white">
      <ArenaBackground tone={tone} />
      <header className="flex items-center gap-3 px-4 py-3">
        <Link href="/dashboard/activities" className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Back to Activities">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <ArenaLogo size="sm" />
        {game?.open && <LivePill />}
        {me && (
          <span className="ml-auto flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm font-bold">
            <Avatar id={me.avatar} size={26} bob={false} />
            <span className="max-w-[8rem] truncate">{name.split(" ")[0]}</span>
            <span className="font-mono text-amber-300">{(me.score ?? 0).toLocaleString()}</span>
          </span>
        )}
      </header>
      <main className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 pb-6">{children}</main>
    </div>
  );

  if (loading || (!game && !notFound) || (game && !meLoaded)) {
    return shell(
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-9 w-9 animate-spin text-[#f7861e]" />
      </div>,
    );
  }
  if (!game) {
    return shell(
      <Center>
        <p className="text-xl font-bold">This game is not available.</p>
        <BackButton />
      </Center>,
    );
  }

  /* ----- join ----- */
  if (!me || picking) {
    if (game.status === "ended" || game.status === "podium") {
      return shell(
        <Center>
          <p className="text-xl font-bold">This game has finished.</p>
          <BackButton />
        </Center>,
      );
    }
    return shell(
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 pt-2">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#f7861e]">{game.lesson}</p>
          <h1 className="mt-1 font-headline text-3xl font-black">{game.title}</h1>
        </div>
        <div className="flex flex-col items-center">
          <motion.div key={avatar} initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 14 }}>
            <Avatar id={avatar} size={120} />
          </motion.div>
          <p className="mt-1 font-headline text-2xl font-black">{name}</p>
          <p className="text-sm text-white/60">Agent {AVATAR_NAMES[avatar]}</p>
        </div>
        <div className="space-y-3">
          <p className="text-center text-sm font-bold uppercase tracking-wider text-white/70">Pick your agent</p>
          {[
            { label: "Male", ids: MALE_AVATARS },
            { label: "Female", ids: FEMALE_AVATARS },
          ].map((grp) => (
            <div key={grp.label}>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#f7861e]">{grp.label}</p>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                {grp.ids.map((i) => (
                  <motion.button
                    key={i}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setAvatar(i)}
                    className={`flex flex-col items-center rounded-2xl border-2 p-1 transition-colors ${i === avatar ? "border-[#f7861e] bg-white/15" : "border-transparent bg-white/5 hover:bg-white/10"}`}
                    aria-label={`Agent ${AVATAR_NAMES[i]}`}
                  >
                    <Avatar id={i} size={50} bob={false} />
                  </motion.button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {joinError && <p className="rounded-xl bg-rose-500/20 p-3 text-center text-sm font-semibold text-rose-200">{joinError}</p>}
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={join}
          disabled={joining}
          className="mt-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#f7861e] to-amber-400 py-4 text-xl font-black text-[#0d1338] shadow-xl shadow-orange-500/30"
        >
          {joining ? <Loader2 className="h-6 w-6 animate-spin" /> : null} {me ? "Save" : "Join the arena"}
        </motion.button>
      </div>,
    );
  }

  /* ----- lobby ----- */
  if (status === "lobby") {
    return shell(
      <Center>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }}>
          <Avatar id={me.avatar} size={140} />
        </motion.div>
        <h1 className="font-headline text-4xl font-black">You&apos;re in!</h1>
        <p className="text-lg text-white/80">Look at the big screen — the game starts soon.</p>
        <div className="flex items-center gap-2 text-white/70">
          {[0, 1, 2].map((i) => (
            <span key={i} className="arena-hop h-2.5 w-2.5 rounded-full bg-[#f7861e]" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
          <span className="ml-1 text-sm">{players.length} in the arena</span>
        </div>
        <button onClick={() => setPicking(true)} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
          Change agent
        </button>
      </Center>,
    );
  }

  /* ----- get ready ----- */
  if (status === "intro" && game.intro) {
    return shell(
      <Center>
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#f7861e]">Get ready</p>
        <motion.p key={cur} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 13 }} className="font-headline text-8xl font-black">
          {game.intro.n}
          <span className="text-3xl text-white/50"> / {game.total}</span>
        </motion.p>
        <p className="rounded-full bg-white/10 px-4 py-1.5 font-semibold">{game.intro.topic}</p>
        <KindHint kind={game.intro.kind} tf={game.intro.tf} />
        {game.intro.double && (
          <motion.div className="arena-pulse inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-yellow-300 to-amber-500 px-5 py-2 text-2xl font-black text-[#0d1338]">
            <Zap className="h-6 w-6 fill-current" /> Double points!
          </motion.div>
        )}
      </Center>,
    );
  }

  /* ----- question ----- */
  if (status === "question" && game.q) {
    const q = game.q;
    if (answeredNow && mine) {
      const st = answerIcon(q, mine);
      const Icon = st.icon;
      return shell(
        <Center>
          {/* the rings grow only inside this box, so they never run over the text below */}
          <div className="pointer-events-none relative flex h-56 w-56 items-center justify-center">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="absolute left-1/2 top-1/2 -ml-16 -mt-16 h-32 w-32 rounded-full"
                style={{ border: `3px solid ${st.hex}`, animation: `arena-ring 1.8s ease-out ${i * 0.6}s infinite`, opacity: 0 }}
              />
            ))}
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 14 }} className={`relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br ${st.grad} shadow-2xl`}>
              <Icon className="h-14 w-14" strokeWidth={2.5} />
            </motion.div>
          </div>
          <h2 className="font-headline text-3xl font-black">Answer locked in!</h2>
          <AnswerSummary q={q} mine={mine} />
          {mine.ms !== null && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-sm font-bold">
              <Zap className="h-4 w-4 text-amber-300" /> {(mine.ms / 1000).toFixed(1)} s
            </p>
          )}
          <p className="text-sm text-white/60">Waiting for the others…</p>
        </Center>,
      );
    }
    if (timeUp) {
      return shell(
        <Center>
          <motion.div initial={{ rotate: -20, scale: 0 }} animate={{ rotate: 0, scale: 1 }}>
            <Clock className="h-24 w-24 text-white/80" />
          </motion.div>
          <h2 className="font-headline text-4xl font-black">Time&apos;s up!</h2>
          <p className="text-white/70">The answer is on its way…</p>
        </Center>,
        "neutral",
      );
    }
    return shell(
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-white/70">
            {cur + 1}/{game.total}
          </span>
          <QuestionTimer endsAt={t0 ? t0 + qTime * 1000 : null} total={qTime} />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <KindBadge q={q} />
          {q.double && <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#0d1338]">⚡ Double points</span>}
        </div>
        <motion.h2 initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-white px-4 py-4 text-center font-headline text-xl font-black leading-snug text-[#0d1338] shadow-xl sm:text-2xl">
          <QuestionText text={q.text} />
        </motion.h2>
        {q.exhibit && <Exhibit text={q.exhibit} size="sm" />}
        {sendError && <p className="rounded-xl bg-rose-500/20 p-2 text-center text-sm font-semibold text-rose-200">{sendError}</p>}
        <PlayerAnswer key={cur} q={q} onSubmit={(a) => void answer(a)} />
      </div>,
    );
  }

  /* ----- result of the question ----- */
  if (status === "reveal" && game.reveal && game.q) {
    const right = me.lastCorrect === true;
    const none = !me.lastAnswered;
    const tone = right ? "win" : none ? "neutral" : "lose";
    return shell(
      <Center>
        {right && <Confetti count={24} spread={500} height={520} />}
        <motion.div
          initial={{ scale: 0, rotate: right ? -30 : 0 }}
          animate={right ? { scale: [0, 1.25, 1], rotate: 0 } : { scale: 1, x: none ? 0 : [0, -12, 12, -8, 8, 0] }}
          transition={{ duration: 0.6 }}
          className={`flex h-28 w-28 items-center justify-center rounded-full ${right ? "bg-white text-emerald-600" : none ? "bg-white/15 text-white" : "bg-white text-rose-600"} shadow-2xl`}
        >
          {right ? <Check className="h-16 w-16" strokeWidth={4} /> : none ? <Clock className="h-14 w-14" /> : <X className="h-16 w-16" strokeWidth={4} />}
        </motion.div>
        <h2 className="font-headline text-5xl font-black">{right ? "Correct!" : none ? "No answer" : "Not quite"}</h2>
        {right ? (
          <>
            <p className="font-headline text-4xl font-black text-amber-200">
              +<CountUp to={me.lastPoints ?? 0} duration={1} />
            </p>
            {(me.streak ?? 0) >= 2 && (
              <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4, type: "spring" }} className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/30 px-4 py-1.5 font-bold text-orange-100">
                <Flame className="h-5 w-5 fill-current" /> {me.streak} in a row · +{me.lastBonus ?? 0} bonus
              </motion.p>
            )}
          </>
        ) : (
          <p className="max-w-sm text-center text-lg text-white/90">
            The answer was <b>&ldquo;{rightAnswerText(game.q, game.reveal)}&rdquo;</b>
          </p>
        )}
        <RankLine me={me} ahead={ahead} total={playerCount} />
      </Center>,
      tone,
    );
  }

  /* ----- leaderboard ----- */
  if (status === "leaderboard") {
    const delta = (me.prevRank ?? 0) - (me.rank ?? 0);
    return shell(
      <Center>
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#f7861e]">Your rank</p>
        <motion.p key={me.rank} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 12 }} className="font-headline text-8xl font-black">
          {me.rank ? ordinal(me.rank) : "—"}
        </motion.p>
        {delta !== 0 && (
          <motion.p initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className={`text-2xl font-black ${delta > 0 ? "text-emerald-300" : "text-rose-300"}`}>
            {delta > 0 ? `▲ up ${delta}` : `▼ down ${-delta}`}
          </motion.p>
        )}
        <p className="font-mono text-2xl font-bold text-amber-200">{(me.score ?? 0).toLocaleString()} pts</p>
        <div className="mt-2 w-full max-w-sm space-y-1.5">
          {order.slice(0, 3).map((p, i) => (
            <div key={p.uid} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${p.uid === uid ? "bg-[#f7861e]/30 ring-1 ring-[#f7861e]" : "bg-white/10"}`}>
              <span className="w-6 font-black">{i + 1}</span>
              <Avatar id={p.avatar} size={30} bob={false} />
              <span className="min-w-0 flex-1 truncate text-left font-semibold">{shortName(p.name, 26)}</span>
              <span className="font-mono font-bold">{(p.score ?? 0).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </Center>,
    );
  }

  /* ----- ended by the admin before the podium ----- */
  if (status === "ended" && game.closedEarly) {
    return shell(
      <Center>
        <Avatar id={me.avatar} size={110} bob={false} />
        <h2 className="font-headline text-4xl font-black">Game closed</h2>
        <p className="text-white/70">The host ended this game before the last question.</p>
        {(me.answered ?? 0) > 0 && (
          <div className="grid w-full max-w-xs grid-cols-2 gap-2">
            <Stat label="Score" value={(me.score ?? 0).toLocaleString()} />
            <Stat label="Correct" value={`${me.correct ?? 0}/${me.answered ?? 0}`} />
          </div>
        )}
        <BackButton />
      </Center>,
      "neutral",
    );
  }

  /* ----- podium (wait for the big screen) ----- */
  if (status === "podium" && !podiumWaited) {
    return shell(
      <Center>
        <motion.div style={{ animation: "arena-wiggle 0.35s ease-in-out infinite" }}>
          <Trophy className="h-24 w-24 text-amber-300" />
        </motion.div>
        <h2 className="font-headline text-4xl font-black">Eyes on the big screen!</h2>
        <p className="text-white/70">The podium is being revealed… 🥁</p>
      </Center>,
    );
  }

  /* ----- final place ----- */
  if (status === "podium" || status === "ended") {
    const place = me.rank ?? order.findIndex((p) => p.uid === uid) + 1;
    const top3 = place >= 1 && place <= 3;
    const avgMs = me.correct ? (me.totalMs ?? 0) / me.correct : 0;
    return shell(
      <Center>
        {top3 && <Confetti count={40} spread={700} height={700} />}
        {top3 ? <Medal place={place} /> : <Avatar id={me.avatar} size={120} mood="happy" />}
        <h2 className="font-headline text-5xl font-black">{top3 ? `${ordinal(place)} place!` : `You finished ${ordinal(place)}`}</h2>
        <p className="text-white/70">{top3 ? (place === 1 ? "Champion of the arena 👑" : "On the podium — amazing!") : `out of ${playerCount} players. Great effort!`}</p>
        <div className="grid w-full max-w-md grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Score" value={<CountUp to={me.score ?? 0} duration={1.4} />} />
          <Stat label="Correct" value={`${me.correct ?? 0}/${game.total}`} />
          <Stat label="Best streak" value={me.bestStreak ?? 0} />
          <Stat label="Avg speed" value={avgMs ? `${(avgMs / 1000).toFixed(1)}s` : "—"} />
        </div>
        <BackButton />
      </Center>,
      top3 ? "win" : "navy",
    );
  }

  return shell(
    <Center>
      <Loader2 className="h-9 w-9 animate-spin text-[#f7861e]" />
    </Center>,
  );
}

/* =================================================================== pieces */

/** the question's time bar + seconds: only this small piece redraws while time runs */
function QuestionTimer({ endsAt, total }: { endsAt: number | null; total: number }) {
  const remaining = useSecondsLeft(endsAt, total);
  const secs = Math.ceil(remaining);
  const urgent = remaining <= 5;
  return (
    <>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/15">
        <div
          className={`h-full w-full origin-left rounded-full ${urgent ? "bg-rose-500" : "bg-[#f7861e]"}`}
          style={{ transform: `scaleX(${Math.max(0, secs / total)})`, transition: "transform 0.3s ease-out, background-color 0.3s" }}
        />
      </div>
      <span className={`w-8 text-right font-headline text-2xl font-black tabular-nums ${urgent ? "text-rose-300" : ""}`}>{secs}</span>
    </>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 text-center">{children}</div>;
}

function BackButton() {
  return (
    <Link href="/dashboard/activities" className="mt-2 inline-flex items-center gap-2 rounded-2xl bg-white/15 px-5 py-3 font-bold hover:bg-white/25">
      <ArrowLeft className="h-5 w-5" /> Back to Activities
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/10">
      <div className="font-headline text-2xl font-black">{value}</div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{label}</div>
    </div>
  );
}

function RankLine({ me, ahead, total }: { me: LivePlayer; ahead?: { name: string; score: number }; total: number }) {
  if (!me.rank) return null;
  return (
    <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="mt-2 rounded-2xl bg-black/20 px-5 py-3 ring-1 ring-white/10">
      {me.rank === 1 ? (
        <p className="text-lg font-black">👑 You&apos;re in the lead!</p>
      ) : (
        <p className="text-lg font-bold">
          You&apos;re <span className="font-black">{ordinal(me.rank)}</span> of {total}
          {ahead && (
            <span className="block text-sm font-semibold text-white/75">
              {Math.max(0, (ahead.score ?? 0) - (me.score ?? 0)).toLocaleString()} points behind {ahead.name.split(" ")[0]}
            </span>
          )}
        </p>
      )}
    </motion.div>
  );
}

/** gold / silver / bronze medal that drops in and swings */
function Medal({ place }: { place: number }) {
  const g = place === 1 ? ["#fde68a", "#f59e0b", "#b45309"] : place === 2 ? ["#f1f5f9", "#94a3b8", "#475569"] : ["#fed7aa", "#ea580c", "#7c2d12"];
  return (
    <motion.div initial={{ y: -300, rotate: -25 }} animate={{ y: 0, rotate: [-25, 14, -8, 4, 0] }} transition={{ y: { type: "spring", stiffness: 200, damping: 12 }, rotate: { duration: 1.6 } }} style={{ transformOrigin: "50% 0%" }}>
      <svg width="140" height="190" viewBox="0 0 140 190">
        <defs>
          <linearGradient id={`medal-${place}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={g[0]} />
            <stop offset="55%" stopColor={g[1]} />
            <stop offset="100%" stopColor={g[2]} />
          </linearGradient>
        </defs>
        <path d="M40 0 L70 70 L56 78 L22 0 Z" fill="#1d4ed8" />
        <path d="M100 0 L70 70 L84 78 L118 0 Z" fill="#f7861e" />
        <circle cx="70" cy="122" r="56" fill={`url(#medal-${place})`} stroke={g[2]} strokeWidth="5" />
        <circle cx="70" cy="122" r="42" fill="none" stroke="white" strokeOpacity="0.45" strokeWidth="3" strokeDasharray="4 6" />
        <text x="70" y="140" textAnchor="middle" fontSize="54" fontWeight="900" fill="white" style={{ fontFamily: "PT Sans, sans-serif" }}>
          {place}
        </text>
        <path d="M44 96 Q56 84 72 82" stroke="white" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" fill="none" />
      </svg>
    </motion.div>
  );
}
