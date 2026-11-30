import { db } from "@/lib/firebase";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import type { ActivityProgress, Answers } from "@/lib/activities/types";

/** Results live at users/{uid}/activities/{activityId}. */
const ref = (uid: string, activityId: string) => doc(db, `users/${uid}/activities/${activityId}`);
/** Unsent answers (work in progress) live at users/{uid}/activityDrafts/{activityId}. */
const draftRef = (uid: string, activityId: string) => doc(db, `users/${uid}/activityDrafts/${activityId}`);

const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export async function getActivityProgress(activityId: string, uid: string): Promise<ActivityProgress | null> {
  const snap = await getDoc(ref(uid, activityId));
  return snap.exists() ? (snap.data() as ActivityProgress) : null;
}

export async function saveActivityProgress(p: ActivityProgress): Promise<void> {
  await setDoc(ref(p.userId, p.activityId), clean(p));
}

export async function getMyActivities(uid: string): Promise<Record<string, ActivityProgress>> {
  const snap = await getDocs(collection(db, `users/${uid}/activities`));
  const out: Record<string, ActivityProgress> = {};
  snap.forEach((d) => (out[d.id] = d.data() as ActivityProgress));
  return out;
}

/* ---------------- drafts: continue where you left off ---------------- */

export interface ActivityDraft {
  activityId: string;
  /** drafts for an older version of the activity are ignored */
  version: number;
  answers: Answers;
  answered: number;
  total: number;
  /** how far down the paper the student had scrolled (0–1) */
  scroll: number;
  updatedAt: number;
}

export async function getActivityDraft(activityId: string, uid: string): Promise<ActivityDraft | null> {
  const snap = await getDoc(draftRef(uid, activityId));
  return snap.exists() ? (snap.data() as ActivityDraft) : null;
}

export async function saveActivityDraft(uid: string, d: ActivityDraft): Promise<void> {
  await setDoc(draftRef(uid, d.activityId), clean(d));
}

export async function deleteActivityDraft(uid: string, activityId: string): Promise<void> {
  await deleteDoc(draftRef(uid, activityId));
}

export async function getMyActivityDrafts(uid: string): Promise<Record<string, ActivityDraft>> {
  const snap = await getDocs(collection(db, `users/${uid}/activityDrafts`));
  const out: Record<string, ActivityDraft> = {};
  snap.forEach((d) => (out[d.id] = d.data() as ActivityDraft));
  return out;
}
