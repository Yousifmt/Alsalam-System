import { db } from "@/lib/firebase";
import {
  addDoc,
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
} from "firebase/firestore";
import { kindOf, type AnswerValue, type LiveAnswer, type LiveGame, type LivePlayer, type LiveSet, type PublicQuestion } from "@/lib/live/types";
import { ranked, scoreQuestion, toPublic } from "@/lib/live/scoring";

/* ------------------------------------------------------------------ paths */

export const gamesCol = () => collection(db, "liveGames");
export const gameRef = (id: string) => doc(db, "liveGames", id);
export const playersCol = (id: string) => collection(db, "liveGames", id, "players");
export const playerRef = (id: string, uid: string) => doc(db, "liveGames", id, "players", uid);
export const answersCol = (id: string) => collection(db, "liveGames", id, "answers");

/** server timestamps that are still on their way are read as an estimate, not null */
export const readGame = (s: DocumentSnapshot<DocumentData>): LiveGame | null => {
  if (!s.exists()) return null;
  const g = { id: s.id, ...(s.data({ serverTimestamps: "estimate" }) as Omit<LiveGame, "id">) } as LiveGame;
  // games saved before the question kinds existed are all "choice"
  if (g.q && !g.q.kind) g.q = { ...g.q, kind: "choice" };
  if (g.reveal && !g.reveal.kind) g.reveal = { ...g.reveal, kind: "choice" };
  return g;
};

/* ------------------------------------------------------------------ connection */

let lastKick = 0;
/**
 * After a laptop sleeps, a tab is frozen in the background or the Wi-Fi drops, Firestore can
 * wait a long time before reconnecting (only a refresh helped). This restarts the connection
 * at once; the live listeners then catch up by themselves. At most every 15 s.
 */
export async function kickFirestore() {
  if (Date.now() - lastKick < 15000) return;
  lastKick = Date.now();
  try {
    await disableNetwork(db);
    await enableNetwork(db);
  } catch {
    /* ignore */
  }
}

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
    intro: { n: index + 1, topic: q.topic, double: !!q.double, kind: kindOf(q), tf: kindOf(q) === "choice" && "options" in q && q.options.join() === "True,False" },
    q: null,
    reveal: null,
    startedAt: null,
  });
}

/** the question opens: players get it WITHOUT the answer; the server stamps the start time */
export async function openQuestion(gameId: string, set: LiveSet, index: number) {
  // One plain write: it shows on the projector at once and reaches the phones in one trip
  // (a transaction needed two trips, which was the pause after the get-ready bar).
  // The shuffle is fixed per game + question, so a second host screen writes the same question.
  const pub: PublicQuestion = toPublic(set.questions[index], `${gameId}:${index}`);
  await updateDoc(gameRef(gameId), { status: "question", current: index, q: pub, startedAt: serverTimestamp() });
}

/**
 * Closes the question: marks every player and shows the answer — in ONE transaction, so
 * everyone sees it together, and a second host screen can never mark the same question twice.
 */
export async function revealQuestion(game: LiveGame, set: LiveSet) {
  const index = game.current;
  const q = set.questions[index];
  // read from the server (not a cache) so late answers and late joiners are included
  // only this question's answers (not every answer of the game so far)
  const [aSnap, pSnap] = await Promise.all([getDocs(query(answersCol(game.id), where("q", "==", index))), getDocs(playersCol(game.id))]);
  const answers = aSnap.docs.map((d) => d.data() as LiveAnswer);
  await runTransaction(db, async (tx) => {
    const fresh = await tx.get(gameRef(game.id));
    const g = fresh.data({ serverTimestamps: "estimate" });
    if (!g || g.status !== "question" || g.current !== index) return; // already marked
    // scores are read inside the transaction, so they are never added twice
    const ps = await Promise.all(pSnap.docs.map((d) => tx.get(d.ref)));
    const players = ps.filter((p) => p.exists()).map((p) => p.data() as LivePlayer);
    const startedAt = g.startedAt?.toMillis?.() ?? Date.now();
    // the question exactly as the players saw it (the "order" items were shuffled)
    const pub = (g.q as PublicQuestion | undefined) ?? game.q;
    const { updates, reveal } = scoreQuestion(q, index, startedAt, players, answers, pub);
    for (const [uid, u] of Object.entries(updates)) tx.update(playerRef(game.id, uid), u);
    // the ranking every player needs, in the game document itself
    const board = players
      .map((p) => ({ uid: p.uid, name: p.name, avatar: p.avatar, score: updates[p.uid]?.score ?? p.score ?? 0, rank: updates[p.uid]?.rank ?? 999 }))
      .sort((a, b) => a.rank - b.rank)
      .map(({ uid, name, avatar, score }) => ({ uid, name, avatar, score }));
    tx.update(gameRef(game.id), { status: "reveal", reveal, board });
  });
}

/** the lobby head-count shown on the phones (the host sends it at most every ~1.5 s) */
export async function setLobbyCount(gameId: string, n: number) {
  await updateDoc(gameRef(gameId), { playerCount: n });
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

/** one answer per question; the server stamps the time it arrived. `choice` for choice questions, `value` for the others */
export async function sendLiveAnswer(gameId: string, q: number, uid: string, answer: { choice?: number; value?: AnswerValue }) {
  await setDoc(doc(db, "liveGames", gameId, "answers", `${q}_${uid}`), {
    uid,
    q,
    ...(answer.choice !== undefined ? { choice: answer.choice } : {}),
    ...(answer.value !== undefined ? { value: answer.value } : {}),
    at: serverTimestamp(),
  });
}

/* ------------------------------------------------------------------ admin: managing sessions */

/** delete a game with its players and answers (Firestore does not delete sub-collections by itself) */
export async function deleteLiveGame(gameId: string) {
  const [ps, as] = await Promise.all([getDocs(playersCol(gameId)), getDocs(answersCol(gameId))]);
  const refs = [...ps.docs, ...as.docs].map((d) => d.ref);
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  await deleteDoc(gameRef(gameId));
}

/** end a game for everyone from outside the host screen; the scores so far are kept */
export async function closeLiveGame(gameId: string) {
  const [g, ps] = await Promise.all([getDoc(gameRef(gameId)), getDocs(playersCol(gameId))]);
  const players = ps.docs.map((d) => d.data() as LivePlayer);
  const top = ranked(players)[0];
  await updateDoc(gameRef(gameId), {
    status: "ended",
    open: false,
    endedAt: serverTimestamp(),
    // ended before the podium: players see "Game closed", not a final place
    closedEarly: g.data()?.status !== "podium",
    playerCount: players.length,
    winner: top && (top.score ?? 0) > 0 ? { name: top.name, score: top.score ?? 0, avatar: top.avatar } : null,
  });
}

/** every open game: lobbies that never started are removed, started games end and keep their scores */
export async function endAllLiveGames() {
  const snap = await getDocs(query(gamesCol(), where("open", "==", true)));
  for (const d of snap.docs) {
    if (d.data().status === "lobby") await deleteLiveGame(d.id);
    else await closeLiveGame(d.id);
  }
}

/** delete every finished game (live games are not touched) */
export async function clearLiveHistory() {
  const snap = await getDocs(query(gamesCol(), where("open", "==", false)));
  for (const d of snap.docs) await deleteLiveGame(d.id);
}
