import { db } from "@/lib/firebase";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import type { LabProgress } from "@/lib/labs/types";

/** Progress lives at users/{uid}/labs/{labId}. */
const progressRef = (uid: string, labId: string) => doc(db, `users/${uid}/labs/${labId}`);

// Firestore rejects `undefined` values.
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export async function getLabProgress(labId: string, uid: string): Promise<LabProgress | null> {
  const snap = await getDoc(progressRef(uid, labId));
  return snap.exists() ? (snap.data() as LabProgress) : null;
}

export async function saveLabProgress(p: LabProgress): Promise<void> {
  await setDoc(progressRef(p.userId, p.labId), clean(p));
}

/* ---------- completion history (kept when a lab is restarted) ---------- */

/** Stored at users/{uid}/labHistory/{labId} — survives restarts. */
export interface LabHistory {
  labId: string;
  userId: string;
  /** how many times the lab was finished */
  times: number;
  firstCompletedAt: number;
  lastCompletedAt: number;
  bestScore: number;
  maxScore: number;
}
const historyRef = (uid: string, labId: string) => doc(db, `users/${uid}/labHistory/${labId}`);

/** Remember a finished lab. Safe to call more than once for the same completion. */
export async function recordLabCompletion(p: LabProgress): Promise<void> {
  if (!p.completedAt) return;
  const ref = historyRef(p.userId, p.labId);
  const snap = await getDoc(ref);
  const h = snap.exists() ? (snap.data() as LabHistory) : null;
  const sameRun = !!h && h.lastCompletedAt >= p.completedAt;
  if (sameRun && h!.bestScore >= p.score) return;
  const next: LabHistory = {
    labId: p.labId,
    userId: p.userId,
    times: (h?.times ?? 0) + (sameRun ? 0 : 1),
    firstCompletedAt: h?.firstCompletedAt ?? p.completedAt,
    lastCompletedAt: Math.max(h?.lastCompletedAt ?? 0, p.completedAt),
    bestScore: Math.max(h?.bestScore ?? 0, p.score),
    maxScore: p.maxScore,
  };
  await setDoc(ref, next);
}

export async function getMyLabHistory(uid: string): Promise<Record<string, LabHistory>> {
  const snap = await getDocs(collection(db, `users/${uid}/labHistory`));
  const out: Record<string, LabHistory> = {};
  snap.forEach((d) => (out[d.id] = d.data() as LabHistory));
  return out;
}

/** Student restarts a lab: their saved progress is removed (a finished run is kept in the history first). */
export async function deleteLabProgress(labId: string, uid: string): Promise<void> {
  const snap = await getDoc(progressRef(uid, labId));
  if (snap.exists()) {
    const p = snap.data() as LabProgress;
    if (p.completedAt) await recordLabCompletion({ ...p, userId: uid, labId });
  }
  await deleteDoc(progressRef(uid, labId));
}

export async function getMyLabsProgress(uid: string): Promise<Record<string, LabProgress>> {
  const snap = await getDocs(collection(db, `users/${uid}/labs`));
  const out: Record<string, LabProgress> = {};
  snap.forEach((d) => (out[d.id] = d.data() as LabProgress));
  return out;
}
