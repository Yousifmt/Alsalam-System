import type { ChallengeProgress, LabDefinition, LabEvent, LabProgress } from "./types";
import { cryptoWorkshop } from "./crypto-workshop";
import { networkLab } from "./network-lab";
import { socLab } from "./soc-lab";
import { webLab } from "./web-lab";
import { attackLab } from "./attack-lab";
import { govLab } from "./gov-lab";

// in lesson order
export const LABS: LabDefinition[] = [cryptoWorkshop, networkLab, webLab, socLab, attackLab, govLab];

export const getLab = (id: string) => LABS.find((l) => l.id === id);

/** Progress saved for an older version of the lab is treated as not started. */
export const isCurrent = (lab: LabDefinition, p?: LabProgress | null): p is LabProgress =>
  !!p && p.version === lab.version;

/* ---------------- scoring ----------------
 * Each challenge is worth 100:
 *   tasks    50 − 10 per hint used (minimum 10)
 *   question 50 first try · 25 second try · 10 later
 * A challenge counts only when its question is answered correctly.
 */
export const POINTS_PER_CHALLENGE = 100;

export function emptyChallenge(): ChallengeProgress {
  return { tasksDone: [], hintsUsed: 0, answerAttempts: 0, answeredCorrectly: false };
}

export function challengeScore(p?: ChallengeProgress): number {
  if (!p?.answeredCorrectly) return 0;
  const tasks = Math.max(10, 50 - 10 * p.hintsUsed);
  const q = p.answerAttempts <= 1 ? 50 : p.answerAttempts === 2 ? 25 : 10;
  return tasks + q;
}

export function computeScore(lab: LabDefinition, progress: Pick<LabProgress, "challenges">) {
  const score = lab.challenges.reduce((s, c) => s + challengeScore(progress.challenges[c.id]), 0);
  return { score, maxScore: lab.challenges.length * POINTS_PER_CHALLENGE };
}

export function completedCount(lab: LabDefinition, progress?: Pick<LabProgress, "challenges"> | null) {
  if (!progress) return 0;
  return lab.challenges.filter((c) => progress.challenges[c.id]?.answeredCorrectly).length;
}

/** Markers remembered per challenge so tasks can check combined actions. */
export function markersFor(e: LabEvent): string[] {
  switch (e.type) {
    case "cat":
      return [`cat:${e.file}`];
    case "write":
      return [`wrote:${e.file}`];
    case "hash":
      return e.file ? [`hashed:${e.alg}:${e.file}`] : [];
    case "soc":
      return [`soc:${e.kind}`, `soc:${e.kind}:${String(e.info?.id ?? "")}`];
    case "web":
      return [`web:${e.kind}`, `web:${e.kind}:${String(e.info?.id ?? "")}`];
    case "atk":
      return [`atk:${e.kind}`, `atk:${e.kind}:${String(e.info?.id ?? "")}`];
    case "gov":
      return [`gov:${e.kind}`, `gov:${e.kind}:${String(e.info?.id ?? "")}`];
    case "net":
      return [
        `net:${e.kind}`,
        `net:${e.kind}:${e.dst ?? ""}`,
        // e.g. net:packet:you>files:445:ok — proof that a traffic test was run
        `net:${e.kind}:${e.src ?? ""}>${e.dst ?? ""}:${e.port ?? ""}:${e.ok ? "ok" : "no"}`,
      ];
    case "rand":
      return [`rand:${e.bytes}`];
    case "x509":
      return [`x509:${e.file}`];
    case "verify":
      return [`verify:${e.file}:${e.keyFile}:${e.ok ? "ok" : "fail"}`];
    case "sign":
      return [`sign:${e.file}:${e.keyFile}`];
    default:
      return [];
  }
}
