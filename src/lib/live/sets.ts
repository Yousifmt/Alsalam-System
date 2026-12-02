import type { LiveSet } from "./types";

/**
 * Question sets for Live Arena. Imported by the HOST screens only — players are sent
 * each question (without its answer) through the game document while it is open.
 * Abbreviations are written "Full Name (ABBR)" at first use.
 */

export const LESSON_12_SHOWDOWN: LiveSet = {
  id: "l12-showdown",
  title: "Lesson 12 Showdown",
  lesson: "Lesson 12 · Explain Alerting and Monitoring Concepts",
  blurb: "Incident response, digital forensics, data sources and alerting — 10 fast questions.",
  questions: [
    {
      topic: "12A · Incident response",
      text: "Which step comes right AFTER Detection in the incident response process?",
      options: ["Analysis", "Containment", "Eradication", "Lessons learned"],
      correct: 0,
      time: 20,
      explain: "Preparation → Detection → Analysis → Containment → Eradication → Recovery → Lessons learned.",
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
      topic: "12A · Threat hunting",
      text: "Searching PROACTIVELY for attackers that have not triggered any alert is called…",
      options: ["Incident response", "Threat hunting", "Alert tuning", "E-discovery"],
      correct: 1,
      time: 15,
      explain: "Threat hunting is proactive; incident response reacts to something already detected.",
    },
    {
      topic: "12B · Digital forensics",
      text: "By the order of volatility, which evidence must be collected FIRST?",
      options: ["Data on the hard disk", "Remote logs", "CPU registers and cache", "Backup tapes"],
      correct: 2,
      time: 15,
      explain: "Collect the most volatile first: CPU registers and cache, then RAM, then persistent storage, then remote logs and backups.",
    },
    {
      topic: "12B · Preservation",
      text: "Which device stops the evidence drive from being CHANGED while it is copied?",
      options: ["Write blocker", "Packet sniffer", "Hashing tool", "Antivirus"],
      correct: 0,
      time: 15,
      explain: "A write blocker prevents any write to the source drive. A hash only PROVES it didn't change.",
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
      topic: "12C · Data sources",
      text: "Which data source lets you pivot from an alert to the actual packets and extract a transferred file?",
      options: ["Firewall log", "Packet capture", "Manager dashboard", "Syslog header"],
      correct: 1,
      time: 20,
      explain: "A packet capture (e.g. Wireshark) holds the full frames, so files can be extracted from them.",
    },
    {
      topic: "12D · Alert tuning",
      text: "The Security Information and Event Management (SIEM) system raised an alert, but nothing malicious happened. This is a…",
      options: ["True positive", "False negative", "False positive", "True negative"],
      correct: 2,
      time: 15,
      explain: "False positive = an alert with no real attack. False negative = a real attack with no alert.",
    },
    {
      topic: "12D · Monitoring infrastructure",
      text: "Which tool records traffic STATISTICS (who talked to whom, ports, volume) instead of full packets?",
      options: ["Packet capture", "NetFlow", "SNMP trap", "Write blocker"],
      correct: 1,
      time: 20,
      double: true,
      explain: "NetFlow/IPFIX records flows (endpoints, ports, byte counts), not the packet contents.",
    },
  ],
};

export const LIVE_SETS: LiveSet[] = [LESSON_12_SHOWDOWN];
export const getLiveSet = (id: string) => LIVE_SETS.find((s) => s.id === id);
