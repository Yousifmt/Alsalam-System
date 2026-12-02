"use client";

/**
 * Live Arena entry points on the Activities page:
 *  - LiveArenaPanel  (admin)   pick a question set + batch, open a lobby, see recent games
 *  - LiveGameBanner  (student) a "LIVE" card appears by itself when a game is open for their batch
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { ArrowRight, Loader2, Play, Radio, Swords, Timer, Trophy } from "lucide-react";

import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import { LIVE_SETS } from "@/lib/live/sets";
import type { LiveGame, LiveSet } from "@/lib/live/types";
import { createLiveGame, gamesCol, readGame } from "@/services/live-service";
import { getClasses, type ClassItem } from "@/services/class-service";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar } from "@/components/live/avatar";
import { ArenaLogo, LivePill } from "@/components/live/arena-ui";

const fmt = (g: LiveGame) => (g.createdAt?.toDate ? g.createdAt.toDate().toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const totalTime = (s: LiveSet) => Math.round((s.questions.reduce((a, q) => a + q.time, 0) + s.questions.length * 18) / 60);

/* ------------------------------------------------------------------ admin */

export function LiveArenaPanel() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [target, setTarget] = useState("all");
  const [opening, setOpening] = useState<string | null>(null);
  const [recent, setRecent] = useState<LiveGame[]>([]);

  useEffect(() => {
    getClasses()
      .then(setClasses)
      .catch((e) => console.error(e));
  }, []);

  useEffect(
    () =>
      onSnapshot(
        query(gamesCol(), orderBy("createdAt", "desc"), limit(6)),
        (s) => setRecent(s.docs.map((d) => readGame(d)).filter((g): g is LiveGame => !!g)),
        (e) => console.error(e),
      ),
    [],
  );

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

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#141c4f] via-[#0d1338] to-[#070b22] p-5 text-white shadow-xl sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#f7861e]/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div>
          <ArenaLogo />
          <p className="mt-1 text-sm text-white/70">A live, competitive quiz on the big screen. Students join from their Activities page — no codes.</p>
        </div>
        <div className="grid gap-1 text-left">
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
      </div>

      <div className="relative mt-5 grid gap-3 md:grid-cols-2">
        {LIVE_SETS.map((s) => (
          <div key={s.id} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
            <div className="flex items-start gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f7861e] to-amber-400 text-[#0d1338]">
                <Swords className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="font-headline text-lg font-black">{s.title}</p>
                <p className="text-xs text-white/60">{s.lesson}</p>
                <p className="mt-1 text-sm text-white/80">{s.blurb}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5">{s.questions.length} questions</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5">
                <Timer className="h-3.5 w-3.5" /> ~{totalTime(s)} min
              </span>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-amber-200">⚡ last question double</span>
            </div>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => void open(s)}
              disabled={!!opening}
              className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f7861e] to-amber-400 py-2.5 font-black text-[#0d1338] shadow-lg shadow-orange-500/30 disabled:opacity-60"
            >
              {opening === s.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5 fill-current" />} Open lobby
            </motion.button>
          </div>
        ))}

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-white/60">Recent games</p>
          {recent.length === 0 ? (
            <p className="text-sm text-white/50">No games yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map((g) => (
                <li key={g.id}>
                  <Link href={`/live/host/${g.id}`} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/10">
                    {g.open ? <LivePill /> : <Trophy className="h-4 w-4 text-amber-300" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {g.title} · {g.className}
                      </span>
                      <span className="block truncate text-[11px] text-white/50">
                        {fmt(g)}
                        {g.winner ? ` · 🏆 ${g.winner.name} (${g.winner.score.toLocaleString()})` : ""}
                        {g.playerCount ? ` · ${g.playerCount} players` : ""}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-white/50" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ student */

export function LiveGameBanner({ demo }: { demo?: LiveGame[] } = {}) {
  const { user, profile } = useAuth();
  const [games, setGames] = useState<LiveGame[]>(demo ?? []);
  const classId = profile?.classId;

  useEffect(() => {
    if (!user || demo) return;
    const targets = classId ? [classId, "all"] : ["all"];
    return onSnapshot(
      query(gamesCol(), where("classId", "in", targets)),
      (s) =>
        setGames(
          s.docs
            .map((d) => readGame(d))
            .filter((g): g is LiveGame => !!g && g.open && g.status !== "ended")
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)),
        ),
      (e) => console.error(e),
    );
  }, [user, classId, demo]);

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
          <motion.div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-[#f7861e]/35 blur-3xl" animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 3, repeat: Infinity }} />
          <div className="relative flex flex-wrap items-center gap-4">
            <div className="hidden -space-x-3 sm:flex">
              {[0, 4, 7].map((a) => (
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
                animate={{ boxShadow: ["0 0 0 0 rgba(247,134,30,0.6)", "0 0 0 14px rgba(247,134,30,0)"] }}
                transition={{ boxShadow: { duration: 1.4, repeat: Infinity } }}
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
