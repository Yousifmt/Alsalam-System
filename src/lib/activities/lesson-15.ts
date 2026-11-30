import type { ActivityDefinition } from "./types";

/** Lesson 15 — Explain Risk Management Processes (15A risk concepts & BIA, 15B vendor management, 15C audits & pen tests). */
export const riskManagement: ActivityDefinition = {
  id: "l15-risk-management",
  version: 2,
  title: "Individual Activity: Risk Management",
  lessons: [15],
  durationMin: 25,
  mode: "Work alone",
  summary: "The risk heat map, risk responses, BIA timeline, risk analysis, contracts, vendor assessment and testing teams.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. The Risk Heat Map",
      hint: "(click a risk card, then click its cell on the map)",
      heat: { rows: ["High", "Medium", "Low"], cols: ["Low", "Medium", "High"] },
      questions: [
        { id: "A1", kind: "heat", text: "Ransomware on the main file server — common in our sector, and it would stop the business.", answer: "0,2", explain: "High likelihood × high impact = the red corner: treat it first." },
        { id: "A2", kind: "heat", text: "A meteor hits the data center — almost never happens, but it would be catastrophic.", answer: "2,2", explain: "Low likelihood × high impact." },
        { id: "A3", kind: "heat", text: "A user forgets their password — happens every day, with a tiny effect.", answer: "0,0", explain: "High likelihood × low impact." },
        { id: "A4", kind: "heat", text: "A laptop is stolen from a car — happens sometimes; some data could be exposed.", answer: "1,1", explain: "Medium likelihood × medium impact." },
      ],
    },
    {
      id: "B",
      title: "B. Choose the Risk Response",
      hint: "(pick the response each decision shows)",
      choices: [
        { id: "avoid", label: "Avoid", tone: "slate", means: "stop the activity that causes the risk" },
        { id: "accept", label: "Accept", tone: "amber", means: "take no action and live with the risk" },
        { id: "mitigate", label: "Mitigate", tone: "green", means: "add controls to reduce the risk" },
        { id: "transfer", label: "Transfer", tone: "blue", means: "pass the risk to someone else, such as an insurer" },
      ],
      questions: [
        { id: "B1", kind: "verdict", text: "Buy cyber insurance for ransomware losses.", answer: "transfer", explain: "Insurance moves the financial impact to the insurer — transfer." },
        { id: "B2", kind: "verdict", text: "Stop offering the risky old file-sharing service.", answer: "avoid", explain: "Ending the activity removes the risk — avoid." },
        { id: "B3", kind: "verdict", text: "Patch the servers and add a firewall.", answer: "mitigate", explain: "Controls that reduce the risk — mitigate." },
        { id: "B4", kind: "verdict", text: "Fixing costs more than the loss, so document it and do nothing.", answer: "accept", explain: "A conscious decision to live with the risk — accept." },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "D",
      title: "C. The BIA Timeline",
      hint: "(drag each metric onto its span of the timeline; 2 cards are extra)",
      page: 2,
      map: "bia",
      pool: [
        { id: "rto", text: "RTO", means: "Recovery Time Objective — the time to get the systems back online" },
        { id: "sla", text: "SLA", means: "a service-level agreement — a contract, not a BIA metric" },
        { id: "mtd", text: "MTD", means: "Maximum Tolerable Downtime — the longest the business can survive being down" },
        { id: "rpo", text: "RPO", means: "Recovery Point Objective — how much data can be lost, back to the last backup" },
        { id: "mou", text: "MOU", means: "a memorandum of understanding — an agreement, not a BIA metric" },
        { id: "wrt", text: "WRT", means: "Work Recovery Time — the time to check data and get work running after systems are back" },
      ],
      questions: [
        { id: "D1", kind: "pin", x: 30, y: 37, caption: "How much data we can lose — back to the last backup", answer: "rpo", explain: "RPO: the maximum data loss, measured back from the disaster to the last good backup." },
        { id: "D2", kind: "pin", x: 55, y: 37, caption: "Time to get the systems back online", answer: "rto", explain: "RTO: the time from the disaster until the systems are restored." },
        { id: "D3", kind: "pin", x: 77, y: 37, caption: "Time to check the data and get work running again", answer: "wrt", explain: "WRT: after the systems are back, the time to verify data and resume work." },
        { id: "D4", kind: "pin", x: 66, y: 11, caption: "The longest the business can survive being down", answer: "mtd", explain: "MTD: the absolute limit — RTO + WRT must fit inside it." },
      ],
    },
    {
      id: "E",
      title: "D. Quantitative or Qualitative?",
      hint: "(swipe each card — or use the arrows)",
      page: 2,
      choices: [
        { id: "quant", label: "Quantitative", tone: "blue", means: "risk measured with tangible values — money, numbers, probabilities" },
        { id: "qual", label: "Qualitative", tone: "violet", means: "risk judged subjectively — High / Medium / Low, colours" },
      ],
      questions: [
        { id: "E1", kind: "swipe", text: "Expected loss: $50,000 a year", answer: "quant", explain: "A money value is quantitative." },
        { id: "E2", kind: "swipe", text: "The team rates the risk 'High' from experience", answer: "qual", explain: "A judgement like High/Medium/Low is qualitative." },
        { id: "E3", kind: "swipe", text: "A traffic-light heat map", answer: "qual", explain: "Colours on a grid are a qualitative view." },
        { id: "E4", kind: "swipe", text: "Probability 0.3 × asset value $200,000", answer: "quant", explain: "Numbers and probabilities are quantitative." },
      ],
    },
    /* ---------------- page 3 ---------------- */
    {
      id: "C",
      title: "E. Inherent or Residual?",
      hint: "(slide toward the right kind of risk)",
      page: 3,
      questions: [
        {
          id: "C1",
          kind: "dial",
          prompt: "The level of risk before any controls are added.",
          left: "Inherent risk",
          right: "Residual risk",
          answer: "left",
          why: { right: "Residual risk is what is LEFT after the controls." },
          explain: "Inherent risk is the risk before any mitigation.",
        },
        {
          id: "C2",
          kind: "dial",
          prompt: "The risk that is left after the firewall and patches are in place.",
          left: "Inherent risk",
          right: "Residual risk",
          answer: "right",
          why: { left: "Inherent risk is the level BEFORE any controls." },
          explain: "Residual risk remains after mitigation — risk can never be fully eliminated.",
        },
      ],
    },
    {
      id: "G",
      title: "F. Stamp the Contract",
      hint: "(drag the right stamp onto each document; 3 stamps are extra)",
      page: 3,
      pool: [
        { id: "nda", text: "NDA", means: "a non-disclosure agreement — keeps information confidential" },
        { id: "msa", text: "MSA", means: "a master service agreement — the general terms for future work" },
        { id: "sla", text: "SLA", means: "a service-level agreement — measurable service targets like uptime" },
        { id: "bpa", text: "BPA", means: "a business partnership agreement — sets up a partnership" },
        { id: "sow", text: "SOW", means: "a statement of work — the specific deliverables of one project" },
        { id: "mou", text: "MOU", means: "a memorandum of understanding — a non-binding intent to work together" },
      ],
      questions: [
        { id: "G1", kind: "stamp", prompt: "", evidence: { type: "doc", title: "Agreement", lines: ["Neither party will disclose the other party's confidential information to anyone."] }, answer: "nda", explain: "Keeping information secret = a non-disclosure agreement." },
        { id: "G2", kind: "stamp", prompt: "", evidence: { type: "doc", title: "Service terms", lines: ["The provider guarantees 99.9% uptime and a 4-hour fix time for critical faults."] }, answer: "sla", explain: "Measurable service levels = a service-level agreement." },
        { id: "G4", kind: "stamp", prompt: "", evidence: { type: "doc", title: "Letter of intent", lines: ["Both companies intend to work together. This document is not legally binding."] }, answer: "mou", explain: "A non-binding statement of intent = a memorandum of understanding." },
      ],
    },
    {
      id: "K",
      title: "G. Mystery Term",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "K1",
          kind: "mystery",
          clues: [
            "I can stop someone from acting objectively and fairly.",
            "I happen when a person has competing interests or obligations.",
            "Example: the IT manager picks a vendor owned by his brother.",
          ],
          answer: "coi",
          options: [
            { id: "dd", text: "Due diligence", why: "Due diligence is the careful checking you should do — the opposite problem." },
            { id: "coi", text: "Conflict of interest" },
            { id: "roe", text: "Rules of engagement", why: "Rules of engagement set the limits of a penetration test." },
            { id: "attest", text: "Attestation", why: "Attestation verifies that controls are accurate and effective." },
          ],
          explain: "A conflict of interest is when competing interests could stop someone acting in the organization's best interest.",
        },
      ],
    },
  ],
};
