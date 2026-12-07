import { db } from "@/lib/firebase";
import { newQuizOrder, sortByQuizOrder } from "@/lib/quiz-order";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  collectionGroup,
  query,
  where,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import type {
  Quiz,
  QuizResult,
  QuizSession,
  ScoringConfig,
  CourseTag,
  QuizAppeal,
} from "@/lib/types";

const quizzesCollection = collection(db, "quizzes");

/* Only two scoring choices: 100% or 900 pts */
const DEFAULT_SCORING: ScoringConfig = { mode: "percent" };

/** Attach Firestore doc id without double 'id' */
function withDocId<T extends object>(docId: string, data: T): T & { id: string } {
  const { id: _drop, ...rest } = (data as any) ?? {};
  return { ...(rest as T), id: docId };
}

function normalizeAppeals(result: any): QuizResult {
  return {
    ...result,
    appeals: Array.isArray(result?.appeals) ? result.appeals : [],
  };
}

function toQuiz(docId: string, data: any): Quiz {
  const base = withDocId<Quiz>(docId, data as Quiz);

  return {
    ...base,
    results: Array.isArray(data?.results) ? data.results.map(normalizeAppeals) : [],
    shuffleQuestions: !!data?.shuffleQuestions,
    shuffleAnswers: !!data?.shuffleAnswers,
    archived: typeof data?.archived === "boolean" ? data.archived : false,
    scoring: data?.scoring ?? DEFAULT_SCORING,
    course: (data?.course ?? "unassigned") as CourseTag,
  };
}

export async function updateQuizFields(id: string, data: Partial<Omit<Quiz, "id">>) {
  const ref = doc(db, "quizzes", id);
  await updateDoc(ref, data as any);
}

export async function createQuiz(quizData: Omit<Quiz, "id">): Promise<string> {
  const payload = {
    ...quizData,
    results: Array.isArray(quizData.results)
      ? quizData.results.map((r) => ({
          ...r,
          appeals: Array.isArray(r.appeals) ? r.appeals : [],
        }))
      : [],
    scoring: quizData.scoring ?? DEFAULT_SCORING,
    archived: (quizData as any)?.archived ?? false,
    course: ((quizData as any)?.course ?? "unassigned") as CourseTag,
    order:
      typeof (quizData as any)?.order === "number"
        ? (quizData as any).order
        : newQuizOrder(), // shown first
  };

  const ref = await addDoc(quizzesCollection, payload);
  return ref.id;
}

export async function updateQuiz(id: string, quizData: Omit<Quiz, "id">): Promise<void> {
  const ref = doc(db, "quizzes", id);
  const payload = {
    ...quizData,
    results: Array.isArray(quizData.results)
      ? quizData.results.map((r) => ({
          ...r,
          appeals: Array.isArray(r.appeals) ? r.appeals : [],
        }))
      : [],
    scoring: quizData.scoring ?? DEFAULT_SCORING,
  };
  await setDoc(ref, payload, { merge: true });
}

export async function deleteQuiz(id: string): Promise<void> {
  const ref = doc(db, "quizzes", id);
  await deleteDoc(ref);
}

/** a Firestore batch takes up to 500 writes: work in chunks */
async function inBatches(ids: string[], op: (batch: ReturnType<typeof writeBatch>, id: string) => void) {
  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 450)) op(batch, id);
    await batch.commit();
  }
}

/** set the same fields on many quizzes (archive, hide, …) */
export async function updateQuizzesFields(ids: string[], data: Partial<Omit<Quiz, "id">>): Promise<void> {
  await inBatches(ids, (b, id) => b.update(doc(db, "quizzes", id), data as Record<string, unknown>));
}

/** delete many quizzes (same as deleteQuiz, one batch per 450) */
export async function deleteQuizzes(ids: string[]): Promise<void> {
  await inBatches(ids, (b, id) => b.delete(doc(db, "quizzes", id)));
}

// ==================== Reads ====================

export async function getQuizzes(): Promise<Quiz[]> {
  const snap = await getDocs(quizzesCollection);
  const list = snap.docs.map((d) => toQuiz(d.id, d.data()));

  return sortByQuizOrder(list);
}

export async function getQuizzesForSearch(): Promise<Quiz[]> {
  return getQuizzes();
}

export async function getQuiz(id: string): Promise<Quiz | null> {
  const ref = doc(db, "quizzes", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return toQuiz(snap.id, snap.data());
}

export async function getQuizForUser(quizId: string, userId: string): Promise<Quiz> {
  const master = await getQuiz(quizId);
  if (!master) throw new Error("Quiz not found");

  const userRef = doc(db, `users/${userId}/quizzes/${quizId}`);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    return { ...master, status: "Not Started", results: [] };
  }

  const u = userSnap.data() as { status: Quiz["status"]; results?: QuizResult[] };

  return {
    ...master,
    status: u.status,
    results: Array.isArray(u.results) ? u.results.map(normalizeAppeals) : [],
  };
}

export async function getQuizzesForUser(userId: string): Promise<Quiz[]> {
  const master = await getQuizzes();
  if (!master.length) return [];

  const userRef = collection(db, `users/${userId}/quizzes`);
  const userSnap = await getDocs(userRef);

  const state = new Map<string, { status: Quiz["status"]; results: QuizResult[] }>();

  userSnap.docs.forEach((d) => {
    const data = d.data() as { status: Quiz["status"]; results?: QuizResult[] };
    state.set(d.id, {
      status: data.status,
      results: Array.isArray(data.results) ? data.results.map(normalizeAppeals) : [],
    });
  });

  return master.map((m) => {
    const u = state.get(m.id);
    const hasResults = !!u?.results?.length;
    return {
      ...m,
      status: hasResults ? "Completed" : u?.status || "Not Started",
      results: u?.results || [],
    };
  });
}

export async function saveQuizOrder(pairs: Array<{ id: string; order: number }>) {
  const batch = writeBatch(db);
  for (const { id, order } of pairs) {
    batch.update(doc(db, "quizzes", id), { order });
  }
  await batch.commit();
}

// =================== Results ===================

export async function submitQuizResult(quizId: string, userId: string, result: QuizResult) {
  const normalizedResult: QuizResult = {
    ...result,
    appeals: Array.isArray(result.appeals) ? result.appeals : [],
  };

  if (normalizedResult.isPractice) {
    const ref = collection(db, `users/${userId}/practiceAttempts`);
    await addDoc(ref, { quizId, ...normalizedResult });
    return;
  }

  // one write, no read first: quicker on a weak connection, and it creates the doc if needed
  const userRef = doc(db, `users/${userId}/quizzes/${quizId}`);
  await setDoc(userRef, { status: "Completed", results: arrayUnion(normalizedResult) }, { merge: true });
}

export async function getAllResultsForQuiz(quizId: string): Promise<QuizResult[]> {
  const cg = query(collectionGroup(db, "quizzes"));
  const snap = await getDocs(cg);
  const out: QuizResult[] = [];

  snap.forEach((d) => {
    if (d.id !== quizId) return;
    const data = d.data() as { results?: QuizResult[] };
    if (Array.isArray(data.results)) {
      out.push(...data.results.filter((r) => !r.isPractice).map(normalizeAppeals));
    }
  });

  return out;
}

export async function getLatestPracticeAttempt(
  quizId: string,
  userId: string
): Promise<QuizResult | null> {
  const ref = collection(db, `users/${userId}/practiceAttempts`);
  const qy = query(ref, where("quizId", "==", quizId));
  const snap = await getDocs(qy);

  if (snap.empty) return null;

  const attempts = snap.docs.map((d) => normalizeAppeals(d.data() as QuizResult));
  attempts.sort((a, b) => b.date - a.date);
  return attempts[0];
}

// =================== Appeal Helpers ===================

/**
 * Pending appeal counts for every student, keyed by uid.
 * Uses one collection-group read instead of one full quiz read per student.
 * Only counts quizzes that still exist in the master `quizzes` collection.
 */
export async function getPendingAppealsCountByUser(): Promise<Record<string, number>> {
  const [masterSnap, userQuizSnap] = await Promise.all([
    getDocs(quizzesCollection),
    getDocs(query(collectionGroup(db, "quizzes"))),
  ]);

  const masterIds = new Set(masterSnap.docs.map((d) => d.id));
  const counts: Record<string, number> = {};

  userQuizSnap.forEach((d) => {
    // Only user docs: users/{uid}/quizzes/{quizId}
    const userDoc = d.ref.parent.parent;
    if (!userDoc || userDoc.parent.id !== "users") return;
    if (!masterIds.has(d.id)) return;

    const data = d.data() as { results?: QuizResult[] };
    if (!Array.isArray(data.results)) return;

    const pending = data.results.reduce(
      (sum, r) =>
        sum +
        (r?.isPractice
          ? 0
          : (Array.isArray(r?.appeals) ? r.appeals : []).filter((a) => a?.status === "pending")
              .length),
      0
    );

    if (pending > 0) counts[userDoc.id] = (counts[userDoc.id] ?? 0) + pending;
  });

  return counts;
}

export async function getUserQuizDoc(
  quizId: string,
  userId: string
): Promise<{ ref: ReturnType<typeof doc>; data: { status: Quiz["status"]; results: QuizResult[] } | null }> {
  const ref = doc(db, `users/${userId}/quizzes/${quizId}`);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    return { ref, data: null };
  }

  const data = snap.data() as { status: Quiz["status"]; results?: QuizResult[] };

  return {
    ref,
    data: {
      status: data.status ?? "Completed",
      results: Array.isArray(data.results) ? data.results.map(normalizeAppeals) : [],
    },
  };
}

export async function saveUserQuizResults(
  quizId: string,
  userId: string,
  results: QuizResult[],
  status: Quiz["status"] = "Completed"
): Promise<void> {
  const ref = doc(db, `users/${userId}/quizzes/${quizId}`);
  await setDoc(
    ref,
    {
      status,
      results: results.map((r) => ({
        ...r,
        appeals: Array.isArray(r.appeals) ? r.appeals : [],
      })),
    },
    { merge: true }
  );
}

export function appendAppealToResult(
  results: QuizResult[],
  resultDate: number,
  appeal: QuizAppeal
): QuizResult[] {
  return results.map((result) =>
    result.date === resultDate
      ? {
          ...result,
          appeals: [...(result.appeals ?? []), appeal],
        }
      : result
  );
}

export function applyAppealReplyToResult(
  results: QuizResult[],
  resultDate: number,
  appealId: string,
  reply: {
    message: string;
    repliedAt: number;
    repliedBy: string;
    repliedByName?: string | null;
  }
): QuizResult[] {
  return results.map((result) =>
    result.date === resultDate
      ? {
          ...result,
          appeals: (result.appeals ?? []).map((appeal) =>
            appeal.id === appealId
              ? {
                  ...appeal,
                  status: "replied",
                  adminReply: reply,
                }
              : appeal
          ),
        }
      : result
  );
}

// =================== Sessions ===================

function fyShuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function startOrResumeActiveSession(
  quizId: string,
  uid: string,
  questionIds: string[],
  shuffleQuestions: boolean
): Promise<QuizSession> {
  const ref = doc(db, "quizzes", quizId, "sessions", uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const data = snap.data() as QuizSession;

    if (data.submittedAt) {
      const order = shuffleQuestions ? fyShuffle(questionIds) : [...questionIds];
      const fresh: QuizSession = {
        startedAt: Date.now(),
        order,
        answersByQuestionId: {},
        lastSavedAt: Date.now(),
        currentIndex: 0,
      };
      await setDoc(ref, { ...fresh, _createdAt: serverTimestamp() });
      return fresh;
    }

    const order =
      data.order && data.order.length === questionIds.length
        ? data.order
        : shuffleQuestions
        ? fyShuffle(questionIds)
        : [...questionIds];

    if (!data.order || data.order.length !== questionIds.length) {
      await updateDoc(ref, { order });
    }

    return {
      startedAt: data.startedAt,
      order,
      answersByQuestionId: data.answersByQuestionId ?? {},
      lastSavedAt: data.lastSavedAt ?? Date.now(),
      currentIndex: data.currentIndex ?? 0,
      submittedAt: undefined,
    };
  }

  const order = shuffleQuestions ? fyShuffle(questionIds) : [...questionIds];
  const fresh: QuizSession = {
    startedAt: Date.now(),
    order,
    answersByQuestionId: {},
    lastSavedAt: Date.now(),
    currentIndex: 0,
  };
  await setDoc(ref, { ...fresh, _createdAt: serverTimestamp() });
  return fresh;
}

export async function saveQuizProgress(
  quizId: string,
  uid: string,
  answersByQuestionId: Record<string, string | string[]>,
  currentIndex: number
): Promise<void> {
  const ref = doc(db, "quizzes", quizId, "sessions", uid);
  await updateDoc(ref, { answersByQuestionId, currentIndex, lastSavedAt: Date.now() });
}

export async function finalizeQuizAttempt(quizId: string, uid: string): Promise<void> {
  const ref = doc(db, "quizzes", quizId, "sessions", uid);
  // merge: works even when no session was opened (e.g. the quiz link was opened directly)
  await setDoc(ref, { submittedAt: Date.now(), lastSavedAt: Date.now() }, { merge: true });
}