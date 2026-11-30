import type { QuizAppeal } from "@/lib/types";
import {
  appendAppealToResult,
  applyAppealReplyToResult,
  getUserQuizDoc,
  saveUserQuizResults,
} from "@/services/quiz-service";

export async function submitQuizAppeal(params: {
  quizId: string;
  resultDate: number;
  appeal: QuizAppeal;
  quizTitle?: string;
}) {
  const { quizId, resultDate, appeal } = params;

  const { data } = await getUserQuizDoc(quizId, appeal.studentId);

  if (!data) {
    throw new Error("User quiz document not found.");
  }

  const targetResult = data.results.find((result) => result.date === resultDate);
  if (!targetResult) {
    throw new Error("Target quiz attempt not found.");
  }

  const hasExistingPendingAppeal = (targetResult.appeals ?? []).some(
    (item) => item.status === "pending"
  );

  if (hasExistingPendingAppeal) {
    throw new Error("A pending appeal already exists for this attempt.");
  }

  const updatedResults = appendAppealToResult(data.results, resultDate, appeal);
  await saveUserQuizResults(quizId, appeal.studentId, updatedResults, data.status);
}

export async function replyToQuizAppeal(params: {
  quizId: string;
  studentId: string;
  resultDate: number;
  appealId: string;
  replyMessage: string;
  quizTitle?: string;
  repliedBy: string;
  repliedByName?: string | null;
}) {
  const {
    quizId,
    studentId,
    resultDate,
    appealId,
    replyMessage,
    repliedBy,
    repliedByName,
  } = params;

  const { data } = await getUserQuizDoc(quizId, studentId);

  if (!data) {
    throw new Error("User quiz document not found.");
  }

  const targetResult = data.results.find((result) => result.date === resultDate);
  if (!targetResult) {
    throw new Error("Target quiz attempt not found.");
  }

  const targetAppeal = (targetResult.appeals ?? []).find((appeal) => appeal.id === appealId);
  if (!targetAppeal) {
    throw new Error("Appeal not found.");
  }

  if (targetAppeal.adminReply) {
    throw new Error("This appeal already has an admin reply.");
  }

  const updatedResults = applyAppealReplyToResult(data.results, resultDate, appealId, {
    message: replyMessage,
    repliedAt: Date.now(),
    repliedBy,
    repliedByName: repliedByName ?? null,
  });

  await saveUserQuizResults(quizId, studentId, updatedResults, data.status);
}