import type { BlankQ, ChoiceQ, LiveQuestion, LiveSet, MatchQ, MultiQ, OddQ, OrderQ, SortQ } from "./types";

/**
 * Question sets for Live Arena — one per Security+ lesson, 10 questions each.
 * Imported by the HOST screens only: players are sent each question (without its answer)
 * through the game document while it is open.
 *
 * Rules for every set (asked for by the user):
 *  - Test UNDERSTANDING of each lesson's MAIN topics (the "Topic 1A/1B…" headings) and their
 *    core concepts — not sub-headings or small details. The topic label is the main topic.
 *  - NO typed questions and NO slider (number) questions. Every set uses these 8 kinds,
 *    in a different order per lesson: 2 true/false · 2 pick one · 1 fill the gap ·
 *    1 select two · 1 order · 1 match up · 1 sort it · 1 odd one out.
 *    The last question is worth double points (added by `lesson()`).
 *  - Times: true/false 10 s · order, match and sort 25 s · the others by length (`readTime`).
 *  - Keep texts short. Write the RIGHT answer first: options are shuffled in a fixed way
 *    (the same on every load, so a host who reloads mid-game still marks correctly).
 *  - Abbreviations "Full Name (ABBR)" at first use where it helps; fictional names,
 *    `.example` domains and documentation IP addresses only.
 */

/** a fixed pseudo-random order, seeded by the question text */
function mix<T>(items: T[], key: string): T[] {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** seconds to read the question and its options: 15 for short ones, 20 for longer (25 max) */
function readTime(parts: string[], extra = 0) {
  const words = parts.join(" ").split(/\s+/).filter(Boolean).length;
  return Math.min(25, (words <= 18 ? 15 : 20) + extra);
}

/** pick one: the right answer first, then the wrong ones */
function pick(topic: string, text: string, right: string, wrong: string[], explain: string, exhibit?: string): ChoiceQ {
  const options = mix([right, ...wrong], text);
  return { topic, text, options, correct: options.indexOf(right), time: readTime([text, ...options], exhibit ? 5 : 0), explain, ...(exhibit ? { exhibit } : {}) };
}

/** true / false — always 10 s */
function tf(topic: string, text: string, answer: boolean, explain: string): ChoiceQ {
  return { topic, text, options: ["True", "False"], correct: answer ? 0 : 1, time: 10, explain };
}

/** fill the gap: the text has "___"; the right word first */
function blank(topic: string, text: string, right: string, wrong: string[], explain: string): BlankQ {
  const options = mix([right, ...wrong], text);
  return { kind: "blank", topic, text, options, correct: options.indexOf(right), time: readTime([text, ...options]), explain };
}

/** odd one out: the odd item first, then the three that belong together */
function odd(topic: string, text: string, oddOne: string, group: string[], explain: string): OddQ {
  const options = mix([oddOne, ...group], text);
  return { kind: "odd", topic, text, options, correct: options.indexOf(oddOne), time: readTime([text, ...options]), explain };
}

/** select two: the right answers, then the wrong ones (at least 20 s: they must tap twice and submit) */
function multi(topic: string, text: string, right: string[], wrong: string[], explain: string): MultiQ {
  const options = mix([...right, ...wrong], text);
  return { kind: "multi", topic, text, options, correct: right.map((r) => options.indexOf(r)).sort((a, b) => a - b), time: Math.max(20, readTime([text, ...options])), explain };
}

/** put in order: the steps in the RIGHT order (players get them shuffled) — 25 s */
function order(topic: string, text: string, steps: string[], explain: string): OrderQ {
  return { kind: "order", topic, text, options: steps, time: 25, explain };
}

/** match up: [term, meaning] pairs (players get the meanings shuffled) — 25 s */
function match(topic: string, text: string, pairs: [string, string][], explain: string): MatchQ {
  return { kind: "match", topic, text, pairs, time: 25, explain };
}

/** sort it: two groups and the items of each — 25 s */
function sort(topic: string, text: string, groups: [string, string], first: string[], second: string[], explain: string): SortQ {
  const items = [...first.map((t) => ({ text: t, group: 0 as const })), ...second.map((t) => ({ text: t, group: 1 as const }))];
  return { kind: "sort", topic, text, groups, items, time: 25, explain };
}

/** a set: the last question is the double-points finale */
function lesson(n: number, name: string, blurb: string, questions: LiveQuestion[]): LiveSet {
  const qs = questions.map((q, i) => (i === questions.length - 1 ? { ...q, double: true } : q));
  return { id: `l${String(n).padStart(2, "0")}-showdown`, title: `Lesson ${n} Showdown`, lesson: `Lesson ${n} · ${name}`, blurb, questions: qs };
}

/* ======================================================================= Lesson 1 */

const T1A = "1A · Security Concepts";
const T1B = "1B · Security Controls";
const L1 = lesson(1, "Summarize Fundamental Security Concepts", "Security concepts and security controls.", [
  tf(T1A, "Confidentiality, Integrity and Availability make up the CIA triad.", true, "The CIA triad is the base of information security."),
  match(
    T1A,
    "Match each part of the CIA triad.",
    [
      ["Confidentiality", "Only authorized people can read it"],
      ["Integrity", "Not changed without permission"],
      ["Availability", "There when users need it"],
    ],
    "Confidentiality = secrecy, integrity = no unauthorized changes, availability = access when needed.",
  ),
  pick(T1A, "Comparing your security with a framework to find what is missing is a…", "Gap analysis", ["Penetration test", "Risk register", "Tabletop exercise"], "A gap analysis shows the gap between where you are and where you should be."),
  order(T1A, "Put the steps of access control in order.", ["Identification", "Authentication", "Authorization", "Accounting"], "Say who you are → prove it → get permissions → actions are logged."),
  sort(T1B, "Sort the controls into their category.", ["Technical", "Physical"], ["Firewall", "Antivirus"], ["Door lock", "Fence"], "Technical controls run in systems; physical controls protect the premises."),
  blank(T1B, "A ___ control stops an attack BEFORE it happens.", "preventive", ["detective", "corrective", "compensating"], "Preventive = before, detective = during, corrective = after."),
  tf(T1B, "A detective control finds an attack while it is happening.", true, "Logs, alarms and cameras are detective controls."),
  odd(T1B, "Odd one out: three are control CATEGORIES.", "Preventive", ["Managerial", "Operational", "Technical"], "Preventive is a control TYPE. The categories are managerial, operational, technical and physical."),
  multi(T1B, "Which TWO are control TYPES?", ["Detective", "Corrective"], ["Managerial", "Physical"], "Types describe what a control does: preventive, detective, corrective, deterrent, directive, compensating."),
  pick(T1B, "A control used INSTEAD of the main one, when the main one isn't possible, is…", "Compensating", ["Directive", "Deterrent", "Detective"], "A compensating control replaces the control you can't use."),
]);

/* ======================================================================= Lesson 2 */

const T2A = "2A · Threat Actors";
const T2B = "2B · Attack Surface";
const T2C = "2C · Social Engineering";
const L2 = lesson(2, "Compare Threat Types", "Threat actors, attack surfaces and social engineering.", [
  match(
    T2A,
    "Match each word to its meaning.",
    [
      ["Vulnerability", "A weakness"],
      ["Threat", "Something that could use the weakness"],
      ["Risk", "How likely and how bad"],
    ],
    "A threat exploits a vulnerability; risk = likelihood × impact.",
  ),
  tf(T2A, "A script kiddie is a highly skilled attacker.", false, "Script kiddies are unskilled and use other people's tools."),
  sort(T2A, "Internal or external threat actor?", ["Internal", "External"], ["Employee", "Contractor"], ["Hacktivist", "Nation-state"], "Internal actors have (or had) authorized access."),
  pick(T2A, "Long-term, state-backed spying that stays hidden is an…", "Advanced persistent threat (APT)", ["Script kiddie", "Hacktivist", "Insider threat"], "Nation-states run APTs for spying and strategic advantage."),
  blank(T2C, "Phishing over a voice call is called ___.", "vishing", ["smishing", "pharming", "whaling"], "Vishing = voice; smishing = text messages."),
  multi(T2B, "Which TWO are message-based threat vectors?", ["Email", "Text messages (SMS)"], ["A USB stick", "An open port"], "Message vectors: email, SMS, instant messaging, social media and calls."),
  odd(T2C, "Odd one out: three are social engineering.", "Buffer overflow", ["Phishing", "Impersonation", "Pretexting"], "Social engineering tricks people; a buffer overflow attacks software."),
  order(T2C, "Put the phishing attack in order.", ["Fake email is sent", "User clicks the link", "Fake page steals the password", "Attacker signs in"], "Phishing tricks the target into using a malicious resource."),
  tf(T2B, "The attack surface is every point where an attacker could get in.", true, "Smaller attack surface = fewer ways in."),
  pick(T2A, "Hacktivists are mainly driven by…", "Political or social causes", ["Money", "Boredom", "Government orders"], "Hacktivists attack to promote a cause."),
]);

/* ======================================================================= Lesson 3 */

const T3A = "3A · Cryptographic Algorithms";
const T3B = "3B · Public Key Infrastructure";
const T3C = "3C · Cryptographic Solutions";
const L3 = lesson(3, "Explain Cryptographic Solutions", "Cryptographic algorithms, PKI and cryptographic solutions.", [
  sort(
    T3A,
    "Symmetric or asymmetric encryption?",
    ["Symmetric", "Asymmetric"],
    ["One shared secret key", "Fast for lots of data"],
    ["Public and private keys", "Used for digital signatures"],
    "Symmetric uses one secret key; asymmetric uses a key pair.",
  ),
  tf(T3A, "Hashing is one-way: you can't get the original back.", true, "A hash can't be reversed — good for storing passwords."),
  pick(T3B, "Who issues digital certificates?", "A certificate authority (CA)", ["A web browser", "The user", "A firewall"], "The CA checks the owner and signs the certificate."),
  match(
    T3C,
    "Match each data state.",
    [
      ["Data at rest", "Stored on a disk"],
      ["Data in transit", "Moving over the network"],
      ["Data in use", "Being processed in memory"],
    ],
    "Each state needs its own protection.",
  ),
  blank(T3A, "To sign a message, you use your ___ key.", "private", ["public", "shared", "session"], "Sign with your private key; others check it with your public key."),
  order(T3B, "Chain of trust: from the top down.", ["Root CA", "Intermediate CA", "Server certificate"], "The root CA signs intermediate CAs, which issue certificates."),
  odd(T3C, "Odd one out: three protect data AT REST.", "TLS", ["Full disk encryption", "File encryption", "Database encryption"], "TLS protects data in transit, not stored data."),
  multi(T3A, "A digital signature gives which TWO?", ["Integrity", "Non-repudiation"], ["Confidentiality", "Availability"], "A signature proves who sent it and that it wasn't changed — it doesn't hide it."),
  tf(T3B, "A revoked certificate should still be trusted.", false, "Revoked means cancelled — don't trust it."),
  pick(T3B, "A digital certificate proves who owns a…", "Public key", ["Private key", "Password", "Hash"], "PKI ties a public key to a verified identity."),
]);

/* ======================================================================= Lesson 4 */

const T4A = "4A · Authentication";
const T4B = "4B · Authorization";
const T4C = "4C · Identity Management";
const L4 = lesson(4, "Implement Identity and Access Management", "Authentication, authorization and identity management.", [
  match(
    T4A,
    "Match each factor to an example.",
    [
      ["Something you know", "Password"],
      ["Something you have", "Smart card"],
      ["Something you are", "Fingerprint"],
    ],
    "Multifactor authentication (MFA) needs factors from different groups.",
  ),
  tf(T4A, "A password plus a PIN is multifactor authentication.", false, "Both are something you KNOW — one factor type."),
  pick(T4B, "Giving users ONLY the permissions they need is…", "Least privilege", ["Single sign-on", "Federation", "Account lockout"], "Least privilege limits the damage if an account is misused."),
  sort(
    T4A,
    "Authentication or authorization?",
    ["Authentication", "Authorization"],
    ["Entering a password", "Scanning a fingerprint"],
    ["Read-only access to a file", "Allowed into a folder"],
    "Authentication proves who you are; authorization decides what you may do.",
  ),
  blank(T4C, "Signing in once to reach many apps is ___.", "single sign-on", ["multifactor", "least privilege", "accounting"], "With single sign-on (SSO), one sign-in gives access to many services."),
  order(T4B, "An account's life: put it in order.", ["Check identity", "Create the account", "Give permissions", "Remove when they leave"], "Provisioning at the start, deprovisioning at the end."),
  odd(T4B, "Odd one out: three are access control models.", "SAML", ["DAC", "MAC", "RBAC"], "Discretionary, Mandatory and Role-Based Access Control are models. SAML shares identities."),
  multi(T4C, "Which TWO are used for federation (sharing identities)?", ["SAML", "OAuth"], ["Telnet", "A firewall"], "Security Assertion Markup Language (SAML) and Open Authorization (OAuth) link identity providers and services."),
  tf(T4B, "Privileged access management (PAM) protects admin accounts.", true, "PAM controls and watches accounts with powerful access."),
  pick(T4B, "Permissions are given to job roles, and users get roles. Which model?", "Role-Based Access Control (RBAC)", ["Discretionary (DAC)", "Mandatory (MAC)", "Attribute-Based (ABAC)"], "RBAC: roles get permissions, users get roles."),
]);

/* ======================================================================= Lesson 5 */

const T5A = "5A · Enterprise Network Architecture";
const T5B = "5B · Network Security Appliances";
const T5C = "5C · Secure Communications";
const L5 = lesson(5, "Secure Enterprise Network Architecture", "Network architecture, security appliances and secure communications.", [
  sort(T5B, "Can it block, or does it only watch?", ["Blocks", "Only watches"], ["Intrusion Prevention System (IPS)", "Firewall"], ["Intrusion Detection System (IDS)", "Network TAP"], "Inline devices sit in the traffic path and can block it."),
  tf(T5A, "An air-gapped computer is not connected to any network.", true, "Air gapped = completely isolated."),
  match(
    T5B,
    "Match each device to its job.",
    [
      ["Firewall", "Allows or blocks traffic by rules"],
      ["Proxy server", "Makes requests for clients"],
      ["Load balancer", "Shares requests across servers"],
    ],
    "Each appliance has its own place in the network.",
  ),
  pick(T5A, "Splitting one switch into separate logical networks uses…", "VLANs", ["Air gaps", "Load balancers", "Proxies"], "Virtual LANs (VLANs) segment the network into zones."),
  order(T5A, "802.1X port security: put the steps in order.", ["Device sends credentials", "Switch passes them on", "Server checks them", "Port opens"], "The port stays closed until the authentication server approves."),
  blank(T5B, "A web application ___ protects websites by checking HTTP traffic.", "firewall", ["proxy", "switch", "router"], "A web application firewall (WAF) looks inside web requests."),
  odd(T5C, "Odd one out: three are SECURE remote access.", "Telnet", ["SSH", "IPsec VPN", "TLS VPN"], "Telnet sends everything, even passwords, in cleartext."),
  multi(T5A, "Which TWO divide a network into safer parts?", ["Security zones", "VLANs"], ["Default passwords", "Single points of failure"], "Segmentation limits how far an attacker can move."),
  tf(T5B, "An IDS blocks attacks by itself.", false, "An Intrusion Detection System only alerts. An IPS can block."),
  pick(T5C, "A VPN creates an encrypted…", "Tunnel", ["Firewall", "Backup", "Hash"], "A Virtual Private Network (VPN) tunnels traffic securely over the Internet."),
]);

/* ======================================================================= Lesson 6 */

const T6A = "6A · Cloud Infrastructure";
const T6B = "6B · Embedded Systems and Zero Trust";
const L6 = lesson(6, "Secure Cloud Network Architecture", "Cloud infrastructure, embedded systems and zero trust.", [
  match(
    T6A,
    "Match each cloud service model.",
    [
      ["IaaS", "You get virtual servers"],
      ["PaaS", "You get a platform to build apps"],
      ["SaaS", "You just use the app"],
    ],
    "Infrastructure, Platform and Software as a Service.",
  ),
  tf(T6B, "Zero trust means: never trust, always verify.", true, "Nothing is trusted just for being inside the network."),
  pick(T6A, "A cloud shared by many customers is a…", "Public cloud", ["Private cloud", "Community cloud", "Hybrid cloud"], "Public clouds are multi-tenant: many customers share them."),
  sort(T6A, "Who is responsible: the provider or the customer?", ["Provider", "Customer"], ["Data center security", "Physical servers"], ["User accounts", "The company's data"], "The shared responsibility model splits security between them."),
  odd(T6A, "Odd one out: three are cloud DEPLOYMENT models.", "Serverless", ["Public", "Private", "Hybrid"], "Serverless is an architecture, not a deployment model."),
  blank(T6A, "Building servers from code files is infrastructure as ___.", "code", ["a service", "a platform", "software"], "Infrastructure as Code (IaC) makes deployments fast and repeatable."),
  order(T6A, "Replication: from the SMALLEST area to the LARGEST.", ["Local", "Regional", "Geo-redundant"], "The wider the copies, the bigger the disaster they survive."),
  multi(T6B, "Which TWO are embedded or specialized systems?", ["Industrial control systems (ICS)", "Internet of Things (IoT) devices"], ["A web browser", "A spreadsheet"], "They run special-purpose computers and are often hard to patch."),
  tf(T6A, "Each container needs its own full operating system.", false, "Containers share the host's OS kernel — that's why they're light."),
  pick(T6B, "Moving security from the network edge to each resource is…", "Deperimeterization", ["Air gapping", "Load balancing", "Clustering"], "Cloud, remote work and mobile devices removed the old network edge."),
]);

/* ======================================================================= Lesson 7 */

const T7A = "7A · Asset Management";
const T7B = "7B · Redundancy Strategies";
const T7C = "7C · Physical Security";
const L7 = lesson(7, "Explain Resiliency and Site Security Concepts", "Asset management, redundancy strategies and physical security.", [
  match(
    T7B,
    "Match each backup site.",
    [
      ["Hot site", "Ready to run now"],
      ["Warm site", "Some equipment, needs data"],
      ["Cold site", "Space and power only"],
    ],
    "The hotter the site, the faster (and more costly) the recovery.",
  ),
  tf(T7B, "A honeypot is a decoy system that attracts attackers.", true, "Deception technologies trick attackers and reveal them."),
  pick(T7B, "Battery power for the first minutes of a blackout comes from a…", "UPS", ["Generator", "Load balancer", "Bollard"], "An Uninterruptible Power Supply (UPS) bridges the gap until a generator starts."),
  sort(T7C, "Barrier or sensor?", ["Barrier", "Sensor"], ["Bollard", "Fence"], ["Motion detector", "Pressure pad"], "Barriers stop people and vehicles; sensors detect them."),
  odd(T7A, "Odd one out: three protect data from being lost.", "Bollards", ["Backups", "Snapshots", "Replication"], "Bollards are physical barriers, not data protection."),
  order(T7A, "Getting rid of an old disk: put it in order.", ["Wipe the data", "Destroy the disk", "Get a certificate"], "Sanitization, destruction, then certification."),
  blank(T7B, "In an active/___ cluster, one server works while the other waits.", "passive", ["active", "warm", "cold"], "Active/active: both work. Active/passive: one waits to take over."),
  multi(T7B, "Which TWO add redundancy?", ["A second power supply", "A cluster of servers"], ["One single server", "Turning off backups"], "Redundancy removes single points of failure."),
  tf(T7C, "An access control vestibule (mantrap) lets one person through at a time.", true, "The second door opens only after the first one closes."),
  pick(T7A, "Keeping a list of all assets and who owns them is…", "Asset tracking", ["Penetration testing", "Load balancing", "Data masking"], "You can't protect what you don't know you have."),
]);

/* ======================================================================= Lesson 8 */

const T8A = "8A · Device and OS Vulnerabilities";
const T8B = "8B · Application and Cloud Vulnerabilities";
const T8C = "8C · Vulnerability Identification";
const T8D = "8D · Vulnerability Analysis and Remediation";
const L8 = lesson(8, "Explain Vulnerability Management", "Finding, analyzing and fixing vulnerabilities.", [
  pick(T8A, "A flaw attacked before any patch exists is a…", "Zero-day", ["False positive", "Legacy system", "Misconfiguration"], "Developers have “zero days” to fix it."),
  tf(T8A, "End-of-life (EOL) systems no longer get security updates.", true, "That makes EOL systems a big risk."),
  match(
    T8C,
    "Match each way of finding vulnerabilities.",
    [
      ["Vulnerability scan", "Automated check for known weaknesses"],
      ["Penetration test", "Authorized hackers try to break in"],
      ["Bug bounty", "Rewards outsiders who report bugs"],
    ],
    "Organizations use several methods together.",
  ),
  sort(T8B, "Web attack or memory attack?", ["Web attack", "Memory attack"], ["Cross-site scripting (XSS)", "SQL injection"], ["Buffer overflow", "Memory injection"], "Web attacks target web apps; memory attacks abuse how programs use memory."),
  odd(T8D, "Odd one out: three are ways to deal with a vulnerability.", "Deleting the scan report", ["Patching", "Segmentation", "A compensating control"], "Ignoring or hiding a finding isn't remediation."),
  order(T8D, "Handling a vulnerability: put it in order.", ["Scan", "Prioritize", "Patch", "Re-scan"], "Find it, rank it, fix it, check the fix."),
  blank(T8D, "A real vulnerability that the scanner MISSED is a false ___.", "negative", ["positive", "alarm", "flag"], "False positive = reported but not real. False negative = real but missed."),
  multi(T8C, "Which TWO share news about new threats?", ["Threat feeds", "Information Sharing and Analysis Centers (ISACs)"], ["Load balancers", "Generators"], "Threat intelligence helps you prepare early."),
  tf(T8D, "A higher CVSS score means a more serious vulnerability.", true, "The Common Vulnerability Scoring System (CVSS) rates severity from 0 to 10."),
  pick(T8C, "Testers get NO information about the target. This is…", "Unknown environment testing", ["Known environment testing", "Partially known testing", "A bug bounty"], "Formerly called “black box” testing."),
]);

/* ======================================================================= Lesson 9 */

const T9A = "9A · Network Security Baselines";
const T9B = "9B · Network Security Capability Enhancement";
const L9 = lesson(9, "Evaluate Network Security Capabilities", "Network security baselines and security capability enhancement.", [
  order(T9A, "Wi-Fi security: from the OLDEST to the NEWEST.", ["WEP", "WPA", "WPA2", "WPA3"], "WEP is broken; use WPA3 (or at least WPA2)."),
  tf(T9A, "Network access control (NAC) checks devices before they join the network.", true, "NAC authenticates users and devices first."),
  pick(T9B, "A list of rules on a router that allows or blocks traffic is an…", "Access control list (ACL)", ["Heat map", "Baseline", "Honeypot"], "ACLs and firewall rules filter traffic."),
  match(
    T9B,
    "Match each detection method.",
    [
      ["Signature-based", "Matches known attacks"],
      ["Behavior-based", "Spots unusual activity"],
      ["Web filtering", "Blocks bad websites"],
    ],
    "Different tools catch different things.",
  ),
  sort(T9A, "Personal or Enterprise Wi-Fi?", ["Personal", "Enterprise"], ["One shared password", "Home or small office"], ["RADIUS server", "Each user signs in"], "Enterprise Wi-Fi uses 802.1X with a RADIUS server."),
  odd(T9A, "Odd one out: three are Wi-Fi security standards.", "SSH", ["WEP", "WPA2", "WPA3"], "Secure Shell (SSH) is for remote administration, not Wi-Fi."),
  blank(T9A, "A standard set of secure settings is a security ___.", "baseline", ["heat map", "honeypot", "playbook"], "Benchmarks like CIS help build secure baselines."),
  multi(T9A, "Which TWO harden a router?", ["Change default passwords", "Use SSH, not Telnet"], ["Turn on Telnet", "Leave unused services on"], "Change defaults, turn off what you don't need, manage securely."),
  tf(T9B, "An intrusion prevention system (IPS) can block attacks.", true, "An IDS only alerts; an IPS can stop the traffic."),
  pick(T9B, "Which detection method can catch brand-NEW attacks?", "Behavior-based", ["Signature-based", "Port security", "An ACL"], "Signatures know only old attacks; behavior spots anything unusual."),
]);

/* ======================================================================= Lesson 10 */

const T10A = "10A · Endpoint Security";
const T10B = "10B · Mobile Device Hardening";
const L10 = lesson(10, "Assess Endpoint Security Capabilities", "Endpoint security and mobile device hardening.", [
  match(
    T10B,
    "Match each mobile deployment model.",
    [
      ["BYOD", "Staff use their own phone"],
      ["COBO", "Company phone, work only"],
      ["COPE", "Company phone, personal use OK"],
    ],
    "Bring your own device; corporate owned, business only; corporate owned, personally enabled.",
  ),
  tf(T10A, "Full disk encryption protects the data on a stolen laptop.", true, "Without the key, the thief can't read the disk."),
  pick(T10A, "Which tool watches endpoints and can isolate an infected laptop?", "EDR", ["VLAN", "Geofencing", "Load balancer"], "Endpoint Detection and Response (EDR) monitors and responds."),
  sort(T10A, "Does it protect or weaken the endpoint?", ["Protects", "Weakens"], ["Disk encryption", "Regular patching"], ["Default passwords", "Unused open ports"], "Hardening removes weaknesses and adds protections."),
  odd(T10A, "Odd one out: three are endpoint security tools.", "VLAN", ["EDR", "Antivirus", "Host firewall"], "A VLAN is a network segment, not a tool on the endpoint."),
  order(T10A, "Patching: put it in order.", ["Find patches", "Test them", "Deploy them", "Check they installed"], "Testing first avoids breaking every machine."),
  blank(T10B, "___ triggers rules when a phone enters or leaves an area.", "Geofencing", ["Tethering", "Sideloading", "Jailbreaking"], "Geofencing uses the device's location."),
  multi(T10B, "Which TWO are RISKY mobile habits?", ["Joining a fake (evil twin) Wi-Fi", "Bluetooth always discoverable"], ["Using the company VPN", "Encrypting the phone"], "Rogue networks and open Bluetooth expose the device."),
  tf(T10A, "Hardening means turning off what a device doesn't need.", true, "Fewer services and ports = a smaller attack surface."),
  pick(T10B, "Mobile device management (MDM) lets a company…", "Control and secure staff phones", ["Speed up the Internet", "Replace antivirus", "Back up servers"], "MDM pushes policies, apps and can wipe lost devices."),
]);

/* ======================================================================= Lesson 11 */

const T11A = "11A · Application Protocol Security";
const T11B = "11B · Web Application Security";
const L11 = lesson(11, "Enhance Application Security Capabilities", "Secure protocols and web application security.", [
  match(
    T11A,
    "Match each email protection.",
    [
      ["SPF", "Lists servers allowed to send"],
      ["DKIM", "Signs the email"],
      ["DMARC", "Policy using SPF and DKIM"],
    ],
    "Together they stop spoofed email.",
  ),
  tf(T11A, "SMTP encrypts email by default.", false, "SMTP is cleartext by default; use SMTPS."),
  sort(T11A, "Secure or not secure?", ["Secure", "Not secure"], ["SFTP", "HTTPS"], ["FTP", "Telnet"], "Secure versions add encryption."),
  pick(T11B, "Running an app in an isolated area is called…", "Sandboxing", ["Hashing", "Tethering", "Load balancing"], "A sandbox keeps the app away from the OS and network."),
  odd(T11B, "Odd one out: three are secure coding practices.", "Showing full error details", ["Input validation", "Safe error handling", "Code signing"], "Detailed errors help attackers."),
  blank(T11B, "Checking user data before using it is input ___.", "validation", ["encryption", "logging", "caching"], "Input validation stops injection attacks."),
  order(T11A, "TLS versions: from the OLDEST to the NEWEST.", ["TLS 1.0", "TLS 1.1", "TLS 1.2", "TLS 1.3"], "Use TLS 1.2 or newer."),
  multi(T11B, "Which TWO stop injection attacks?", ["Validating input", "Checking on the server"], ["Showing error details", "Trusting the browser"], "Validate everything on the server."),
  tf(T11A, "DNS filtering can block access to malicious websites.", true, "Requests for bad domains are blocked."),
  pick(T11A, "Which protocol protects HTTPS traffic?", "TLS", ["SNMP", "FTP", "SMTP"], "HTTPS is HTTP over Transport Layer Security (TLS)."),
]);

/* ======================================================================= Lesson 12 */

const T12A = "12A · Incident Response";
const T12B = "12B · Digital Forensics";
const T12C = "12C · Data Sources";
const T12D = "12D · Alerting and Monitoring";
const L12 = lesson(12, "Explain Alerting and Monitoring Concepts", "Incident response, digital forensics, data sources and alerting.", [
  order(T12A, "The first four incident response steps, in order.", ["Preparation", "Detection", "Analysis", "Containment"], "Then eradication, recovery and lessons learned."),
  tf(T12A, "A tabletop exercise is run on live systems.", false, "The team talks a scenario through — no live systems."),
  pick(T12B, "Data must be kept because of a lawsuit. This is a…", "Legal hold", ["Chain of custody", "Root cause analysis", "Playbook"], "A legal hold stops evidence from being deleted."),
  match(
    T12B,
    "Match each forensics term.",
    [
      ["Chain of custody", "Records who handled the evidence"],
      ["Write blocker", "Stops changes to the evidence"],
      ["Hash", "Proves the copy is the same"],
    ],
    "Evidence must be preserved and its handling documented.",
  ),
  sort(T12B, "Collect first or collect later?", ["Collect first", "Collect later"], ["CPU cache", "RAM"], ["Hard disk", "Backups"], "The most volatile evidence disappears first."),
  blank(T12D, "A ___ collects and links logs from many systems.", "SIEM", ["firewall", "proxy", "VPN"], "Security Information and Event Management (SIEM) correlates events and raises alerts."),
  odd(T12C, "Odd one out: three are data sources for an investigation.", "Legal hold", ["Log files", "Packet captures", "Dashboards"], "A legal hold is a legal process, not a data source."),
  multi(T12A, "Which TWO happen in PREPARATION?", ["Making a communication plan", "Building the response team"], ["Isolating the host", "Removing the malware"], "Isolating is containment; removing is eradication."),
  tf(T12D, "Alert tuning reduces false positives.", true, "Fewer false alarms means real alerts get noticed."),
  pick(T12C, "Which data source produced this line?", "An authentication log", ["A firewall log", "A packet capture", "A dashboard"], "“Failed password” is a sign-in event on the host.", "sshd: Failed password for root from 203.0.113.9"),
]);

/* ======================================================================= Lesson 13 */

const T13A = "13A · Malware Attack Indicators";
const T13B = "13B · Physical and Network Attack Indicators";
const T13C = "13C · Application Attack Indicators";
const L13 = lesson(13, "Analyze Indicators of Malicious Activity", "Malware, physical and network, and application attack indicators.", [
  match(
    T13A,
    "Match each type of malware.",
    [
      ["Worm", "Spreads by itself"],
      ["Trojan", "Hides inside a normal-looking program"],
      ["Ransomware", "Locks files for payment"],
    ],
    "Classify malware by how it spreads and what it does.",
  ),
  tf(T13A, "A rootkit hides itself deep inside the system.", true, "Rootkits gain the highest privileges and hide their tracks."),
  pick(T13B, "A fake access point pretending to be the real Wi-Fi is an…", "Evil twin", ["Botnet", "Rootkit", "Keylogger"], "Evil twins trick users into connecting through the attacker."),
  sort(T13B, "Network attack or application attack?", ["Network", "Application"], ["DDoS", "ARP poisoning"], ["SQL injection", "Cross-site scripting"], "Network attacks hit the network; application attacks hit the code."),
  odd(T13A, "Odd one out: three are malware.", "Phishing", ["Rootkit", "Keylogger", "Ransomware"], "Phishing is social engineering; the others are malicious software."),
  blank(T13A, "Evidence that a system was attacked is an indicator of ___.", "compromise", ["concern", "control", "capacity"], "Indicators of compromise (IoCs) are clues left by an attack."),
  order(T13B, "A botnet DDoS attack: put it in order.", ["Infect hosts with bots", "Send the command", "Bots flood the target", "Service goes down"], "A command and control (C2) server directs the bots."),
  multi(T13A, "Which TWO are signs of malware?", ["Very high CPU use", "Files suddenly encrypted"], ["Faster start-up", "Fewer pop-ups"], "Strange resource use and changed files are warning signs."),
  tf(T13B, "An on-path attacker sits between two systems.", true, "Also called “man in the middle”."),
  pick(T13C, "Which attack is in this web request?", "Directory traversal", ["SQL injection", "Cross-site scripting", "DDoS"], "“../” tries to climb out of the web folder.", "GET /download?file=../../../etc/passwd"),
]);

/* ======================================================================= Lesson 14 */

const T14A = "14A · Policies, Standards and Procedures";
const T14B = "14B · Change Management";
const T14C = "14C · Automation and Orchestration";
const L14 = lesson(14, "Summarize Security Governance Concepts", "Policies and procedures, change management, automation.", [
  match(
    T14A,
    "Match each document.",
    [
      ["Policy", "Rules everyone must follow"],
      ["Guideline", "Flexible advice"],
      ["Procedure", "Step-by-step instructions"],
    ],
    "Policies set rules, guidelines advise, procedures give the steps.",
  ),
  tf(T14B, "A backout plan restores the system if a change fails.", true, "Always have a way back."),
  order(T14B, "A change: put it in order.", ["Request", "Check the impact", "Get approval", "Make the change"], "Request → assess → approve → implement."),
  pick(T14A, "A set of steps for responding to a security event is a…", "Playbook", ["Policy", "Standard", "Guideline"], "Playbooks are procedures for the security team."),
  sort(T14C, "Benefit or risk of automation?", ["Benefit", "Risk"], ["Fewer human errors", "Faster responses"], ["Single point of failure", "More complexity"], "Automation helps, but adds complexity."),
  odd(T14A, "Odd one out: three are governance documents.", "Firewall", ["Policy", "Standard", "Procedure"], "A firewall is a technical control, not a document."),
  blank(T14B, "Changes are made during a planned maintenance ___.", "window", ["lockout", "audit", "review"], "A maintenance window limits the impact on users."),
  multi(T14A, "Which TWO are privacy LAWS?", ["GDPR", "CCPA"], ["ISO 27001", "NIST CSF"], "ISO 27001 and the NIST Cybersecurity Framework are standards, not laws."),
  tf(T14C, "Automation helps enforce security policies the same way every time.", true, "Scripts don't forget steps."),
  pick(T14B, "The group that reviews and approves changes is the…", "Change advisory board (CAB)", ["Help desk", "Red team", "Incident response team"], "The CAB approves or rejects changes."),
]);

/* ======================================================================= Lesson 15 */

const T15A = "15A · Risk Management";
const T15B = "15B · Vendor Management";
const T15C = "15C · Audits and Assessments";
const L15 = lesson(15, "Explain Risk Management Processes", "Risk management, vendor management, audits and assessments.", [
  match(
    T15A,
    "Match each risk strategy.",
    [
      ["Transfer", "Buy cyber insurance"],
      ["Avoid", "Stop the risky activity"],
      ["Mitigate", "Add controls to reduce it"],
    ],
    "The fourth strategy is accept: live with the risk.",
  ),
  tf(T15A, "Residual risk is the risk left AFTER controls.", true, "Inherent risk is before any controls."),
  sort(T15A, "Quantitative or qualitative?", ["Quantitative", "Qualitative"], ["Expected loss in money", "Number of incidents a year"], ["High / Medium / Low", "Heat map colors"], "Quantitative uses numbers; qualitative uses ratings."),
  pick(T15A, "A business impact analysis (BIA) finds…", "The most critical systems and functions", ["New employees", "The fastest routers", "Phishing emails"], "The BIA shows what hurts most if it stops."),
  odd(T15B, "Odd one out: three are agreements with vendors.", "CVSS", ["NDA", "SLA", "MOU"], "CVSS scores vulnerabilities. NDA, SLA and MOU are agreements."),
  blank(T15B, "A non-___ agreement keeps shared information secret.", "disclosure", ["service", "partnership", "competition"], "NDA = non-disclosure agreement."),
  order(T15C, "A penetration test: put it in order.", ["Reconnaissance", "Scanning", "Exploitation", "Reporting"], "Gather info, find weaknesses, exploit them, report."),
  multi(T15C, "A PURPLE team is made of which TWO?", ["Red team (attack)", "Blue team (defend)"], ["Legal team", "Sales team"], "Purple = red and blue working together."),
  tf(T15B, "Vendors should be checked for security before you work with them.", true, "Vendor assessment reduces supply chain risk."),
  pick(T15C, "An audit done by an outside company is an…", "External audit", ["Internal audit", "Self-assessment", "Tabletop exercise"], "External auditors are independent from the organization."),
]);

/* ======================================================================= Lesson 16 */

const T16A = "16A · Data Classification and Compliance";
const T16B = "16B · Personnel Policies";
const L16 = lesson(16, "Summarize Data Protection and Compliance Concepts", "Data classification and compliance, personnel policies.", [
  match(
    T16A,
    "Match each protection method.",
    [
      ["Masking", "Shows only part: ****1234"],
      ["Tokenization", "Swaps data for a token"],
      ["Encryption", "Scrambles data with a key"],
    ],
    "Different methods protect data in different ways.",
  ),
  tf(T16A, "Under GDPR, people can ask for their data to be deleted.", true, "The right to be forgotten."),
  sort(T16A, "Personal data (PII) or not?", ["PII", "Not PII"], ["Passport number", "Home address"], ["Public price list", "Press release"], "Personally identifiable information (PII) identifies a person."),
  pick(T16A, "Data must stay under the laws of the country it's in. This is…", "Data sovereignty", ["Data masking", "Tokenization", "Data retention"], "Sovereignty limits where data can be stored."),
  odd(T16B, "Odd one out: three are security training methods.", "Data masking", ["Phishing campaigns", "Computer-based training", "Gamification"], "Data masking protects data; the others train people."),
  blank(T16A, "Data loss ___ stops sensitive data from leaving.", "prevention", ["protection", "policy", "planning"], "Data loss prevention (DLP) finds sensitive data and blocks leaks."),
  order(T16A, "From the LEAST to the MOST sensitive.", ["Public", "Internal", "Confidential", "Restricted"], "More sensitive data needs stronger protection."),
  multi(T16A, "Which TWO can a data breach cause?", ["Fines", "Damage to reputation"], ["Lower costs", "More customer trust"], "Breaches bring fines, lost trust and legal trouble."),
  tf(T16B, "An acceptable use policy (AUP) says how staff may use company IT.", true, "It sets the rules for using systems and networks."),
  pick(T16B, "Why train staff in security awareness?", "Untrained users fall for attacks", ["To replace firewalls", "To speed up computers", "To avoid audits"], "People are a big target — training makes them a defense."),
]);

export const LIVE_SETS: LiveSet[] = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L12, L13, L14, L15, L16];
export const getLiveSet = (id: string) => LIVE_SETS.find((s) => s.id === id);
