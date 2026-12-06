import type { ActivityDefinition, ActivityProgress } from "./types";
import { fundamentalsThreats } from "./lesson-1-2";
import { cryptoSolutions } from "./lesson-3";
import { identityAccess } from "./lesson-4";
import { networkArchitecture } from "./lesson-5";
import { cloudArchitecture } from "./lesson-6";
import { resiliencySite } from "./lesson-7";
import { vulnerabilityDetective } from "./lesson-8";
import { networkSecurity } from "./lesson-9";
import { endpointSecurity } from "./lesson-10";
import { applicationSecurity } from "./lesson-11";
import { alertingMonitoring } from "./lesson-12";
import { maliciousIndicators } from "./lesson-13";
import { securityGovernance } from "./lesson-14";
import { riskManagement } from "./lesson-15";
import { dataProtection } from "./lesson-16";
import { dropdownQuestions } from "./extra-dropdowns";

/** in lesson order */
export const ACTIVITIES: ActivityDefinition[] = [
  fundamentalsThreats,
  cryptoSolutions,
  identityAccess,
  networkArchitecture,
  cloudArchitecture,
  resiliencySite,
  vulnerabilityDetective,
  networkSecurity,
  endpointSecurity,
  applicationSecurity,
  alertingMonitoring,
  maliciousIndicators,
  securityGovernance,
  riskManagement,
  dataProtection,
  // extra activities (not tied to a lesson)
  dropdownQuestions,
];

/** activities that are not tied to a lesson */
export const EXTRA_ACTIVITIES = () => ACTIVITIES.filter((a) => a.extra);

export const getActivity = (id: string) => ACTIVITIES.find((a) => a.id === id);

/** Progress saved for an older version of the activity is treated as not done. */
export const isCurrentActivity = (a: ActivityDefinition, p?: ActivityProgress | null): p is ActivityProgress => !!p && p.version === a.version;

/** CompTIA Security+ SY0-701 lessons (titles from the course slides) */
export const LESSONS: { n: number; title: string }[] = [
  { n: 1, title: "Summarizing Fundamental Security Concepts" },
  { n: 2, title: "Comparing Threat Types" },
  { n: 3, title: "Explaining Appropriate Cryptographic Solutions" },
  { n: 4, title: "Implement Identity and Access Management" },
  { n: 5, title: "Maintain Enterprise Campus Network Architecture" },
  { n: 6, title: "Secure Cloud Network Architecture" },
  { n: 7, title: "Explain Resiliency and Site Security Concepts" },
  { n: 8, title: "Explain Vulnerability Management" },
  { n: 9, title: "Evaluate Network Security Capabilities" },
  { n: 10, title: "Assess Endpoint Security Capabilities" },
  { n: 11, title: "Enhance Application Security Capabilities" },
  { n: 12, title: "Explain Alerting and Monitoring Concepts" },
  { n: 13, title: "Analyze Indicators of Malicious Activity" },
  { n: 14, title: "Summarize Security Governance Concepts" },
  { n: 15, title: "Explain Risk Management Processes" },
  { n: 16, title: "Summarize Data Protection and Compliance Concepts" },
];

export type ChapterRow = { lessons: number[]; titles: string[]; activity?: ActivityDefinition };

/** one row per lesson; lessons that share an activity become one row */
export function chapterRows(): ChapterRow[] {
  const rows: ChapterRow[] = [];
  const covered = new Set<number>();
  for (const l of LESSONS) {
    if (covered.has(l.n)) continue;
    const activity = ACTIVITIES.find((a) => a.lessons.includes(l.n));
    const lessons = activity ? [...activity.lessons].sort((a, b) => a - b) : [l.n];
    lessons.forEach((n) => covered.add(n));
    rows.push({ lessons, titles: lessons.map((n) => LESSONS.find((x) => x.n === n)?.title ?? `Lesson ${n}`), activity });
  }
  return rows;
}

/** "Lesson 4" / "Lessons 1 & 2", or the label of an extra activity */
export const activityLabel = (def: ActivityDefinition) => def.label ?? lessonLabel(def.lessons);

export const lessonLabel = (lessons: number[]) =>
  lessons.length === 1 ? `Lesson ${lessons[0]}` : `Lessons ${lessons.slice(0, -1).join(", ")} & ${lessons[lessons.length - 1]}`;
