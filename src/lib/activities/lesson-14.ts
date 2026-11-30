import type { ActivityDefinition } from "./types";

/** Lesson 14 â€” Summarize Security Governance Concepts (14A policies & standards, 14B change management, 14C automation). */
export const securityGovernance: ActivityDefinition = {
  id: "l14-security-governance",
  version: 2,
  title: "Individual Activity: Security Governance",
  lessons: [14],
  durationMin: 20,
  mode: "Work alone",
  summary: "Policies, standards and procedures, laws by sector, the change process, automation and data governance roles.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. File the Document",
      hint: "(drag each document into the right folder)",
      bins: [
        { id: "policy", label: "Policy", means: "the high-level rules and goals of the organization" },
        { id: "standard", label: "Standard", means: "specific, detailed best practices â€” e.g. which encryption to use" },
        { id: "procedure", label: "Procedure", means: "step-by-step instructions and checklists for a task" },
        { id: "guideline", label: "Guideline", means: "flexible recommendations for a role or team" },
      ],
      questions: [
        { id: "A1", kind: "sort", text: "Acceptable Use Policy (AUP)", answer: "policy", explain: "The AUP sets the rules for using company IT â€” a policy." },
        { id: "A2", kind: "sort", text: "Onboarding checklist for new staff", answer: "procedure", explain: "A checklist of steps is a procedure." },
        { id: "A3", kind: "sort", text: "All laptops must use AES-256 disk encryption", answer: "standard", explain: "A specific, detailed requirement is a standard." },
        { id: "A4", kind: "sort", text: "Tips for writing secure code", answer: "guideline", explain: "Flexible recommendations are guidelines." },
      ],
    },
    {
      id: "B",
      title: "B. Laws by Sector",
      hint: "(one tick per row)",
      rowHeading: "Law / regulation",
      columns: [
        { id: "privacy", label: "Privacy", means: "laws that protect people's personal data" },
        { id: "health", label: "Healthcare", means: "laws for patient and health information" },
        { id: "cards", label: "Payment cards", means: "rules for card payment data" },
        { id: "edu", label: "Education", means: "laws for student records" },
      ],
      questions: [
        { id: "B1", kind: "grid", text: "GDPR", answer: "privacy", explain: "GDPR is the EU's privacy regulation." },
        { id: "B2", kind: "grid", text: "HIPAA", answer: "health", explain: "HIPAA protects health information in the US." },
        { id: "B3", kind: "grid", text: "PCI DSS", answer: "cards", explain: "PCI DSS is a contractual standard for payment card data." },
        { id: "B4", kind: "grid", text: "FERPA", answer: "edu", explain: "FERPA protects student education records in the US." },
      ],
    },
    {
      id: "C",
      title: "C. The Change Process",
      hint: "(drag the steps in order, left to right; 1 card is extra)",
      pool: [
        { id: "test", text: "Test the change", means: "checking the change works before it goes live" },
        { id: "request", text: "Request & stakeholder input", means: "the change is proposed and the people affected give input" },
        { id: "skip", text: "Skip the backout plan", means: "never part of change management â€” every change needs a backout plan (the extra card)" },
        { id: "rollout", text: "Roll out in the maintenance window", means: "deploying the change at a planned time" },
        { id: "impact", text: "Impact analysis", means: "working out what the change could affect" },
        { id: "board", text: "Change board approves", means: "the change review board approves the change" },
      ],
      questions: [
        { id: "C1", kind: "chain", answer: "request", explain: "1 A change starts with a request and input from stakeholders." },
        { id: "C2", kind: "chain", answer: "impact", explain: "2 Impact analysis â€” what could the change affect?" },
        { id: "C3", kind: "chain", answer: "board", explain: "3 The change review board approves (or rejects) it." },
        { id: "C4", kind: "chain", answer: "test", explain: "4 Test the change and record the results." },
        { id: "C5", kind: "chain", answer: "rollout", explain: "5 Roll it out in a maintenance window, with a backout plan ready." },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "E",
      title: "D. Spot the Error",
      hint: "(click the ONE wrong word in each sentence)",
      page: 2,
      questions: [
        {
          id: "E4",
          kind: "wrongword",
          parts: [
            { id: "pci", word: "PCI DSS", why: "PCI DSS is the topic." },
            " is a ",
            { id: "gov", word: "government law" },
            " that protects ",
            { id: "card", word: "payment card", why: "It does protect payment card data â€” that part is right." },
            " data.",
          ],
          answer: "gov",
          fix: "PCI DSS is a CONTRACTUAL obligation from the card companies, not a law.",
          explain: "PCI DSS is enforced through contracts with the payment card brands.",
        },
        {
          id: "E5",
          kind: "wrongword",
          parts: [
            "A ",
            { id: "backout", word: "backout plan", why: "The backout plan is the topic." },
            " describes how to ",
            { id: "deploy", word: "deploy" },
            " the change if it ",
            { id: "fails", word: "fails", why: "It is used when a change fails â€” that part is right." },
            ".",
          ],
          answer: "deploy",
          fix: "a backout plan describes how to UNDO (reverse) the change. The rollout plan is how to deploy it.",
          explain: "Rollout plan = how to deploy the change. Backout plan = how to reverse it if it fails.",
        },
      ],
    },
    {
      id: "H",
      title: "E. Who's Responsible for the Data?",
      hint: "(read each case, then drag the right role onto it; 1 role is extra)",
      page: 2,
      pool: [
        { id: "owner", text: "Data owner", icon: "crown", means: "the senior person ultimately accountable for the data, who decides its classification" },
        { id: "processor", text: "Processor", icon: "cpu", means: "a company that processes the data on behalf of the controller" },
        { id: "subject", text: "Data subject", icon: "user", means: "the person the personal data is about" },
        { id: "custodian", text: "Custodian", icon: "server", means: "the IT staff who store, back up and secure the data day to day" },
        { id: "controller", text: "Controller", icon: "briefcase", means: "the organization that decides why and how personal data is processed" },
      ],
      questions: [
        { id: "H1", kind: "case", title: "The Decision Maker", clues: ["A senior manager", "Ultimately accountable for the data", "Decides how it is classified"], answer: "owner", explain: "The data owner is the senior person accountable for the data and its classification." },
        { id: "H2", kind: "case", title: "The Purpose Setter", clues: ["An organization", "Decides WHY personal data is collected", "Decides HOW it is processed"], answer: "controller", explain: "The data controller decides the purpose and means of processing." },
        { id: "H3", kind: "case", title: "The Payroll Company", clues: ["An outside company", "Processes salaries for us", "Only follows our instructions"], answer: "processor", explain: "A data processor handles the data on behalf of the controller." },
        { id: "H4", kind: "case", title: "The Night Shift", clues: ["The IT team", "Runs the backups every night", "Applies the access controls"], answer: "custodian", explain: "The data custodian handles the day-to-day storage and protection." },
      ],
    },
    {
      id: "F",
      title: "F. Mystery Word",
      hint: "(fewer clues needed = more marks)",
      page: 2,
      questions: [
        {
          id: "F1",
          kind: "mystery",
          clues: [
            "I coordinate many automated tasks across different systems and tools.",
            "I turn lots of separate scripts into one end-to-end workflow.",
            "Like a conductor in front of musicians, I make everything play together.",
          ],
          answer: "orch",
          options: [
            { id: "script", text: "Scripting", why: "Scripting automates one task â€” it doesn't coordinate many systems." },
            { id: "devops", text: "DevOps", why: "DevOps is a culture joining development and operations." },
            { id: "orch", text: "Orchestration" },
            { id: "auto", text: "Automation", why: "Automation performs tasks; orchestration coordinates the automated tasks." },
          ],
          explain: "Orchestration coordinates automated tasks across different systems, increasing the impact of automation.",
        },
      ],
    },
  ],
};
