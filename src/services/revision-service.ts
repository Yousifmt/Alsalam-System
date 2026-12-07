import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { cleanState, type RevisionState } from "@/lib/revision/engine";

/** Final Revision progress lives at users/{uid}/revision/final (covered by the existing users/{uid}/** rule). */
const ref = (uid: string) => doc(db, `users/${uid}/revision/final`);

export async function getRevision(uid: string): Promise<RevisionState | null> {
  const snap = await getDoc(ref(uid));
  return snap.exists() ? cleanState(snap.data()) : null;
}

export async function saveRevision(uid: string, s: RevisionState): Promise<void> {
  await setDoc(ref(uid), JSON.parse(JSON.stringify(s)));
}

export const localRevisionKey = (uid: string) => `revision:v1:${uid}`;

export function readLocalRevision(uid: string): RevisionState | null {
  try {
    const raw = localStorage.getItem(localRevisionKey(uid));
    return raw ? cleanState(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLocalRevision(uid: string, s: RevisionState) {
  try {
    localStorage.setItem(localRevisionKey(uid), JSON.stringify(s));
  } catch {
    /* storage full or blocked: the account copy still saves */
  }
}
