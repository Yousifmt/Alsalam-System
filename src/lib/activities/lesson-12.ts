import type { ActivityDefinition } from "./types";

/**
 * Lesson 12 — Alerting and Monitoring Concepts. A long lesson (46 slides, 4 topics):
 * one page per topic — 12A incident response, 12B digital forensics, 12C data sources, 12D SIEM & monitoring.
 */
export const alertingMonitoring: ActivityDefinition = {
  id: "l12-alerting-monitoring",
  version: 2,
  title: "Individual Activity: Incident Response & Monitoring",
  lessons: [12],
  durationMin: 30,
  mode: "Work alone",
  summary: "The incident response wheel, evidence handling, logs and data sources, SIEM and alert tuning — four pages, one per topic.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. The Incident Response Wheel",
      hint: "(drag the phases in clockwise from 1; 1 card is extra)",
      hub: "Incident Response",
      pool: [
        { id: "containment", text: "Containment", means: "limiting the damage — isolating or segmenting affected systems" },
        { id: "preparation", text: "Preparation", means: "getting ready before any incident: the team, the plan, the tools" },
        { id: "recovery", text: "Recovery", means: "bringing systems back to normal operation" },
        { id: "hunting", text: "Threat hunting", means: "a proactive search for threats — not a phase of the response lifecycle (the extra card)" },
        { id: "detection", text: "Detection", means: "noticing that something is wrong — alerts, monitoring, reports" },
        { id: "lessons", text: "Lessons learned", means: "meeting afterwards to find the root cause and improve" },
        { id: "eradication", text: "Eradication", means: "removing the cause of the incident — malware, accounts, flaws" },
        { id: "analysis", text: "Analysis", means: "confirming the incident, then classifying and prioritizing it" },
      ],
      questions: [
        { id: "A1", kind: "cycle", answer: "preparation", explain: "1 Preparation — build the CIRT, the incident response plan and the communication plan before anything happens." },
        { id: "A2", kind: "cycle", answer: "detection", explain: "2 Detection — alerts, monitoring and reports show something is wrong." },
        { id: "A3", kind: "cycle", answer: "analysis", explain: "3 Analysis — confirm it is an incident, then classify and prioritize it (impact, scope, category)." },
        { id: "A4", kind: "cycle", answer: "containment", explain: "4 Containment — limit the damage by isolating or segmenting the affected systems, while preserving evidence." },
        { id: "A5", kind: "cycle", answer: "eradication", explain: "5 Eradication — remove the cause of the incident." },
        { id: "A6", kind: "cycle", answer: "recovery", explain: "6 Recovery — restore the affected systems and re-audit the security controls." },
        { id: "A7", kind: "cycle", answer: "lessons", explain: "7 Lessons learned — find the root cause (five whys) and improve, which feeds back into preparation." },
      ],
    },
    {
      id: "B",
      title: "B. Test the Plan",
      hint: "(tap each card until it shows the right type of test)",
      choices: [
        { id: "tabletop", label: "Tabletop", tone: "blue", means: "a facilitator presents a scenario and the team talks it through — no live systems" },
        { id: "walk", label: "Walkthrough", tone: "amber", means: "responders demonstrate the actions they would take" },
        { id: "sim", label: "Simulation", tone: "red", means: "a red team performs a simulated intrusion" },
      ],
      questions: [
        { id: "B1", kind: "flip", text: "Talk through a scenario — no live systems", answer: "tabletop", explain: "A tabletop exercise is a discussion led by a facilitator; no systems are touched." },
        { id: "B2", kind: "flip", text: "Responders show their response actions", answer: "walk", explain: "In a walkthrough, responders demonstrate what they would do." },
        { id: "B3", kind: "flip", text: "A red team performs a simulated intrusion", answer: "sim", explain: "A simulation acts out a real attack with a red team." },
      ],
    },
    /* ---------------- page 2 ---------------- */
    {
      id: "C",
      title: "C. Order of Volatility",
      hint: "(collect the most volatile evidence first)",
      page: 2,
      questions: [
        {
          id: "C1",
          kind: "order",
          prompt: "Put the evidence in the order it should be collected:",
          ends: ["Most volatile — collect first", "Least volatile — collect last"],
          steps: [
            { id: "cpu", text: "CPU registers and cache memory" },
            { id: "ram", text: "RAM (system memory)" },
            { id: "disk", text: "Data on persistent storage (the hard disk)" },
            { id: "remote", text: "Remote logging and monitoring data" },
            { id: "physical", text: "Physical configuration and network topology" },
            { id: "archive", text: "Archival media (backups)" },
          ],
          explain: "Collect what disappears fastest first: CPU registers/cache → RAM → disk → remote logs → physical configuration → archival media.",
        },
      ],
    },
    {
      id: "F",
      title: "D. Which Log Shows It?",
      hint: "(one tick per row)",
      page: 2,
      rowHeading: "What you need to see",
      columns: [
        { id: "os", label: "OS log", means: "logs from the operating system — logins, authentication, file system events" },
        { id: "fw", label: "Firewall log", means: "connections allowed or blocked by the firewall" },
        { id: "app", label: "Application log", means: "events and errors from an application or service" },
        { id: "endpoint", label: "Endpoint log", means: "detections from security software such as antivirus or EDR" },
        { id: "pcap", label: "Packet capture", means: "the full contents of the network packets" },
      ],
      questions: [
        { id: "F1", kind: "grid", text: "Failed SSH logins on a Linux server", answer: "os", explain: "Authentication events are in the OS logs (e.g. /var/log/auth.log)." },
        { id: "F2", kind: "grid", text: "A blocked connection from an outside IP", answer: "fw", explain: "The firewall log records allowed and blocked connections." },
        { id: "F4", kind: "grid", text: "Antivirus quarantined malware", answer: "endpoint", explain: "Endpoint security software logs its detections." },
        { id: "F5", kind: "grid", text: "The exact bytes of a suspicious packet", answer: "pcap", explain: "Only a packet capture holds the full packet contents." },
      ],
    },
    {
      id: "G",
      title: "E. Read a Syslog Message",
      hint: "(tap each part until it shows what it is)",
      page: 2,
      questions: [
        {
          id: "G1",
          kind: "decode",
          prompt: "A syslog message from a Linux server:",
          parts: [
            { text: "<34>", answer: "pri" },
            { text: "Nov 30 22:14:01", answer: "time" },
            { text: "web01", answer: "host" },
            { text: "sshd: Failed password", answer: "msg" },
          ],
          choices: [
            { id: "pri", label: "PRI" },
            { id: "time", label: "Timestamp" },
            { id: "host", label: "Host" },
            { id: "msg", label: "Message" },
          ],
          explain: "A syslog message: PRI (facility + severity), then a header with the timestamp and host, then the message.",
        },
      ],
    },
    /* ---------------- page 3 ---------------- */
    {
      id: "I",
      title: "F. The Alert Tuning Matrix",
      hint: "(drag each label into its box)",
      page: 3,
      matrix: { rows: ["Alert raised", "No alert"], cols: ["Real attack", "No attack"] },
      pool: [
        { id: "fp", text: "False positive", means: "an alert when there is no real attack" },
        { id: "tn", text: "True negative", means: "no alert, and there really is no attack" },
        { id: "tp", text: "True positive", means: "an alert for a real attack — a successful detection" },
        { id: "fn", text: "False negative", means: "a real attack that raised no alert" },
      ],
      questions: [
        { id: "I1", kind: "cell", row: 0, col: 0, answer: "tp", explain: "Alert + real attack = true positive: a successful detection." },
        { id: "I2", kind: "cell", row: 0, col: 1, answer: "fp", explain: "Alert but no attack = false positive: noise that causes alert fatigue." },
        { id: "I3", kind: "cell", row: 1, col: 0, answer: "fn", explain: "Real attack but no alert = false negative: the most dangerous case." },
        { id: "I4", kind: "cell", row: 1, col: 1, answer: "tn", explain: "No alert and no attack = true negative." },
      ],
    },
    {
      id: "H",
      title: "G. Log Detective",
      hint: "(click the line that answers the question)",
      page: 3,
      questions: [
        {
          id: "H1",
          kind: "spot",
          prompt: "Click a line that shows a failed login as root.",
          frame: "table",
          title: "/var/log/auth.log",
          columns: ["Time", "Event"],
          lines: [
            { id: "ok", label: "22:13:40", value: "Accepted password for lamp", why: "A successful login by a normal user — not a failure." },
            { id: "f1", label: "22:14:01", value: "Failed password for root" },
            { id: "f2", label: "22:14:03", value: "Failed password for root" },
            { id: "sess", label: "22:14:30", value: "Session opened for lamp", why: "A normal session for the user who logged in." },
          ],
          answer: ["f1", "f2"],
          explain: "Repeated 'Failed password for root' lines show someone trying to guess the root password.",
        },
        {
          id: "H2",
          kind: "spot",
          prompt: "Click a line that names a mail server the email passed through.",
          frame: "table",
          title: "Email header (metadata)",
          columns: ["Field", "Value"],
          lines: [
            { id: "from", label: "From", value: "billing@partner.example", why: "From shows the sender, not the servers on the way." },
            { id: "r1", label: "Received", value: "from mail.partner.example" },
            { id: "r2", label: "Received", value: "from mx1.company.example" },
            { id: "subj", label: "Subject", value: "Invoice 2026-114", why: "The subject is the title of the message." },
          ],
          answer: ["r1", "r2"],
          explain: "Each 'Received' line in the email header lists a message transfer agent (mail server) the email passed through.",
        },
      ],
    },
    {
      id: "E",
      title: "H. Mystery Legal Term",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "E1",
          kind: "mystery",
          clues: [
            "When a lawsuit is coming, I make sure nothing relevant is deleted.",
            "Once I am in place, the company must preserve the evidence — and can be asked to hand over systems.",
            "My name says the law puts a 'stop' on the data.",
          ],
          answer: "hold",
          options: [
            { id: "custody", text: "Chain of custody", why: "Chain of custody records who handled the evidence — it doesn't stop deletion." },
            { id: "hold", text: "Legal hold" },
            { id: "ediscovery", text: "E-discovery", why: "E-discovery finds and discloses electronic information — it comes after the data is preserved." },
            { id: "due", text: "Due process", why: "Due process means fair evidence procedures — not a stop on deleting data." },
          ],
          explain: "A legal hold requires the organization to preserve relevant data (and gives the right to seize systems as evidence).",
        },
      ],
    },
  ],
};
