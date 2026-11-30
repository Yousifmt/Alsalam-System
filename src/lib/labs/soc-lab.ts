/* =========================================================
 * Lab: SOC Analyst Day (Security+ SY0-701 — Lessons 11 & 12)
 * INTERACTIVE lab (no terminal). One realistic story, in the
 * lesson order: app/protocol security (11) → incident response,
 * forensics, logs, SIEM and monitoring (12).
 * ========================================================= */

import type { LabDefinition, LabEvent, ShellEnv } from "./types";
import { CASE_IOCS, newSocState, socCommands, type SocState } from "./soc-sim";

type SocEv = Extract<LabEvent, { type: "soc" }>;
const soc = (e: LabEvent, kind: string): SocEv | null => (e.type === "soc" && e.kind === kind ? e : null);
const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

function env(): ShellEnv {
  const s = newSocState();
  return { files: {}, meta: {}, commands: socCommands(s), state: s };
}

export const socLab: LabDefinition = {
  id: "soc-analyst",
  version: 1,
  mode: "interactive",
  title: "SOC Analyst Day",
  description:
    "Lessons 11 & 12 as one real incident: secure protocols, email and Domain Name System (DNS) security, secure coding, sandboxing, incident response, forensics, logs, Security Information and Event Management (SIEM) and monitoring.",
  lesson: "Lessons 11–12 · Application Security & Monitoring",
  durationMin: 75,
  challenges: [
    /* ================================================ 1 · L11 */
    {
      id: "protocols",
      workspace: "protocols",
      title: "Secure Protocols",
      concepts: ["Insecure protocols", "Secure alternatives", "Transport Layer Security (TLS) versions"],
      concept: "Old protocols send everything — even passwords — in clear text. Each one has a secure, encrypted alternative.",
      story: "Audit the company server before the attacker does.",
      tasks: [
        {
          id: "p1",
          allow: [/^sniff$/],
          text: "See what an attacker can capture",
          guide: "Insecure protocols send data in clear text.",
          action: "Click “Sniff the network”.",
          check: (e) => Number(soc(e, "sniff")?.info?.exposed ?? 0) > 0,
        },
        {
          id: "p2",
          allow: [/^proto /],
          text: "Replace every insecure protocol",
          guide: "Same job, but encrypted: Telnet → Secure Shell (SSH), Hypertext Transfer Protocol (HTTP) → HTTP Secure (HTTPS), File Transfer Protocol (FTP) → SSH FTP (SFTP) …",
          action: "Pick the secure protocol for each of the 6 services.",
          check: (e) => list(soc(e, "proto")?.info?.done).length === 6,
        },
        {
          id: "p3",
          allow: [/^tls /],
          text: "Allow only TLS 1.2 and 1.3",
          guide: "Old Secure Sockets Layer (SSL) and early TLS versions are broken and allow downgrade attacks.",
          action: "Switch off SSL3, TLS1.0 and TLS1.1.",
          check: (e) => soc(e, "tls")?.info?.safe === true,
        },
        {
          id: "p4",
          allow: [/^sniff$/],
          text: "Sniff again",
          guide: "Nothing readable is left for the attacker.",
          action: "Click “Sniff the network”.",
          check: (e) => soc(e, "sniff")?.info?.exposed === 0,
        },
      ],
      hints: ["The secure alternatives usually add an S — e.g. Lightweight Directory Access Protocol Secure (LDAPS), Internet Message Access Protocol Secure (IMAPS) — or a newer version: Simple Network Management Protocol v3 (SNMPv3)."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which protocol is the secure replacement for Telnet?",
        options: ["Hypertext Transfer Protocol Secure (HTTPS)", "Secure Shell (SSH)", "SSH File Transfer Protocol (SFTP)", "Simple Network Management Protocol v3 (SNMPv3)"],
        correctIndex: 1,
        explanation: "SSH gives an encrypted remote shell; Telnet sends everything in clear text.",
      },
      setup: async () => env(),
    },

    /* ================================================ 2 · L11 */
    {
      id: "email",
      workspace: "email",
      title: "Email Security",
      concepts: ["Sender Policy Framework (SPF)", "DomainKeys Identified Mail (DKIM)", "Domain-based Message Authentication, Reporting & Conformance (DMARC)", "Email gateway", "Data Loss Prevention (DLP)"],
      concept: "Sender Policy Framework (SPF) = which servers may send for a domain. DomainKeys Identified Mail (DKIM) = a signature on the email. Domain-based Message Authentication, Reporting & Conformance (DMARC) = what to do when they fail.",
      story: "The email gateway flagged messages. Decide what reaches the users.",
      tasks: [
        {
          id: "e1",
          allow: [/^mail headers /],
          text: "Check the email from the Chief Executive Officer (CEO)",
          guide: "Look at the SPF, DKIM and DMARC results in the headers.",
          action: "Open the headers of “Urgent wire transfer”.",
          check: (e) => soc(e, "headers")?.info?.id === "m2",
        },
        {
          id: "e2",
          allow: [/^mail (headers|verdict) /],
          text: "Deliver or quarantine each email",
          guide: "Passing checks only proves the domain — also check the link.",
          action: "Choose Deliver or Quarantine for all 4 emails.",
          check: (e) => soc(e, "verdict")?.info?.correct === 4,
        },
        {
          id: "e3",
          allow: [/^dlp /],
          text: "Stop a data leak",
          guide: "Data Loss Prevention (DLP) scans outgoing email for sensitive data like card numbers.",
          action: "An outgoing email contains card numbers — choose the DLP action.",
          check: (e) => !!soc(e, "dlp")?.ok,
        },
      ],
      hints: ["northwlnd.example is not northwind.example — look closely."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which Domain Name System (DNS) record lists the mail servers allowed to send email for a domain?",
        options: ["DomainKeys Identified Mail (DKIM)", "Sender Policy Framework (SPF)", "Domain-based Message Authentication, Reporting & Conformance (DMARC)", "Mail Exchanger (MX)"],
        correctIndex: 1,
        explanation: "SPF publishes the authorized senders; DKIM signs, DMARC sets the policy.",
      },
      setup: async () => env(),
    },

    /* ================================================ 3 · L11 */
    {
      id: "dns",
      workspace: "dns",
      title: "Domain Name System (DNS) Filtering & DNS Security Extensions (DNSSEC)",
      navTitle: "DNS Filtering & DNSSEC",
      concepts: ["DNS filtering", "Sinkhole", "DNS poisoning", "DNS Security Extensions (DNSSEC)"],
      concept: "A Domain Name System (DNS) filter blocks bad domains for every user. DNS Security Extensions (DNSSEC) sign DNS answers so forged ones are rejected.",
      story: "Users are clicking the phishing link. Protect them at the DNS level.",
      tasks: [
        {
          id: "d1",
          allow: [/^dns resolve /],
          text: "Look up the phishing site",
          guide: "Without filtering, DNS resolves dangerous domains.",
          action: "Resolve secure-login-northwind.example.",
          check: (e) => soc(e, "resolve")?.info?.id === "secure-login-northwind.example" && soc(e, "resolve")?.info?.blocked === false,
        },
        {
          id: "d2",
          allow: [/^dns filter /],
          text: "Turn on DNS filtering",
          guide: "Block whole categories of bad domains.",
          action: "Enable the Phishing and Malware categories.",
          check: (e) => ["phishing", "malware"].every((c) => list(soc(e, "filter")?.info?.on).includes(c)),
        },
        {
          id: "d3",
          allow: [/^dns resolve /],
          text: "Try again",
          guide: "Blocked domains go to a sinkhole (0.0.0.0).",
          action: "Resolve secure-login-northwind.example.",
          check: (e) => soc(e, "resolve")?.info?.id === "secure-login-northwind.example" && soc(e, "resolve")?.info?.blocked === true,
        },
        {
          id: "d4",
          allow: [/^dns (poison|resolve) /, /^dns poison$/],
          text: "Poison the DNS cache",
          guide: "An attacker forges a DNS answer to send users to a fake bank.",
          action: "Click “Poison cache”, then resolve bank.example.",
          check: (e) => soc(e, "resolve")?.info?.id === "bank.example" && soc(e, "resolve")?.info?.poisoned === true && soc(e, "resolve")?.ok === false,
        },
        {
          id: "d5",
          allow: [/^dns (dnssec|resolve) /],
          text: "Turn on DNSSEC",
          guide: "Signed answers: the forged one fails validation.",
          action: "Enable DNSSEC, then resolve bank.example.",
          check: (e) => soc(e, "resolve")?.info?.validated === true,
        },
      ],
      hints: ["The filter and DNSSEC switches are on the right-hand panel."],
      tools: [],
      starters: [],
      question: {
        prompt: "What do Domain Name System Security Extensions (DNSSEC) protect against?",
        options: ["Distributed Denial-of-Service (DDoS) attacks", "Forged / poisoned Domain Name System (DNS) answers", "Phishing emails", "Structured Query Language (SQL) injection"],
        correctIndex: 1,
        explanation: "DNSSEC adds signatures so resolvers can reject spoofed or poisoned records.",
      },
      setup: async () => env(),
    },

    /* ================================================ 4 · L11 */
    {
      id: "coding",
      workspace: "coding",
      title: "Secure Coding",
      concepts: ["Input validation", "Client vs server side", "Error handling"],
      concept: "Never trust input. Validate it on the SERVER — browser checks can be skipped. Never show error details to users.",
      story: "The shop's login page is under attack. Fix it.",
      tasks: [
        {
          id: "c1",
          allow: [/^app login /],
          text: "Attack the login form",
          guide: "Structured Query Language (SQL) injection: input that changes the database query.",
          action: "Send the SQL injection from the browser.",
          check: (e) => soc(e, "app")?.info?.result === "bypassed",
        },
        {
          id: "c2",
          allow: [/^app set client /, /^app login /],
          text: "Add client-side validation",
          guide: "JavaScript in the browser checks the input first.",
          action: "Turn on client-side validation, then send the attack from the browser.",
          check: (e) => soc(e, "app")?.info?.result === "blocked-client",
        },
        {
          id: "c3",
          allow: [/^app (bypass|login) /],
          text: "Skip the browser",
          guide: "Attackers send requests with a proxy tool — browser checks never run.",
          action: "Send the attack with the intercepting proxy.",
          check: (e) => soc(e, "app")?.info?.via === "proxy" && soc(e, "app")?.info?.result === "bypassed",
        },
        {
          id: "c4",
          allow: [/^app set server /, /^app (bypass|login) /],
          text: "Add server-side validation",
          guide: "The server checks every request — this can't be skipped.",
          action: "Turn on server-side validation, then send the attack with the proxy.",
          check: (e) => soc(e, "app")?.info?.via === "proxy" && soc(e, "app")?.info?.result === "blocked-server",
        },
        {
          id: "c5",
          allow: [/^app error$/],
          text: "Cause a server error",
          guide: "Verbose errors leak internals: database user, file paths.",
          action: "Click “Cause a server error”.",
          check: (e) => soc(e, "app")?.info?.result === "error-verbose",
        },
        {
          id: "c6",
          allow: [/^app set generic /, /^app error$/],
          text: "Hide the error details",
          guide: "Users get a generic message; details go to the log.",
          action: "Turn on generic error pages, then cause the error again.",
          check: (e) => soc(e, "app")?.info?.result === "error-generic",
        },
      ],
      hints: ["Client-side checks improve usability; only server-side checks give security."],
      tools: [],
      starters: [],
      question: {
        prompt: "Where must security input validation be performed?",
        options: ["Only in the browser", "On the server", "In the database only", "It is not needed with Hypertext Transfer Protocol Secure (HTTPS)"],
        correctIndex: 1,
        explanation: "Client-side checks can be bypassed; the server must validate every request.",
      },
      setup: async () => env(),
    },

    /* ================================================ 5 · L11 */
    {
      id: "sandbox",
      workspace: "sandbox",
      title: "Sandboxing",
      concepts: ["Sandbox", "Safe detonation", "Indicators of Compromise (IOCs)"],
      concept: "A sandbox is an isolated machine where suspicious files run safely — no access to the real system or the network.",
      story: "A user received invoice.pdf.exe. Find out what it does without getting infected.",
      tasks: [
        {
          id: "x1",
          allow: [/^sandbox (detonate|open-local)$/],
          text: "Run the attachment safely",
          guide: "Never open it on a real computer — detonate it in the sandbox.",
          action: "Detonate invoice.pdf.exe in the sandbox.",
          check: (e) => soc(e, "sandbox")?.info?.id === "detonate",
        },
        {
          id: "x2",
          allow: [/^sandbox tab /],
          text: "Read the sandbox report",
          guide: "See what it did: processes, files/registry and network.",
          action: "Open the Processes, Files and Network tabs.",
          check: (e) => list(soc(e, "sandbox")?.info?.tabs).length === 3,
        },
        {
          id: "x3",
          allow: [/^sandbox verdict /],
          text: "Give a verdict",
          guide: "Persistence + encrypting files + calling a command-and-control (C2) server = malware.",
          action: "Choose Malicious or Benign.",
          check: (e) => soc(e, "sandbox")?.info?.verdict === "malicious",
        },
        {
          id: "x4",
          allow: [/^sandbox block /],
          text: "Block the Indicators of Compromise (IOCs)",
          guide: "IOCs like the file hash and C2 domain let every tool block it.",
          action: "Block the file hash and the domain.",
          check: (e) => ["hash", "domain"].every((x) => list(soc(e, "sandbox")?.info?.blocked).includes(x)),
        },
      ],
      hints: ["notepad.exe is part of Windows — don't block it."],
      tools: [],
      starters: [],
      question: {
        prompt: "What is the main purpose of a sandbox?",
        options: ["Speed up applications", "Run untrusted code in isolation", "Encrypt the hard disk", "Back up files"],
        correctIndex: 1,
        explanation: "A sandbox isolates software from the operating system (OS), other processes and the network — safe detonation.",
      },
      setup: async () => env(),
    },

    /* ================================================ 6 · L12 */
    {
      id: "incident",
      workspace: "incident",
      title: "Incident Response",
      concepts: ["Incident Response (IR) phases", "Containment", "Out-of-band", "Recovery"],
      concept: "Incident response follows fixed phases, from Preparation to Lessons learned. Each decision must stop the attack AND keep evidence.",
      story: "The attacker is inside the db server. Lead the response.",
      tasks: [
        {
          id: "i1",
          allow: [/^ir order /],
          text: "Put the IR phases in order",
          guide: "Preparation comes first, Lessons learned last.",
          action: "Drag the 7 phases into order, then click “Check order”.",
          check: (e) => !!soc(e, "ir-order")?.ok,
        },
        {
          id: "i2",
          allow: [/^ir contain /],
          text: "Contain the infected server",
          guide: "Stop the spread — without destroying evidence.",
          action: "Choose how to contain db.",
          check: (e) => !!soc(e, "ir-contain")?.ok,
        },
        {
          id: "i3",
          allow: [/^ir comms /],
          text: "Alert the response team",
          guide: "Assume the attacker can read your normal channels.",
          action: "Choose how to communicate.",
          check: (e) => !!soc(e, "ir-comms")?.ok,
        },
        {
          id: "i4",
          allow: [/^ir recover /],
          text: "Recover the server",
          guide: "Remove the backdoor and restore a clean system.",
          action: "Choose the recovery action.",
          check: (e) => !!soc(e, "ir-recover")?.ok,
        },
      ],
      hints: ["Detection comes before Analysis; Eradication comes before Recovery."],
      tools: [],
      starters: [],
      question: {
        prompt: "In which phase do you isolate an infected host from the network?",
        options: ["Preparation", "Detection", "Containment", "Lessons learned"],
        correctIndex: 2,
        explanation: "Containment limits the damage; eradication and recovery come after.",
      },
      setup: async () => env(),
    },

    /* ================================================ 7 · L12 */
    {
      id: "forensics",
      workspace: "forensics",
      title: "Digital Forensics",
      concepts: ["Order of volatility", "Write blocker", "Hashing", "Chain of custody"],
      concept: "Evidence must be collected so it is accepted in court: most volatile first, unchanged, and fully documented.",
      story: "Legal wants evidence from the db server's disk.",
      tasks: [
        {
          id: "f1",
          allow: [/^fx order /],
          text: "Order of volatility",
          guide: "Collect what disappears fastest first.",
          action: "Drag the evidence types from most to least volatile, then click “Check order”.",
          check: (e) => !!soc(e, "fx-order")?.ok,
        },
        {
          id: "f2",
          allow: [/^fx (writeblocker|image)/],
          text: "Image the disk safely",
          guide: "A write blocker makes the evidence disk read-only.",
          action: "Turn on the write blocker, then create the image.",
          check: (e) => !!soc(e, "fx-image")?.ok,
        },
        {
          id: "f3",
          allow: [/^fx hash /],
          text: "Prove the copy is identical",
          guide: "Matching hashes prove integrity.",
          action: "Hash the source disk and the image.",
          check: (e) => soc(e, "fx-hash")?.info?.match === true,
        },
        {
          id: "f4",
          allow: [/^fx custody$/],
          text: "Record the chain of custody",
          guide: "Who had the evidence, when and where — from collection to court.",
          action: "Sign the chain of custody form.",
          check: (e) => !!soc(e, "fx-custody"),
        },
      ],
      hints: ["Random Access Memory (RAM) is lost at power-off; backups last for years."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which evidence should be collected FIRST?",
        options: ["Archived backups", "Hard disk", "Random Access Memory (RAM) / Central Processing Unit (CPU) cache", "Remote logs"],
        correctIndex: 2,
        explanation: "Order of volatility: CPU registers & cache, then RAM, then disk, remote logs, archives.",
      },
      setup: async () => env(),
    },

    /* ================================================ 8 · L12 */
    {
      id: "logs",
      workspace: "logs",
      title: "Reading Logs",
      concepts: ["Syslog", "auth.log", "Windows events", "Firewall logs"],
      concept: "Logs tell the story of an attack. Each line has a time, a source and a message — read them like a timeline.",
      story: "Reconstruct how the attacker got in.",
      tasks: [
        {
          id: "l1",
          allow: [/^log (inspect|mark) /],
          text: "Read a log line",
          guide: "A syslog line = timestamp · host · process[pid] · message.",
          action: "auth.log: click any line to see its parts.",
          check: (e) => soc(e, "log-inspect")?.info?.src === "auth",
        },
        {
          id: "l2",
          allow: [/^log (inspect|mark) /],
          text: "Find the brute-force attempts",
          guide: "Many “Failed password” lines from one Internet Protocol (IP) address = brute force.",
          action: "Mark a failed login from the attacker's IP.",
          check: (e) => soc(e, "log-mark")?.info?.tag === "failed" && soc(e, "log-mark")?.info?.src === "auth",
        },
        {
          id: "l3",
          allow: [/^log (inspect|mark) /],
          text: "Find the break-in",
          guide: "A success right after many failures = the password was guessed.",
          action: "Mark the attacker's successful login in auth.log.",
          check: (e) => soc(e, "log-mark")?.info?.tag === "success-attacker" && soc(e, "log-mark")?.info?.src === "auth",
        },
        {
          id: "l4",
          allow: [/^log (inspect|mark) /],
          text: "Windows: find the backdoor account",
          guide: "4625 = failed logon · 4624 = success · 4720 = user created.",
          action: "Windows tab: mark the event where an account was created.",
          check: (e) => soc(e, "log-mark")?.info?.tag === "user-created",
        },
        {
          id: "l5",
          allow: [/^log (inspect|mark) /],
          text: "Firewall: find the data theft",
          guide: "Look for a large outbound connection to the attacker's server.",
          action: "Firewall tab: mark the suspicious outbound connection.",
          check: (e) => soc(e, "log-mark")?.info?.tag === "c2",
        },
      ],
      hints: ["The attacker's Internet Protocol (IP) address is 203.0.113.50 and the command-and-control (C2) server is 45.9.20.5."],
      tools: [],
      starters: [],
      question: {
        prompt: "Which Windows Security event identifier (ID) means a FAILED logon?",
        options: ["4624", "4625", "4720", "4688"],
        correctIndex: 1,
        explanation: "4624 = success, 4625 = failure, 4720 = account created, 4688 = process created.",
      },
      setup: async () => env(),
    },

    /* ================================================ 9 · L12 */
    {
      id: "siem",
      workspace: "siem",
      title: "Security Information and Event Management (SIEM) & Alert Tuning",
      navTitle: "SIEM & Alert Tuning",
      concepts: ["Aggregation", "Normalization", "Correlation", "True/False positives"],
      concept: "A Security Information and Event Management (SIEM) system collects all logs in one place, puts them in one format and links related events into alerts.",
      story: "Set up the SIEM so the next attack is caught automatically.",
      tasks: [
        {
          id: "s1",
          allow: [/^siem source /],
          text: "Collect the logs",
          guide: "Agents, syslog and sensors send logs to the SIEM.",
          action: "Connect all 4 log sources.",
          check: (e) => list(soc(e, "siem-source")?.info?.sources).length === 4,
        },
        {
          id: "s2",
          allow: [/^siem normalize$/],
          text: "Normalize the data",
          guide: "Different log formats → the same fields, so they can be searched together.",
          action: "Click “Normalize”.",
          check: (e) => !!soc(e, "siem-normalize"),
        },
        {
          id: "s3",
          allow: [/^siem rule$/],
          text: "Turn on a correlation rule",
          guide: "Correlation links events from different sources into one alert.",
          action: "Turn on the brute-force rule.",
          check: (e) => !!soc(e, "siem-rule"),
        },
        {
          id: "s4",
          allow: [/^siem triage /],
          text: "Triage the alerts",
          guide: "True positive = real attack. False positive = alert on normal activity.",
          action: "Mark each of the 5 alerts true positive (TP) or false positive (FP).",
          check: (e) => soc(e, "siem-triage")?.info?.correct === 5,
        },
        {
          id: "s5",
          allow: [/^siem threshold /],
          text: "Tune the rule",
          guide: "Too low = false positives. Too high = missed attacks (false negatives).",
          action: "Move the threshold until false positives (FP) = 0 and false negatives (FN) = 0.",
          check: (e) => !!soc(e, "siem-threshold")?.ok,
        },
      ],
      hints: ["Scheduled jobs and scanners from the Information Technology (IT) team are expected activity."],
      tools: [],
      starters: [],
      question: {
        prompt: "What is a false negative?",
        options: [
          "An alert on normal activity",
          "No alert, although an attack happened",
          "A correct alert on an attack",
          "An alert that was deleted",
        ],
        correctIndex: 1,
        explanation: "False negatives are the most dangerous: the attack happens and nobody is told.",
      },
      setup: async () => env(),
    },

    /* ================================================ 10 · L12 */
    {
      id: "monitoring",
      workspace: "monitoring",
      title: "Monitoring Tools",
      concepts: ["NetFlow", "Heartbeat", "Simple Network Management Protocol (SNMP) traps", "Security Content Automation Protocol (SCAP) benchmarks"],
      concept: "Monitoring tools watch traffic, availability, device events and configuration — so problems are seen early.",
      story: "Use the monitoring dashboard to finish the investigation and harden the servers.",
      tasks: [
        {
          id: "m1",
          allow: [/^mon flag /],
          text: "NetFlow: find the exfiltration",
          guide: "NetFlow shows who talked to whom and how much — not the content.",
          action: "Flag the suspicious flow.",
          check: (e) => !!soc(e, "mon-flag")?.ok,
        },
        {
          id: "m2",
          allow: [/^mon ack /],
          text: "Heartbeat: a server stopped",
          guide: "Missing heartbeats = an availability problem.",
          action: "Acknowledge the server that stopped responding.",
          check: (e) => !!soc(e, "mon-ack"),
        },
        {
          id: "m3",
          allow: [/^mon trap /],
          text: "SNMP: spot the security trap",
          guide: "Devices send SNMP traps when something happens.",
          action: "Open the trap that shows a security problem.",
          check: (e) => !!soc(e, "mon-trap")?.ok,
        },
        {
          id: "m4",
          allow: [/^mon scan$/],
          text: "Run a benchmark scan",
          guide: "SCAP compares a system with a security baseline.",
          action: "Click “Run SCAP scan”.",
          check: (e) => !!soc(e, "mon-scan"),
        },
        {
          id: "m5",
          allow: [/^mon (fix|scan)/],
          text: "Fix the failed checks",
          guide: "Remediate every failed control.",
          action: "Click “Fix” on each failed check.",
          check: (e) => !!soc(e, "mon-fix")?.ok,
        },
      ],
      hints: ["The db server sent 4.8 GB to the same command-and-control (C2) server you saw in the firewall log."],
      tools: [],
      starters: [],
      question: {
        prompt: "What does NetFlow record?",
        options: ["Full packet contents", "Traffic statistics: Internet Protocol (IP) addresses, ports and bytes", "Only Domain Name System (DNS) queries", "User passwords"],
        correctIndex: 1,
        explanation: "NetFlow / IP Flow Information Export (IPFIX) is metadata about flows — great for spotting exfiltration, cheaper than full capture.",
      },
      setup: async () => env(),
    },

    /* ================================================ final mission */
    {
      id: "final-mission",
      workspace: "soc-final",
      title: "Final Mission: Ransomware on the HR Share",
      navTitle: "🏁 Final Mission",
      concepts: ["Timeline analysis", "Indicators of Compromise (IOCs)", "Containment", "Recovery", "Detection rule"],
      concept:
        "One real incident, start to finish — the way a Security Operations Center (SOC) analyst works it: find how it started, block the indicators, contain it, recover, and make sure it is caught next time. Each step says WHAT to achieve; use the Incident console on the right. Stuck? “Show how” gives you the exact answer (−10 points).",
      story:
        "Tuesday 03:05 — the helpdesk reports that every file on the Human Resources (HR) share ends in .locked and won't open. You are on call.",
      tasks: [
        {
          id: "cf1",
          allow: [/^case mark /],
          text: "Find the FIRST malicious event in the timeline and mark it",
          guide: "The most visible event is not always the first one. Read every source — check the senders, the times and the infected PC.",
          hint: {
            text: "Mark the Email event on Mon 07:55: the sender supp1ier.example is a look-alike domain (a 1 instead of an l) and it failed SPF. That email delivered invoice_8831.zip, which ran at 08:12.",
          },
          check: (e) => !!soc(e, "case-mark")?.ok,
        },
        {
          id: "cf2",
          allow: [/^case block /],
          text: "Block every attacker indicator of compromise (IOC) — and nothing legitimate",
          guide: "4 of the 6 candidates belong to the attacker. Use the timeline to see which ones.",
          hint: {
            text: "Block supp1ier.example (sender), 7f3c…a91e (invoice.js hash), cdn-sync.example and 198.51.100.77 (the command-and-control (C2) server). Don't block wscript.exe (part of Windows) or northwind.example (our own domain).",
          },
          check: (_e, { env }) => {
            const blocked = (env.state as SocState).case.blocked;
            return CASE_IOCS.filter((i) => i.bad).every((i) => blocked.includes(i.id));
          },
        },
        {
          id: "cf3",
          allow: [/^case (isolate|disable) /],
          text: "Contain the attack without stopping the business",
          guide: "Isolate only the machine that is attacking, and lock the account it uses. Who renamed the files, and from where?",
          hint: {
            text: "Isolate pc-hr-07 (the files were renamed FROM it) and disable the account hr.layla (the files were renamed WITH it). Keep files01 online — it is the victim, and isolating it stops the whole company.",
          },
          check: (_e, { env }) => {
            const c = (env.state as SocState).case;
            return c.isolated.length === 1 && c.isolated[0] === "pc-hr-07" && c.disabled.includes("hr.layla");
          },
        },
        {
          id: "cf4",
          allow: [/^case restore /],
          text: "Restore the HR share with the least data lost",
          guide: "The encryption started on Tue 02:47 (see the timeline). Which snapshot is the newest one that is still clean?",
          hint: { text: "Restore Tue 02:00 — it was taken 47 minutes BEFORE the encryption. Tue 03:00 already contains .locked files; Mon 02:00 loses a whole day." },
          check: (e) => !!soc(e, "case-restore")?.ok,
        },
        {
          id: "cf5",
          allow: [/^case replay /],
          text: "Build a Security Information and Event Management (SIEM) rule that would catch this next time — then replay last night",
          guide: "Which log saw the mass renames? What is unusual about them? What should happen automatically at 3 a.m.?",
          hint: {
            text: "Source: File server audit log · Condition: ≥ 100 file renames per minute by one account · Response: alert the SOC + isolate the source host (the Security Orchestration, Automation and Response (SOAR) playbook). Then click “Replay last night”.",
          },
          check: (e) => !!soc(e, "case-replay")?.ok,
        },
      ],
      hints: [],
      tools: [],
      starters: [],
      setup: async () => env(),
    },
  ],
};
