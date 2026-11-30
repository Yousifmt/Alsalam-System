
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, getDoc, deleteDoc, writeBatch, serverTimestamp } from "firebase/firestore";

/** Why an account is disabled: by hand (one student) or with its whole batch. */
export type DisabledReason = "manual" | "batch";

export type Student = {
  uid: string;
  /** Firestore document id (normally equal to uid) */
  docId?: string;
  name: string;
  email: string;
  role?: string;
  classId?: string | null;
  className?: string | null;
  disabled?: boolean;
  disabledReason?: DisabledReason | null;
};

export async function getStudents(): Promise<Student[]> {
  const snap = await getDocs(collection(db, "users")); // adjust collection if needed
  return snap.docs.map(d => {
    const data = d.data() as any;
    // If your doc id is uid, prefer d.id; otherwise prefer data.uid
    const uid = data.uid ?? d.id;
    return {
      uid,
      docId: d.id,
      name: data.name ?? "",
      email: data.email ?? "",
      role: data.role ?? "student",
      classId: data.classId ?? null,
      className: data.className ?? null,
      disabled: data.disabled === true,
      disabledReason: data.disabledReason ?? null,
    };
  });
}
export async function deleteStudent(uid: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid)); // adjust collection if different
}

/* ===================== disable / enable accounts =====================
 * A disabled account can still type its password, but the Firestore and
 * Storage rules refuse every read/write and the app signs it out at once.
 * Only admins can change these fields (enforced by firestore.rules).
 */

const CHUNK = 400; // Firestore batches allow 500 writes

async function writeDisabled(
  docIds: string[],
  disabled: boolean,
  reason: DisabledReason | null,
  adminUid?: string
): Promise<void> {
  for (let i = 0; i < docIds.length; i += CHUNK) {
    const batch = writeBatch(db);
    for (const id of docIds.slice(i, i + CHUNK)) {
      batch.update(
        doc(db, "users", id),
        disabled
          ? { disabled: true, disabledReason: reason, disabledAt: serverTimestamp(), disabledBy: adminUid ?? null }
          : { disabled: false, disabledReason: null, disabledAt: null, disabledBy: null }
      );
    }
    await batch.commit();
  }
}

/** Disable or enable one student. */
export async function setStudentDisabled(docId: string, disabled: boolean, adminUid?: string): Promise<void> {
  await writeDisabled([docId], disabled, disabled ? "manual" : null, adminUid);
}

/**
 * Disable a whole batch: every ACTIVE student in it is disabled (reason "batch").
 * Students already disabled by hand keep their "manual" reason.
 * Returns the doc ids that were changed.
 */
export async function disableBatch(students: Student[], adminUid?: string): Promise<string[]> {
  const ids = students.filter((s) => !s.disabled && s.role !== "admin").map((s) => s.docId ?? s.uid);
  await writeDisabled(ids, true, "batch", adminUid);
  return ids;
}

/**
 * Re-enable a batch: only students that were disabled WITH the batch come back.
 * Students disabled one by one stay disabled.
 * Returns the doc ids that were changed.
 */
export async function enableBatch(students: Student[], adminUid?: string): Promise<string[]> {
  const ids = students.filter((s) => s.disabled && s.disabledReason !== "manual").map((s) => s.docId ?? s.uid);
  await writeDisabled(ids, false, null, adminUid);
  return ids;
}

// Al-Salam system/src/services/user-service.ts

export async function getStudent(uid: string): Promise<Student | null> {
    const userDocRef = doc(db, "users", uid);
    const docSnap = await getDoc(userDocRef);

    if (docSnap.exists() && docSnap.data().role === 'student') {
        const data = docSnap.data();
        return {
            uid: docSnap.id,
            name: data.name,
            email: data.email,
        };
    }
    return null;
}
