import type { ActivityDefinition } from "./types";

/** Lesson 16 — Summarize Data Protection and Compliance Concepts (16A data classification & compliance, 16B personnel policies). */
export const dataProtection: ActivityDefinition = {
  id: "l16-data-protection",
  version: 2,
  title: "Individual Activity: Data Protection & Compliance",
  lessons: [16],
  durationMin: 20,
  mode: "Work alone",
  summary: "A clean-desk hunt, data states, privacy words, classification, breaches, compliance issues and security training.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. The Clean Desk Hunt",
      hint: "(click every policy violation you can find — not everything is a problem!)",
      questions: [
        {
          id: "A1",
          kind: "hunt",
          scene: "desk",
          prompt: "Sara went to lunch. Flag everything on her desk that breaks a company policy.",
          spots: [
            { id: "sticky", x: 21, y: 22, label: "Password on a sticky note", bad: true, why: "Passwords must never be written down where others can see them." },
            { id: "screen", x: 37, y: 33, label: "Locked screen", bad: false, why: "Locking the screen when you leave is exactly right." },
            { id: "papers", x: 63, y: 70, label: "'Confidential' papers left out", bad: true, why: "The clean desk policy says sensitive papers are locked away." },
            { id: "usb", x: 87, y: 56, label: "Unknown USB stick plugged in", bad: true, why: "Unknown removable media can carry malware." },
            { id: "mug", x: 12, y: 68, label: "Coffee mug", bad: false, why: "A mug is not a security risk." },
            { id: "badge", x: 41, y: 83, label: "ID badge left on the desk", bad: true, why: "A badge left behind can be taken and used to get in." },
            { id: "plant", x: 93, y: 24, label: "Plant", bad: false, why: "A plant is not a security risk." },
          ],
          explain: "Clean desk and conduct policies: lock away sensitive papers, never write down passwords, don't use unknown removable media, keep your badge with you — and lock your screen.",
        },
      ],
    },
    {
      id: "B",
      title: "B. Data States",
      hint: "(drag each card into the right state)",
      bins: [
        { id: "rest", label: "At rest", means: "stored data — on a disk, in a database or backup" },
        { id: "motion", label: "In motion", means: "data travelling over a network" },
        { id: "use", label: "In use", means: "data being processed in memory" },
      ],
      questions: [
        { id: "B1", kind: "sort", text: "Files on a laptop's encrypted disk", answer: "rest", explain: "Stored files are data at rest." },
        { id: "B2", kind: "sort", text: "An email crossing the Internet over TLS", answer: "motion", explain: "Data travelling over a network is in motion (in transit)." },
        { id: "B3", kind: "sort", text: "A spreadsheet open and being edited", answer: "use", explain: "Data loaded in memory and being processed is in use." },
        { id: "B4", kind: "sort", text: "Backups stored in the cloud", answer: "rest", explain: "Stored backups are data at rest." },
        { id: "B5", kind: "sort", text: "A file uploading to a web server", answer: "motion", explain: "A file being uploaded is in motion." },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "C",
      title: "C. Privacy Words",
      hint: "(drag a word from the box into each blank; 3 words are extra)",
      page: 2,
      pool: [
        { id: "sovereignty", text: "sovereignty", means: "data stays under the laws of the place where it is stored" },
        { id: "custodian", text: "custodian", means: "the IT role that stores and protects data — not the person the data is about" },
        { id: "subject", text: "data subject", means: "the person the personal data is about" },
        { id: "notification", text: "notification", means: "telling the authorities and the people affected about a breach" },
        { id: "tokenization", text: "tokenization", means: "replacing data with a token — not a privacy right" },
        { id: "forgotten", text: "forgotten", means: "the GDPR right to have your personal data deleted" },
      ],
      questions: [
        { id: "C1", kind: "blank", before: "The", after: "is the person the personal data is about.", answer: "subject", explain: "The data subject is the individual the data describes." },
        { id: "C2", kind: "blank", before: "Under GDPR, the right to be", after: "lets people ask for their data to be deleted.", answer: "forgotten", explain: "The right to be forgotten (erasure) is a key GDPR right." },
        { id: "C3", kind: "blank", before: "Data", after: "means data is bound by the laws of the country where it is stored.", answer: "sovereignty", explain: "Data sovereignty: the jurisdiction where data is stored controls how it can be processed." },
      ],
    },
    {
      id: "D",
      title: "D. Classify the Data",
      hint: "(click the right level on the scale)",
      page: 2,
      choices: [
        { id: "public", label: "Public", tone: "green", means: "anyone may see it" },
        { id: "confidential", label: "Confidential", tone: "amber", means: "for staff only — harmful if leaked" },
        { id: "restricted", label: "Restricted", tone: "red", means: "the most sensitive data — serious harm or fines if leaked" },
      ],
      questions: [
        { id: "D1", kind: "scale", text: "The price list on the company website", answer: "public", explain: "Information already published is public." },
        { id: "D2", kind: "scale", text: "Internal project plans for staff only", answer: "confidential", explain: "Internal business information is confidential." },
        { id: "D3", kind: "scale", text: "Customers' card numbers and medical records", answer: "restricted", explain: "Regulated personal and financial data needs the highest protection." },
      ],
    },
    {
      id: "F",
      title: "E. Which Compliance Issue?",
      hint: "(tap each card until it shows the right issue)",
      page: 2,
      choices: [
        { id: "legal", label: "Legal / regulatory", tone: "red", means: "breaking a law or regulation" },
        { id: "licence", label: "Software licensing", tone: "amber", means: "using software beyond what the licence allows" },
        { id: "contract", label: "Contractual", tone: "violet", means: "breaking the terms of a contract" },
      ],
      questions: [
        { id: "F1", kind: "flip", text: "The company ignores a GDPR requirement", answer: "legal", explain: "Breaking a regulation is legal/regulatory noncompliance." },
        { id: "F2", kind: "flip", text: "500 staff use software licensed for 100", answer: "licence", explain: "Using more copies than licensed is a software licensing issue." },
        { id: "F3", kind: "flip", text: "Security terms of a client contract broken", answer: "contract", explain: "Breaking agreed terms is contractual noncompliance." },
      ],
    },
    {
      id: "H",
      title: "F. Mystery Tool",
      hint: "(fewer clues needed = more marks)",
      page: 2,
      questions: [
        {
          id: "H1",
          kind: "mystery",
          clues: [
            "I find and classify sensitive data automatically.",
            "I stop it being emailed, copied or uploaded without authorization.",
            "My job is to prevent data loss.",
          ],
          answer: "dlp",
          options: [
            { id: "siem", text: "SIEM", why: "A SIEM collects and correlates logs — it doesn't block data leaving." },
            { id: "nac", text: "NAC", why: "NAC checks devices before they join the network." },
            { id: "dlp", text: "DLP" },
            { id: "edr", text: "EDR", why: "EDR detects and responds to threats on endpoints." },
          ],
          explain: "Data loss prevention discovers and classifies sensitive data and enforces rules so it isn't viewed or transferred without authorization.",
        },
      ],
    },
  ],
};
