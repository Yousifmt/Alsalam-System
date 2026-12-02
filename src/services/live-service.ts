import { db } from "@/lib/firebase";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
} from "firebase/firestore";
import type { LiveAnswer, LiveGame, LivePlayer, LiveSet, PublicQuestion } from "@/lib/live/types";
import { ranked, scoreQuestion } from "@/lib/live/scoring";

/* ------------------------------------------------------------------ paths */

export const gamesCol = () => collection(db, "liveGames");
export const gameRef = (id: string) => doc(db, "liveGames", id);
export const playersCol = (id: string) => collection(db, "liveGames", id, "players");
export const playerRef = (id: string, uid: string) => doc(db, "liveGames", id, "players", uid);
export const answersCol = (id: string) => collection(db, "liveGames", id, "answers");

/** server timestamps that are still on their way are read as an estimate, not null */
export const readGame = (s: DocumentSnapshot<DocumentData>): LiveGame | null =>
  s.exists() ? ({ id: s.id, ...(s.data({ serverTimestamps: "estimate" }) as Omit<LiveGame, "id">) } as LiveGame) : null;

/* ------------------------------------------------------------------ host (admin) */

export async function createLiveGame(set: LiveSet, hostUid: string, target: { classId: string; className: string }): Promise<string> {
  const ref = await addDoc(gamesCol(), {
    setId: set.id,
    title: set.title,
    lesson: set.lesson,
    hostUid,
    classId: target.classId,
    className: target.className,
    open: true,
    status: "lobby",
    current: -1,
    total: set.questions.length,
    intro: null,
    q: null,
    startedAt: null,
    reveal: null,
    createdAt: serverTimestamp(),
    endedAt: null,
    playerCount: 0,
    winner: null,
  });
  return ref.id;
}

/** "Question n of N — get ready" */
export async function startIntro(gameId: string, set: LiveSet, index: number) {
  const q = set.questions[index];
  await updateDoc(gameRef(gameId), {
    status: "intro",
    current: index,
    intro: { n: index + 1, topic: q.topic, double: !!q.double },
    q: null,
    reveal: null,
    startedAt: null,
  });
}

/** the question opens: players get it WITHOUT the answer; the server stamps the start time */
export async function openQuestion(gameId: string, set: LiveSet, index: number) {
  const q = set.questions[index];
  const pub: PublicQuestion = { text: q.text, options: q.options, time: q.time, topic: q.topic, double: !!q.double };
  await updateDoc(gameRef(gameId), { status: "question", current: index, q: pub, startedAt: serverTimestamp() });
}

/** closes the question: marks every player and shows the answer — in ONE write, so everyone sees it together */
export async function revealQuestion(game: LiveGame, set: LiveSet, players: LivePlayer[]) {
  const index = game.current;
  const q = set.questions[index];
  // read the answers from the server (not a cache) so late arrivals are included
  const snap = await getDocs(answersCol(game.id));
  const answers = snap.docs.map((d) => d.data() as LiveAnswer);
  const fresh = await getDoc(gameRef(game.id));
  const startedAt = (fresh.data()?.startedAt ?? game.startedAt)?.toMillis?.() ?? Date.now();
  const { updates, reveal } = scoreQuestion(q, index, startedAt, players, answers);
  const batch = writeBatch(db);
  for (const [uid, u] of Object.entries(updates)) batch.update(playerRef(game.id, uid), u);
  batch.update(gameRef(game.id), { status: "reveal", reveal });
  await batch.commit();
}

export async function showLeaderboard(gameId: string) {
  await updateDoc(gameRef(gameId), { status: "leaderboard" });
}

export async function showPodium(gameId: string, players: LivePlayer[]) {
  const top = ranked(players)[0];
  await updateDoc(gameRef(gameId), {
    status: "podium",
    playerCount: players.length,
    winner: top ? { name: top.name, score: top.score ?? 0, avatar: top.avatar } : null,
  });
}

export async function endLiveGame(gameId: string, players?: LivePlayer[]) {
  const top = players ? ranked(players)[0] : undefined;
  await updateDoc(gameRef(gameId), {
    status: "ended",
    open: false,
    endedAt: serverTimestamp(),
    ...(players ? { playerCount: players.length, winner: top ? { name: top.name, score: top.score ?? 0, avatar: top.avatar } : null } : {}),
  });
}

/* ------------------------------------------------------------------ player (student) */

/** join (or come back after a refresh: the existing player keeps their score) */
export async function joinLiveGame(gameId: string, uid: string, name: string, avatar: number) {
  const ref = playerRef(gameId, uid);
  const cur = await getDoc(ref);
  if (cur.exists()) {
    if ((cur.data() as LivePlayer).avatar !== avatar) await updateDoc(ref, { avatar });
    return;
  }
  await setDoc(ref, { uid, name, avatar, joinedAt: serverTimestamp() });
}

/** one answer per question; the server stamps the time it arrived */
export async function sendLiveAnswer(gameId: string, q: number, uid: string, choice: number) {
  await setDoc(doc(db, "liveGames", gameId, "answers", `${q}_${uid}`), { uid, q, choice, at: serverTimestamp() });
}
