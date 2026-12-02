import type { ChoiceQ, LiveQuestion, LiveSet, MultiQ, OrderQ, SliderQ } from "./types";

/**
 * Question sets for Live Arena — one per Security+ lesson, 10 questions each.
 * Imported by the HOST screens only: players are sent each question (without its answer)
 * through the game document while it is open.
 *
 * Rules for every set:
 *  - NO typed questions (the user does not want them). Use: pick one, true/false,
 *    select N, put in order, and the slider — plus an `exhibit` (log line) where it helps.
 *  - Mix per set: 3 pick-one, 2 true/false, 2 select-N, 2 put-in-order, 1 slider.
 *    The last question is worth double points (added by `lesson()`).
 *  - Times: true/false 12 s · pick one 20 s (25 s with an exhibit) · select N 25 s · order 30 s · slider 20 s.
 *  - Write the RIGHT answer first: options are shuffled in a fixed way (the same on every load,
 *    so a host who reloads mid-game still marks correctly).
 *  - Abbreviations are written "Full Name (ABBR)" at first use. Fictional names, `.example`
 *    domains and documentation IP addresses only.
 */

type Extra = { exhibit?: string; time?: number };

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

/** pick one: the right answer first, then the wrong ones */
function pick(topic: string, text: string, right: string, wrong: string[], explain: string, x: Extra = {}): ChoiceQ {
  const options = mix([right, ...wrong], text);
  return { topic, text, options, correct: options.indexOf(right), time: x.time ?? (x.exhibit ? 25 : 20), explain, ...(x.exhibit ? { exhibit: x.exhibit } : {}) };
}

/** true / false */
function tf(topic: string, text: string, answer: boolean, explain: string, x: Extra = {}): ChoiceQ {
  return { topic, text, options: ["True", "False"], correct: answer ? 0 : 1, time: x.time ?? 12, explain, ...(x.exhibit ? { exhibit: x.exhibit } : {}) };
}

/** select N: the right answers, then the wrong ones */
function multi(topic: string, text: string, right: string[], wrong: string[], explain: string, x: Extra = {}): MultiQ {
  const options = mix([...right, ...wrong], text);
  return {
    kind: "multi",
    topic,
    text,
    options,
    correct: right.map((r) => options.indexOf(r)).sort((a, b) => a - b),
    time: x.time ?? 25,
    explain,
    ...(x.exhibit ? { exhibit: x.exhibit } : {}),
  };
}

/** put in order: the steps in the RIGHT order (players get them shuffled) */
function order(topic: string, text: string, steps: string[], explain: string, x: Extra = {}): OrderQ {
  return { kind: "order", topic, text, options: steps, time: x.time ?? 30, explain, ...(x.exhibit ? { exhibit: x.exhibit } : {}) };
}

/** guess the number */
function slider(
  topic: string,
  text: string,
  s: { min: number; max: number; step?: number; unit?: string; correct: number; tolerance?: number },
  explain: string,
  x: Extra = {},
): SliderQ {
  return { kind: "slider", topic, text, ...s, time: x.time ?? 20, explain, ...(x.exhibit ? { exhibit: x.exhibit } : {}) };
}

/** a set: the last question is the double-points finale */
function lesson(n: number, name: string, blurb: string, questions: LiveQuestion[]): LiveSet {
  const qs = questions.map((q, i) => (i === questions.length - 1 ? { ...q, double: true } : q));
  return { id: `l${String(n).padStart(2, "0")}-showdown`, title: `Lesson ${n} Showdown`, lesson: `Lesson ${n} · ${name}`, blurb, questions: qs };
}

/* ======================================================================= Lesson 1 */

const L1 = lesson(1, "Summarize Fundamental Security Concepts", "The CIA triad, AAA, gap analysis, and security control categories and types.", [
  pick(
    "1A · Security concepts",
    "Data can only be changed by authorized people, and every change is authorized. Which part of the CIA triad is this?",
    "Integrity",
    ["Confidentiality", "Availability", "Non-repudiation"],
    "Integrity: data is stored and transferred as intended, and any modification is authorized.",
  ),
  tf(
    "1A · Security concepts",
    "True or false: availability means information can be read ONLY by authorized people.",
    false,
    "That is confidentiality. Availability means authorized people can reach the information when they need it.",
  ),
  order(
    "1A · Access control",
    "Identity and access management: put these four steps in order.",
    ["Identification", "Authentication", "Authorization", "Accounting"],
    "Say who you are → prove it → get your permissions → your actions are logged.",
  ),
  pick(
    "1A · Gap analysis",
    "Comparing the security you HAVE with what a framework says you SHOULD have is called…",
    "Gap analysis",
    ["A penetration test", "A tabletop exercise", "Threat hunting"],
    "A gap analysis measures current controls against a framework's target and lists what is missing.",
  ),
  multi(
    "1B · Control categories",
    "Which TWO are TECHNICAL controls?",
    ["A firewall", "Antivirus software"],
    ["A security guard", "An acceptable use policy"],
    "Technical controls run in systems, software and appliances. A guard is operational/physical; a policy is managerial.",
  ),
  tf(
    "1B · Control types",
    "True or false: a CCTV camera that records intruders is a DETECTIVE control.",
    true,
    "It identifies intrusions while they happen. A visible camera can also act as a deterrent.",
  ),
  slider(
    "1B · Control categories",
    "How many security control CATEGORIES are there?",
    { min: 1, max: 8, unit: "categories", correct: 4 },
    "Four: managerial, operational, technical and physical.",
  ),
  pick(
    "1B · Control types",
    "An old system can't be patched, so it is moved to its own isolated network instead. This is a ___ control.",
    "Compensating",
    ["Deterrent", "Directive", "Detective"],
    "A compensating control substitutes for the principal control (here, the missing patch).",
  ),
  order(
    "1B · Control types",
    "When do these controls act? Put them in order: before → during → after an attack.",
    ["Preventive", "Detective", "Corrective"],
    "Preventive works before an attack, detective during it, corrective responds after it.",
  ),
  multi(
    "1B · Roles",
    "Which TWO roles hold OVERALL responsibility for security?",
    ["Chief Information Officer (CIO)", "Chief Security Officer (CSO)"],
    ["Help desk technician", "Data entry clerk"],
    "Overall responsibility sits with senior roles such as the CIO and CSO.",
  ),
]);

/* ======================================================================= Lesson 2 */

const L2 = lesson(2, "Compare Threat Types", "Threat actors and motivations, attack surfaces and vectors, and social engineering.", [
  pick(
    "2A · Threat actors",
    "A state-backed group spies on a target for years without being noticed. What is this?",
    "An advanced persistent threat (APT)",
    ["A script kiddie", "A hacktivist", "An unintentional insider"],
    "Nation-state actors run APTs: high capability, espionage, and staying hidden for a long time.",
  ),
  tf(
    "2A · Threat actors",
    "True or false: an INTERNAL threat actor is defined by WHERE the attack takes place.",
    false,
    "Internal means the actor has (or had) authorized access. It describes the actor, not the location.",
  ),
  multi(
    "2A · Motivations",
    "Which TWO are FINANCIAL motivations?",
    ["Blackmail", "Extortion"],
    ["A political protest", "Causing chaos for fun"],
    "Blackmail, extortion and fraud are financial. Protest is political; chaos is a chaotic motivation.",
  ),
  pick(
    "2C · Typosquatting",
    "Look at the sender's domain. Which trick is this?",
    "Typosquatting",
    ["Pharming", "Vishing", "Whaling"],
    "A cousin domain that looks like a trusted one (1 instead of i) makes the phishing more convincing.",
    { exhibit: "From: Northwind Bank <alerts@northw1nd-bank.example>\nSubject: Your account will be locked in 1 hour" },
  ),
  order(
    "2C · Phishing",
    "A phishing attack: put the steps in order.",
    ["A spoofed email is sent", "The user clicks the link", "A fake login page collects the password", "The attacker signs in as the user"],
    "Phishing tricks the target into using a malicious resource that harvests their credentials.",
  ),
  tf("2C · Phishing", "True or false: vishing is phishing over voice calls.", true, "Vishing = voice. SMiShing = text messages (SMS)."),
  slider(
    "2B · Attack surface",
    "The attack surface is grouped into physical, network, application and… How many surfaces in total?",
    { min: 1, max: 6, unit: "surfaces", correct: 4 },
    "Four: physical, network, application and human.",
  ),
  pick(
    "2B · Threat vectors",
    "A USB stick labelled “Salaries 2026” is left in the car park. Which vector is this?",
    "Lure-based (a removable device)",
    ["Message-based", "Default credentials", "An unsecure network"],
    "A drop attack: bait that tempts the target into plugging it in.",
  ),
  order(
    "2B · Supply chain",
    "The supply chain: put the stages in order.",
    ["Design", "Manufacture", "Distribute", "Customer"],
    "Every stage from design to the customer is part of the supply chain attack surface.",
  ),
  multi(
    "2C · Business email compromise",
    "Which TWO are TARGETED kinds of phishing?",
    ["Spear phishing", "Whaling"],
    ["Pharming", "Typosquatting"],
    "Spear phishing targets a specific person; whaling targets executives. Pharming redirects to fake sites; typosquatting uses look-alike domains.",
  ),
]);

/* ======================================================================= Lesson 3 */

const L3 = lesson(3, "Explain Cryptographic Solutions", "Symmetric and asymmetric encryption, hashing, signatures, PKI and certificates.", [
  pick(
    "3A · Symmetric encryption",
    "The SAME secret key encrypts and decrypts. What kind of cryptography is this?",
    "Symmetric encryption",
    ["Asymmetric encryption", "Hashing", "Steganography"],
    "Symmetric = one shared secret key. Asymmetric uses a public/private key pair.",
  ),
  tf(
    "3A · Hashing",
    "True or false: you can get the original password back from its hash.",
    false,
    "Hashing is one-way: the plaintext cannot be recovered from the digest.",
  ),
  slider(
    "3A · Key length",
    "Advanced Encryption Standard (AES): what is its LONGEST key length?",
    { min: 64, max: 512, step: 64, unit: "bits", correct: 256 },
    "AES uses 128-, 192- or 256-bit keys. A longer key means a larger keyspace against brute force.",
  ),
  multi(
    "3A · Digital signatures",
    "A digital signature provides which THREE?",
    ["Integrity", "Authentication", "Non-repudiation"],
    ["Confidentiality"],
    "A signature proves who sent it and that it wasn't changed. It does not encrypt the message.",
  ),
  order(
    "3A · Digital signatures",
    "Signing a message: put the steps in order.",
    ["Hash the message", "Encrypt the hash with the sender's PRIVATE key", "Send the message with the signature", "The receiver checks it with the sender's PUBLIC key"],
    "Sign with the private key; anyone can validate with the public key.",
  ),
  pick(
    "3B · Revocation",
    "A browser wants to check, right now, whether ONE certificate has been revoked. What does it use?",
    "Online Certificate Status Protocol (OCSP)",
    ["Certificate Signing Request (CSR)", "Key escrow", "A root certificate"],
    "OCSP answers for a single certificate. A Certificate Revocation List (CRL) is the full list.",
  ),
  tf(
    "3B · CSR",
    "True or false: with a Certificate Signing Request (CSR), the subject sends its PRIVATE key to the certificate authority (CA).",
    false,
    "Only the public key goes in the CSR. The private key must never leave the subject.",
  ),
  order(
    "3B · Root of trust",
    "Chain of trust: order from the TOP down.",
    ["Root CA", "Intermediate CA", "Leaf (server) certificate"],
    "The self-signed root CA signs intermediate CAs, which issue the leaf certificates.",
  ),
  pick(
    "3C · Salting",
    "A random value is added to each password before it is hashed. This is…",
    "Salting",
    ["Key stretching", "Tokenization", "Data masking"],
    "Salting gives the same password different hashes, which defeats precomputed (rainbow table) attacks.",
    { exhibit: "user: student07   salt: 9f2c71ab   stored: SHA256(password + salt)" },
  ),
  multi(
    "3B · Cryptoprocessors",
    "Which TWO are hardware that keeps private keys safe?",
    ["Trusted Platform Module (TPM)", "Hardware Security Module (HSM)"],
    ["Certificate Revocation List (CRL)", "Blockchain"],
    "A TPM sits on the motherboard/CPU; an HSM is a dedicated appliance for generating and storing keys.",
  ),
]);

/* ======================================================================= Lesson 4 */

const L4 = lesson(4, "Implement Identity and Access Management", "Authentication factors, access control models, account policies, SSO and federation.", [
  pick(
    "4A · Multifactor",
    "A password plus a code from an authenticator app. Which factors are these?",
    "Something you know + something you have",
    ["Something you know + something you know", "Something you have + something you are", "Something you are + somewhere you are"],
    "The password is knowledge; the phone with the app is ownership. Two different factors = MFA.",
  ),
  tf(
    "4A · Multifactor",
    "True or false: a password plus a security question is multifactor authentication (MFA).",
    false,
    "Both are something you KNOW. MFA needs factors of different types.",
  ),
  slider(
    "4B · Account restrictions",
    "A user signs in from Manama, then from a city 4,500 km away. A plane flies about 900 km/h. At least how many HOURS does that trip take?",
    { min: 1, max: 10, unit: "hours", correct: 5 },
    "4,500 ÷ 900 = 5 hours. If the second sign-in came 20 minutes later, it is impossible travel — a risky login.",
  ),
  order(
    "4C · Kerberos",
    "Kerberos single sign-on: put the steps in order.",
    ["The user signs in to the Key Distribution Center (KDC)", "The KDC issues a Ticket Granting Ticket (TGT)", "The client uses the TGT to get a service ticket", "The client shows the service ticket to the app server"],
    "Sign in once, get a TGT, then trade it for service tickets — no more passwords.",
  ),
  pick(
    "4B · Access control models",
    "Permissions are given to job roles, and users are placed in roles. Which model?",
    "Role-Based Access Control (RBAC)",
    ["Discretionary Access Control (DAC)", "Mandatory Access Control (MAC)", "Attribute-Based Access Control (ABAC)"],
    "RBAC: define roles, give them permissions, then assign users to roles.",
  ),
  tf(
    "4B · Access control models",
    "True or false: in Discretionary Access Control (DAC), the resource OWNER decides who gets access.",
    true,
    "DAC is based on ownership. MAC uses labels set by the system, not the owner.",
  ),
  multi(
    "4A · Authentication factors",
    "Which TWO are “something you have”?",
    ["A smart card", "A FIDO security key"],
    ["A fingerprint", "A PIN"],
    "Cards and security keys are ownership factors. A fingerprint is something you are; a PIN is something you know.",
  ),
  pick(
    "4C · Directory services",
    "This name is written in which format?",
    "A Lightweight Directory Access Protocol (LDAP) distinguished name",
    ["A Security Assertion Markup Language (SAML) assertion", "An Open Authorization (OAuth) token", "A Kerberos ticket"],
    "LDAP distinguished names are attribute=value pairs: CN, OU, DC…",
    { exhibit: "CN=Lab-Printer-02,OU=Floor2,DC=training,DC=example" },
  ),
  order(
    "4B · Provisioning",
    "An account's life: put the steps in order.",
    ["Identity proofing", "Issue credentials", "Assign permissions", "Deprovision when they leave"],
    "Prove who they are, issue credentials, give least-privilege permissions, and remove access when they leave.",
  ),
  multi(
    "4C · Federation",
    "Which TWO are used for federation between identity providers and service providers?",
    ["Security Assertion Markup Language (SAML)", "Open Authorization (OAuth)"],
    ["NT LAN Manager (NTLM)", "The /etc/shadow file"],
    "SAML (XML assertions) and OAuth (REST APIs) share identities across organizations. NTLM and /etc/shadow are local authentication.",
  ),
]);

/* ======================================================================= Lesson 5 */

const L5 = lesson(5, "Secure Enterprise Network Architecture", "Security zones, port security, firewalls, IDS/IPS, proxies and VPNs.", [
  pick(
    "5A · Security zones",
    "Hosts with the SAME security requirements are grouped into a…",
    "Security zone",
    ["Broadcast domain", "Single point of failure", "Jump server"],
    "A security zone is a segment of hosts with the same access control and security needs.",
  ),
  tf("5A · Physical isolation", "True or false: an air-gapped host is not connected to any other network.", true, "Air gapped = physically isolated. Updates arrive on removable media."),
  order(
    "5A · Port security",
    "802.1X port security: put the steps in order.",
    ["The supplicant (user's computer) sends its credentials", "The authenticator (switch) passes them on", "The RADIUS server checks them", "The switch opens the port"],
    "Until the Remote Authentication Dial-In User Service (RADIUS) server approves, the port stays closed.",
  ),
  pick(
    "5B · Firewalls",
    "What does the FIRST rule block?",
    "Telnet to the server",
    ["HTTPS to the server", "All traffic to the server", "SSH to the server"],
    "Port 23 is Telnet (cleartext). Port 443 (HTTPS) is still allowed by the second rule.",
    { exhibit: "deny   tcp any host 192.0.2.10 eq 23\npermit tcp any host 192.0.2.10 eq 443" },
  ),
  multi(
    "5B · IDS and IPS",
    "Which TWO can BLOCK an attack, not just alert on it?",
    ["An Intrusion Prevention System (IPS)", "A firewall"],
    ["An Intrusion Detection System (IDS)", "A network TAP"],
    "An IPS and a firewall sit inline and can drop traffic. An IDS only logs and alerts; a TAP only copies traffic.",
  ),
  tf(
    "5B · Proxy servers",
    "True or false: a REVERSE proxy takes requests from the Internet on behalf of internal web servers.",
    true,
    "A forward proxy works for internal clients; a reverse proxy works for internal servers.",
  ),
  slider(
    "5B · Web application firewall",
    "A web application firewall (WAF) inspects traffic up to which OSI layer?",
    { min: 1, max: 7, correct: 7 },
    "Layer 7 (application): it reads the HTTP content and matches suspicious code.",
  ),
  pick(
    "5B · Load balancers",
    "Spreading incoming requests across a pool of web servers is the job of a…",
    "Load balancer",
    ["Jump server", "Forward proxy", "Network TAP"],
    "A load balancer schedules requests (round robin, fewest connections…) and checks node health.",
  ),
  order(
    "5C · Jump servers",
    "Secure remote administration: put the hops in order.",
    ["The admin's secure admin workstation (SAW)", "The jump server", "The internal server"],
    "Admins connect only through a hardened jump server, never directly to internal servers.",
  ),
  multi(
    "5C · IPsec",
    "Internet Protocol Security (IPsec): which TWO are right?",
    ["Encapsulating Security Payload (ESP) can encrypt the payload", "Authentication Header (AH) signs the packet but does not encrypt it"],
    ["AH encrypts the payload", "IPsec only works with Telnet"],
    "AH = integrity/authentication only. ESP adds confidentiality (encryption).",
  ),
]);

/* ======================================================================= Lesson 6 */

const L6 = lesson(6, "Secure Cloud Network Architecture", "Cloud models, shared responsibility, SDN, SASE, ICS/IoT and zero trust.", [
  pick(
    "6A · Deployment models",
    "Shared by many customers and run by a provider. Which cloud deployment model?",
    "Public (multi-tenant) cloud",
    ["Private cloud", "Community cloud", "Hybrid cloud"],
    "Public clouds are multi-tenant: many customers share the provider's infrastructure.",
  ),
  tf(
    "6A · Responsibility matrix",
    "True or false: in Infrastructure as a Service (IaaS), the CUSTOMER secures its own databases.",
    true,
    "In IaaS the provider secures the hardware; the customer secures the OS, apps and data.",
  ),
  order(
    "6A · Service models",
    "Order from what the CUSTOMER manages the MOST to the LEAST.",
    ["On-premises", "Infrastructure as a Service (IaaS)", "Platform as a Service (PaaS)", "Software as a Service (SaaS)"],
    "The more “as a service”, the more the provider manages for you.",
  ),
  slider(
    "6A · SDN",
    "Software-defined networking (SDN) splits network functions into how many planes?",
    { min: 1, max: 6, unit: "planes", correct: 3 },
    "Three: control (decisions), data (forwarding) and management (monitoring and configuration).",
  ),
  multi(
    "6A · Decentralized computing",
    "Which TWO are DECENTRALIZED?",
    ["Blockchain", "Peer-to-peer (P2P) networks"],
    ["A single central mainframe", "One central file server"],
    "Decentralized systems spread processing and storage across many nodes.",
  ),
  pick(
    "6A · Cloud security",
    "A company with a small IT team wants networking AND security delivered from the cloud as one service. Best fit?",
    "Secure Access Service Edge (SASE)",
    ["Intrusion Prevention System (IPS)", "Web Application Firewall (WAF)", "Identity and Access Management (IAM)"],
    "SASE combines networking (like SD-WAN) and security services in the cloud.",
  ),
  tf("6B · Zero trust", "True or false: in zero trust, devices INSIDE the network are trusted automatically.", false, "Zero trust: never trust, always verify — inside or outside the perimeter."),
  pick(
    "6B · Industrial control systems",
    "Which industrial control system (ICS) part directly controls the factory machines?",
    "Programmable Logic Controller (PLC)",
    ["Data historian", "Content Delivery Network (CDN)", "Virtual Private Cloud (VPC)"],
    "PLCs run the machinery; the Human-Machine Interface (HMI) lets people control it; the historian stores the data.",
  ),
  order(
    "6A · Resilient architecture",
    "Replication: order from the SMALLEST area to the LARGEST.",
    ["Local replication (one data center)", "Regional replication (data centers in one region)", "Geo-redundant storage (another region)"],
    "The wider the copies are spread, the bigger the disaster they survive.",
  ),
  multi(
    "6B · Internet of Things",
    "Which TWO make Internet of Things (IoT) devices risky?",
    ["Limited power and memory for security controls", "Often hard or impossible to patch"],
    ["They always use strong encryption", "They get automatic monthly updates"],
    "Many IoT devices are rushed to market, underpowered and “un-patchable”.",
  ),
]);

/* ======================================================================= Lesson 7 */

const L7 = lesson(7, "Explain Resiliency and Site Security Concepts", "Asset management, backups, redundancy, high availability and physical security.", [
  pick(
    "7A · Asset tracking",
    "A database that tracks IT assets and how they are configured is a…",
    "Configuration Management Database (CMDB)",
    ["Mobile Device Management (MDM)", "Honeypot", "Uninterruptible Power Supply (UPS)"],
    "The CMDB records assets and their configurations, supporting change management.",
  ),
  tf("7A · Snapshots", "True or false: a snapshot captures a VM or file system at one point in time.", true, "VM, filesystem and SAN snapshots let you roll back to a known state."),
  order(
    "7A · Secure data destruction",
    "Disposing of an old disk: put the steps in order.",
    ["Sanitization", "Destruction", "Certification"],
    "Wipe the data, destroy the media, then get a certificate proving it was done.",
  ),
  slider(
    "7A · Data backups",
    "The 3-2-1 backup rule: keep how many COPIES of your data?",
    { min: 1, max: 6, unit: "copies", correct: 3 },
    "3 copies, on 2 types of media, with 1 copy offsite.",
  ),
  pick(
    "7B · Site resiliency",
    "A fully equipped site with current data that can take over within minutes is a…",
    "Hot site",
    ["Warm site", "Cold site", "Honeynet"],
    "Hot = ready now. Warm = some equipment, data must be restored. Cold = space and power only.",
  ),
  multi(
    "7B · Power redundancy",
    "Which TWO keep servers running when the mains power fails?",
    ["An Uninterruptible Power Supply (UPS)", "A generator"],
    ["A cable lock", "A bollard"],
    "A UPS bridges the gap with batteries; a generator runs for longer outages.",
  ),
  tf(
    "7B · Clustering",
    "True or false: in an ACTIVE/PASSIVE cluster, both nodes handle traffic at the same time.",
    false,
    "Active/passive: one node waits to take over. Active/active: both work at once.",
  ),
  pick(
    "7B · Deception technologies",
    "A fake file called “passwords.xlsx” that raises an alert when it is opened is a…",
    "Honeyfile",
    ["Honeynet", "Fake telemetry", "Bollard"],
    "Honeyfiles, honeytokens and honeypots lure attackers and reveal them.",
  ),
  order(
    "7C · Physical security",
    "Layers of physical security: order from the OUTSIDE in.",
    ["Perimeter fence and lighting", "Guarded building entrance", "Access control vestibule (mantrap)", "Locked server cabinet"],
    "Defense in depth: each layer slows an intruder down.",
  ),
  multi(
    "7C · Alarms and sensors",
    "Which TWO are SENSOR types used in alarm systems?",
    ["Infrared", "Pressure"],
    ["Bollard", "Fencing"],
    "Sensors: infrared, pressure, microwave and ultrasonic. Bollards and fences are barriers.",
  ),
]);

/* ======================================================================= Lesson 8 */

const L8 = lesson(8, "Explain Vulnerability Management", "OS, application and cloud vulnerabilities, scanning, CVSS and remediation.", [
  pick(
    "8A · Zero-day",
    "A flaw nobody knew about is attacked before any patch exists. This is a…",
    "Zero-day vulnerability",
    ["False positive", "Legacy system", "Misconfiguration"],
    "Developers have “zero days” to fix it once it becomes known.",
  ),
  tf("8A · Jailbreaking", "True or false: jailbreaking gives full access on an iOS device.", true, "Jailbreaking = iOS; rooting = Android. Both bypass the vendor's protections."),
  multi(
    "8A · Cryptographic vulnerabilities",
    "Which TWO are cryptographic vulnerabilities?",
    ["Weak keys", "Misconfigured cipher suites"],
    ["A race condition", "Sideloading apps"],
    "Weak keys, old algorithms and bad cipher suites weaken cryptography.",
  ),
  pick(
    "8B · Web application attacks",
    "Which attack is this request trying?",
    "Cross-site scripting (XSS)",
    ["SQL injection (SQLi)", "Cross-site request forgery (CSRF)", "Buffer overflow"],
    "A <script> tag injected into a page parameter is XSS.",
    { exhibit: "GET /search?q=<script>alert(document.cookie)</script> HTTP/1.1" },
  ),
  order(
    "8D · Remediation",
    "Vulnerability management: put the steps in order.",
    ["Scan to identify", "Analyze and prioritize", "Remediate (patch)", "Re-scan to validate"],
    "Find it, rank it, fix it, then prove the fix worked.",
  ),
  slider(
    "8D · CVSS",
    "Common Vulnerability Scoring System (CVSS): a score of what or more is CRITICAL?",
    { min: 0, max: 10, correct: 9 },
    "Critical = 9.0–10.0. High = 7.0–8.9.",
  ),
  tf(
    "8D · False negatives",
    "True or false: a false NEGATIVE is a real vulnerability that the scanner MISSED.",
    true,
    "A false positive reports a problem that isn't there; a false negative misses a real one.",
  ),
  pick(
    "8C · Penetration testing",
    "The testers are given NO information about the target. This test is…",
    "An unknown environment test",
    ["A known environment test", "A partially known environment test", "A bug bounty"],
    "Unknown environment was called “black box”; known = white box; partially known = gray box.",
  ),
  order(
    "8B · Race conditions",
    "A time-of-check to time-of-use (TOCTOU) attack: put the steps in order.",
    ["The program checks the file", "The attacker swaps the file", "The program uses the swapped file"],
    "The attack happens in the gap between the check and the use.",
  ),
  multi(
    "8C · Vulnerability scanning",
    "Which TWO are network vulnerability scanners?",
    ["Nessus", "OpenVAS"],
    ["Snort", "Ansible"],
    "Snort is an IDS; Ansible manages configurations.",
  ),
]);

/* ======================================================================= Lesson 9 */

const L9 = lesson(9, "Evaluate Network Security Capabilities", "Secure baselines, wireless security, NAC, ACLs, IDS/IPS and web filtering.", [
  pick(
    "9A · Network access control",
    "Checking a device's identity and health BEFORE it can join the network is…",
    "Network Access Control (NAC)",
    ["Web filtering", "A site survey", "A heat map"],
    "NAC authenticates users and devices first, with or without an agent.",
  ),
  tf(
    "9A · Wireless",
    "True or false: Wi-Fi Protected Setup (WPS) is a safe way to connect devices.",
    false,
    "WPS is vulnerable. The Device Provisioning Protocol (DPP, “Easy Connect”) replaces it.",
  ),
  order("9A · Wireless encryption", "Wi-Fi security: order from the OLDEST and weakest to the NEWEST and strongest.", ["WEP", "WPA", "WPA2", "WPA3"], "WEP is broken; use WPA3 (or at least WPA2)."),
  slider(
    "9A · Wireless encryption",
    "Which Wi-Fi Protected Access (WPA) version introduced Simultaneous Authentication of Equals (SAE)?",
    { min: 1, max: 3, correct: 3 },
    "WPA3 Personal uses SAE instead of the old pre-shared key handshake.",
  ),
  pick(
    "9B · IDS rules",
    "What happens when this rule matches?",
    "An alert is raised",
    ["The traffic is blocked", "The server restarts", "The packet is deleted"],
    "The rule's action is “alert” — detection. An intrusion prevention system would “drop”.",
    { exhibit: 'alert tcp any any -> 192.0.2.0/24 22 (msg:"SSH brute force"; threshold:type both, track by_src, count 5, seconds 60;)' },
  ),
  multi(
    "9B · Detection methods",
    "Which TWO are intrusion detection methods?",
    ["Signature-based", "Anomaly-based"],
    ["Round robin", "Heat map"],
    "Signature-based matches known patterns; anomaly/behavior-based spots unusual activity.",
  ),
  tf(
    "9B · Detection methods",
    "True or false: behavior-based detection can spot NEW attacks that have no signature yet.",
    true,
    "It compares activity with a baseline, so it doesn't need a known signature.",
  ),
  pick(
    "9B · Web filtering",
    "A school blocks gambling websites for its students. Which control is this?",
    "Web filtering (content categories)",
    ["Load balancing", "Port security", "Network segmentation"],
    "Web filters enforce acceptable use and block malicious sites by URL and category.",
  ),
  order(
    "9A · Wireless installation",
    "Installing Wi-Fi in a new building: put the steps in order.",
    ["Do a site survey", "Build a heat map of signal strength", "Place the access points", "Re-test the coverage"],
    "Survey first, map the signal, then place the access points (WAPs) and verify.",
  ),
  multi(
    "9A · Secure baselines",
    "Which TWO belong in a secure baseline for a router?",
    ["Change the default credentials", "Use secure management (SSH, not Telnet)"],
    ["Enable Telnet for easy access", "Leave every unused service on"],
    "Change defaults, disable what you don't need, and manage over encrypted protocols.",
  ),
]);

/* ======================================================================= Lesson 10 */

const L10 = lesson(10, "Assess Endpoint Security Capabilities", "Endpoint hardening, EDR/XDR, data diodes and mobile device security.", [
  pick(
    "10A · Advanced protection",
    "Which tool records endpoint activity and can isolate an infected laptop?",
    "Endpoint Detection and Response (EDR)",
    ["Data diode", "Geofencing", "Group Policy"],
    "EDR monitors endpoints continuously and can respond, for example by isolating the host.",
  ),
  tf("10A · Encryption", "True or false: full disk encryption (FDE) protects the data if a laptop is stolen.", true, "Without the key, the thief sees only ciphertext."),
  multi(
    "10A · Hardening",
    "Which TWO are endpoint HARDENING steps?",
    ["Disable unused services and ports", "Change default passwords"],
    ["Give every user admin rights", "Turn off automatic patching"],
    "Hardening removes what isn't needed and changes defaults.",
  ),
  slider(
    "10A · Specialized devices",
    "A data diode (unidirectional gateway) lets data flow in how many directions?",
    { min: 1, max: 4, unit: "direction", correct: 1 },
    "One direction only — used to protect ICS/SCADA networks.",
  ),
  order(
    "10A · Patch management",
    "Patching endpoints: put the steps in order.",
    ["Find the available patches", "Test them on a few machines", "Deploy them to all endpoints", "Verify they installed"],
    "Testing first avoids breaking every machine at once.",
  ),
  pick(
    "10B · Deployment models",
    "The company buys the phone, and staff may also use it personally. Which model?",
    "Corporate owned, personally enabled (COPE)",
    ["Bring your own device (BYOD)", "Corporate owned, business only (COBO)", "Choose your own device (CYOD)"],
    "COPE: company-owned, personal use allowed.",
  ),
  tf("10B · Location services", "True or false: geofencing can lock features when a device leaves a set area.", true, "Geofencing triggers rules based on the device's location."),
  pick(
    "10B · Location services",
    "A student posts this photo online. What does the hidden data leak?",
    "Where the photo was taken (GPS tagging)",
    ["The phone's password", "The Wi-Fi key", "Nothing — it's safe"],
    "EXIF data can include GPS coordinates. Privacy is the main concern with location services.",
    { exhibit: "IMG_2041.jpg  Camera: Phone  GPSLatitude: 26.2235  GPSLongitude: 50.5876" },
  ),
  order(
    "10A · Advanced protection",
    "EDR responds to malware: put the steps in order.",
    ["Detect the suspicious process", "Alert the analyst", "Isolate the endpoint", "Remove the malware"],
    "Detect, alert, contain, then eradicate.",
  ),
  multi(
    "10B · Connection methods",
    "Which TWO are RISKY mobile habits?",
    ["Joining an evil twin Wi-Fi network", "Leaving Bluetooth discoverable in public"],
    ["Using the company VPN", "Encrypting the device storage"],
    "Rogue networks and open Bluetooth expose the device. A VPN and encryption protect it.",
  ),
]);

/* ======================================================================= Lesson 11 */

const L11 = lesson(11, "Enhance Application Security Capabilities", "Secure protocols, TLS, email security (SPF/DKIM/DMARC) and secure coding.", [
  pick(
    "11A · File transfer",
    "Which file transfer protocol runs over Secure Shell (SSH)?",
    "SSH File Transfer Protocol (SFTP)",
    ["File Transfer Protocol (FTP)", "Trivial File Transfer Protocol (TFTP)", "Telnet"],
    "FTP and TFTP are cleartext. SFTP is protected by SSH.",
  ),
  tf("11A · Email services", "True or false: Simple Mail Transfer Protocol (SMTP) encrypts email by default.", false, "SMTP is cleartext by default; use SMTPS / STARTTLS."),
  slider(
    "11A · Transport Layer Security",
    "TLS 1.x: which is the OLDEST version you should still allow?",
    { min: 1, max: 1.3, step: 0.1, correct: 1.2 },
    "Allow only TLS 1.2 or newer. TLS 1.0 and 1.1 are deprecated.",
  ),
  order(
    "11A · Email security",
    "An email arrives: put the checks in order.",
    ["Sender Policy Framework (SPF): is this server allowed to send?", "DomainKeys Identified Mail (DKIM): is the signature valid?", "DMARC: apply the domain's policy", "Deliver, quarantine or reject"],
    "Domain-based Message Authentication, Reporting and Conformance (DMARC) uses the SPF and DKIM results.",
  ),
  pick(
    "11A · Email security",
    "This DNS TXT record is a…",
    "Sender Policy Framework (SPF) record",
    ["DKIM public key", "DMARC policy", "MX record"],
    "“v=spf1” lists the servers allowed to send mail for the domain; “-all” rejects the rest.",
    { exhibit: "v=spf1 ip4:198.51.100.25 include:mail.example -all" },
  ),
  multi(
    "11A · Secure protocols",
    "Which TWO are SECURE protocols?",
    ["LDAPS (LDAP over TLS)", "SNMPv3"],
    ["Telnet", "FTP"],
    "LDAPS and Simple Network Management Protocol version 3 (SNMPv3) add encryption; Telnet and FTP are cleartext.",
  ),
  tf(
    "11B · Input validation",
    "True or false: client-side input validation alone is enough to stop injection attacks.",
    false,
    "Attackers bypass the browser. Always validate on the server too.",
  ),
  pick(
    "11B · Sandboxing",
    "Running software in an isolated area with no access to the OS or the network is…",
    "Sandboxing",
    ["Obfuscation", "Error handling", "Code signing"],
    "A sandbox stops the software from reaching other processes, the OS and the network.",
  ),
  order(
    "11A · Cipher suites",
    "Read the cipher suite: put its parts in the order they appear.",
    ["Key exchange (ECDHE)", "Authentication (RSA)", "Bulk encryption (AES128-GCM)", "Hash (SHA256)"],
    "Before TLS 1.3, a suite names the key exchange, authentication, cipher and hash.",
    { exhibit: "ECDHE-RSA-AES128-GCM-SHA256" },
  ),
  multi(
    "11B · Secure coding",
    "Which TWO are SECURE coding practices?",
    ["Validate all input", "Show users generic error messages"],
    ["Show users full error details", "Hard-code passwords in the code"],
    "Detailed errors and hard-coded secrets give attackers information.",
  ),
]);

/* ======================================================================= Lesson 12 */

const L12 = lesson(12, "Explain Alerting and Monitoring Concepts", "Incident response, digital forensics, data sources and alert tuning.", [
  order(
    "12A · Incident response",
    "Put the FIRST FOUR incident response steps in order.",
    ["Preparation", "Detection", "Analysis", "Containment"],
    "Preparation → Detection → Analysis → Containment, then Eradication, Recovery and Lessons learned.",
  ),
  pick(
    "12A · Incident response",
    "Responders switch to a separate phone line so the intruder cannot see their messages. What is this?",
    "Out-of-band communication",
    ["Legal hold", "Threat hunting", "A tabletop exercise"],
    "Out-of-band communication avoids alerting an intruder who may be watching e-mail or chat.",
  ),
  tf(
    "12A · Testing and training",
    "True or false: a tabletop exercise is run on LIVE systems.",
    false,
    "A facilitator presents a scenario and the team talks it through — no live systems are touched.",
  ),
  multi(
    "12A · Preparation",
    "Which TWO belong to the PREPARATION step?",
    ["A communication plan", "Building the incident response team (CIRT)"],
    ["Isolating the infected host", "Wiping the malware"],
    "Preparation = the team, the communication plan and the tools, BEFORE anything happens. Isolating is containment; wiping is eradication.",
  ),
  order(
    "12B · Digital forensics",
    "Order of volatility: put these from MOST to LEAST volatile.",
    ["CPU registers and cache", "System memory (RAM)", "Data on the hard disk", "Archived backups"],
    "Collect the evidence that disappears fastest first: registers/cache → RAM → disk → remote logs and archives.",
  ),
  tf(
    "12B · Preservation",
    "True or false: a write blocker lets investigators copy a drive WITHOUT changing it.",
    true,
    "A write blocker prevents any write to the source drive. A hash then PROVES the copy didn't change.",
  ),
  pick(
    "12B · Due process",
    "A lawsuit is expected, so related data must be kept and must NOT be deleted. This is a…",
    "Legal hold",
    ["Chain of custody", "Due process", "Root cause analysis"],
    "A legal hold preserves information that may be needed as evidence.",
  ),
  pick(
    "12C · Log data",
    "Which data source produced this line?",
    "Host operating system authentication log",
    ["Firewall log", "Packet capture", "Manager dashboard"],
    "sshd + “Failed password” = a Linux authentication log (syslog/journald) on the host itself.",
    { exhibit: "Oct 11 22:14:15 srv01 sshd[2231]: Failed password for root from 203.0.113.9 port 4022 ssh2" },
  ),
  slider(
    "12A · Lessons learned",
    "Root cause analysis: the classic technique asks “Why?” how many times?",
    { min: 1, max: 10, unit: "whys", correct: 5 },
    "The Five Whys: keep asking “why?” (about five times) until you reach the root cause.",
  ),
  multi(
    "12D · Alert tuning",
    "Which TWO are alert TUNING techniques?",
    ["Refining the detection rules", "Redirecting sudden alert floods"],
    ["Pulling the plug on the server", "Deleting old log files"],
    "Tuning reduces false positives: refine/mute rules, redirect floods and infrastructure alerts, use machine learning (ML) analysis.",
  ),
]);

/* ======================================================================= Lesson 13 */

const L13 = lesson(13, "Analyze Indicators of Malicious Activity", "Malware, physical and network attacks, password attacks and application attacks.", [
  pick(
    "13A · Ransomware",
    "Malware that encrypts your files and demands payment is…",
    "Crypto-ransomware",
    ["A logic bomb", "Adware", "A keylogger"],
    "Crypto-malware is high-impact ransomware: it encrypts files or whole drives.",
  ),
  tf("13A · Worms", "True or false: a worm needs a user to open a file before it can spread.", false, "Worms spread by themselves over the network. Viruses need a host file or user action."),
  multi(
    "13A · Backdoors and rootkits",
    "Which TWO hide in the system or give the attacker remote control?",
    ["A rootkit", "A remote access trojan (RAT)"],
    ["Adware", "Bloatware"],
    "Rootkits hide with SYSTEM/root privileges; a RAT gives the attacker remote control.",
  ),
  pick(
    "13C · Web server logs",
    "Which attack shows in this web server log?",
    "Directory traversal",
    ["SQL injection", "Cross-site request forgery (CSRF)", "Replay attack"],
    "“../” sequences try to reach files outside the web root, such as /etc/passwd.",
    { exhibit: '198.51.100.7 - - "GET /download?file=../../../../etc/passwd HTTP/1.1" 403' },
  ),
  order(
    "13B · DDoS",
    "A distributed denial of service (DDoS) attack with a botnet: put the steps in order.",
    ["The attacker infects hosts with bots", "Handlers (C2) send the command", "The bots flood the target", "The service goes down"],
    "Command and control (C2) handlers direct the compromised hosts at the victim.",
  ),
  slider(
    "13C · Web server logs",
    "HTTP status codes that start with which digit mean a SERVER error?",
    { min: 1, max: 5, correct: 5 },
    "5xx = server error (like 500). 4xx = client error (like 403 or 404).",
  ),
  tf("13B · Wireless attacks", "True or false: an evil twin is a rogue access point pretending to be a real one.", true, "Evil twins masquerade as legitimate access points to launch on-path attacks."),
  pick(
    "13B · Password attacks",
    "ONE common password is tried against MANY different accounts. This is…",
    "Password spraying",
    ["Brute force", "A dictionary attack", "Pass the hash"],
    "Spraying avoids account lockouts by trying few passwords on many accounts.",
  ),
  order(
    "13B · On-path attacks",
    "Address Resolution Protocol (ARP) poisoning: put the steps in order.",
    ["The attacker sends fake ARP replies", "Victims map the gateway's IP to the attacker's MAC", "Traffic flows through the attacker", "The attacker reads or changes the data"],
    "ARP poisoning puts the attacker on-path (“man in the middle”).",
  ),
  multi(
    "13C · Injection attacks",
    "Which TWO are INJECTION attacks?",
    ["SQL injection", "XML External Entity (XXE)"],
    ["Replay attack", "Evil twin"],
    "Both inject crafted input that the application processes as code or commands.",
  ),
]);

/* ======================================================================= Lesson 14 */

const L14 = lesson(14, "Summarize Security Governance Concepts", "Policies, standards and procedures, the legal environment, change management and automation.", [
  pick(
    "14A · Procedures",
    "Step-by-step instructions to complete a task the same way every time are a…",
    "Procedure",
    ["Policy", "Guideline", "Standard"],
    "Procedures and playbooks are step-by-step and repeatable.",
  ),
  tf("14A · Guidelines", "True or false: guidelines are more flexible than policies.", true, "Guidelines recommend; policies are rules that must be followed."),
  order("14A · Governance documents", "Order from the MOST general to the MOST detailed.", ["Policy", "Standard", "Procedure"], "Policies set the rules, standards add specific details, procedures give the steps."),
  slider(
    "14A · Legal environment",
    "General Data Protection Regulation (GDPR): a personal data breach must be reported to the authority within how many hours?",
    { min: 24, max: 96, step: 24, unit: "hours", correct: 72 },
    "72 hours after becoming aware of the breach.",
  ),
  multi(
    "14B · Change management",
    "Which TWO should a change request include before it is approved?",
    ["An impact analysis", "Test results"],
    ["A plan to change during peak hours", "A way to skip the review board"],
    "The change review board looks at impact, test results, rollout and backout plans.",
  ),
  pick(
    "14B · Change management",
    "If the change fails, which plan puts the system back the way it was?",
    "Backout plan",
    ["Rollout plan", "Maintenance window", "Allow list"],
    "A backout plan restores the previous working state.",
  ),
  tf(
    "14B · Downtime",
    "True or false: a maintenance window is a planned time for changes, to limit the impact on users.",
    true,
    "Changes go in agreed windows because restarts and dependencies cause downtime.",
  ),
  pick(
    "14C · Automation",
    "What does this script do?",
    "Locks the accounts of staff who have left",
    ["Creates new user accounts", "Deletes everyone's files", "Changes the root password"],
    "usermod -L locks each account listed in leavers.txt — automation enforces policy without human error.",
    { exhibit: 'for user in $(cat leavers.txt); do\n  usermod -L "$user"\ndone' },
  ),
  order(
    "14B · Change management",
    "A change: put the steps in order.",
    ["Submit the change request", "Analyze the impact", "The change review board approves", "Implement it in the maintenance window"],
    "Request → assess → approve → implement (with a backout plan ready).",
  ),
  multi(
    "14C · Automation",
    "Which TWO are RISKS of automation and orchestration?",
    ["A single point of failure", "Technical debt"],
    ["Fewer human errors", "Faster responses"],
    "Automation adds complexity, cost, technical debt and possible single points of failure.",
  ),
]);

/* ======================================================================= Lesson 15 */

const L15 = lesson(15, "Explain Risk Management Processes", "Risk analysis and strategies, business impact analysis, vendors, audits and pen testing.", [
  pick(
    "15A · Risk strategies",
    "The risk left over AFTER controls are put in place is…",
    "Residual risk",
    ["Inherent risk", "Risk appetite", "Risk threshold"],
    "Inherent risk is before any mitigation; residual risk is what remains after it.",
  ),
  tf("15A · Risk strategies", "True or false: buying cyber insurance is TRANSFERRING the risk.", true, "Transference shifts the financial impact to a third party."),
  multi(
    "15A · Risk analysis",
    "Which TWO are QUANTITATIVE risk values?",
    ["Annualized loss expectancy (ALE)", "Single loss expectancy (SLE)"],
    ["A High/Medium/Low rating", "A heat map color"],
    "Quantitative analysis uses numbers; ratings and colors are qualitative.",
  ),
  slider(
    "15A · Business impact analysis",
    "Maximum tolerable downtime (MTD) is 8 hours and the recovery time objective (RTO) is 5 hours. How many hours are left for the work recovery time (WRT)?",
    { min: 0, max: 8, unit: "hours", correct: 3 },
    "RTO + WRT must fit inside the MTD: 8 − 5 = 3 hours.",
  ),
  order(
    "15A · Risk management",
    "Managing a risk: put the steps in order.",
    ["Identify the risk", "Analyze it", "Choose a strategy", "Monitor it with key risk indicators (KRIs)"],
    "Identify → analyze → respond → monitor.",
  ),
  pick(
    "15A · Risk analysis",
    "What is the annualized loss expectancy (ALE)?",
    "10,000",
    ["5,000", "20,000", "2,500"],
    "SLE = 10,000 × 50% = 5,000. ALE = SLE × 2 times a year = 10,000.",
    { exhibit: "Asset value: 10,000   Exposure factor: 50%   Expected: 2 times a year" },
  ),
  tf(
    "15B · Legal agreements",
    "True or false: a non-disclosure agreement (NDA) protects confidential information shared with a vendor.",
    true,
    "An NDA legally binds the parties to keep the information confidential.",
  ),
  pick(
    "15B · Vendor assessment",
    "A contract clause that lets you inspect the vendor's security is a…",
    "Right-to-audit clause",
    ["Memorandum of understanding (MOU)", "Service level agreement (SLA)", "Business partnership agreement (BPA)"],
    "It gives you the right to check the vendor's controls yourself.",
  ),
  order(
    "15C · Penetration testing",
    "A penetration test: put the phases in order.",
    ["Reconnaissance", "Scanning", "Exploitation", "Report the findings"],
    "Gather information, find weaknesses, exploit them with permission, then report.",
  ),
  multi(
    "15C · Exercise types",
    "A PURPLE team exercise combines which TWO teams?",
    ["Red team (attackers)", "Blue team (defenders)"],
    ["Marketing team", "Legal team"],
    "Purple = red and blue working together and sharing what they learn.",
  ),
]);

/* ======================================================================= Lesson 16 */

const L16 = lesson(16, "Summarize Data Protection and Compliance Concepts", "Data types and classification, privacy, data sovereignty, DLP and security training.", [
  pick(
    "16A · Data sovereignty",
    "Data must stay in the country whose laws apply to it. This is…",
    "Data sovereignty",
    ["Data masking", "Tokenization", "The right to be forgotten"],
    "Data sovereignty restricts storing and processing data outside the jurisdiction.",
  ),
  tf(
    "16A · Privacy data",
    "True or false: under GDPR, people can ask for their personal data to be deleted.",
    true,
    "The right to be forgotten lets data subjects request deletion.",
  ),
  slider(
    "16A · Data classifications",
    "Data classifications are typically defined in how many levels?",
    { min: 1, max: 6, unit: "levels", correct: 3 },
    "Typically three levels, such as public, confidential and critical. Names vary by organization.",
  ),
  order(
    "16A · Data classifications",
    "Order from the LEAST to the MOST sensitive.",
    ["Public", "Internal", "Confidential", "Restricted"],
    "The more sensitive the class, the stronger the protections required.",
  ),
  multi(
    "16A · Privacy data",
    "Which TWO are personally identifiable information (PII)?",
    ["A passport number", "A home address"],
    ["The company's public price list", "A press release"],
    "PII identifies a person. Public company information is not privacy data.",
  ),
  pick(
    "16A · Data loss prevention",
    "Which tool finds sensitive data and blocks it from leaving by email?",
    "Data loss prevention (DLP)",
    ["Web application firewall (WAF)", "Load balancer", "Honeypot"],
    "DLP discovers and classifies sensitive data and enforces rules on it.",
  ),
  tf(
    "16B · Conduct policies",
    "True or false: an acceptable use policy (AUP) explains what staff may and may not do with company IT.",
    true,
    "The AUP sets the rules for using the organization's systems and networks.",
  ),
  pick(
    "16B · Training techniques",
    "The security team sent these emails on purpose. Which training technique is this?",
    "A phishing campaign",
    ["Gamification", "Computer-based training", "A tabletop exercise"],
    "Simulated phishing measures who clicks and who reports, then targets the training.",
    { exhibit: "SIMULATED PHISHING — results\nClicked: 14   Reported: 31   Ignored: 55" },
  ),
  order(
    "16B · Training lifecycle",
    "The security awareness training lifecycle: put the stages in order.",
    ["Assess the needs", "Plan and develop the training", "Deliver the training", "Evaluate and improve"],
    "A lifecycle approach keeps the training relevant.",
  ),
  multi(
    "16A · Data breaches",
    "Which TWO are consequences of a data breach for an organization?",
    ["Fines", "Reputation damage"],
    ["Lower insurance costs", "More customer trust"],
    "Breaches bring fines, reputation damage, identity theft for customers and lost intellectual property.",
  ),
]);

export const LIVE_SETS: LiveSet[] = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L12, L13, L14, L15, L16];
export const getLiveSet = (id: string) => LIVE_SETS.find((s) => s.id === id);
