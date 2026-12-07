/* =========================================================
 * GRC simulator for the Lessons 14–16 interactive lab
 * (Governance · Risk management · Data protection & compliance).
 * One story: the student is the new Governance, Risk and
 * Compliance (GRC) officer at Northwind Health, a clinic group
 * with an online pharmacy shop. Every workspace click runs one of
 * these commands; each emits a `gov` event for the step checks
 * and the animations. All names and companies are fictional.
 * ========================================================= */

import type { LabEvent, ShellCommand, SocInfo } from "./types";
import { fail, txt } from "./shell";

const ev = (kind: string, ok: boolean, info: SocInfo = {}): LabEvent => ({ type: "gov", kind, ok, info });
const say = (text: string, events: LabEvent[], tone?: "ok" | "err") => ({ stdout: txt(text), events, tone });
const csv = (s?: string) => (s ? s.split(",").filter(Boolean) : []);
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

/* ================================================================ 1 · documents & laws (L14) */

export type Tier = "policy" | "standard" | "procedure" | "guideline";
export const TIERS: { id: Tier; label: string; what: string }[] = [
  { id: "policy", label: "Policy", what: "WHAT and WHY — high-level rules, mandatory" },
  { id: "standard", label: "Standard", what: "the exact requirement — mandatory" },
  { id: "procedure", label: "Procedure", what: "HOW — step by step" },
  { id: "guideline", label: "Guideline", what: "a recommendation — optional" },
];
export const DOCS: { id: string; title: string; text: string; tier: Tier; why: string }[] = [
  { id: "aup", title: "Acceptable Use Policy (AUP)", text: "Company IT may be used for business purposes only. Misuse leads to disciplinary action.", tier: "policy", why: "General rules everyone must follow = a policy." },
  { id: "pwd", title: "Password requirements", text: "Passwords must be at least 14 characters and changed after any compromise.", tier: "standard", why: "An exact, measurable requirement = a standard." },
  { id: "starter", title: "New starter checklist", text: "1. Sign the AUP  2. Create the account  3. Issue the badge  4. Book security training", tier: "procedure", why: "Numbered steps to follow = a procedure." },
  { id: "cafe", title: "Working from cafés", text: "Consider using a privacy screen, and avoid public Wi-Fi when you can.", tier: "guideline", why: "“Consider…”, “when you can” = optional advice, a guideline." },
  { id: "infosec", title: "Information Security Policy", text: "Management commits to protecting patient information. All staff must follow the security standards.", tier: "policy", why: "Management's commitment and intent = the top policy." },
  { id: "crypto", title: "Encryption rules", text: "Data at rest: AES-256. Data in transit: TLS 1.2 or newer. No exceptions.", tier: "standard", why: "Named algorithms and versions that must be used = a standard." },
  { id: "playbook", title: "Ransomware playbook", text: "Step 1 isolate the PC · Step 2 call the incident lead · Step 3 keep the evidence", tier: "procedure", why: "A playbook is a procedure for one type of incident." },
  { id: "manager", title: "Password manager tips", text: "We recommend letting the password manager create long, random passwords for you.", tier: "guideline", why: "“We recommend” = a guideline, not a rule." },
];

export const DATASETS: { id: string; label: string; law: string; why: string }[] = [
  { id: "patients", label: "Patient records at the US clinics", law: "HIPAA", why: "Health Insurance Portability and Accountability Act (HIPAA): health information in the US." },
  { id: "cards", label: "Card payments in the online pharmacy", law: "PCI DSS", why: "Payment Card Industry Data Security Standard (PCI DSS): anyone who takes card payments." },
  { id: "eu", label: "Personal data of patients living in the EU", law: "GDPR", why: "General Data Protection Regulation (GDPR): personal data of people in the EU — wherever the company is." },
  { id: "loans", label: "Customers of Northwind Finance, our lending company (payment-plan loans)", law: "GLBA", why: "Gramm-Leach-Bliley Act (GLBA): customer data held by US financial services companies." },
];
/** the main laws Lesson 14 names per sector (the rest on the slide are only examples) */
export const LAWS = ["GDPR", "HIPAA", "PCI DSS", "GLBA"];
export const ENFORCERS: { id: string; label: string }[] = [
  { id: "us", label: "US federal law" },
  { id: "eu", label: "European Union (EU) regulation" },
  { id: "contract", label: "Industry contract (not a law)" },
];
export const ENFORCED: Record<string, string> = { HIPAA: "us", GLBA: "us", GDPR: "eu", "PCI DSS": "contract" };

/* ================================================================ 2 · change management (L14) */

export const IMPACTS: { id: string; label: string; real: boolean; why: string }[] = [
  { id: "restart", label: "The Card API service restarts (about 5 minutes of downtime)", real: true, why: "A service restart is downtime — plan it." },
  { id: "legacy", label: "The legacy pharmacy-stock app needs Java 8, and the patch upgrades Java", real: true, why: "A dependency: the legacy app breaks if Java changes." },
  { id: "allow", label: "The firewall allow list must include the new update server", real: true, why: "Allow/deny lists must be updated, or the patch download is blocked." },
  { id: "printers", label: "The office printers stop working", real: false, why: "The printers don't depend on the payment server." },
];
export const WINDOWS: { id: string; label: string; ok: boolean; why: string }[] = [
  { id: "now", label: "Today 11:00 (busiest sales hour)", ok: false, why: "Downtime during peak sales hurts customers." },
  { id: "sun", label: "Sunday 02:00 (lowest sales)", ok: true, why: "A maintenance window when almost nobody is using the shop." },
  { id: "fri", label: "Friday 17:00 (everyone leaving)", ok: false, why: "Busy evening orders — and no staff if it goes wrong." },
];
export const BACKOUTS: { id: string; label: string; ok: boolean; why: string }[] = [
  { id: "none", label: "None — it's only a patch", ok: false, why: "Every change needs a way back if it fails." },
  { id: "snapshot", label: "Snapshot the server first and keep the old package", ok: true, why: "A backout plan: restore the snapshot if anything breaks." },
  { id: "hope", label: "Call the vendor if it breaks", ok: false, why: "That's not a plan to reverse the change." },
];

/* ================================================================ 3 · automation (L14) */

export const BLOCKS: { id: string; label: string }[] = [
  { id: "account", label: "Create the account in the directory" },
  { id: "group", label: "Add to the “Nurses” security group" },
  { id: "mailbox", label: "Create the mailbox" },
  { id: "laptop", label: "Enrol the laptop in Mobile Device Management (MDM)" },
  { id: "notify", label: "Notify the manager (ticket closed)" },
];
export const GUARDS: { id: string; label: string }[] = [
  { id: "admins", label: "Block adding anyone to the Domain Admins group without approval" },
  { id: "public", label: "Block creating public cloud storage" },
];
export const CONSIDERATIONS: { id: string; label: string; real: boolean }[] = [
  { id: "spof", label: "Single point of failure — if the automation breaks, nobody gets accounts", real: true },
  { id: "complex", label: "Complexity — more systems linked together", real: true },
  { id: "cost", label: "Cost — tools, licences and the time to build them", real: true },
  { id: "debt", label: "Technical debt — quick scripts nobody maintains", real: true },
  { id: "inconsistent", label: "Less consistent results than doing it by hand", real: false },
];

/* ================================================================ 4 · risk analysis (L15) */

export type Lvl = "low" | "med" | "high";
export const LEVELS: Lvl[] = ["low", "med", "high"];
export const RISKS_MAP: { id: string; label: string; likely: Lvl; impact: Lvl; note: string }[] = [
  { id: "ransom", label: "Ransomware on the clinic network", likely: "high", impact: "high", note: "phishing emails every week · would stop all clinics" },
  { id: "quake", label: "Earthquake destroys the data center", likely: "low", impact: "high", note: "very rare here · would destroy everything" },
  { id: "laptop", label: "A laptop is stolen from a car", likely: "high", impact: "med", note: "about 6 times a year · disk is encrypted, device must be replaced" },
  { id: "deface", label: "The website shows a defaced page", likely: "med", impact: "low", note: "a few attempts a year · no patient data on it" },
];
/** values for the quantitative calculation */
export const CALC: Record<string, { label: string; av: number; ef: number; aro: number }> = {
  flood: { label: "Flood in the basement server room", av: 200_000, ef: 0.25, aro: 0.1 },
  laptop: { label: "Stolen laptops", av: 2_000, ef: 1, aro: 6 },
};
export const CONTROL_COST = 8_000;

/* ================================================================ 5 · risk register (L15) */

export type Resp = "avoid" | "transfer" | "mitigate" | "accept";
export const RESPONSES: Resp[] = ["avoid", "transfer", "mitigate", "accept"];
export const REGISTER: { id: string; label: string; inherent: number; resp: Resp; residual: number; why: string }[] = [
  { id: "ransom", label: "Ransomware stops the clinics", inherent: 9, resp: "mitigate", residual: 4, why: "Controls reduce it: Endpoint Detection and Response (EDR), patching, backups." },
  { id: "lawsuit", label: "Lawsuit costs after a data breach", inherent: 6, resp: "transfer", residual: 2, why: "Cyber insurance moves the financial impact to the insurer." },
  { id: "fax", label: "An old fax-to-email service sends prescriptions unencrypted (2 doctors use it)", inherent: 6, resp: "avoid", residual: 0, why: "Retire the service — the activity, and the risk, are gone." },
  { id: "logo", label: "The website shows an old logo if the image server fails", inherent: 1, resp: "accept", residual: 1, why: "Tiny impact: fixing it costs more than the risk." },
];
export const APPETITE = 3; // the board: "we are a hospital — conservative"
export const EXTRA_CONTROLS: { id: string; label: string; cut: number; why: string }[] = [
  { id: "immutable", label: "Immutable offline backups (can't be encrypted by the attacker)", cut: 2, why: "Ransomware can no longer destroy the recovery copy." },
  { id: "av2", label: "A second antivirus on every PC", cut: 0, why: "Two antivirus products clash and add almost nothing." },
  { id: "poster", label: "A poster in the break room", cut: 0, why: "Nice, but it doesn't measurably reduce ransomware risk." },
];
export const COMPENSATING: { id: string; label: string; ok: boolean }[] = [
  { id: "segment", label: "Isolate it in its own network segment", ok: true },
  { id: "nothing", label: "No extra control — the vendor will fix it", ok: false },
];
export const EXPIRY: { id: string; label: string; ok: boolean }[] = [
  { id: "90d", label: "Review in 90 days", ok: true },
  { id: "never", label: "Never expires", ok: false },
];

/* ================================================================ 6 · BIA (L15) */

export const BIA_TARGET = { rpo: 1, mtd: 8, wrt: 2 };
export const BACKUP_OPTS: { id: string; label: string; loss: number; cost: number }[] = [
  { id: "nightly", label: "Nightly backup", loss: 24, cost: 1 },
  { id: "4h", label: "Every 4 hours", loss: 4, cost: 2 },
  { id: "hourly", label: "Every hour", loss: 1, cost: 3 },
  { id: "cdp", label: "Continuous replication", loss: 0, cost: 8 },
];
export const RESTORE_OPTS: { id: string; label: string; hours: number; cost: number }[] = [
  { id: "tape", label: "Restore from tape", hours: 10, cost: 1 },
  { id: "disk", label: "Restore a disk image", hours: 5, cost: 2 },
  { id: "warm", label: "Warm standby site", hours: 2, cost: 5 },
  { id: "hot", label: "Hot site (fail over)", hours: 0.25, cost: 9 },
];
export const ARRAYS: { id: string; label: string; mtbf: number; mttr: number }[] = [
  { id: "a", label: "Array A", mtbf: 50_000, mttr: 8 },
  { id: "b", label: "Array B", mtbf: 200_000, mttr: 1 },
  { id: "c", label: "Array C", mtbf: 10_000, mttr: 0.5 },
];

/* ================================================================ 7 · vendors (L15) */

export const VENDORS: { id: string; name: string; price: string; evidence: string[]; red: string[]; ok: boolean; why: string }[] = [
  {
    id: "a",
    name: "CloudBook Ltd",
    price: "$4,000 / month",
    evidence: ["Independent audit report (System and Organization Controls 2 (SOC 2) Type II)", "Penetration test last month — all fixed", "Data hosted in the EU", "Questionnaire answered in full"],
    red: [],
    ok: true,
    why: "Evidence from independent audits and testing = due diligence passed.",
  },
  {
    id: "b",
    name: "QuickSlots",
    price: "$900 / month",
    evidence: ["“Trust us, we are secure”"],
    red: ["No audit report", "Refused the questionnaire", "Won't say where the data is stored"],
    ok: false,
    why: "Cheap, but no evidence at all — due diligence fails.",
  },
  {
    id: "c",
    name: "MedSched Inc",
    price: "$3,500 / month",
    evidence: ["Independent audit report"],
    red: ["Owned by our Chief Financial Officer's brother (conflict of interest)", "Subcontracts the hosting to an unknown company (supply chain risk)"],
    ok: false,
    why: "A conflict of interest and an unknown subcontractor in the supply chain.",
  },
];
export type Agreement = "NDA" | "MOU" | "MSA" | "SOW" | "SLA";
export const AGREEMENTS: Agreement[] = ["NDA", "MOU", "MSA", "SOW", "SLA"];
export const CLAUSES: { id: string; text: string; type: Agreement }[] = [
  { id: "c1", text: "Both sides keep the booking system design secret during the talks.", type: "NDA" },
  { id: "c2", text: "We intend to work together. This letter is not legally binding.", type: "MOU" },
  { id: "c3", text: "The general legal terms for all the work we will do together.", type: "MSA" },
  { id: "c4", text: "Build the booking site: deliverables, timeline and price for this project.", type: "SOW" },
  { id: "c5", text: "99.95% uptime and a 1-hour response to critical incidents, with service credits if missed.", type: "SLA" },
];
export const CONTRACT_EXTRAS: { id: string; label: string }[] = [
  { id: "audit", label: "Right-to-audit clause — we may audit the vendor's security" },
  { id: "breach", label: "The vendor must report breaches to us within 24 hours" },
  { id: "eu", label: "Patient data must stay in the EU" },
];
export const MONITOR_OPTS: { id: string; label: string; ok: boolean; why: string }[] = [
  { id: "ignore", label: "Do nothing — it's almost 99.95%", ok: false, why: "Vendor monitoring means acting on missed targets." },
  { id: "credit", label: "Claim the service credit and hold a vendor review", ok: true, why: "The SLA was missed: use its remedy and review the vendor." },
  { id: "cancel", label: "Cancel the contract today", ok: false, why: "Too drastic for one missed month — and the clinics need the service." },
];

/* ================================================================ 8 · audits & pen testing (L15) */

export const SCOPE: { id: string; label: string; inScope: boolean; why: string }[] = [
  { id: "booking", label: "booking.northwind-health.example (our booking site)", inScope: true, why: "Ours, and the thing we want tested." },
  { id: "portal", label: "Staff portal", inScope: true, why: "Ours — internet-facing, worth testing." },
  { id: "ehr", label: "Electronic Health Record (EHR) production database", inScope: false, why: "Live patient data: a crash could harm patients — keep it out." },
  { id: "payprov", label: "The payment provider's servers", inScope: false, why: "Not ours: testing them without their permission is illegal." },
];
export const PT_TYPES: { id: string; label: string; what: string }[] = [
  { id: "known", label: "Known environment", what: "full details given (white box)" },
  { id: "partial", label: "Partially known environment", what: "some details (gray box)" },
  { id: "unknown", label: "Unknown environment", what: "no details, like a real outside attacker (black box)" },
];
export const RECON: { id: string; label: string; kind: "passive" | "active" }[] = [
  { id: "whois", label: "Look up the domain owner (WHOIS)", kind: "passive" },
  { id: "jobs", label: "Read the clinic's job adverts for the software they use", kind: "passive" },
  { id: "leaks", label: "Search public breach dumps for staff emails", kind: "passive" },
  { id: "scan", label: "Port-scan the booking server", kind: "active" },
  { id: "banner", label: "Connect to the web server and read its version banner", kind: "active" },
  { id: "axfr", label: "Try a Domain Name System (DNS) zone transfer on their server", kind: "active" },
];
export const AUDITS: { id: string; text: string; kind: string }[] = [
  { id: "self", text: "Our IT team checks its own controls every quarter.", kind: "internal" },
  { id: "pci", text: "An independent firm checks us against the card payment standard.", kind: "external" },
  { id: "regulator", text: "The health regulator inspects the clinics.", kind: "regulatory" },
  { id: "attest", text: "The Chief Executive Officer (CEO) signs a statement that the controls work.", kind: "attestation" },
];
export const AUDIT_KINDS: { id: string; label: string }[] = [
  { id: "internal", label: "Internal self-assessment" },
  { id: "external", label: "External independent audit" },
  { id: "regulatory", label: "Regulatory examination" },
  { id: "attestation", label: "Attestation" },
];

/* ================================================================ 9 · data classification (L16) */

export const CLASSES: { id: string; label: string }[] = [
  { id: "public", label: "Public" },
  { id: "private", label: "Private" },
  { id: "confidential", label: "Confidential" },
  { id: "restricted", label: "Restricted" },
];
export const DATA_ITEMS: { id: string; label: string; cls: string; why: string }[] = [
  { id: "hours", label: "Clinic opening hours on the website", cls: "public", why: "Already published for everyone." },
  { id: "staff", label: "Staff home addresses and phone numbers", cls: "private", why: "Personal information about employees." },
  { id: "prices", label: "Supplier price list", cls: "confidential", why: "Internal business information." },
  { id: "diag", label: "Patient diagnoses", cls: "restricted", why: "Regulated health data — the highest protection." },
  { id: "cards", label: "Customers' card numbers", cls: "restricted", why: "Regulated payment data (PCI DSS)." },
];
export const STATES: { id: string; label: string; example: string; method: string }[] = [
  { id: "rest", label: "At rest", example: "Backups stored on the backup server", method: "disk" },
  { id: "transit", label: "In transit", example: "The booking form sent to the server", method: "tls" },
  { id: "use", label: "In use", example: "A card number on the support agent's screen", method: "mask" },
];
export const METHODS: { id: string; label: string }[] = [
  { id: "disk", label: "Encryption at rest (AES-256)" },
  { id: "tls", label: "Transport Layer Security (TLS)" },
  { id: "mask", label: "Masking (**** **** **** 4821)" },
  { id: "hash", label: "Hashing" },
];
export const CARD_ROWS = [
  { name: "L. Haddad", card: "4532 7781 0093 4821", token: "tok_8f2a91c3" },
  { name: "O. Saleh", card: "5199 2210 6634 7710", token: "tok_b71e04d9" },
  { name: "M. Karimi", card: "4716 0042 9981 2205", token: "tok_3c5d77a0" },
];

/* ================================================================ 10 · privacy & compliance (L16) */

export const ENTITIES: { id: string; label: string; role: string; why: string }[] = [
  { id: "patient", label: "Maria, a patient", role: "subject", why: "The person the data is about = the data subject." },
  { id: "northwind", label: "Northwind Health", role: "controller", why: "Decides WHY and HOW the data is processed = the controller." },
  { id: "cloudbook", label: "CloudBook Ltd (runs our bookings)", role: "processor", why: "Processes the data for us, on our instructions = the processor." },
  { id: "cmo", label: "Chief Medical Officer", role: "owner", why: "The senior manager accountable for the patient data = the data owner." },
  { id: "itops", label: "IT operations team", role: "custodian", why: "Looks after the storage and backups day to day = the custodian." },
];
export const ROLES: { id: string; label: string }[] = [
  { id: "subject", label: "Data subject" },
  { id: "controller", label: "Data controller" },
  { id: "processor", label: "Data processor" },
  { id: "owner", label: "Data owner" },
  { id: "custodian", label: "Data custodian" },
];
export const PLACES: { id: string; label: string; keep: boolean; why: string }[] = [
  { id: "booking", label: "Online booking account", keep: false, why: "No reason to keep it — delete." },
  { id: "newsletter", label: "Newsletter list", keep: false, why: "Marketing has no legal basis once she objects — delete." },
  { id: "analytics", label: "Marketing analytics profile", keep: false, why: "Delete." },
  { id: "medical", label: "Medical records", keep: true, why: "Health law requires keeping medical records for 10 years — a legal exception." },
  { id: "invoices", label: "Invoices", keep: true, why: "Tax law requires keeping invoices for 7 years." },
];
export const REGIONS: { id: string; label: string; ok: boolean; why: string }[] = [
  { id: "us", label: "US-East (cheapest)", ok: false, why: "EU patients' data leaving the EU needs extra legal safeguards." },
  { id: "eu", label: "EU-Frankfurt", ok: true, why: "Data sovereignty: the data stays under EU law." },
  { id: "any", label: "Any region the provider chooses", ok: false, why: "Then you don't know which country's laws apply." },
];
export const BREACH_OPTS: { id: string; label: string; ok: boolean; why: string }[] = [
  { id: "wait", label: "Wait until the investigation is fully finished", ok: false, why: "GDPR gives 72 hours from discovery — investigations take longer." },
  { id: "notify", label: "Escalate to the Data Protection Officer (DPO) and notify the regulator by Thursday 09:00", ok: true, why: "Within 72 hours of discovery, then inform the affected patients." },
  { id: "hide", label: "Fix it quietly — nothing was published", ok: false, why: "Hiding a breach adds fines and destroys trust." },
];
export const CONSEQUENCES: { id: string; label: string; real: boolean }[] = [
  { id: "fines", label: "Fines", real: true },
  { id: "sanctions", label: "Sanctions (e.g. banned from processing data)", real: true },
  { id: "reputation", label: "Reputational damage", real: true },
  { id: "licence", label: "Loss of licence (e.g. to take card payments)", real: true },
  { id: "contract", label: "Contractual impacts (partners can end contracts)", real: true },
  { id: "sales", label: "More sales from the publicity", real: false },
];

/* ================================================================ 11 · DLP & destruction (L16) */

export const DLP_PATTERNS: { id: string; label: string }[] = [
  { id: "patient", label: "Patient ID + diagnosis codes" },
  { id: "recipes", label: "Cafeteria recipes" },
];
export const DLP_CHANNELS: { id: string; label: string }[] = [
  { id: "email", label: "Email" },
  { id: "web", label: "Web uploads" },
  { id: "usb", label: "Universal Serial Bus (USB) drives" },
];
export const DLP_ACTIONS: { id: string; label: string }[] = [
  { id: "block", label: "Block & notify" },
  { id: "log", label: "Log only" },
];
export const DISPOSAL: { id: string; label: string; method: string; why: string }[] = [
  { id: "ssd", label: "A laptop Solid-State Drive (SSD) going to a new nurse", method: "sanitize", why: "Reused inside the company: sanitize (cryptographic erase) — the drive keeps working." },
  { id: "hdd", label: "Broken hard drives from the old EHR server (leaving the company)", method: "destroy", why: "Leaving the company with patient data: physically destroy (shred) them." },
  { id: "paper", label: "Boxes of old appointment printouts", method: "shred", why: "Paper: cross-cut shred (or pulp/burn)." },
];
export const DISPOSAL_METHODS: { id: string; label: string }[] = [
  { id: "delete", label: "Delete the files" },
  { id: "sanitize", label: "Sanitize (cryptographic erase)" },
  { id: "destroy", label: "Physical destruction (shredder)" },
  { id: "shred", label: "Cross-cut paper shredding" },
  { id: "bin", label: "Recycling bin" },
];

/* ================================================================ 12 · awareness (L16) */

export const DESK: { id: string; label: string; bad: boolean; why: string; x: number; y: number }[] = [
  { id: "note", label: "Sticky note on the monitor", bad: true, why: "“EHR pw: Clinic2024!” — never write passwords down.", x: 30, y: 16 },
  { id: "screen", label: "Unlocked screen", bad: true, why: "The EHR is open and nobody is there — lock the screen (Win + L).", x: 46, y: 28 },
  { id: "file", label: "Patient file on the desk", bad: true, why: "Sensitive papers must be locked away (clean desk).", x: 22, y: 62 },
  { id: "usb", label: "USB stick “found in the car park”", bad: true, why: "Unknown removable media can carry malware — hand it to IT.", x: 64, y: 66 },
  { id: "badge", label: "Staff badge left on the desk", bad: true, why: "Anyone could take it and walk in — keep your badge with you.", x: 80, y: 50 },
  { id: "mug", label: "Coffee mug", bad: false, why: "Just a mug.", x: 74, y: 22 },
  { id: "plant", label: "Plant", bad: false, why: "Just a plant.", x: 8, y: 30 },
];
export const TRAINING: { id: string; label: string; ok: boolean; why: string }[] = [
  { id: "fire", label: "Dismiss everyone who clicked", ok: false, why: "Punishing staff stops them reporting — the opposite of what you want." },
  { id: "phish", label: "Phishing & social engineering course (computer-based, with a game)", ok: true, why: "Targeted, engaging training for the group that clicked most." },
  { id: "none", label: "No action — it was only a test", ok: false, why: "The test showed a real gap. Act on it." },
];
export const ANOMALIES: { id: string; label: string; bad: boolean; why: string }[] = [
  { id: "bulk", label: "A colleague downloads 3,000 patient records at 02:00", bad: true, why: "Risky and unusual — possible insider threat or stolen account." },
  { id: "travel", label: "Sara signs in from another country 10 minutes after signing in at the clinic", bad: true, why: "Unexpected behaviour — impossible travel." },
  { id: "door", label: "A “delivery driver” without a badge asks you to hold the secure door", bad: true, why: "Tailgating — a social engineering trick." },
  { id: "normal", label: "A doctor opens her own patient's record during her shift", bad: false, why: "Normal work." },
];

/* ================================================================ final mission (L14–16) */

export const FIN_DATA: { id: string; label: string; law: string }[] = [
  { id: "xray", label: "Patient X-rays and treatment notes", law: "HIPAA" },
  { id: "till", label: "Card payments at the reception desk", law: "PCI DSS" },
];
export const FIN_CALC = { av: 300_000, ef: 0.5, aro: 0.2, control: 12_000 };
export const FIN_FINDINGS: { id: string; label: string; resp: Resp; why: string }[] = [
  { id: "xpc", label: "The X-ray PC runs an unsupported OS — the vendor's software needs it", resp: "mitigate", why: "Can't replace it yet: reduce the risk (segment it, restrict access)." },
  { id: "insure", label: "No cyber insurance for breach costs", resp: "transfer", why: "Buy cyber insurance — transfer the financial impact." },
  { id: "kiosk", label: "A free public Wi-Fi kiosk in the waiting room nobody uses, on the clinic network", resp: "avoid", why: "Nobody needs it: remove it — avoid the risk completely." },
];
export const FIN_BIA = { rpo: 4, mtd: 24, wrt: 4 };

/* ================================================================ state */

export interface GovState {
  docs: Record<string, Tier>;
  laws: Record<string, string>;
  enforce: Record<string, string>;
  chg: { yolo: boolean; rfc: boolean; window?: string; backout?: string; impacts: string[]; approved: boolean; tested: boolean; rolled: boolean };
  auto: { manual: boolean; built: boolean; order: string[]; guards: Record<string, boolean>; ran: boolean; cons: string[] };
  risk: { placed: Record<string, { likely: Lvl; impact: Lvl }>; sle: Record<string, number>; ale: Record<string, number>; decided: boolean };
  reg: { resp: Record<string, Resp>; applied: boolean; extra?: string; exception: boolean };
  bia: { backup: string; restore: string; runs: number; array?: string };
  ven: { asked: boolean; picked?: string; agreements: Record<string, Agreement>; extras: Record<string, boolean>; signed: boolean; monitor?: string };
  pt: { roe: boolean; type?: string; recon: Record<string, string>; audits: Record<string, string> };
  data: { cls: Record<string, string>; protect: Record<string, string>; dumps: number; tokenized: boolean };
  priv: { roles: Record<string, string>; erase: Record<string, string>; region?: string; breach?: string; cons: string[] };
  dlp: { leaks: number; rule: boolean; blocked: number; disposal: Record<string, string>; cert: boolean };
  aware: { spotted: string[]; campaigns: number; trained: boolean; reported: string[] };
  fin: { laws: Record<string, string>; sle?: number; ale?: number; buy?: string; resp: Record<string, Resp>; bia?: { backup: string; restore: string }; rfc: boolean; approved: boolean };
}

export function newGovState(): GovState {
  return {
    docs: {},
    laws: {},
    enforce: {},
    chg: { yolo: false, rfc: false, impacts: [], approved: false, tested: false, rolled: false },
    auto: { manual: false, built: false, order: [], guards: { admins: false, public: false }, ran: false, cons: [] },
    risk: { placed: {}, sle: {}, ale: {}, decided: false },
    reg: { resp: {}, applied: false, exception: false },
    bia: { backup: "nightly", restore: "tape", runs: 0 },
    ven: { asked: false, agreements: {}, extras: {}, signed: false },
    pt: { roe: false, recon: {}, audits: {} },
    data: { cls: {}, protect: {}, dumps: 0, tokenized: false },
    priv: { roles: {}, erase: {}, cons: [] },
    dlp: { leaks: 0, rule: false, blocked: 0, disposal: {}, cert: false },
    aware: { spotted: [], campaigns: 0, trained: false, reported: [] },
    fin: { laws: {}, resp: {}, rfc: false, approved: false },
  };
}

/* ================================================================ helpers used by the UI and checks */

export const residualOf = (s: GovState, id: string) => {
  const r = REGISTER.find((x) => x.id === id)!;
  const picked = s.reg.resp[id];
  if (!s.reg.applied || !picked) return r.inherent;
  if (picked !== r.resp) return r.inherent; // the wrong response does not reduce it
  const extra = id === "ransom" && s.reg.extra ? EXTRA_CONTROLS.find((c) => c.id === s.reg.extra)?.cut ?? 0 : 0;
  return Math.max(r.resp === "avoid" ? 0 : 1, r.residual - extra);
};
export const biaOutcome = (backup: string, restore: string, t = BIA_TARGET) => {
  const b = BACKUP_OPTS.find((x) => x.id === backup)!;
  const r = RESTORE_OPTS.find((x) => x.id === restore)!;
  const down = r.hours + t.wrt;
  return { loss: b.loss, rto: r.hours, wrt: t.wrt, down, rpoOk: b.loss <= t.rpo, mtdOk: down <= t.mtd, cost: b.cost + r.cost };
};
/** the cheapest backup that meets the RPO, the cheapest restore that meets the MTD */
export const cheapestBackup = (rpo: number) => BACKUP_OPTS.filter((b) => b.loss <= rpo).sort((a, b) => a.cost - b.cost)[0].id;
export const cheapestRestore = (t: { mtd: number; wrt: number }) =>
  RESTORE_OPTS.filter((r) => r.hours + t.wrt <= t.mtd).sort((a, b) => a.cost - b.cost)[0].id;

/* ================================================================ commands */

export function govCommands(s: GovState): Record<string, ShellCommand> {
  const usage = (u: string) => fail(`usage: ${u}`);

  return {
    /* ---------- 1. documents & laws ---------- */
    doc: async ({ args }) => {
      const [action, id, tier] = args;
      const d = DOCS.find((x) => x.id === id);
      if (action !== "file" || !d || !TIERS.some((t) => t.id === tier)) return usage("doc file <document> policy|standard|procedure|guideline");
      const ok = d!.tier === tier;
      if (ok) s.docs[id] = tier as Tier;
      const filed = DOCS.filter((x) => s.docs[x.id] === x.tier).length;
      return say(
        ok ? `✔ ${d!.title} → ${tier}. ${d!.why}` : `✗ Not a ${tier}. Read the wording again: is it a rule, an exact requirement, steps, or advice?`,
        [ev("doc-file", ok, { id, tier, filed, total: DOCS.length })],
        ok ? "ok" : "err",
      );
    },
    law: async ({ args }) => {
      const [id, ...rest] = args;
      const law = rest.join(" ");
      const d = DATASETS.find((x) => x.id === id);
      if (!d || !LAWS.includes(law)) return usage("law <data set> <law>");
      const ok = d!.law === law;
      if (ok) s.laws[id] = law;
      const done = DATASETS.filter((x) => s.laws[x.id] === x.law).length;
      return say(ok ? `✔ ${d!.why}` : `✗ ${law} does not cover “${d!.label}”.`, [ev("law", ok, { id, law, done })], ok ? "ok" : "err");
    },
    enforce: async ({ args }) => {
      const who = args[args.length - 1];
      const law = args.slice(0, -1).join(" ");
      if (!(law in ENFORCED) || !ENFORCERS.some((e) => e.id === who)) return usage("enforce <law> us|eu|contract");
      const ok = ENFORCED[law] === who;
      if (ok) s.enforce[law] = who;
      const done = Object.keys(ENFORCED).filter((l) => s.enforce[l] === ENFORCED[l]).length;
      const note: Record<string, string> = {
        HIPAA: "HIPAA is a US federal law (health care).",
        GLBA: "GLBA is a US federal law (financial services companies).",
        GDPR: "GDPR is an EU regulation — it protects people in the EU even when the company is elsewhere.",
        "PCI DSS": "PCI DSS is NOT a law: the card brands enforce it through contracts. Break it and you can lose the right to take cards.",
      };
      return say(ok ? `✔ ${note[law]}` : `✗ Not quite — who makes ${law} binding?`, [ev("enforce", ok, { law, who, done })], ok ? "ok" : "err");
    },

    /* ---------- 2. change management ---------- */
    change: async ({ args }) => {
      const [action, a, b, c] = args;
      if (action === "now") {
        s.chg.yolo = true;
        return say(
          "11:00 — patch installed with no process.\n✗ The Card API restarted in the middle of the sales peak (12 minutes down).\n✗ Java was upgraded — the legacy pharmacy-stock app crashed.\n✗ No snapshot, no backout plan: 3 hours to rebuild by hand.\nLost: about $40,000 in orders. Nobody approved it, nobody knew.",
          [ev("chg-now", false, {})],
          "err",
        );
      }
      if (action === "rfc") {
        const w = WINDOWS.find((x) => x.id === a);
        const bo = BACKOUTS.find((x) => x.id === b);
        if (!w || !bo) return usage("change rfc <window> <backout> <impacts,…>");
        const impacts = csv(c);
        const missing = IMPACTS.filter((x) => x.real && !impacts.includes(x.id));
        const wrong = IMPACTS.filter((x) => !x.real && impacts.includes(x.id));
        const ok = w!.ok && bo!.ok && !missing.length && !wrong.length;
        s.chg.rfc = ok;
        s.chg.window = a;
        s.chg.backout = b;
        s.chg.impacts = impacts;
        s.chg.approved = false;
        const problems = [
          ...missing.map((x) => `✗ Impact analysis missed: ${x.label}`),
          ...wrong.map((x) => `✗ ${x.why}`),
          w!.ok ? "" : `✗ Window: ${w!.why}`,
          bo!.ok ? "" : `✗ Backout plan: ${bo!.why}`,
        ].filter(Boolean);
        return say(
          ok ? `✔ Request for Change (RFC) complete: impact analysis (3 effects), window ${w!.label}, backout: snapshot.` : `RFC not ready:\n${problems.join("\n")}`,
          [ev("chg-rfc", ok, { window: a, backout: b, impacts, problems: problems.length })],
          ok ? "ok" : "err",
        );
      }
      if (action === "cab") {
        if (!s.chg.rfc) return say("✗ The Change Advisory Board (CAB) rejects it: the RFC is incomplete.", [ev("chg-cab", false, {})], "err");
        s.chg.approved = true;
        return say("✔ CAB approved: impact understood, backout plan ready, maintenance window agreed.", [ev("chg-cab", true, {})], "ok");
      }
      if (action === "test") {
        if (!s.chg.approved) return say("✗ Get CAB approval before testing.", [ev("chg-test", false, {})], "err");
        s.chg.tested = true;
        return say(
          "Staging test results:\n✔ Card API restarts in 40 s\n✔ Legacy app still on Java 8 (kept, as the impact analysis said)\n✔ Update server reachable through the allow list\n✔ Backout tested: snapshot restore takes 4 minutes",
          [ev("chg-test", true, {})],
          "ok",
        );
      }
      if (action === "rollout") {
        if (!s.chg.tested) return say("✗ Test it in staging first and record the results.", [ev("chg-roll", false, {})], "err");
        s.chg.rolled = true;
        return say(
          "Sunday 02:00 — patch rolled out in the maintenance window.\n✔ 40 s restart, no customer noticed\n✔ Documentation updated: server config v1.4 → v1.5 in version control, diagram updated",
          [ev("chg-roll", true, {})],
          "ok",
        );
      }
      return usage("change now|rfc|cab|test|rollout");
    },

    /* ---------- 3. automation ---------- */
    auto: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "manual") {
        s.auto.manual = true;
        return say(
          "Onboarding by hand (1 nurse):\n• 5 separate tickets to 3 teams\n• 2 days until she could log in\n✗ Account copied from another user → she was also added to the FINANCE group by mistake",
          [ev("auto-manual", false, {})],
          "err",
        );
      }
      if (action === "build") {
        const order = csv(a);
        if (order.length !== BLOCKS.length || !BLOCKS.every((x) => order.includes(x.id))) return usage("auto build <all 5 blocks in order>");
        const ok = order[0] === "account" && order[order.length - 1] === "notify";
        s.auto.built = ok;
        s.auto.order = order;
        return say(
          ok
            ? "✔ Playbook saved. The account is created first (everything else needs it) and the manager is told last."
            : order[0] !== "account"
            ? "✗ Nothing can be added to an account that doesn't exist yet — what must come first?"
            : "✗ Tell the manager only when everything is ready.",
          [ev("auto-build", ok, { order })],
          ok ? "ok" : "err",
        );
      }
      if (action === "guard") {
        if (!GUARDS.some((g) => g.id === a) || !["on", "off"].includes(b)) return usage("auto guard <guardrail> on|off");
        s.auto.guards[a] = b === "on";
        return say(`Guardrail “${GUARDS.find((g) => g.id === a)!.label}” ${b === "on" ? "ON" : "OFF"}.`, [ev("auto-guard", b === "on", { id: a, guards: Object.keys(s.auto.guards).filter((k) => s.auto.guards[k]) })]);
      }
      if (action === "run") {
        if (!s.auto.built) return say("✗ Build the playbook first.", [ev("auto-run", false, {})], "err");
        s.auto.ran = true;
        const guarded = !!s.auto.guards.admins;
        return say(
          `Running the playbook for 5 new nurses…\n✔ 5 accounts, groups, mailboxes and laptops in 3 minutes — all identical\n${
            guarded
              ? "🛡 A copied old script tried to add nurse5 to Domain Admins → blocked by the guardrail, ticket raised"
              : "⚠ A copied old script added nurse5 to Domain Admins — nothing stopped it! (switch on the guardrail)"
          }`,
          [ev("auto-run", guarded, { guarded })],
          guarded ? "ok" : "err",
        );
      }
      if (action === "cons") {
        const picked = csv(a);
        const real = CONSIDERATIONS.filter((x) => x.real).map((x) => x.id);
        const ok = real.every((x) => picked.includes(x)) && picked.every((x) => real.includes(x));
        s.auto.cons = picked;
        return say(
          ok
            ? "✔ Right: automation is fast and consistent, but adds complexity and cost, can become a single point of failure, and leaves technical debt if nobody maintains it."
            : picked.includes("inconsistent")
            ? "✗ Automation is MORE consistent than people — that's one of its main benefits."
            : "✗ Some real drawbacks are still missing.",
          [ev("auto-cons", ok, { picked })],
          ok ? "ok" : "err",
        );
      }
      return usage("auto manual|build|guard|run|cons");
    },

    /* ---------- 4. risk analysis ---------- */
    risk: async ({ args }) => {
      const [action, id, a, b] = args;
      if (action === "place") {
        const r = RISKS_MAP.find((x) => x.id === id);
        if (!r || !LEVELS.includes(a as Lvl) || !LEVELS.includes(b as Lvl)) return usage("risk place <risk> <likelihood> <impact>");
        const ok = r!.likely === a && r!.impact === b;
        if (ok) s.risk.placed[id] = { likely: a as Lvl, impact: b as Lvl };
        const done = RISKS_MAP.filter((x) => s.risk.placed[x.id]).length;
        return say(
          ok ? `✔ ${r!.label}: likelihood ${a}, impact ${b}.` : `✗ Read the note again: “${r!.note}”.`,
          [ev("risk-place", ok, { id, likely: a, impact: b, done })],
          ok ? "ok" : "err",
        );
      }
      if (action === "sle" || action === "ale") {
        const c = CALC[id];
        if (!c) return usage("risk sle|ale <scenario> <value> <value>");
        const pair = [a, b].sort().join("*");
        if (action === "sle") {
          const ok = pair === "av*ef";
          if (ok) s.risk.sle[id] = c.av * c.ef;
          return say(
            ok ? `✔ SLE = AV × EF = ${money(c.av)} × ${c.ef * 100}% = ${money(c.av * c.ef)} lost each time it happens.` : "✗ The Single Loss Expectancy (SLE) is the loss from ONE event: Asset Value (AV) × Exposure Factor (EF).",
            [ev("risk-calc", ok, { step: "sle", id, a, b, av: c.av, ef: c.ef, sle: c.av * c.ef })],
            ok ? "ok" : "err",
          );
        }
        if (s.risk.sle[id] === undefined) return say("✗ Calculate the SLE first.", [ev("risk-calc", false, { step: "ale", id })], "err");
        const ok = pair === "aro*sle";
        if (ok) s.risk.ale[id] = c.av * c.ef * c.aro;
        return say(
          ok
            ? `✔ ALE = SLE × ARO = ${money(c.av * c.ef)} × ${c.aro} = ${money(c.av * c.ef * c.aro)} per year.`
            : "✗ The Annualized Loss Expectancy (ALE) is the loss per YEAR: SLE × Annualized Rate of Occurrence (ARO).",
          [ev("risk-calc", ok, { step: "ale", id, a, b, sle: c.av * c.ef, aro: c.aro, ale: c.av * c.ef * c.aro })],
          ok ? "ok" : "err",
        );
      }
      if (action === "decide") {
        const [bigger, buy] = [id, a];
        if (!["flood", "laptop"].includes(bigger) || !["yes", "no"].includes(buy)) return usage("risk decide flood|laptop yes|no");
        const ok = bigger === "laptop" && buy === "no";
        s.risk.decided = ok;
        const msg = ok
          ? `✔ Stolen laptops cost ${money(12_000)}/year — more than the flood (${money(5_000)}/year): small but frequent losses add up.\n✔ Don't buy ${money(CONTROL_COST)}/year flood sensors to save ${money(5_000)}/year — a control should cost less than the loss it prevents.`
          : [
              bigger !== "laptop" ? "✗ Compare the ALEs, not the size of one event: which costs more PER YEAR?" : "",
              buy !== "no" ? `✗ The sensors cost ${money(CONTROL_COST)} a year to prevent ${money(5_000)} a year of losses.` : "",
            ]
              .filter(Boolean)
              .join("\n");
        return say(msg, [ev("risk-decide", ok, { bigger, buy })], ok ? "ok" : "err");
      }
      return usage("risk place|sle|ale|decide");
    },

    /* ---------- 5. risk register ---------- */
    reg: async ({ args }) => {
      const [action, id, a] = args;
      if (action === "resp") {
        const r = REGISTER.find((x) => x.id === id);
        if (!r || !RESPONSES.includes(a as Resp)) return usage("reg resp <risk> avoid|transfer|mitigate|accept");
        s.reg.resp[id] = a as Resp;
        s.reg.applied = false;
        const ok = r!.resp === a;
        const done = REGISTER.filter((x) => s.reg.resp[x.id] === x.resp).length;
        return say(ok ? `✔ ${a}: ${r!.why}` : `✗ ${a} is not the best response for “${r!.label}”.`, [ev("reg-resp", ok, { id, resp: a, done })], ok ? "ok" : "err");
      }
      if (action === "apply") {
        s.reg.applied = true;
        const rows = REGISTER.map((r) => ({ id: r.id, inherent: r.inherent, residual: residualOf(s, r.id) }));
        const allRight = REGISTER.every((r) => s.reg.resp[r.id] === r.resp);
        return say(
          `Controls applied. Inherent → residual risk:\n${rows.map((r) => `${r.id.padEnd(8)} ${r.inherent} → ${r.residual}`).join("\n")}\nResidual risk is what is LEFT after the response — it is never zero unless you avoid the activity.`,
          [ev("reg-apply", allRight, { rows: rows.map((r) => `${r.id}:${r.inherent}:${r.residual}`) })],
          allRight ? "ok" : "err",
        );
      }
      if (action === "control") {
        const c = EXTRA_CONTROLS.find((x) => x.id === id);
        if (!c) return usage("reg control <control>");
        s.reg.extra = id;
        const res = residualOf(s, "ransom");
        const ok = res <= APPETITE;
        return say(
          `${ok ? "✔" : "✗"} ${c!.why}\nRansomware residual risk: ${res} (board appetite: ${APPETITE} or less).`,
          [ev("reg-control", ok, { id, residual: res, appetite: APPETITE })],
          ok ? "ok" : "err",
        );
      }
      if (action === "exception") {
        const comp = COMPENSATING.find((x) => x.id === id);
        const exp = EXPIRY.find((x) => x.id === a);
        if (!comp || !exp) return usage("reg exception <compensating control> <expiry>");
        const ok = comp!.ok && exp!.ok;
        s.reg.exception = ok;
        return say(
          ok
            ? "✔ Exception recorded in the risk register: the legacy app stays unpatched for now, isolated in its own segment, owner: pharmacy manager, review in 90 days."
            : !comp!.ok
            ? "✗ An exception needs a compensating control to keep the risk acceptable meanwhile."
            : "✗ An exception must have an expiry/review date — otherwise it is forgotten forever.",
          [ev("reg-exception", ok, { comp: id, expiry: a })],
          ok ? "ok" : "err",
        );
      }
      return usage("reg resp|apply|control|exception");
    },

    /* ---------- 6. BIA ---------- */
    bia: async ({ args }) => {
      const [action, id] = args;
      if (action === "backup" || action === "restore") {
        const list = action === "backup" ? BACKUP_OPTS : RESTORE_OPTS;
        if (!list.some((x) => x.id === id)) return usage(`bia ${action} <option>`);
        if (action === "backup") s.bia.backup = id;
        else s.bia.restore = id;
        const o = biaOutcome(s.bia.backup, s.bia.restore);
        const cheapest = action === "backup" ? cheapestBackup(BIA_TARGET.rpo) : cheapestRestore(BIA_TARGET);
        const meets = action === "backup" ? o.rpoOk : o.mtdOk;
        const ok = id === cheapest;
        const msg =
          action === "backup"
            ? ok
              ? "✔ Every hour: at most 1 hour of records lost = meets the Recovery Point Objective (RPO), at the lowest cost."
              : meets
              ? "✗ It meets the RPO, but costs more than needed — choose the cheapest option that still meets it."
              : `✗ Up to ${o.loss} hours of records lost — more than the 1-hour RPO.`
            : ok
            ? `✔ Disk image: ${o.rto} h to restore + ${o.wrt} h to verify (WRT) = ${o.down} h ≤ ${BIA_TARGET.mtd} h Maximum Tolerable Downtime (MTD), at the lowest cost.`
            : meets
            ? "✗ It meets the MTD, but costs more than needed — choose the cheapest option that still meets it."
            : `✗ ${o.rto} h + ${o.wrt} h WRT = ${o.down} h — longer than the ${BIA_TARGET.mtd} h MTD.`;
        return say(msg, [ev(`bia-${action}`, ok, { id, ...o })], ok ? "ok" : "err");
      }
      if (action === "sim") {
        s.bia.runs += 1;
        const o = biaOutcome(s.bia.backup, s.bia.restore);
        const ok = o.rpoOk && o.mtdOk;
        return say(
          `Disaster at 16:00 — the EHR server fails.\nData lost since the last backup: ${o.loss} h (RPO ${BIA_TARGET.rpo} h) ${o.rpoOk ? "✔" : "✗"}\nDowntime: ${o.rto} h restore (RTO) + ${o.wrt} h Work Recovery Time (WRT) = ${o.down} h (MTD ${BIA_TARGET.mtd} h) ${o.mtdOk ? "✔" : "✗"}`,
          [ev("bia-sim", ok, { run: s.bia.runs, ...o })],
          ok ? "ok" : "err",
        );
      }
      if (action === "hw") {
        const arr = ARRAYS.find((x) => x.id === id);
        if (!arr) return usage("bia hw a|b|c");
        s.bia.array = id;
        const ok = id === "b";
        return say(
          ok
            ? "✔ Array B: the highest Mean Time Between Failures (MTBF) — it fails least often — AND a low Mean Time To Repair (MTTR) — it is fixed fast."
            : id === "a"
            ? "✗ Array A fails 4× as often as B and takes 8 hours to repair."
            : "✗ Array C repairs fast, but fails 20× as often as B.",
          [ev("bia-hw", ok, { id })],
          ok ? "ok" : "err",
        );
      }
      return usage("bia sim|backup|restore|hw");
    },

    /* ---------- 7. vendors ---------- */
    vendor: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "ask") {
        s.ven.asked = true;
        return say(
          `Questionnaire answers received:\n${VENDORS.map((v) => `${v.name}: ${[...v.evidence, ...v.red.map((r) => "⚠ " + r)].join(" · ")}`).join("\n")}`,
          [ev("ven-ask", true, {})],
          "ok",
        );
      }
      if (action === "pick") {
        const v = VENDORS.find((x) => x.id === a);
        if (!v) return usage("vendor pick a|b|c");
        if (!s.ven.asked) return say("✗ Send the questionnaire first — never choose without due diligence.", [ev("ven-pick", false, { id: a })], "err");
        if (v!.ok) s.ven.picked = a;
        return say(`${v!.ok ? "✔" : "✗"} ${v!.name}: ${v!.why}`, [ev("ven-pick", v!.ok, { id: a })], v!.ok ? "ok" : "err");
      }
      if (action === "agree") {
        const c = CLAUSES.find((x) => x.id === a);
        if (!c || !AGREEMENTS.includes(b as Agreement)) return usage("vendor agree <clause> NDA|MOU|MSA|SOW|SLA");
        const ok = c!.type === b;
        if (ok) s.ven.agreements[a] = b as Agreement;
        const done = CLAUSES.filter((x) => s.ven.agreements[x.id] === x.type).length;
        const names: Record<Agreement, string> = {
          NDA: "Non-Disclosure Agreement (NDA): keep information secret",
          MOU: "Memorandum of Understanding (MOU): intent, not binding",
          MSA: "Master Service Agreement (MSA): general terms for all future work",
          SOW: "Statement of Work (SOW): one project's deliverables, timeline and price",
          SLA: "Service-Level Agreement (SLA): measurable service levels",
        };
        return say(ok ? `✔ ${names[b as Agreement]}.` : `✗ Not a ${b}. ${names[b as Agreement]}.`, [ev("ven-agree", ok, { id: a, type: b, done })], ok ? "ok" : "err");
      }
      if (action === "clause") {
        if (!CONTRACT_EXTRAS.some((x) => x.id === a) || !["on", "off"].includes(b)) return usage("vendor clause <clause> on|off");
        s.ven.extras[a] = b === "on";
        return say(`Clause ${b === "on" ? "added" : "removed"}: ${CONTRACT_EXTRAS.find((x) => x.id === a)!.label}`, [ev("ven-clause", b === "on", { id: a, on: b === "on" })]);
      }
      if (action === "sign") {
        const ok = !!s.ven.extras.audit && !!s.ven.picked;
        s.ven.signed = ok;
        return say(
          ok
            ? "✔ Contract signed with CloudBook — including the right-to-audit clause: we can check their controls ourselves."
            : "✗ Without a right-to-audit clause you can never check the vendor's security yourself. Add it first.",
          [ev("ven-sign", ok, { extras: Object.keys(s.ven.extras).filter((k) => s.ven.extras[k]) })],
          ok ? "ok" : "err",
        );
      }
      if (action === "monitor") {
        const m = MONITOR_OPTS.find((x) => x.id === a);
        if (!m) return usage("vendor monitor <action>");
        if (m!.ok) s.ven.monitor = a;
        return say(`${m!.ok ? "✔" : "✗"} ${m!.why}`, [ev("ven-monitor", m!.ok, { id: a })], m!.ok ? "ok" : "err");
      }
      return usage("vendor ask|pick|agree|clause|sign|monitor");
    },

    /* ---------- 8. pen testing & audits ---------- */
    pt: async ({ args }) => {
      const [action, a, b, c] = args;
      if (action === "roe") {
        const inScope = csv(a);
        const wrongIn = SCOPE.filter((x) => !x.inScope && inScope.includes(x.id));
        const missing = SCOPE.filter((x) => x.inScope && !inScope.includes(x.id));
        const ok = !wrongIn.length && !missing.length && b === "night" && c === "on";
        s.pt.roe = ok;
        const problems = [
          ...wrongIn.map((x) => `✗ ${x.label}: ${x.why}`),
          ...missing.map((x) => `✗ ${x.label} should be tested.`),
          b === "night" ? "" : "✗ Testing any time could slow the clinics — agree a time window.",
          c === "on" ? "" : "✗ Name an emergency contact, in case the test breaks something.",
        ].filter(Boolean);
        return say(
          ok ? "✔ Rules of Engagement (RoE) signed: scope, time window (weeknights 22:00–05:00) and an emergency contact." : `RoE not ready:\n${problems.join("\n")}`,
          [ev("pt-roe", ok, { inScope, window: b, contact: c })],
          ok ? "ok" : "err",
        );
      }
      if (action === "type") {
        const t = PT_TYPES.find((x) => x.id === a);
        if (!t) return usage("pt type known|partial|unknown");
        const ok = a === "unknown";
        if (ok) s.pt.type = a;
        return say(
          ok ? "✔ Unknown environment: the testers get no details — exactly what an outside attacker would know." : `✗ ${t!.label} = ${t!.what}. The board wants the view of an outsider with no inside knowledge.`,
          [ev("pt-type", ok, { id: a })],
          ok ? "ok" : "err",
        );
      }
      if (action === "recon") {
        const r = RECON.find((x) => x.id === a);
        if (!r || !["passive", "active"].includes(b)) return usage("pt recon <action> passive|active");
        const ok = r!.kind === b;
        if (ok) s.pt.recon[a] = b;
        const done = RECON.filter((x) => s.pt.recon[x.id] === x.kind).length;
        return say(
          ok
            ? `✔ ${b === "passive" ? "Passive: the target never sees it (public information only)." : "Active: it touches the target's systems — it can be detected and logged."}`
            : `✗ Does “${r!.label}” send anything to the clinic's own systems?`,
          [ev("pt-recon", ok, { id: a, kind: b, done })],
          ok ? "ok" : "err",
        );
      }
      return usage("pt roe|type|recon");
    },
    audit: async ({ args }) => {
      const [action, a, b] = args;
      const x = AUDITS.find((y) => y.id === a);
      if (action !== "match" || !x || !AUDIT_KINDS.some((k) => k.id === b)) return usage("audit match <statement> <kind>");
      const ok = x!.kind === b;
      if (ok) s.pt.audits[a] = b;
      const done = AUDITS.filter((y) => s.pt.audits[y.id] === y.kind).length;
      const why: Record<string, string> = {
        internal: "Internal: the organization checks itself.",
        external: "External: an independent third party audits you.",
        regulatory: "Regulatory: a government body examines compliance.",
        attestation: "Attestation: a formal, signed statement that the controls work.",
      };
      return say(ok ? `✔ ${why[b]}` : `✗ ${why[b]} Is that what this statement describes?`, [ev("audit-match", ok, { id: a, kind: b, done })], ok ? "ok" : "err");
    },

    /* ---------- 9. data classification & protection ---------- */
    data: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "class") {
        const d = DATA_ITEMS.find((x) => x.id === a);
        if (!d || !CLASSES.some((c) => c.id === b)) return usage("data class <item> public|private|confidential|restricted");
        const ok = d!.cls === b;
        if (ok) s.data.cls[a] = b;
        const done = DATA_ITEMS.filter((x) => s.data.cls[x.id] === x.cls).length;
        return say(ok ? `✔ ${b}: ${d!.why}` : `✗ Not ${b}. Who would be harmed if “${d!.label}” leaked?`, [ev("data-class", ok, { id: a, cls: b, done })], ok ? "ok" : "err");
      }
      if (action === "protect") {
        const st = STATES.find((x) => x.id === a);
        if (!st || !METHODS.some((m) => m.id === b)) return usage("data protect rest|transit|use <method>");
        const ok = st!.method === b;
        if (ok) s.data.protect[a] = b;
        const done = STATES.filter((x) => s.data.protect[x.id] === x.method).length;
        const why: Record<string, string> = {
          rest: "Stored data: encrypt the disk/backup (AES-256).",
          transit: "Data moving over the network: encrypt the connection with TLS.",
          use: "Data shown or processed: mask it so the agent sees only the last 4 digits.",
        };
        return say(
          ok ? `✔ ${why[a]}` : b === "hash" ? "✗ Hashing is one-way — the data could never be read again. It's for passwords and integrity." : `✗ That method doesn't protect data ${st!.label.toLowerCase()}.`,
          [ev("data-protect", ok, { state: a, method: b, done })],
          ok ? "ok" : "err",
        );
      }
      if (action === "dump") {
        s.data.dumps += 1;
        const leaked = !s.data.tokenized;
        return say(
          leaked
            ? `Attacker copies the orders database:\n${CARD_ROWS.map((r) => `${r.name.padEnd(10)} ${r.card}`).join("\n")}\n✗ Real card numbers stolen — a PCI DSS breach.`
            : `Attacker copies the orders database:\n${CARD_ROWS.map((r) => `${r.name.padEnd(10)} ${r.token}`).join("\n")}\n🛡 Only tokens — worthless outside our payment vault.`,
          [ev("data-dump", !leaked, { run: s.data.dumps, tokenized: s.data.tokenized })],
          leaked ? "err" : "ok",
        );
      }
      if (action === "tokenize") {
        s.data.tokenized = true;
        return say(
          "✔ Tokenization: each card number is replaced by a random token. The real numbers live only in the secure token vault; the orders database keeps the tokens.",
          [ev("data-token", true, {})],
          "ok",
        );
      }
      return usage("data class|protect|dump|tokenize");
    },

    /* ---------- 10. privacy & compliance ---------- */
    priv: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "role") {
        const e = ENTITIES.find((x) => x.id === a);
        if (!e || !ROLES.some((r) => r.id === b)) return usage("priv role <who> <role>");
        const ok = e!.role === b;
        if (ok) s.priv.roles[a] = b;
        const done = ENTITIES.filter((x) => s.priv.roles[x.id] === x.role).length;
        return say(ok ? `✔ ${e!.why}` : `✗ Not the ${b}. Think: who decides, who processes, who is described, who is accountable, who maintains?`, [ev("priv-role", ok, { id: a, role: b, done })], ok ? "ok" : "err");
      }
      if (action === "erase") {
        const p = PLACES.find((x) => x.id === a);
        if (!p || !["delete", "keep"].includes(b)) return usage("priv erase <place> delete|keep");
        const ok = (b === "keep") === p!.keep;
        if (ok) s.priv.erase[a] = b;
        const done = PLACES.filter((x) => s.priv.erase[x.id] === (x.keep ? "keep" : "delete")).length;
        return say(ok ? `✔ ${p!.why}` : p!.keep ? `✗ ${p!.why}` : "✗ There is no legal reason to keep this — the right to be forgotten applies.", [ev("priv-erase", ok, { id: a, choice: b, done })], ok ? "ok" : "err");
      }
      if (action === "region") {
        const r = REGIONS.find((x) => x.id === a);
        if (!r) return usage("priv region us|eu|any");
        if (r!.ok) s.priv.region = a;
        return say(`${r!.ok ? "✔" : "✗"} ${r!.why}`, [ev("priv-region", r!.ok, { id: a })], r!.ok ? "ok" : "err");
      }
      if (action === "breach") {
        const o = BREACH_OPTS.find((x) => x.id === a);
        if (!o) return usage("priv breach <option>");
        if (o!.ok) s.priv.breach = a;
        return say(`${o!.ok ? "✔" : "✗"} ${o!.why}`, [ev("priv-breach", o!.ok, { id: a })], o!.ok ? "ok" : "err");
      }
      if (action === "cons") {
        const picked = csv(a);
        const real = CONSEQUENCES.filter((x) => x.real).map((x) => x.id);
        const ok = real.every((x) => picked.includes(x)) && picked.every((x) => real.includes(x));
        s.priv.cons = picked;
        return say(
          ok
            ? "✔ All five: fines, sanctions, reputational damage, loss of licence and contractual impacts."
            : picked.includes("sales")
            ? "✗ A breach in the news does not bring more sales."
            : "✗ Some real consequences are still missing.",
          [ev("priv-cons", ok, { picked })],
          ok ? "ok" : "err",
        );
      }
      return usage("priv role|erase|region|breach|cons");
    },

    /* ---------- 11. DLP & destruction ---------- */
    dlp: async ({ args }) => {
      const [action, a, b, c] = args;
      if (action === "upload") {
        const blocked = s.dlp.rule;
        if (blocked) s.dlp.blocked += 1;
        else s.dlp.leaks += 1;
        return say(
          blocked
            ? "Nurse uploads patient_list.xlsx to her personal cloud drive…\n🛡 Data Loss Prevention (DLP): blocked — 412 patient IDs with diagnosis codes found. The nurse and the privacy team are notified."
            : "Nurse uploads patient_list.xlsx to her personal cloud drive…\n✗ Uploaded. 412 patient records are now outside the company — a reportable breach.",
          [ev("dlp-upload", blocked, { blocked })],
          blocked ? "ok" : "err",
        );
      }
      if (action === "rule") {
        const chans = csv(b);
        const ok = a === "patient" && DLP_CHANNELS.every((x) => chans.includes(x.id)) && c === "block";
        s.dlp.rule = ok;
        const problems = [
          a === "patient" ? "" : "✗ The rule must look for patient data.",
          DLP_CHANNELS.every((x) => chans.includes(x.id)) ? "" : "✗ Watch every way data can leave: email, web uploads and USB drives.",
          c === "block" ? "" : "✗ “Log only” records the leak but doesn't stop it.",
        ].filter(Boolean);
        return say(ok ? "✔ DLP rule active: patient data is blocked on email, web uploads and USB drives." : problems.join("\n"), [ev("dlp-rule", ok, { pattern: a, chans, action: c })], ok ? "ok" : "err");
      }
      if (action === "dispose") {
        const d = DISPOSAL.find((x) => x.id === a);
        if (!d || !DISPOSAL_METHODS.some((m) => m.id === b)) return usage("dlp dispose <item> <method>");
        const ok = d!.method === b;
        if (ok) s.dlp.disposal[a] = b;
        const done = DISPOSAL.filter((x) => s.dlp.disposal[x.id] === x.method).length;
        const wrong: Record<string, string> = {
          delete: "✗ Deleted files can be recovered with free tools.",
          bin: "✗ Anyone can take it out of the bin.",
        };
        return say(ok ? `✔ ${d!.why}` : wrong[b] ?? `✗ Not right for “${d!.label}”.`, [ev("dlp-dispose", ok, { id: a, method: b, done })], ok ? "ok" : "err");
      }
      if (action === "cert") {
        s.dlp.cert = true;
        return say("✔ Certificate of destruction requested: the shredding company must give written proof, per drive serial number.", [ev("dlp-cert", true, {})], "ok");
      }
      return usage("dlp upload|rule|dispose|cert");
    },

    /* ---------- 12. awareness ---------- */
    aware: async ({ args }) => {
      const [action, a] = args;
      if (action === "spot") {
        const d = DESK.find((x) => x.id === a);
        if (!d) return usage("aware spot <item>");
        if (d!.bad && !s.aware.spotted.includes(a)) s.aware.spotted.push(a);
        const found = s.aware.spotted.length;
        return say(`${d!.bad ? "✔" : "✗"} ${d!.why}`, [ev("aware-spot", d!.bad, { id: a, found, total: DESK.filter((x) => x.bad).length })], d!.bad ? "ok" : "err");
      }
      if (action === "phish") {
        s.aware.campaigns += 1;
        const after = s.aware.trained;
        const r = after ? { clicked: 3, typed: 0, reported: 25 } : { clicked: 12, typed: 5, reported: 3 };
        return say(
          `Phishing simulation #${s.aware.campaigns} (40 staff):\nClicked the link: ${r.clicked} (${Math.round((r.clicked / 40) * 100)}%)\nEntered a password: ${r.typed}\nReported it: ${r.reported}${after ? "\n✔ Training worked: far fewer clicks, many more reports." : "\nReception: 6 of 10 clicked."}`,
          [ev("aware-phish", after, { run: s.aware.campaigns, ...r, after })],
          after ? "ok" : "err",
        );
      }
      if (action === "train") {
        const t = TRAINING.find((x) => x.id === a);
        if (!t) return usage("aware train <option>");
        if (!s.aware.campaigns) return say("✗ Run the phishing simulation first — then train where it's needed.", [ev("aware-train", false, { id: a })], "err");
        if (t!.ok) s.aware.trained = true;
        return say(`${t!.ok ? "✔" : "✗"} ${t!.why}`, [ev("aware-train", t!.ok, { id: a })], t!.ok ? "ok" : "err");
      }
      if (action === "report") {
        const picked = csv(a);
        const bad = ANOMALIES.filter((x) => x.bad).map((x) => x.id);
        const ok = bad.every((x) => picked.includes(x)) && picked.every((x) => bad.includes(x));
        s.aware.reported = picked;
        return say(
          ok
            ? "✔ Reported: the 02:00 bulk download (risky), the impossible sign-in (unexpected) and the tailgater (social engineering). The doctor is just doing her job."
            : picked.includes("normal")
            ? "✗ The doctor opening her own patient's record is normal work."
            : "✗ Some unusual behaviour was not reported.",
          [ev("aware-report", ok, { picked })],
          ok ? "ok" : "err",
        );
      }
      return usage("aware spot|phish|train|report");
    },

    /* ---------- final mission ---------- */
    fin: async ({ args }) => {
      const [action, a, ...rest] = args;
      const b = rest.join(" ");
      if (action === "law") {
        const d = FIN_DATA.find((x) => x.id === a);
        if (!d || !LAWS.includes(b)) return usage("fin law <data> <law>");
        const ok = d!.law === b;
        if (ok) s.fin.laws[a] = b;
        const done = FIN_DATA.filter((x) => s.fin.laws[x.id] === x.law).length;
        return say(ok ? `✔ ${d!.label} → ${b}.` : `✗ ${b} does not cover ${d!.label.toLowerCase()}.`, [ev("fin-law", ok, { id: a, law: b, done })], ok ? "ok" : "err");
      }
      if (action === "sle" || action === "ale") {
        const pair = [a, rest[0]].sort().join("*");
        if (action === "sle") {
          const ok = pair === "av*ef";
          if (ok) s.fin.sle = FIN_CALC.av * FIN_CALC.ef;
          return say(ok ? `✔ SLE = ${money(FIN_CALC.av)} × 50% = ${money(FIN_CALC.av * FIN_CALC.ef)}` : "✗ SLE = AV × EF.", [ev("fin-calc", ok, { step: "sle", sle: FIN_CALC.av * FIN_CALC.ef })], ok ? "ok" : "err");
        }
        if (s.fin.sle === undefined) return say("✗ Calculate the SLE first.", [ev("fin-calc", false, { step: "ale" })], "err");
        const ok = pair === "aro*sle";
        if (ok) s.fin.ale = s.fin.sle * FIN_CALC.aro;
        return say(ok ? `✔ ALE = ${money(s.fin.sle)} × ${FIN_CALC.aro} = ${money(s.fin.sle * FIN_CALC.aro)} per year` : "✗ ALE = SLE × ARO.", [ev("fin-calc", ok, { step: "ale", ale: s.fin.sle * FIN_CALC.aro })], ok ? "ok" : "err");
      }
      if (action === "buy") {
        if (s.fin.ale === undefined) return say("✗ Calculate the ALE first — then compare it with the control's cost.", [ev("fin-buy", false, {})], "err");
        const ok = a === "yes";
        if (ok) s.fin.buy = a;
        return say(
          ok
            ? `✔ Buy it: ${money(FIN_CALC.control)}/year to cut a ${money(s.fin.ale)}/year loss — worth it.`
            : `✗ The control costs ${money(FIN_CALC.control)}/year and the expected loss is ${money(s.fin.ale)}/year.`,
          [ev("fin-buy", ok, { choice: a })],
          ok ? "ok" : "err",
        );
      }
      if (action === "resp") {
        const f = FIN_FINDINGS.find((x) => x.id === a);
        if (!f || !RESPONSES.includes(b as Resp)) return usage("fin resp <finding> <response>");
        const ok = f!.resp === b;
        if (ok) s.fin.resp[a] = b as Resp;
        const done = FIN_FINDINGS.filter((x) => s.fin.resp[x.id] === x.resp).length;
        return say(ok ? `✔ ${f!.why}` : `✗ ${b} isn't the best response here.`, [ev("fin-resp", ok, { id: a, resp: b, done })], ok ? "ok" : "err");
      }
      if (action === "bia") {
        const bk = a;
        const rs = rest[0];
        if (!BACKUP_OPTS.some((x) => x.id === bk) || !RESTORE_OPTS.some((x) => x.id === rs)) return usage("fin bia <backup> <restore>");
        const o = biaOutcome(bk, rs, FIN_BIA);
        const ok = bk === cheapestBackup(FIN_BIA.rpo) && rs === cheapestRestore(FIN_BIA);
        if (ok) s.fin.bia = { backup: bk, restore: rs };
        return say(
          ok
            ? `✔ Up to ${o.loss} h of data lost (RPO ${FIN_BIA.rpo} h) and ${o.down} h down (MTD ${FIN_BIA.mtd} h) — at the lowest cost.`
            : !o.rpoOk || !o.mtdOk
            ? `✗ ${o.rpoOk ? "" : `${o.loss} h of data lost > RPO ${FIN_BIA.rpo} h. `}${o.mtdOk ? "" : `${o.down} h down > MTD ${FIN_BIA.mtd} h.`}`
            : "✗ It works, but costs more than needed — choose the cheapest options that still meet the targets.",
          [ev("fin-bia", ok, { backup: bk, restore: rs, ...o })],
          ok ? "ok" : "err",
        );
      }
      if (action === "rfc") {
        const w = WINDOWS.find((x) => x.id === a);
        const bo = BACKOUTS.find((x) => x.id === rest[0]);
        if (!w || !bo) return usage("fin rfc <window> <backout>");
        const ok = w!.ok && bo!.ok;
        s.fin.rfc = ok;
        return say(ok ? "✔ RFC ready: Sunday 02:00 window, snapshot backout plan." : `✗ ${w!.ok ? "" : w!.why + " "}${bo!.ok ? "" : bo!.why}`, [ev("fin-rfc", ok, { window: a, backout: rest[0] })], ok ? "ok" : "err");
      }
      if (action === "cab") {
        if (!s.fin.rfc) return say("✗ The Change Advisory Board (CAB) rejects it: complete the RFC first.", [ev("fin-cab", false, {})], "err");
        s.fin.approved = true;
        return say("✔ CAB approved: Smile Dental joins the Northwind network on Sunday 02:00.", [ev("fin-cab", true, {})], "ok");
      }
      return usage("fin law|sle|ale|buy|resp|bia|rfc|cab");
    },
  };
}
