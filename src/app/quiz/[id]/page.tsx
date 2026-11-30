// FILE: src/app/quiz/[id]/page.tsx
// Purpose: Make the quiz runner page *simple and stable* so it never bounces back.
// - The quiz is loaded in the browser as the signed-in user (QuizLoader), because
//   the Firestore rules only serve quizzes to signed-in, active accounts.
// - Practice/normal decided by ?mode.

import { QuizLoader } from "./quiz-loader";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const modeParam = Array.isArray(sp.mode) ? sp.mode[0] : sp.mode;
  const isPractice = modeParam === "practice";

  return <QuizLoader id={id} isPractice={isPractice} />;
}
