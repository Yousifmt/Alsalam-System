import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

/** What the Activities page shows about Final Revision (no question bank needed). */
export type RevisionCard = { pct: number; mastered: number; total: number; predicted: number; missions: number };

export async function getRevisionCard(uid: string): Promise<RevisionCard | null> {
  let best: { at: number; sum?: RevisionCard } | null = null;
  try {
    const raw = localStorage.getItem(`revision:v1:${uid}`);
    if (raw) best = JSON.parse(raw);
  } catch {
    /* ignore a broken local copy */
  }
  try {
    const snap = await getDoc(doc(db, `users/${uid}/revision/final`));
    const remote = snap.exists() ? (snap.data() as { at: number; sum?: RevisionCard }) : null;
    if (remote && (!best || (remote.at ?? 0) > (best.at ?? 0))) best = remote;
  } catch {
    /* offline: use this device's copy */
  }
  return best?.sum ?? null;
}
