import type { LiveSet } from "./types";

/**
 * Question sets for Live Arena. Imported by the HOST screens only — players are sent
 * each question (without its answer) through the game document while it is open.
 * Abbreviations are written "Full Name (ABBR)" at first use.
 * Mix the kinds: choice, True/False, multi, order, slider, type, and exhibits.
 */

export const LESSON_12_SHOWDOWN: LiveSet = {
  id: "l12-showdown",
  title: "Lesson 12 Showdown",
  lesson: "Lesson 12 · Explain Alerting and Monitoring Concepts",
  blurb: "Incident response, digital forensics, data sources and alerting — 10 rounds, 6 kinds of questions.",
  questions: [
    {
      kind: "order",
      topic: "12A · Incident response",
      text: "Put the FIRST FOUR incident response steps in order.",
      options: ["Preparation", "Detection", "Analysis", "Containment"],
      time: 30,
      explain: "Preparation → Detection → Analysis → Containment, then Eradication, Recovery and Lessons learned.",
    },
    {
      topic: "12A · Incident response",
      text: "Responders switch to a separate phone line so the intruder cannot see their messages. What is this?",
      options: ["Legal hold", "Out-of-band communication", "Threat hunting", "A tabletop exercise"],
      correct: 1,
      time: 20,
      explain: "Out-of-band communication avoids alerting an intruder who may be watching e-mail or chat.",
    },
    {
      topic: "12A · Testing and training",
      text: "True or false: a tabletop exercise is run on LIVE systems.",
      options: ["True", "False"],
      correct: 1,
      time: 10,
      explain: "A facilitator presents a scenario and the team talks it through — no live systems are touched.",
    },
    {
      kind: "multi",
      topic: "12A · Preparation",
      text: "Which TWO belong to the PREPARATION step?",
      options: ["A communication plan", "Building the incident response team (CIRT)", "Isolating the infected host", "Wiping the malware"],
      correct: [0, 1],
      time: 25,
      explain: "Preparation = the team, the communication plan and the tools, BEFORE anything happens. Isolating is containment; wiping is eradication.",
    },
    {
      kind: "order",
      topic: "12B · Digital forensics",
      text: "Order of volatility: put these from MOST to LEAST volatile.",
      options: ["CPU registers and cache", "System memory (RAM)", "Data on the hard disk", "Archived backups"],
      time: 30,
      explain: "Collect the evidence that disappears fastest first: registers/cache → RAM → disk → remote logs and archives.",
    },
    {
      kind: "type",
      topic: "12B · Preservation",
      text: "Type it: which device stops the evidence drive from being CHANGED while it is copied?",
      accept: ["write blocker", "writeblocker", "write-blocker", "hardware write blocker", "a write blocker", "write blockers"],
      answer: "Write blocker",
      placeholder: "Type the device…",
      time: 25,
      explain: "A write blocker prevents any write to the source drive. A hash only PROVES the copy didn't change.",
    },
    {
      topic: "12B · Due process",
      text: "A lawsuit is expected, so related data must be kept and must NOT be deleted. This is a…",
      options: ["Chain of custody", "Legal hold", "Due process", "Root cause analysis"],
      correct: 1,
      time: 20,
      explain: "A legal hold preserves information that may be needed as evidence.",
    },
    {
      topic: "12C · Log data",
      text: "Which data source produced this line?",
      exhibit: "Oct 11 22:14:15 srv01 sshd[2231]: Failed password for root from 203.0.113.9 port 4022 ssh2",
      options: ["Host operating system authentication log", "Firewall log", "Packet capture", "Manager dashboard"],
      correct: 0,
      time: 25,
      explain: "sshd + 'Failed password' = a Linux authentication log (syslog/journald) on the host itself.",
    },
    {
      kind: "slider",
      topic: "12A · Lessons learned",
      text: "Root cause analysis: the classic technique asks “Why?” how many times?",
      min: 1,
      max: 10,
      step: 1,
      unit: "whys",
      correct: 5,
      time: 20,
      explain: "The Five Whys: keep asking “why?” (about five times) until you reach the root cause.",
    },
    {
      kind: "multi",
      topic: "12D · Alert tuning",
      text: "Which TWO are alert TUNING techniques?",
      options: ["Refining the detection rules", "Redirecting sudden alert floods", "Pulling the plug on the server", "Deleting old log files"],
      correct: [0, 1],
      time: 25,
      double: true,
      explain: "Tuning reduces false positives: refine/mute rules, redirect floods and infrastructure alerts, use machine learning (ML) analysis.",
    },
  ],
};

export const LIVE_SETS: LiveSet[] = [LESSON_12_SHOWDOWN];
export const getLiveSet = (id: string) => LIVE_SETS.find((s) => s.id === id);
