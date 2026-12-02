import type { BlankQ, ChoiceQ, LiveQuestion, LiveSet, MatchQ, MultiQ, OrderQ, SliderQ, SortQ } from "./types";

/**
 * Question sets for Live Arena — one per Security+ lesson, 10 questions each.
 * Imported by the HOST screens only: players are sent each question (without its answer)
 * through the game document while it is open.
 *
 * Rules for every set (asked for by the user):
 *  - Ask about the lesson's MAIN headings and core concepts — no deep details.
 *  - NO typed questions. Every set uses all 8 kinds, in a different order per lesson:
 *    2 true/false · 2 pick one · 1 fill the gap · 1 select N · 1 order · 1 match up · 1 sort it · 1 slider.
 *    The last question is worth double points (added by `lesson()`).
 *  - Times stay between 10 and 20 s: true/false 10 · pick one, fill the gap, slider 15 ·
 *    select, order, match, sort and anything with an exhibit 20.
 *  - Keep texts short. Write the RIGHT answer first: options are shuffled in a fixed way
 *    (the same on every load, so a host who reloads mid-game still marks correctly).
 *  - Abbreviations "Full Name (ABBR)" at first use; fictional names, `.example` domains and
 *    documentation IP addresses only.
 */

type Extra = { exhibit?: string };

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
const ex = (x: Extra) => (x.exhibit ? { exhibit: x.exhibit } : {});

/** pick one: the right answer first, then the wrong ones */
function pick(topic: string, text: string, right: string, wrong: string[], explain: string, x: Extra = {}): ChoiceQ {
  const options = mix([right, ...wrong], text);
  return { topic, text, options, correct: options.indexOf(right), time: x.exhibit ? 20 : 15, explain, ...ex(x) };
}

/** true / false */
function tf(topic: string, text: string, answer: boolean, explain: string): ChoiceQ {
  return { topic, text, options: ["True", "False"], correct: answer ? 0 : 1, time: 10, explain };
}

/** fill the gap: the text has "___"; the right word first */
function blank(topic: string, text: string, right: string, wrong: string[], explain: string): BlankQ {
  const options = mix([right, ...wrong], text);
  return { kind: "blank", topic, text, options, correct: options.indexOf(right), time: 15, explain };
}

/** select N: the right answers, then the wrong ones */
function multi(topic: string, text: string, right: string[], wrong: string[], explain: string): MultiQ {
  const options = mix([...right, ...wrong], text);
  return { kind: "multi", topic, text, options, correct: right.map((r) => options.indexOf(r)).sort((a, b) => a - b), time: 20, explain };
}

/** put in order: the steps in the RIGHT order (players get them shuffled) */
function order(topic: string, text: string, steps: string[], explain: string): OrderQ {
  return { kind: "order", topic, text, options: steps, time: 20, explain };
}

/** match up: [term, meaning] pairs (players get the meanings shuffled) */
function match(topic: string, text: string, pairs: [string, string][], explain: string): MatchQ {
  return { kind: "match", topic, text, pairs, time: 20, explain };
}

/** sort it: two groups and the items of each */
function sort(topic: string, text: string, groups: [string, string], first: string[], second: string[], explain: string): SortQ {
  const items = [...first.map((t) => ({ text: t, group: 0 as const })), ...second.map((t) => ({ text: t, group: 1 as const }))];
  return { kind: "sort", topic, text, groups, items, time: 20, explain };
}

/** guess the number */
function slider(topic: string, text: string, s: { min: number; max: number; step?: number; unit?: string; correct: number }, explain: string): SliderQ {
  return { kind: "slider", topic, text, ...s, time: 15, explain };
}

/** a set: the last question is the double-points finale */
function lesson(n: number, name: string, blurb: string, questions: LiveQuestion[]): LiveSet {
  const qs = questions.map((q, i) => (i === questions.length - 1 ? { ...q, double: true } : q));
  return { id: `l${String(n).padStart(2, "0")}-showdown`, title: `Lesson ${n} Showdown`, lesson: `Lesson ${n} · ${name}`, blurb, questions: qs };
}

/* ======================================================================= Lesson 1 */

const L1 = lesson(1, "Summarize Fundamental Security Concepts", "The CIA triad, AAA, gap analysis, control categories and types, security roles.", [
  tf("1A · Information security", "Confidentiality, Integrity and Availability make up the CIA triad.", true, "The CIA triad is the base of information security."),
  match(
    "1A · CIA triad",
    "Match each part of the CIA triad.",
    [
      ["Confidentiality", "Only authorized people can read it"],
      ["Integrity", "Not changed without permission"],
      ["Availability", "There when authorized users need it"],
    ],
    "Confidentiality = secrecy, integrity = no unauthorized changes, availability = access when needed.",
  ),
  pick(
    "1A · Gap analysis",
    "Comparing your security with a framework to find what is missing is a…",
    "Gap analysis",
    ["Penetration test", "Risk register", "Tabletop exercise"],
    "A gap analysis shows the gap between where you are and where the framework says you should be.",
  ),
  order("1A · Access control", "Put the steps of access control in order.", ["Identification", "Authentication", "Authorization", "Accounting"], "Say who you are → prove it → get permissions → actions are logged."),
  sort("1B · Control categories", "Sort the controls into their category.", ["Technical", "Physical"], ["Firewall", "Antivirus"], ["Door lock", "Fence"], "Technical controls run in systems and software; physical controls guard the premises."),
  blank("1B · Control types", "A ___ control stops an attack BEFORE it happens.", "preventive", ["detective", "corrective", "compensating"], "Preventive = before, detective = during, corrective = after."),
  tf("1B · Control types", "A deterrent control discourages attackers from even trying.", true, "Deterrents work on the attacker's mind, like warning signs or visible cameras."),
  slider("1B · Control categories", "How many security control CATEGORIES are there?", { min: 1, max: 8, correct: 4 }, "Four: managerial, operational, technical and physical."),
  multi(
    "1B · Security business units",
    "Which TWO are security teams in an organization?",
    ["Security Operations Center (SOC)", "Cyber incident response team (CIRT)"],
    ["Payroll", "Marketing"],
    "The SOC monitors and protects; the CIRT handles incidents. DevSecOps is another one.",
  ),
  pick(
    "1B · Control types",
    "A control used INSTEAD of the main one, when the main one isn't possible, is…",
    "Compensating",
    ["Directive", "Deterrent", "Detective"],
    "A compensating control substitutes for the principal control.",
  ),
]);

/* ======================================================================= Lesson 2 */

const L2 = lesson(2, "Compare Threat Types", "Threat actors and motivations, attack surfaces and vectors, social engineering.", [
  match(
    "2A · Vulnerability, threat and risk",
    "Match each word to its meaning.",
    [
      ["Vulnerability", "A weakness"],
      ["Threat", "Something that could use the weakness"],
      ["Risk", "Likelihood × impact"],
    ],
    "A threat exploits a vulnerability; risk measures how likely and how bad that would be.",
  ),
  tf("2A · Threat actors", "A script kiddie is a highly skilled attacker.", false, "Script kiddies are unskilled attackers using other people's tools."),
  sort("2A · Threat actors", "Internal or external threat actor?", ["Internal", "External"], ["Employee", "Contractor"], ["Hacktivist", "Nation-state"], "Internal actors have (or had) authorized access."),
  pick(
    "2A · Nation-state actors",
    "Long-term, state-backed spying that stays hidden is an…",
    "Advanced persistent threat (APT)",
    ["Script kiddie", "Hacktivist", "Unintentional insider"],
    "Nation-state actors run APTs for espionage and strategic advantage.",
  ),
  blank("2C · Phishing", "Phishing over a voice call is called ___.", "vishing", ["smishing", "pharming", "whaling"], "Vishing = voice; smishing = SMS text messages."),
  multi("2B · Message-based vectors", "Which TWO are message-based threat vectors?", ["Email", "SMS text messages"], ["A USB stick", "An open port"], "Message-based vectors: email, SMS, instant messaging, social media and voice calls."),
  slider("2B · Attack surface", "Physical, network, application and human: how many attack surfaces is that?", { min: 1, max: 6, correct: 4 }, "Four surfaces an attacker can target."),
  order(
    "2C · Phishing",
    "Put the phishing attack in order.",
    ["Fake email is sent", "User clicks the link", "Fake page steals the password", "Attacker signs in"],
    "Phishing tricks the target into using a malicious resource.",
  ),
  tf("2C · Typosquatting", "Typosquatting uses look-alike domain names.", true, "For example a 1 instead of an l, to make phishing more convincing."),
  pick("2A · Motivations", "Hacktivists are mainly driven by…", "Political or social causes", ["Money", "Boredom", "Government orders"], "Hacktivists attack to promote a cause."),
]);

/* ======================================================================= Lesson 3 */

const L3 = lesson(3, "Explain Cryptographic Solutions", "Encryption, hashing, digital signatures, PKI and certificates, protecting data.", [
  sort(
    "3A · Encryption",
    "Symmetric or asymmetric encryption?",
    ["Symmetric", "Asymmetric"],
    ["One shared secret key", "Fast for lots of data"],
    ["Public and private key pair", "Used for digital signatures"],
    "Symmetric uses one secret key; asymmetric uses a key pair.",
  ),
  tf("3A · Hashing", "Hashing is one-way: you can't get the original back.", true, "A hash can't be reversed — great for storing passwords."),
  pick("3B · Certificate authorities", "Who issues digital certificates?", "A certificate authority (CA)", ["A web browser", "Key escrow", "A firewall"], "The CA verifies the subject and signs its certificate."),
  match(
    "3C · Data states",
    "Match each data state.",
    [
      ["Data at rest", "Stored on a disk"],
      ["Data in transit", "Moving over the network"],
      ["Data in use", "Being processed in memory"],
    ],
    "Each state needs its own protection.",
  ),
  blank("3A · Digital signatures", "To sign a message, you use your ___ key.", "private", ["public", "shared", "session"], "Sign with your private key; others check it with your public key."),
  order("3B · Root of trust", "Chain of trust: from the top down.", ["Root CA", "Intermediate CA", "Server certificate"], "The root CA signs intermediate CAs, which issue the server certificates."),
  slider("3A · Key length", "Advanced Encryption Standard (AES): the longest key is how many bits?", { min: 64, max: 512, step: 64, unit: "bits", correct: 256 }, "AES uses 128, 192 or 256-bit keys."),
  multi("3C · Obfuscation", "Which TWO HIDE data instead of encrypting it?", ["Steganography", "Data masking"], ["AES", "RSA"], "Steganography hides data inside other files; masking hides part of a value."),
  tf("3B · Revocation", "A revoked certificate should still be trusted.", false, "Revoked means cancelled — it must not be trusted."),
  pick(
    "3B · Cryptoprocessors",
    "Which chip on the motherboard stores keys safely?",
    "Trusted Platform Module (TPM)",
    ["Certificate Revocation List (CRL)", "Key escrow", "Blockchain"],
    "A TPM is a cryptoprocessor on the motherboard; a Hardware Security Module (HSM) is a separate device.",
  ),
]);

/* ======================================================================= Lesson 4 */

const L4 = lesson(4, "Implement Identity and Access Management", "Authentication and MFA, access control models, accounts, SSO and federation.", [
  match(
    "4A · Multifactor authentication",
    "Match each factor to an example.",
    [
      ["Something you know", "Password"],
      ["Something you have", "Smart card"],
      ["Something you are", "Fingerprint"],
    ],
    "MFA needs factors from different groups.",
  ),
  tf("4A · Multifactor authentication", "A password plus a PIN is multifactor authentication (MFA).", false, "Both are something you KNOW — that's one factor type."),
  pick("4B · Least privilege", "Giving users ONLY the permissions they need is…", "Least privilege", ["Authorization creep", "Single sign-on", "Federation"], "Least privilege limits the damage if an account is misused."),
  sort("4A · Authentication tokens", "Hard token or soft token?", ["Hard token", "Soft token"], ["Smart card", "USB security key"], ["Authenticator app", "SMS code"], "Hard tokens are physical devices; soft tokens are codes sent or generated in software."),
  blank("4C · Single sign-on", "Signing in once to reach many apps is ___.", "single sign-on (SSO)", ["multifactor (MFA)", "least privilege", "federation"], "With SSO, one sign-in (for example Kerberos) gives access to many services."),
  order("4B · Provisioning", "An account's life: put it in order.", ["Check identity", "Create the account", "Give permissions", "Remove when they leave"], "Provisioning at the start, deprovisioning at the end."),
  slider("4B · Account restrictions", "Two logins 4,500 km apart. A plane flies 900 km/h. How many HOURS does that trip take?", { min: 1, max: 10, unit: "hours", correct: 5 }, "If the logins were minutes apart, it's impossible travel — a risky login."),
  multi(
    "4B · Access control models",
    "Which TWO are access control models?",
    ["Role-Based Access Control (RBAC)", "Mandatory Access Control (MAC)"],
    ["Security Assertion Markup Language (SAML)", "Lightweight Directory Access Protocol (LDAP)"],
    "DAC, MAC, RBAC, ABAC and rule-based are access control models.",
  ),
  tf("4B · Privileged access management", "Privileged access management (PAM) protects admin accounts.", true, "PAM controls and monitors accounts with powerful access."),
  pick(
    "4C · Federation",
    "Which standard shares identities between organizations using XML?",
    "SAML",
    ["OAuth", "LDAP", "Kerberos"],
    "Security Assertion Markup Language (SAML) sends signed XML assertions.",
  ),
]);

/* ======================================================================= Lesson 5 */

const L5 = lesson(5, "Secure Enterprise Network Architecture", "Network zones, port security, firewalls, proxies, IDS/IPS and VPNs.", [
  sort(
    "5B · Device attributes",
    "Inline (can block) or passive (only watches)?",
    ["Inline", "Passive"],
    ["Intrusion Prevention System (IPS)", "Firewall"],
    ["Intrusion Detection System (IDS)", "Network TAP"],
    "Inline devices sit in the traffic path and can block it.",
  ),
  tf("5A · Physical isolation", "An air-gapped computer is not connected to any network.", true, "Air gapped = completely isolated."),
  match(
    "5B · Network appliances",
    "Match each device to its job.",
    [
      ["Forward proxy", "Works for internal users"],
      ["Reverse proxy", "Works for internal servers"],
      ["Load balancer", "Spreads requests across servers"],
    ],
    "Proxies make connections on someone's behalf; load balancers share the work.",
  ),
  pick("5A · Switching", "Splitting one switch into separate logical networks uses…", "Virtual LANs (VLANs)", ["Air gaps", "Load balancers", "Jump servers"], "VLANs segment the network into security zones."),
  order("5A · Port security", "802.1X: put the steps in order.", ["Device sends credentials", "Switch passes them on", "RADIUS server checks them", "Port opens"], "The port stays closed until the server approves."),
  blank("5B · Web application firewall", "A ___ firewall protects web apps by inspecting HTTP traffic.", "web application", ["packet-filtering", "stateless", "personal"], "A web application firewall (WAF) looks inside HTTP requests."),
  slider("5B · OSI model", "A web application firewall works at which OSI layer?", { min: 1, max: 7, correct: 7 }, "Layer 7, the application layer."),
  multi("5C · Remote access", "Which TWO are secure remote access methods?", ["Secure Shell (SSH)", "IPsec VPN"], ["Telnet", "FTP"], "SSH and VPNs encrypt the connection; Telnet and FTP are cleartext."),
  tf("5B · Fail-closed", "A fail-closed device blocks all traffic when it fails.", true, "Fail-closed favours security; fail-open favours availability."),
  pick("5C · Jump servers", "Admins reach internal servers only through a hardened…", "Jump server", ["Load balancer", "Proxy server", "Honeypot"], "One secured host accepts the SSH/RDP connections."),
]);

/* ======================================================================= Lesson 6 */

const L6 = lesson(6, "Secure Cloud Network Architecture", "Cloud and service models, shared responsibility, SDN, ICS/IoT and zero trust.", [
  match(
    "6A · Service models",
    "Match each cloud service model.",
    [
      ["IaaS", "You get virtual servers"],
      ["PaaS", "You get a platform to build apps"],
      ["SaaS", "You just use the app"],
    ],
    "Infrastructure, Platform and Software as a Service.",
  ),
  tf("6B · Zero trust", "Zero trust means: never trust, always verify.", true, "Nothing is trusted just for being inside the network."),
  pick("6A · Deployment models", "A public cloud is shared by many customers. It is…", "Multi-tenant", ["Single-tenant", "Air-gapped", "On-premises"], "Many customers (tenants) share the provider's infrastructure."),
  sort(
    "6A · Responsibility matrix",
    "Who is responsible: the cloud provider or the customer?",
    ["Provider", "Customer"],
    ["Data center security", "Physical servers"],
    ["User accounts", "The company's data"],
    "The responsibility matrix splits security between provider and customer.",
  ),
  slider("6A · SDN", "Software-defined networking (SDN) has how many planes?", { min: 1, max: 6, correct: 3 }, "Control, data and management planes."),
  blank("6A · Automation", "Building servers from code files is called infrastructure as ___.", "code", ["a service", "a platform", "software"], "Infrastructure as Code (IaC) makes deployments fast and repeatable."),
  order("6A · Replication", "Replication: from the SMALLEST area to the LARGEST.", ["Local", "Regional", "Geo-redundant"], "The wider the copies, the bigger the disaster they survive."),
  multi("6B · Industrial control systems", "Which TWO belong to industrial control systems?", ["PLC", "SCADA"], ["CDN", "VPC"], "Programmable Logic Controllers (PLCs) run the machines; SCADA supervises them."),
  tf("6A · Containers", "Each container needs its own full operating system.", false, "Containers share the host's OS kernel — that's why they're light."),
  pick(
    "6A · Cloud security",
    "Networking AND security delivered from the cloud as one service is…",
    "Secure Access Service Edge (SASE)",
    ["Intrusion Prevention System (IPS)", "Web Application Firewall (WAF)", "Virtual Private Cloud (VPC)"],
    "SASE combines SD-WAN networking and cloud security services.",
  ),
]);

/* ======================================================================= Lesson 7 */

const L7 = lesson(7, "Explain Resiliency and Site Security Concepts", "Asset management, backups, high availability, redundancy and physical security.", [
  match(
    "7B · Site resiliency",
    "Match each backup site.",
    [
      ["Hot site", "Ready to run now"],
      ["Warm site", "Some equipment, needs data"],
      ["Cold site", "Space and power only"],
    ],
    "The hotter the site, the faster (and more costly) the recovery.",
  ),
  tf("7B · Deception", "A honeypot is a decoy system that attracts attackers.", true, "Honeypots, honeynets, honeyfiles and honeytokens are deception technologies."),
  pick(
    "7B · Power redundancy",
    "Battery power for the first minutes of a blackout comes from a…",
    "Uninterruptible Power Supply (UPS)",
    ["Generator", "Power distribution unit (PDU)", "Bollard"],
    "The UPS bridges the gap; a generator takes over for longer outages.",
  ),
  sort("7C · Physical security", "Barrier or sensor?", ["Barrier", "Sensor"], ["Bollard", "Fence"], ["Infrared", "Pressure"], "Barriers stop people and vehicles; sensors detect them."),
  slider("7A · Backups", "The 3-2-1 backup rule: how many copies of the data?", { min: 1, max: 6, unit: "copies", correct: 3 }, "3 copies, 2 types of media, 1 offsite."),
  order("7A · Data destruction", "Getting rid of an old disk: put it in order.", ["Sanitize", "Destroy", "Certify"], "Wipe it, destroy it, then get proof it was done."),
  blank("7B · Clustering", "In an active/___ cluster, one node works while the other waits.", "passive", ["active", "warm", "cold"], "Active/active: both work. Active/passive: one is on standby."),
  multi("7B · Deception", "Which TWO are deception technologies?", ["Honeyfile", "Honeynet"], ["UPS", "Generator"], "They trick attackers and reveal them."),
  tf("7C · Access control vestibule", "An access control vestibule (mantrap) lets one person through at a time.", true, "Two doors: the second opens only after the first closes."),
  pick(
    "7A · Asset tracking",
    "A database of IT assets and their settings is a…",
    "Configuration Management Database (CMDB)",
    ["Mobile Device Management (MDM)", "Honeypot", "Data historian"],
    "The CMDB tracks assets and configurations.",
  ),
]);

/* ======================================================================= Lesson 8 */

const L8 = lesson(8, "Explain Vulnerability Management", "Vulnerability types, scanning, threat feeds, CVSS and remediation.", [
  pick("8A · Zero-day", "A flaw attacked before any patch exists is a…", "Zero-day", ["False positive", "Legacy system", "Misconfiguration"], "Developers have “zero days” to fix it."),
  tf("8A · End-of-life systems", "End-of-life (EOL) systems no longer get security updates.", true, "That's why EOL systems are a big vulnerability."),
  match(
    "8A · Mobile devices",
    "Match each word.",
    [
      ["Rooting", "Full control of an Android"],
      ["Jailbreaking", "Full control of an iPhone"],
      ["Sideloading", "Apps from outside the store"],
    ],
    "All three bypass the vendor's protections.",
  ),
  sort(
    "8B · Application vulnerabilities",
    "Web attack or memory attack?",
    ["Web attack", "Memory attack"],
    ["Cross-site scripting (XSS)", "SQL injection"],
    ["Buffer overflow", "Memory injection"],
    "Web attacks target web apps; memory attacks abuse how programs use memory.",
  ),
  slider("8D · CVSS", "Common Vulnerability Scoring System (CVSS): CRITICAL starts at what score?", { min: 0, max: 10, correct: 9 }, "Critical is 9.0 to 10.0."),
  order("8D · Remediation", "Handle a vulnerability: put it in order.", ["Scan", "Prioritize", "Patch", "Re-scan"], "Find it, rank it, fix it, check the fix."),
  blank("8D · False negatives", "A real vulnerability that the scanner MISSED is a false ___.", "negative", ["positive", "alarm", "flag"], "False positive = reported but not real. False negative = real but missed."),
  multi(
    "8C · Threat feeds",
    "Which TWO are sources of threat intelligence?",
    ["Threat feeds", "Information Sharing and Analysis Centers (ISACs)"],
    ["Load balancers", "Generators"],
    "Feeds and ISACs share information about new threats.",
  ),
  tf("8C · Scanning", "A credentialed scan logs in and finds more vulnerabilities.", true, "Signing in lets the scanner see installed software and settings."),
  pick(
    "8C · Penetration testing",
    "Testers get NO information about the target. This is…",
    "Unknown environment testing",
    ["Known environment testing", "Partially known environment testing", "A bug bounty"],
    "Formerly called “black box” testing.",
  ),
]);

/* ======================================================================= Lesson 9 */

const L9 = lesson(9, "Evaluate Network Security Capabilities", "Secure baselines, wireless security, NAC, ACLs, IDS/IPS and web filtering.", [
  order("9A · Wireless encryption", "Wi-Fi security: from the OLDEST to the NEWEST.", ["WEP", "WPA", "WPA2", "WPA3"], "WEP is broken; use WPA3 (or at least WPA2)."),
  tf("9A · Wireless", "Wi-Fi Protected Setup (WPS) is a safe way to connect devices.", false, "WPS is vulnerable; Easy Connect (DPP) replaces it."),
  pick(
    "9A · Network access control",
    "Checking a device BEFORE it can join the network is…",
    "Network Access Control (NAC)",
    ["Web filtering", "A site survey", "A heat map"],
    "NAC authenticates users and devices first.",
  ),
  match(
    "9B · Detection methods",
    "Match each term.",
    [
      ["Signature-based", "Matches known attacks"],
      ["Behavior-based", "Spots unusual activity"],
      ["Secure baseline", "A standard safe configuration"],
    ],
    "IDS/IPS use signature and behavior detection; baselines define secure settings.",
  ),
  sort("9A · Wi-Fi authentication", "Personal or Enterprise Wi-Fi?", ["Personal", "Enterprise"], ["One shared passphrase", "Home or small office"], ["RADIUS server", "Each user signs in"], "Enterprise mode uses 802.1X with a RADIUS server."),
  slider("9A · Wireless encryption", "Which WPA version uses SAE (Simultaneous Authentication of Equals)?", { min: 1, max: 3, correct: 3 }, "WPA3 replaced the old pre-shared key handshake with SAE."),
  blank("9A · Secure baselines", "A standard set of secure settings is a security ___.", "baseline", ["heat map", "honeypot", "playbook"], "Benchmarks like CIS help build secure baselines."),
  multi("9A · Hardening", "Which TWO harden a router?", ["Change default passwords", "Use SSH, not Telnet"], ["Turn on Telnet", "Leave unused services on"], "Change defaults, turn off what you don't need, manage securely."),
  tf("9B · Web filtering", "Web filtering can block websites by category.", true, "For example gambling or malware sites."),
  pick("9B · Detection methods", "Which detection method can catch brand-NEW attacks?", "Behavior-based", ["Signature-based", "Port security", "An access control list"], "Signatures only know old attacks; behavior spots anything unusual."),
]);

/* ======================================================================= Lesson 10 */

const L10 = lesson(10, "Assess Endpoint Security Capabilities", "Endpoint hardening and protection, EDR/XDR and mobile device security.", [
  match(
    "10B · Deployment models",
    "Match each mobile deployment model.",
    [
      ["BYOD", "Staff use their own phone"],
      ["COBO", "Company phone, work only"],
      ["COPE", "Company phone, personal use OK"],
    ],
    "Bring your own device; corporate owned, business only; corporate owned, personally enabled.",
  ),
  tf("10A · Encryption", "Full disk encryption (FDE) protects the data on a stolen laptop.", true, "Without the key, the thief can't read the disk."),
  pick(
    "10A · Advanced protection",
    "Which tool watches endpoints and can isolate an infected laptop?",
    "Endpoint Detection and Response (EDR)",
    ["Data diode", "Geofencing", "Group Policy"],
    "EDR monitors endpoints and responds to threats.",
  ),
  sort("10A · Hardening", "Does it protect or weaken the endpoint?", ["Protects", "Weakens"], ["Disk encryption", "Regular patching"], ["Default passwords", "Unused open ports"], "Hardening removes weaknesses and adds protections."),
  slider("10A · Specialized devices", "A data diode lets data flow in how many directions?", { min: 1, max: 4, correct: 1 }, "Only one — used to protect industrial systems."),
  order("10A · Patch management", "Patching: put it in order.", ["Find patches", "Test them", "Deploy them", "Check they installed"], "Testing first avoids breaking every machine."),
  blank("10B · Location services", "___ triggers rules when a phone enters or leaves an area.", "Geofencing", ["Tethering", "Sideloading", "Jailbreaking"], "Geofencing uses the device's location."),
  multi("10B · Connection methods", "Which TWO are RISKY mobile habits?", ["Joining an evil twin Wi-Fi", "Bluetooth always discoverable"], ["Using the company VPN", "Encrypting the phone"], "Rogue networks and open Bluetooth expose the device."),
  tf("10A · Allow lists", "An application allow list lets ONLY approved apps run.", true, "Everything not on the list is blocked."),
  pick(
    "10A · Advanced protection",
    "Detection and response across endpoints, network AND cloud is…",
    "Extended Detection and Response (XDR)",
    ["EDR", "Antivirus", "Group Policy"],
    "XDR extends EDR beyond the endpoint.",
  ),
]);

/* ======================================================================= Lesson 11 */

const L11 = lesson(11, "Enhance Application Security Capabilities", "Secure protocols, TLS, email security, DNS filtering and secure coding.", [
  match(
    "11A · Email security",
    "Match each email protection.",
    [
      ["SPF", "Lists the servers allowed to send"],
      ["DKIM", "Signs the email"],
      ["DMARC", "Sets the policy using SPF and DKIM"],
    ],
    "Together they stop spoofed email.",
  ),
  tf("11A · Email services", "SMTP encrypts email by default.", false, "SMTP is cleartext by default; use SMTPS."),
  sort("11A · Secure protocols", "Secure or not secure?", ["Secure", "Not secure"], ["SFTP", "SNMPv3"], ["FTP", "Telnet"], "Secure versions add encryption."),
  pick("11B · Sandboxing", "Running an app in an isolated area is called…", "Sandboxing", ["Obfuscation", "Error handling", "Code signing"], "A sandbox keeps the app away from the OS and network."),
  slider("11A · Transport Layer Security", "TLS 1.x: which is the OLDEST version you should still allow?", { min: 1, max: 1.3, step: 0.1, correct: 1.2 }, "Use TLS 1.2 or newer."),
  blank("11B · Input validation", "Checking user data before using it is input ___.", "validation", ["encryption", "logging", "caching"], "Input validation stops injection attacks."),
  order("11B · Error handling", "Handling an error safely: put it in order.", ["Catch the error", "Log details for admins", "Show users a simple message"], "Never show users the technical details."),
  multi("11B · Secure coding", "Which TWO are SECURE coding habits?", ["Validate all input", "Show simple error messages"], ["Show full error details", "Put passwords in the code"], "Detailed errors and hard-coded secrets help attackers."),
  tf("11A · DNS filtering", "DNS filtering can block access to malicious websites.", true, "Requests for bad domains are blocked."),
  pick("11A · Transport Layer Security", "Which protocol protects HTTPS traffic?", "Transport Layer Security (TLS)", ["SNMP", "FTP", "SMTP"], "HTTPS is HTTP over TLS."),
]);

/* ======================================================================= Lesson 12 */

const L12 = lesson(12, "Explain Alerting and Monitoring Concepts", "Incident response, digital forensics, data sources and alerting.", [
  order("12A · Incident response", "The first four incident response steps, in order.", ["Preparation", "Detection", "Analysis", "Containment"], "Then eradication, recovery and lessons learned."),
  tf("12A · Testing", "A tabletop exercise is run on live systems.", false, "The team talks a scenario through — no live systems."),
  pick("12B · Due process", "Data must be kept because of a lawsuit. This is a…", "Legal hold", ["Chain of custody", "Root cause analysis", "Playbook"], "A legal hold stops evidence from being deleted."),
  match(
    "12B · Digital forensics",
    "Match each forensics term.",
    [
      ["Chain of custody", "Records who handled the evidence"],
      ["Write blocker", "Stops changes to the evidence drive"],
      ["Hash", "Proves the copy is the same"],
    ],
    "Evidence must be preserved and its handling documented.",
  ),
  sort("12B · Order of volatility", "Collect first or collect later?", ["Collect first", "Collect later"], ["CPU cache", "RAM"], ["Hard disk", "Backups"], "The most volatile evidence disappears first."),
  blank(
    "12C · Data sources",
    "A ___ collects and links logs from many systems.",
    "SIEM",
    ["firewall", "proxy", "NAC"],
    "Security Information and Event Management (SIEM) correlates events and raises alerts.",
  ),
  slider("12A · Lessons learned", "Root cause analysis asks “Why?” how many times?", { min: 1, max: 10, correct: 5 }, "The Five Whys."),
  multi("12A · Preparation", "Which TWO happen in PREPARATION?", ["Making a communication plan", "Building the response team"], ["Isolating the host", "Removing the malware"], "Isolating is containment; removing is eradication."),
  tf("12D · Alert tuning", "Alert tuning reduces false positives.", true, "Fewer false alarms means real alerts get noticed."),
  pick(
    "12C · Log data",
    "Which data source produced this line?",
    "Host authentication log",
    ["Firewall log", "Packet capture", "Dashboard"],
    "“Failed password” from sshd is a login event on the host itself.",
    { exhibit: "sshd[2231]: Failed password for root from 203.0.113.9" },
  ),
]);

/* ======================================================================= Lesson 13 */

const L13 = lesson(13, "Analyze Indicators of Malicious Activity", "Malware, physical and network attacks, and application attacks.", [
  match(
    "13A · Malware",
    "Match each type of malware.",
    [
      ["Worm", "Spreads by itself"],
      ["Trojan", "Hides inside a normal-looking program"],
      ["Ransomware", "Locks files for payment"],
    ],
    "Classify malware by how it spreads and what it does.",
  ),
  tf("13A · Logic bombs", "A logic bomb runs when a certain condition is met.", true, "For example on a date, or when an account is deleted."),
  pick("13B · Wireless attacks", "A fake access point pretending to be the real Wi-Fi is an…", "Evil twin", ["Jammer", "Botnet", "Rootkit"], "Evil twins trick users into connecting through the attacker."),
  sort("13B · Attacks", "Network attack or application attack?", ["Network", "Application"], ["DDoS", "ARP poisoning"], ["SQL injection", "Directory traversal"], "Network attacks hit the network; application attacks hit the code."),
  slider("13C · Web server logs", "HTTP codes for SERVER errors start with which digit?", { min: 1, max: 5, correct: 5 }, "5xx = server error. 4xx = client error."),
  blank("13A · Indicators", "Evidence that a system was attacked is an indicator of ___ (IoC).", "compromise", ["concern", "control", "capacity"], "IoCs are clues left behind by an attack."),
  order("13B · DDoS", "A botnet DDoS attack: put it in order.", ["Infect hosts with bots", "Send the command", "Bots flood the target", "Service goes down"], "A command and control (C2) server directs the bots."),
  multi("13A · Malware indicators", "Which TWO are signs of malware?", ["Very high CPU use", "Files suddenly encrypted"], ["Faster start-up", "Fewer pop-ups"], "Resource use, strange files and blocked content are warning signs."),
  tf("13B · On-path attacks", "An on-path attacker sits between two systems.", true, "Also called “man in the middle”."),
  pick(
    "13C · Application attacks",
    "Which attack is in this web log?",
    "Directory traversal",
    ["SQL injection", "Cross-site scripting", "Replay attack"],
    "“../” tries to climb out of the web folder.",
    { exhibit: 'GET /download?file=../../../etc/passwd' },
  ),
]);

/* ======================================================================= Lesson 14 */

const L14 = lesson(14, "Summarize Security Governance Concepts", "Policies, standards and procedures, laws, change management and automation.", [
  match(
    "14A · Governance documents",
    "Match each document.",
    [
      ["Policy", "Rules everyone must follow"],
      ["Guideline", "Flexible advice"],
      ["Procedure", "Step-by-step instructions"],
    ],
    "Policies set rules, guidelines advise, procedures give the steps.",
  ),
  tf("14B · Change management", "A backout plan restores the system if a change fails.", true, "Always have a way back."),
  order("14B · Change management", "A change: put it in order.", ["Request", "Check the impact", "Get approval", "Make the change"], "Request → assess → approve → implement."),
  pick("14A · Playbooks", "A set of steps for responding to a security event is a…", "Playbook", ["Policy", "Standard", "Guideline"], "Playbooks are procedures for the SOC."),
  sort("14C · Automation", "Benefit or risk of automation?", ["Benefit", "Risk"], ["Fewer human errors", "Faster responses"], ["Single point of failure", "Technical debt"], "Automation helps, but adds complexity."),
  slider("14A · Legal environment", "GDPR: report a personal data breach within how many hours?", { min: 24, max: 96, step: 24, unit: "hours", correct: 72 }, "General Data Protection Regulation (GDPR): 72 hours."),
  blank("14B · Downtime", "Changes are made during a planned maintenance ___.", "window", ["lockout", "audit", "review"], "A maintenance window limits the impact on users."),
  multi("14A · Legal environment", "Which TWO are privacy LAWS?", ["GDPR", "CCPA"], ["ISO 27001", "NIST CSF"], "ISO 27001 and the NIST Cybersecurity Framework are standards/frameworks, not laws."),
  tf("14B · Version control", "Version control tracks changes to documents and code.", true, "You can see what changed and roll back."),
  pick(
    "14B · Change management",
    "The group that reviews and approves changes is the…",
    "Change advisory board (CAB)",
    ["Help desk", "Red team", "Incident response team"],
    "The change advisory (review) board approves changes.",
  ),
]);

/* ======================================================================= Lesson 15 */

const L15 = lesson(15, "Explain Risk Management Processes", "Risk analysis and strategies, business impact analysis, vendors and audits.", [
  match(
    "15A · Risk strategies",
    "Match each risk strategy.",
    [
      ["Transfer", "Buy cyber insurance"],
      ["Avoid", "Stop the risky activity"],
      ["Mitigate", "Add controls to reduce it"],
    ],
    "Accept is the fourth: live with the risk.",
  ),
  tf("15A · Residual risk", "Residual risk is the risk left AFTER controls.", true, "Inherent risk is before any controls."),
  sort("15A · Risk analysis", "Quantitative or qualitative?", ["Quantitative", "Qualitative"], ["ALE", "SLE"], ["High / Medium / Low", "Heat map"], "Quantitative uses numbers (loss expectancy); qualitative uses ratings."),
  pick(
    "15A · Business impact analysis",
    "How much DATA you can afford to lose (as time) is the…",
    "Recovery point objective (RPO)",
    ["Recovery time objective (RTO)", "Maximum tolerable downtime (MTD)", "Mean time between failures (MTBF)"],
    "RPO = data loss you can accept. RTO = how fast you must recover.",
  ),
  slider("15A · Business impact analysis", "MTD is 8 hours, RTO is 5 hours. How many hours are left for work recovery?", { min: 0, max: 8, unit: "hours", correct: 3 }, "8 − 5 = 3 hours."),
  blank("15B · Legal agreements", "A non-___ agreement keeps shared information secret.", "disclosure", ["service", "partnership", "competition"], "NDA = non-disclosure agreement."),
  order("15C · Penetration testing", "A penetration test: put it in order.", ["Reconnaissance", "Scanning", "Exploitation", "Reporting"], "Gather info, find weaknesses, exploit them, report."),
  multi("15C · Exercise types", "A PURPLE team is made of which TWO?", ["Red team (attack)", "Blue team (defend)"], ["Legal team", "Sales team"], "Purple = red and blue working together."),
  tf("15A · Risk register", "A risk register lists risks, owners and how they are handled.", true, "It's the main record of risk management."),
  pick(
    "15A · Business impact analysis",
    "The longest a system can be down before serious harm is the…",
    "Maximum tolerable downtime (MTD)",
    ["Recovery point objective (RPO)", "Work recovery time (WRT)", "Mean time to repair (MTTR)"],
    "Recovery must finish within the MTD.",
  ),
]);

/* ======================================================================= Lesson 16 */

const L16 = lesson(16, "Summarize Data Protection and Compliance Concepts", "Data types and classification, privacy, sovereignty, DLP and training.", [
  match(
    "16A · Data protection",
    "Match each protection method.",
    [
      ["Masking", "Shows only part: ****1234"],
      ["Tokenization", "Swaps data for a token"],
      ["Encryption", "Scrambles data with a key"],
    ],
    "Different methods protect data in different ways.",
  ),
  tf("16A · Privacy data", "Under GDPR, people can ask for their data to be deleted.", true, "The right to be forgotten."),
  sort("16A · Privacy data", "Personal data (PII) or not?", ["PII", "Not PII"], ["Passport number", "Home address"], ["Public price list", "Press release"], "Personally identifiable information (PII) identifies a person."),
  pick("16A · Data sovereignty", "Data must stay under the laws of the country it's in. This is…", "Data sovereignty", ["Data masking", "Tokenization", "Data retention"], "Sovereignty limits where data can be stored and processed."),
  slider("16A · Data classifications", "Data classification usually has how many levels?", { min: 1, max: 6, correct: 3 }, "Typically three levels, like public, confidential and critical."),
  blank("16A · Data loss prevention", "Data loss ___ (DLP) stops sensitive data from leaving.", "prevention", ["protection", "policy", "planning"], "DLP finds sensitive data and blocks it from leaking."),
  order("16A · Data classifications", "From the LEAST to the MOST sensitive.", ["Public", "Internal", "Confidential", "Restricted"], "More sensitive data needs stronger protection."),
  multi("16A · Data breaches", "Which TWO can a data breach cause?", ["Fines", "Damage to reputation"], ["Lower costs", "More customer trust"], "Breaches bring fines, lost trust and legal trouble."),
  tf("16B · Conduct policies", "An acceptable use policy (AUP) says how staff may use company IT.", true, "It sets the rules for using systems and networks."),
  pick(
    "16B · Training",
    "Sending FAKE phishing emails to staff to train them is a…",
    "Phishing campaign",
    ["Whaling attack", "Pharming attack", "Data breach"],
    "Phishing simulations show who clicks and who reports.",
  ),
]);

export const LIVE_SETS: LiveSet[] = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L12, L13, L14, L15, L16];
export const getLiveSet = (id: string) => LIVE_SETS.find((s) => s.id === id);
