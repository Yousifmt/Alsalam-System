import type { ActivityDefinition } from "./types";

/** Lesson 7 — Resiliency and Site Security (7A asset management, 7B redundancy, 7C physical security). From the slides. */
export const resiliencySite: ActivityDefinition = {
  id: "l7-resiliency-site",
  version: 1,
  title: "Individual Activity: Resiliency & Site Security",
  lessons: [7],
  durationMin: 25,
  mode: "Work alone",
  summary: "Recovery sites, data disposal, power, snapshots, a site map to secure, deception, clustering and a mystery test.",
  sections: [
    /* ---------------- page 1 ---------------- */
    {
      id: "A",
      title: "A. Hot, Warm or Cold Site?",
      hint: "(click the right point on the scale)",
      choices: [
        { id: "cold", label: "Cold", tone: "blue", means: "an empty site with power — it takes weeks to bring online" },
        { id: "warm", label: "Warm", tone: "amber", means: "a site with power, network and some equipment — systems and data must still be set up" },
        { id: "hot", label: "Hot", tone: "red", means: "a fully equipped, up-to-date site that can take over almost at once" },
      ],
      questions: [
        { id: "A1", kind: "scale", text: "Fully equipped with live copies of the data — takes over within minutes.", answer: "hot", explain: "A hot site is ready to run straight away." },
        { id: "A2", kind: "scale", text: "Just a building with power and space — weeks to get running.", answer: "cold", explain: "A cold site is an empty facility; everything must be brought in and set up." },
        { id: "A3", kind: "scale", text: "Has power, network and some hardware — data must be restored first.", answer: "warm", explain: "A warm site sits in the middle: partly equipped, but it needs setup and restored data." },
      ],
    },
    {
      id: "B",
      title: "B. Dispose of an Old Server",
      hint: "(put the steps in order)",
      questions: [
        {
          id: "B1",
          kind: "order",
          prompt: "Secure data destruction when a server leaves the company:",
          steps: [
            { id: "sanitize", text: "Sanitize — securely erase the data on the drives" },
            { id: "destroy", text: "Destroy — physically destroy the drives" },
            { id: "certify", text: "Certify — get a certificate that the data was destroyed" },
          ],
          explain: "Sanitization first (erase the data), then destruction of the media, then certification as proof.",
        },
      ],
    },
    {
      id: "C",
      title: "C. Keep the Power On",
      hint: "(one tick per row)",
      rowHeading: "What it does",
      columns: [
        { id: "dual", label: "Dual power supply", means: "two power supplies in one server, so one can fail" },
        { id: "pdu", label: "Managed PDU", means: "a rack power strip that can be monitored and controlled remotely" },
        { id: "ups", label: "UPS", means: "a battery that keeps systems running for minutes during a power cut" },
        { id: "gen", label: "Generator", means: "a fuel-powered unit that runs the site for hours or days" },
      ],
      questions: [
        { id: "C1", kind: "grid", text: "Battery power for a few minutes", answer: "ups", explain: "A UPS (uninterruptible power supply) bridges short outages with batteries." },
        { id: "C2", kind: "grid", text: "Runs the site for hours or days", answer: "gen", explain: "A generator provides power for long outages." },
        { id: "C3", kind: "grid", text: "Two power supplies in one server", answer: "dual", explain: "Dual power supplies keep a server running if one supply fails." },
        { id: "C4", kind: "grid", text: "Rack power strip managed remotely", answer: "pdu", explain: "A managed PDU distributes power in a rack and can be monitored and controlled remotely." },
      ],
    },

    /* ---------------- page 2 ---------------- */
    {
      id: "D",
      title: "D. Snapshot or Replication?",
      hint: "(swipe each card — or use the arrows)",
      page: 2,
      choices: [
        { id: "snap", label: "Snapshot", tone: "violet", means: "a copy of the data frozen at one point in time" },
        { id: "repl", label: "Replication", tone: "teal", means: "data copied continuously to another system, kept up to date" },
      ],
      questions: [
        { id: "D1", kind: "swipe", text: "A copy of a VM's disk taken at 9:00 am", answer: "snap", explain: "A point-in-time copy of a VM is a VM snapshot." },
        { id: "D2", kind: "swipe", text: "Database mirroring to a second server", answer: "repl", explain: "Mirroring keeps a second database continuously up to date — replication." },
        { id: "D3", kind: "swipe", text: "A frozen copy of a file system before an update", answer: "snap", explain: "A file system snapshot records the state at one moment." },
        { id: "D4", kind: "swipe", text: "Copying data continuously to a SAN at another site", answer: "repl", explain: "Continuous copying to another SAN is SAN replication." },
      ],
    },

    {
      id: "E",
      title: "E. Secure the Site",
      hint: "(drag each control onto its spot on the map; 2 controls are extra)",
      page: 2,
      map: "site",
      pool: [
        { id: "bollards", text: "Bollards", means: "short posts that stop vehicles" },
        { id: "honeypot", text: "Honeypot", means: "a decoy computer system — not a physical control" },
        { id: "fence", text: "Fencing", means: "a barrier around the perimeter of the site" },
        { id: "vestibule", text: "Access control vestibule", means: "two doors where only one opens at a time (a mantrap)" },
        { id: "cctv", text: "CCTV camera", means: "a camera that records and monitors an area" },
        { id: "ups", text: "UPS", means: "a battery backup for power — not an access control" },
        { id: "lighting", text: "Lighting", means: "lights that remove dark hiding places" },
      ],
      questions: [
        { id: "E1", kind: "pin", x: 51, y: 86, caption: "Stops a car being driven through the gate", answer: "bollards", explain: "Bollards are barricades that stop vehicles." },
        { id: "E2", kind: "pin", x: 88, y: 70, caption: "Marks and protects the edge of the site", answer: "fence", explain: "Fencing protects and marks the perimeter." },
        { id: "E3", kind: "pin", x: 51, y: 61, caption: "Two doors — only one opens at a time, to stop tailgating", answer: "vestibule", explain: "An access control vestibule (mantrap) lets one person through at a time." },
        { id: "E4", kind: "pin", x: 72, y: 42, caption: "Records everyone who goes into the server room", answer: "cctv", explain: "CCTV monitors and records who enters the area." },
        { id: "E5", kind: "pin", x: 16, y: 40, caption: "Makes the car park bright at night", answer: "lighting", explain: "Lighting removes dark places where intruders can hide." },
      ],
    },
    /* ---------------- page 3 ---------------- */
    {
      id: "F",
      title: "F. Deception Technologies",
      hint: "(click a decoy, then click what it is; one description is extra)",
      page: 3,
      pool: [
        { id: "honeyfile", text: "A fake document with a tempting name, like passwords.xlsx", means: "a honeyfile" },
        { id: "offline", text: "A real backup kept offline", means: "a backup — not a deception technology (the extra one)" },
        { id: "honeypot", text: "A fake system that lures attackers in", means: "a honeypot" },
        { id: "honeytoken", text: "Fake data or credentials that raise an alert when used", means: "a honeytoken" },
        { id: "honeynet", text: "A whole fake network of decoy systems", means: "a honeynet" },
      ],
      questions: [
        { id: "F1", kind: "connect", term: "Honeypot", answer: "honeypot", explain: "A honeypot is a single decoy system that attracts attackers so they can be studied or detected." },
        { id: "F2", kind: "connect", term: "Honeynet", answer: "honeynet", explain: "A honeynet is a network of honeypots." },
        { id: "F3", kind: "connect", term: "Honeyfile", answer: "honeyfile", explain: "A honeyfile is a decoy file; opening it raises an alert." },
        { id: "F4", kind: "connect", term: "Honeytoken", answer: "honeytoken", explain: "A honeytoken is fake data (e.g. a fake account or key); any use of it is an alert." },
      ],
    },
    {
      id: "G",
      title: "G. Clustering",
      hint: "(slide toward the right type of cluster)",
      page: 3,
      questions: [
        {
          id: "G1",
          kind: "dial",
          prompt: "Both nodes handle users' requests at the same time.",
          left: "Active/Passive (A/P)",
          right: "Active/Active (A/A)",
          answer: "right",
          why: { left: "In active/passive, only one node works; the other waits." },
          explain: "Active/Active: every node is working and sharing the load.",
        },
        {
          id: "G2",
          kind: "dial",
          prompt: "One node does the work; the other waits and takes over if it fails.",
          left: "Active/Passive (A/P)",
          right: "Active/Active (A/A)",
          answer: "left",
          why: { right: "In active/active, both nodes are working at the same time." },
          explain: "Active/Passive: a standby node takes over only when the active one fails (failover).",
        },
      ],
    },
    {
      id: "H",
      title: "H. Mystery Test",
      hint: "(fewer clues needed = more marks)",
      page: 3,
      questions: [
        {
          id: "H1",
          kind: "mystery",
          clues: [
            "I test the continuity plan, but no system is actually switched off.",
            "The team sits together and talks through a disaster, step by step.",
            "My name sounds like a piece of furniture.",
          ],
          answer: "tabletop",
          options: [
            { id: "failover", text: "Failover test", why: "A failover test really switches to the backup system — something is actually switched." },
            { id: "tabletop", text: "Tabletop exercise" },
            { id: "simulation", text: "Simulation", why: "A simulation acts out the event with systems and people — more than a discussion." },
            { id: "parallel", text: "Parallel processing test", why: "A parallel test runs the backup systems alongside the live ones — systems really run." },
          ],
          explain: "A tabletop exercise is a discussion: the team talks through a scenario without touching any systems.",
        },
      ],
    },
  ],
};
