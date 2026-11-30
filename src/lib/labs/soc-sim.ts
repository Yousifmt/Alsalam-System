/* =========================================================
 * SOC simulator for the Lessons 11–12 interactive lab.
 * One story: a phishing attack hits Northwind — the student
 * hardens protocols, checks email, filters DNS, fixes the app,
 * detonates the attachment, responds, collects evidence, reads
 * logs, tunes the SIEM and watches the monitoring dashboards.
 * Workspaces call these commands; each emits a `soc` event.
 * All names, domains and IPs are fictional.
 * ========================================================= */

import type { LabEvent, ShellCommand, SocInfo } from "./types";
import { fail, txt } from "./shell";

const ev = (kind: string, ok: boolean, info: SocInfo = {}): LabEvent => ({ type: "soc", kind, ok, info });
const say = (text: string, events: LabEvent[], tone?: "ok" | "err") => ({ stdout: txt(text), events, tone });

/* ================= data ================= */

export const SERVICES = [
  { id: "remote", label: "Remote admin", insecure: "Telnet", port: 23, secure: "SSH", options: ["SSH", "RDP", "Rlogin"], leak: "login: admin   password: Summer2024" },
  { id: "web", label: "Website", insecure: "HTTP", port: 80, secure: "HTTPS", options: ["HTTPS", "HTTP2-cleartext", "Gopher"], leak: "POST /login  user=sara&pass=Coffee!23" },
  { id: "files", label: "File transfer", insecure: "FTP", port: 21, secure: "SFTP", options: ["SFTP", "TFTP", "FTP-passive"], leak: "USER backup   PASS backup2024" },
  { id: "mail", label: "Mailbox access", insecure: "POP3", port: 110, secure: "IMAPS", options: ["IMAPS", "IMAP", "POP3"], leak: "USER ali   PASS Kuwait123" },
  { id: "monitor", label: "Device monitoring", insecure: "SNMPv1", port: 161, secure: "SNMPv3", options: ["SNMPv3", "SNMPv2c", "SNMPv1-private"], leak: "community string: public" },
  { id: "directory", label: "Directory lookups", insecure: "LDAP", port: 389, secure: "LDAPS", options: ["LDAPS", "LDAP-anonymous", "NIS"], leak: "bind DN cn=svc_ldap  password: Ldap#2023" },
];
export const TLS_VERSIONS = ["SSL3", "TLS1.0", "TLS1.1", "TLS1.2", "TLS1.3"];
const SAFE_TLS = ["TLS1.2", "TLS1.3"];

export const EMAILS = [
  { id: "m1", from: "payroll@northwind.example", subject: "Your November payslip", spf: "pass", dkim: "pass", dmarc: "pass", url: "", verdict: "deliver", why: "Real sender, all checks pass, no bad links." },
  { id: "m2", from: "ceo@northwind.example", subject: "Urgent wire transfer — keep this confidential", spf: "fail", dkim: "none", dmarc: "fail", url: "", verdict: "quarantine", why: "Spoofed CEO (BEC): sent from mail.fastsend.example, not an authorized server." },
  { id: "m3", from: "it-support@northwlnd.example", subject: "Your password expires today — click here", spf: "pass", dkim: "pass", dmarc: "pass", url: "http://northwlnd.example/reset  (reputation: PHISHING)", verdict: "quarantine", why: "Look-alike domain (northwlnd). SPF/DKIM pass for THEIR domain — the gateway's URL check catches it." },
  { id: "m4", from: "news@trusted-vendor.example", subject: "New product catalog", spf: "pass", dkim: "pass", dmarc: "pass", url: "https://trusted-vendor.example/catalog", verdict: "deliver", why: "Known vendor, checks pass, safe link." },
];

export const DOMAINS: Record<string, { ip: string; category: string }> = {
  "intranet.northwind.example": { ip: "10.0.20.8", category: "business" },
  "secure-login-northwind.example": { ip: "185.199.10.10", category: "phishing" },
  "update-cdn.example": { ip: "45.9.20.5", category: "malware" },
  "casino.example": { ip: "198.51.100.66", category: "gambling" },
  "bank.example": { ip: "198.51.100.10", category: "finance" },
};
export const DNS_CATEGORIES = ["phishing", "malware", "gambling", "social"];

export const SANDBOX_TIMELINE = [
  { t: "0s", tab: "processes", text: "invoice.pdf.exe started" },
  { t: "2s", tab: "processes", text: "spawned: powershell.exe -enc JABjAGwAaQBlAG4AdA…" },
  { t: "4s", tab: "files", text: "created HKCU\\…\\Run\\Updater → runs at every logon (persistence)" },
  { t: "6s", tab: "files", text: "renamed 214 files in Documents to *.locked (ransomware behaviour)" },
  { t: "8s", tab: "network", text: "DNS query update-cdn.example → blocked by sandbox (no Internet)" },
  { t: "9s", tab: "network", text: "TCP connect 45.9.20.5:4444 → blocked by sandbox" },
];
export const IOCS = [
  { id: "hash", label: "SHA-256 e3b1…9f42 (invoice.pdf.exe)", bad: true },
  { id: "domain", label: "update-cdn.example", bad: true },
  { id: "notepad", label: "notepad.exe (Windows built-in)", bad: false },
];

export const IR_PHASES = ["Preparation", "Detection", "Analysis", "Containment", "Eradication", "Recovery", "Lessons learned"];
export const VOLATILITY = ["CPU registers & cache", "RAM (system memory)", "Disk (persistent storage)", "Remote logs & monitoring data", "Archival media / backups"];

export interface LogLine {
  id: string;
  text: string;
  /** what the student should recognise (used by tasks) */
  tag?: "failed" | "success-attacker" | "user-created" | "c2";
}
const A = "203.0.113.50";
export const LOGS: Record<string, { title: string; lines: LogLine[] }> = {
  auth: {
    title: "Linux /var/log/auth.log (db server)",
    lines: [
      { id: "a1", text: "Nov 29 02:10:01 db CRON[2210]: pam_unix(cron:session): session opened for user root" },
      { id: "a2", text: "Nov 29 02:14:33 db sshd[2301]: Accepted publickey for backup from 10.0.99.10 port 50122 ssh2" },
      { id: "a3", text: `Nov 29 02:31:07 db sshd[2388]: Failed password for root from ${A} port 41022 ssh2`, tag: "failed" },
      { id: "a4", text: `Nov 29 02:31:09 db sshd[2388]: Failed password for root from ${A} port 41022 ssh2`, tag: "failed" },
      { id: "a5", text: `Nov 29 02:31:12 db sshd[2391]: Failed password for admin from ${A} port 41030 ssh2`, tag: "failed" },
      { id: "a6", text: `Nov 29 02:31:14 db sshd[2391]: Failed password for admin from ${A} port 41030 ssh2`, tag: "failed" },
      { id: "a7", text: `Nov 29 02:31:17 db sshd[2391]: Failed password for admin from ${A} port 41030 ssh2`, tag: "failed" },
      { id: "a8", text: "Nov 29 02:31:40 db sshd[2402]: Failed password for sara from 10.0.10.12 port 52211 ssh2" },
      { id: "a9", text: `Nov 29 02:32:01 db sshd[2410]: Accepted password for admin from ${A} port 41077 ssh2`, tag: "success-attacker" },
      { id: "a10", text: "Nov 29 02:32:20 db sudo:    admin : TTY=pts/1 ; USER=root ; COMMAND=/usr/sbin/useradd -m backup2" },
      { id: "a11", text: "Nov 29 02:35:02 db sshd[2410]: Disconnected from user admin " + A + " port 41077" },
    ],
  },
  windows: {
    title: "Windows Security log (file server)",
    lines: [
      { id: "w1", text: "02:05:11  4624  An account was successfully logged on      user=sara      logon type 2 (interactive)" },
      { id: "w2", text: `02:40:02  4625  An account failed to log on              user=administrator  source ${A}`, tag: "failed" },
      { id: "w3", text: `02:40:05  4625  An account failed to log on              user=administrator  source ${A}`, tag: "failed" },
      { id: "w4", text: `02:40:31  4624  An account was successfully logged on      user=administrator  logon type 10 (RDP)  source ${A}`, tag: "success-attacker" },
      { id: "w5", text: "02:41:10  4720  A user account was created                new user=backup2  by administrator", tag: "user-created" },
      { id: "w6", text: "02:41:15  4732  Member added to a security-enabled group  backup2 → Administrators" },
      { id: "w7", text: "02:42:00  4688  A new process has been created            powershell.exe -enc JABj…" },
    ],
  },
  firewall: {
    title: "Firewall log",
    lines: [
      { id: "f1", text: "02:30:58 DENY  IN  203.0.113.50:40112 → 10.0.30.10:23   TCP (telnet blocked)" },
      { id: "f2", text: "02:31:05 ALLOW IN  203.0.113.50:41022 → 10.0.20.5:22    TCP" },
      { id: "f3", text: "02:33:10 ALLOW OUT 10.0.10.11:51200   → 142.250.1.1:443  TCP (normal web)" },
      { id: "f4", text: "02:36:44 ALLOW OUT 10.0.20.5:51514    → 45.9.20.5:4444   TCP  4.8 GB", tag: "c2" },
      { id: "f5", text: "02:37:01 DENY  OUT 10.0.10.12:50110   → 45.9.20.5:4444   TCP" },
    ],
  },
};

export const SIEM_SOURCES = [
  { id: "firewall", label: "Firewall", how: "syslog listener" },
  { id: "auth", label: "Linux servers", how: "agent" },
  { id: "windows", label: "Windows servers", how: "agent" },
  { id: "ids", label: "IDS sensor", how: "sensor feed" },
];
export const ALERTS = [
  { id: "A1", text: `Brute force then successful login — admin from ${A}`, truth: "tp" },
  { id: "A2", text: "Large outbound transfer — backup-srv → backup.cloud.example (nightly job)", truth: "fp" },
  { id: "A3", text: "Port scan from 10.0.99.30 (IT vulnerability scanner, scheduled)", truth: "fp" },
  { id: "A4", text: "Connection to known C2 server 45.9.20.5:4444 from db", truth: "tp" },
  { id: "A5", text: "3 failed logins — sara (typed the wrong password)", truth: "fp" },
];
/** failed logins per source in 5 minutes — tuning data */
export const FAIL_COUNTS = [
  { who: "sara (typo)", n: 3, attack: false },
  { who: "svc_print (old password)", n: 7, attack: false },
  { who: `${A} (attacker)`, n: 12, attack: true },
];

export const NETFLOW = [
  { id: "db", src: "10.0.20.5 (db)", dst: "45.9.20.5:4444", bytes: "4.8 GB", flows: 3, bad: true },
  { id: "web", src: "10.0.30.10 (web)", dst: "Internet clients :443", bytes: "1.1 GB", flows: 8211, bad: false },
  { id: "backup", src: "10.0.99.40 (backup)", dst: "backup.cloud.example:443", bytes: "900 MB", flows: 2, bad: false },
  { id: "pc2", src: "10.0.10.12 (pc2)", dst: "news.example:443", bytes: "40 MB", flows: 95, bad: false },
];
export const TRAPS = [
  { id: "linkdown", text: "linkDown — switch1 Gi0/7", insecure: false },
  { id: "snmp-auth", text: "authenticationFailure — someone tried community 'public' (SNMPv1)", insecure: true },
  { id: "cpu", text: "cpuHigh 92% — web", insecure: false },
];
export const SCAP_CHECKS = [
  { id: "telnet", text: "Telnet service disabled", pass: false },
  { id: "password", text: "Minimum password length ≥ 12", pass: false },
  { id: "audit", text: "Audit logging for logon events enabled", pass: false },
  { id: "firewall", text: "Host firewall enabled", pass: true },
  { id: "updates", text: "Automatic updates enabled", pass: true },
];

/* ================= final mission · ransomware case ================= */

export interface CaseEvent {
  id: string;
  time: string;
  source: string;
  host: string;
  text: string;
  /** why this is / isn't the first malicious event (feedback when marked) */
  why: string;
}
/** Timeline of the incident, in time order (some events are normal activity). */
export const CASE_EVENTS: CaseEvent[] = [
  { id: "t1", time: "Sun 23:40", source: "Endpoint", host: "pc-hr-07", text: "Windows Update installed 3 security updates", why: "Normal maintenance — not part of the attack." },
  { id: "t2", time: "Mon 07:55", source: "Email", host: "mail-gw", text: "From billing@supp1ier.example → hr.layla · “Overdue invoice 8831” · attachment invoice_8831.zip · Sender Policy Framework (SPF): FAIL", why: "✔ This is where it started: a look-alike sender (supp1ier — a 1 instead of an l) that failed SPF delivered the malicious attachment." },
  { id: "t3", time: "Mon 08:12", source: "Endpoint", host: "pc-hr-07", text: "hr.layla opened invoice_8831.zip → wscript.exe ran invoice.js (SHA-256 7f3c…a91e)", why: "Close — this is when the malware RAN. But something malicious reached the company before this. What delivered invoice.js?" },
  { id: "t4", time: "Mon 08:13", source: "DNS", host: "pc-hr-07", text: "Query cdn-sync.example → 198.51.100.77 (domain registered 2 days ago)", why: "This is the malware calling home — it happens AFTER the infection." },
  { id: "t5", time: "Mon 08:13", source: "Firewall", host: "pc-hr-07", text: "ALLOW pc-hr-07 → 198.51.100.77:443 · repeats every 60 seconds", why: "Command-and-control (C2) beaconing — a result of the infection, not its start." },
  { id: "t6", time: "Mon 09:30", source: "Auth", host: "pc-hr-07", text: "hr.layla logged on (interactive)", why: "A normal logon by the user at her own PC." },
  { id: "t7", time: "Mon 17:02", source: "VPN", host: "vpn-gw", text: "omar connected from home (multi-factor authentication OK)", why: "Normal remote work with multi-factor authentication." },
  { id: "t8", time: "Tue 02:47", source: "File server", host: "files01", text: "4,812 files on \\\\files01\\HR renamed to *.locked by hr.layla from pc-hr-07", why: "This is the IMPACT (the encryption) — the most visible event, but the attack began much earlier." },
  { id: "t9", time: "Tue 03:05", source: "Helpdesk", host: "—", text: "Ticket #5521: “HR files won't open, they all end in .locked”", why: "The report that started the investigation — not the attack itself." },
];
export const CASE_FIRST = "t2";

export const CASE_IOCS = [
  { id: "sender", label: "supp1ier.example", kind: "sender domain", bad: true },
  { id: "hash", label: "7f3c…a91e", kind: "invoice.js SHA-256", bad: true },
  { id: "c2domain", label: "cdn-sync.example", kind: "command-and-control (C2) domain", bad: true },
  { id: "c2ip", label: "198.51.100.77", kind: "C2 server IP address", bad: true },
  { id: "wscript", label: "wscript.exe", kind: "Windows script host, built in", bad: false },
  { id: "own", label: "northwind.example", kind: "our own domain", bad: false },
];

export const CASE_HOSTS = [
  { id: "pc-hr-07", role: "HR workstation", attacker: true },
  { id: "pc-hr-02", role: "HR workstation", attacker: false },
  { id: "files01", role: "File server (HR share)", attacker: false },
];
export const CASE_ACCOUNTS = [
  { id: "hr.layla", role: "HR employee", bad: true },
  { id: "omar", role: "sales, works remotely", bad: false },
];

export const CASE_SNAPSHOTS = [
  { id: "mon0200", label: "Mon 02:00", note: "one day older" },
  { id: "tue0200", label: "Tue 02:00", note: "47 min before the encryption" },
  { id: "tue0300", label: "Tue 03:00", note: "taken during the encryption" },
];

export const RULE_SOURCES = [
  { id: "firewall", label: "Firewall log" },
  { id: "fileaudit", label: "File server audit log" },
  { id: "dns", label: "DNS log" },
  { id: "print", label: "Printer log" },
];
export const RULE_CONDITIONS = [
  { id: "fail1", label: "1 failed login" },
  { id: "renames", label: "≥ 100 file renames per minute by one account" },
  { id: "https", label: "any outbound HTTPS connection" },
  { id: "newuser", label: "a new user account is created" },
];
export const RULE_RESPONSES = [
  { id: "ceo", label: "email the Chief Executive Officer (CEO)" },
  { id: "isolate", label: "alert the SOC + isolate the source host with a Security Orchestration, Automation and Response (SOAR) playbook" },
  { id: "shutdown", label: "shut down every server" },
];

/* ================= state ================= */

export interface SocState {
  protos: Record<string, string>;
  tls: Record<string, boolean>;
  verdicts: Record<string, string>;
  headersSeen: string[];
  dlp?: string;
  dnsFilters: Record<string, boolean>;
  dnssec: boolean;
  poisoned: boolean;
  app: { client: boolean; server: boolean; generic: boolean };
  sandbox: { detonated: boolean; tabs: string[]; verdict?: string; blocked: string[] };
  ir: { ordered: boolean; contain?: string; comms?: string; recover?: string };
  fx: { ordered: boolean; writeBlocker: boolean; imaged: boolean; hashed: string[]; custody: boolean };
  marks: string[];
  siem: { sources: string[]; normalized: boolean; rule: boolean; triage: Record<string, string>; threshold: number };
  mon: { flagged: string[]; acked: boolean; traps: string[]; scanned: boolean; fixed: string[] };
  case: { marked?: string; blocked: string[]; isolated: string[]; disabled: string[]; restored?: string };
}

export function newSocState(): SocState {
  return {
    protos: {},
    tls: Object.fromEntries(TLS_VERSIONS.map((v) => [v, true])),
    verdicts: {},
    headersSeen: [],
    dnsFilters: Object.fromEntries(DNS_CATEGORIES.map((c) => [c, false])),
    dnssec: false,
    poisoned: false,
    app: { client: false, server: false, generic: false },
    sandbox: { detonated: false, tabs: [], blocked: [] },
    ir: { ordered: false },
    fx: { ordered: false, writeBlocker: false, imaged: false, hashed: [], custody: false },
    marks: [],
    siem: { sources: [], normalized: false, rule: false, triage: {}, threshold: 3 },
    mon: { flagged: [], acked: false, traps: [], scanned: false, fixed: [] },
    case: { blocked: [], isolated: [], disabled: [] },
  };
}

/* ================= commands ================= */

export function socCommands(s: SocState): Record<string, ShellCommand> {
  const tlsSafe = () => TLS_VERSIONS.every((v) => s.tls[v] === SAFE_TLS.includes(v));
  const exposed = () => [
    ...SERVICES.filter((x) => s.protos[x.id] !== x.secure),
    ...(TLS_VERSIONS.some((v) => s.tls[v] && !SAFE_TLS.includes(v)) ? [{ id: "tls" }] : []),
  ];

  return {
    /* ---------- 1. secure protocols ---------- */
    proto: async ({ args }) => {
      const [id, choice] = args;
      const svc = SERVICES.find((x) => x.id === id);
      if (!svc || !choice) fail("usage: proto <service> <protocol>");
      const ok = svc!.secure === choice;
      if (ok) s.protos[id] = choice;
      const done = SERVICES.filter((x) => s.protos[x.id] === x.secure).map((x) => x.id);
      const why = ok
        ? `${svc!.insecure} → ${choice}: same job, but encrypted.`
        : `${choice} is not a secure replacement for ${svc!.insecure}.`;
      return say(why, [ev("proto", ok, { id: id, from: svc!.insecure, to: choice, done })], ok ? "ok" : "err");
    },
    sniff: async () => {
      const lines = SERVICES.map((x) =>
        s.protos[x.id] === x.secure ? `${x.secure.padEnd(7)} 🔒 encrypted data` : `${x.insecure.padEnd(7)} ⚠ ${x.leak}`
      );
      const oldTls = TLS_VERSIONS.filter((v) => s.tls[v] && !SAFE_TLS.includes(v));
      if (oldTls.length) lines.push(`HTTPS   ⚠ server still accepts ${oldTls.join(", ")} → downgrade attack possible`);
      const n = exposed().length;
      return say(`Attacker capture on the LAN:\n${lines.join("\n")}`, [ev("sniff", n === 0, { lines, exposed: n })], n ? "err" : "ok");
    },
    tls: async ({ args }) => {
      const [v, state] = args;
      if (!TLS_VERSIONS.includes(v) || !["on", "off"].includes(state)) fail("usage: tls <version> on|off");
      s.tls[v] = state === "on";
      const enabled = TLS_VERSIONS.filter((x) => s.tls[x]);
      if (!enabled.length) {
        s.tls[v] = true;
        fail("At least one TLS version must stay enabled, or nobody can connect.");
      }
      return say(
        `${v} ${state === "on" ? "enabled" : "disabled"}. Enabled: ${enabled.join(", ")}`,
        [ev("tls", tlsSafe(), { id: v, enabled, safe: tlsSafe() })]
      );
    },

    /* ---------- 2. email ---------- */
    mail: async ({ args }) => {
      const [action, id, choice] = args;
      const m = EMAILS.find((x) => x.id === id);
      if (!m) fail("usage: mail headers|verdict <id> [deliver|quarantine]");
      if (action === "headers") {
        if (!s.headersSeen.includes(id)) s.headersSeen.push(id);
        return say(
          `From: ${m!.from}\nSubject: ${m!.subject}\nAuthentication-Results: spf=${m!.spf}; dkim=${m!.dkim}; dmarc=${m!.dmarc}${m!.url ? `\nLink: ${m!.url}` : ""}`,
          [ev("headers", true, { id, spf: m!.spf, dkim: m!.dkim, dmarc: m!.dmarc, url: m!.url, from: m!.from })]
        );
      }
      if (action === "verdict" && (choice === "deliver" || choice === "quarantine")) {
        s.verdicts[id] = choice;
        const ok = m!.verdict === choice;
        const correct = EMAILS.filter((x) => s.verdicts[x.id] === x.verdict).length;
        return say(`${ok ? "✔" : "✗"} ${m!.why}`, [ev("verdict", ok, { id, choice, correct })], ok ? "ok" : "err");
      }
      return fail("usage: mail headers|verdict <id> [deliver|quarantine]");
    },
    dlp: async ({ args }) => {
      const action = args[0];
      if (!["block", "encrypt", "allow"].includes(action)) fail("usage: dlp block|encrypt|allow");
      s.dlp = action;
      const ok = action === "block";
      const msg = {
        block: "✔ Blocked. Card numbers must never leave by email; the sender is notified.",
        encrypt: "✗ Encrypting still sends the card numbers to a personal address outside the company.",
        allow: "✗ Allowing it leaks customer card data (PCI DSS violation).",
      }[action as "block"];
      return say(msg, [ev("dlp", ok, { id: action })], ok ? "ok" : "err");
    },

    /* ---------- 3. DNS ---------- */
    dns: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "filter") {
        if (!DNS_CATEGORIES.includes(a) || !["on", "off"].includes(b)) fail("usage: dns filter <category> on|off");
        s.dnsFilters[a] = b === "on";
        const on = DNS_CATEGORIES.filter((c) => s.dnsFilters[c]);
        return say(`Blocking categories: ${on.join(", ") || "none"}`, [ev("filter", true, { id: a, on })]);
      }
      if (action === "poison") {
        s.poisoned = true;
        return say("⚠ Attacker injected a forged answer: bank.example → 203.0.113.66", [ev("poison", false, { id: "bank.example" })], "err");
      }
      if (action === "dnssec") {
        s.dnssec = a === "on";
        return say(`DNSSEC validation ${s.dnssec ? "ON — answers must carry a valid signature" : "OFF"}`, [ev("dnssec", s.dnssec, { id: a })]);
      }
      if (action === "resolve") {
        const d = DOMAINS[a];
        if (!d) fail(`dns: ${a}: NXDOMAIN`);
        const blocked = !!s.dnsFilters[d.category];
        if (blocked) {
          return say(`${a} → 0.0.0.0  (blocked: ${d.category} — sinkholed by the DNS filter)`, [ev("resolve", true, { id: a, blocked: true, category: d.category })], "ok");
        }
        if (a === "bank.example" && s.poisoned) {
          if (s.dnssec) {
            return say(
              `forged answer 203.0.113.66 → DNSSEC signature INVALID → discarded\n${a} → ${d.ip}  (validated ✔)`,
              [ev("resolve", true, { id: a, ip: d.ip, validated: true, poisoned: true })],
              "ok"
            );
          }
          return say(`${a} → 203.0.113.66  ⚠ (forged — you would land on the attacker's site)`, [ev("resolve", false, { id: a, ip: "203.0.113.66", poisoned: true })], "err");
        }
        const danger = ["phishing", "malware"].includes(d.category);
        return say(
          `${a} → ${d.ip}  (category: ${d.category})${danger ? "  ⚠ dangerous site allowed!" : ""}`,
          [ev("resolve", !danger, { id: a, ip: d.ip, category: d.category, blocked: false })],
          danger ? "err" : undefined
        );
      }
      return fail("usage: dns resolve|filter|poison|dnssec …");
    },

    /* ---------- 4. secure coding ---------- */
    app: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "set") {
        if (!["client", "server", "generic"].includes(a) || !["on", "off"].includes(b)) fail("usage: app set client|server|generic on|off");
        s.app[a as "client"] = b === "on";
        return say(`${a === "generic" ? "Generic error pages" : a === "client" ? "Client-side validation" : "Server-side validation"}: ${b}`, [ev("app-set", true, { id: a, on: b === "on" })]);
      }
      if (action === "error") {
        const leaked = !s.app.generic;
        return say(
          leaked
            ? "500 Internal Server Error\nMySQLException: Access denied for 'shop_app'@'10.0.20.5' (using password: YES)\n  at db.connect (/var/www/shop/db.js:14)\n  at login (/var/www/shop/auth.js:88)"
            : "Something went wrong. Please try again. (reference #8812)\n[details written to the server log, not shown to the user]",
          [ev("app", !leaked, { id: "error", result: leaked ? "error-verbose" : "error-generic" })],
          leaked ? "err" : "ok"
        );
      }
      if (action === "login" || action === "bypass") {
        const payload = a;
        if (!["normal", "sqli"].includes(payload)) fail("usage: app login|bypass normal|sqli");
        const via = action === "bypass" ? "proxy" : "browser";
        let result: string;
        if (payload === "normal") result = "success";
        else if (via === "browser" && s.app.client) result = "blocked-client";
        else if (s.app.server) result = "blocked-server";
        else result = "bypassed";
        const text = {
          success: "200 OK — logged in as alice",
          "blocked-client": "Browser: ✋ \"Username contains invalid characters\" (JavaScript check — request never sent)",
          "blocked-server": "400 Bad Request — server-side validation rejected the input (allow-list: letters and digits only)",
          bypassed: "200 OK — logged in as ADMIN without a password ⚠\nSQL ran: SELECT * FROM users WHERE name='' OR '1'='1' --'",
        }[result as "success"];
        return say(text, [ev("app", result !== "bypassed", { id: payload, via, result })], result === "bypassed" ? "err" : undefined);
      }
      return fail("usage: app login|bypass|set|error …");
    },

    /* ---------- 5. sandbox ---------- */
    sandbox: async ({ args }) => {
      const [action, a] = args;
      if (action === "open-local") {
        return say("✋ Never open an unknown attachment on a production PC — if it is malware, it runs with YOUR access. Use the sandbox.", [ev("sandbox", false, { id: "open-local" })], "err");
      }
      if (action === "detonate") {
        s.sandbox.detonated = true;
        return say(
          `Isolated VM started (no network, snapshot ready)…\n${SANDBOX_TIMELINE.map((x) => `+${x.t.padEnd(3)} ${x.text}`).join("\n")}\nVM reverted to clean snapshot.`,
          [ev("sandbox", true, { id: "detonate" })]
        );
      }
      if (action === "tab") {
        if (!s.sandbox.detonated) fail("Detonate the file first.");
        if (!["processes", "files", "network"].includes(a)) fail("usage: sandbox tab processes|files|network");
        if (!s.sandbox.tabs.includes(a)) s.sandbox.tabs.push(a);
        const rows = SANDBOX_TIMELINE.filter((x) => x.tab === a).map((x) => `+${x.t} ${x.text}`);
        return say(rows.join("\n"), [ev("sandbox", true, { id: "tab", tab: a, tabs: s.sandbox.tabs })]);
      }
      if (action === "verdict") {
        s.sandbox.verdict = a;
        const ok = a === "malicious";
        return say(ok ? "✔ Verdict: MALICIOUS (persistence + file encryption + C2 attempts)." : "✗ It created a Run key, encrypted files and tried to reach a C2 server — that is not benign.", [ev("sandbox", ok, { id: "verdict", verdict: a })], ok ? "ok" : "err");
      }
      if (action === "block") {
        const ioc = IOCS.find((x) => x.id === a);
        if (!ioc) fail("usage: sandbox block <ioc>");
        if (!ioc!.bad) return say(`✗ ${ioc!.label} is a normal system file — blocking it would break Windows.`, [ev("sandbox", false, { id: "block", ioc: a })], "err");
        if (!s.sandbox.blocked.includes(a)) s.sandbox.blocked.push(a);
        return say(`✔ ${ioc!.label} added to the blocklist (email gateway, DNS filter, EDR).`, [ev("sandbox", true, { id: "block", ioc: a, blocked: s.sandbox.blocked })], "ok");
      }
      return fail("usage: sandbox detonate|open-local|tab|verdict|block …");
    },

    /* ---------- 6. incident response ---------- */
    ir: async ({ args }) => {
      const [action, ...rest] = args;
      if (action === "order") {
        const order = rest.join(" ").split(",").map((x) => x.trim());
        const wrongAt = order.findIndex((p, i) => p !== IR_PHASES[i]);
        const ok = wrongAt === -1 && order.length === IR_PHASES.length;
        if (ok) s.ir.ordered = true;
        return say(ok ? "✔ Correct order." : `✗ Position ${wrongAt + 1} is wrong.`, [ev("ir-order", ok, { order, wrongAt })], ok ? "ok" : "err");
      }
      const answers: Record<string, Record<string, [boolean, string]>> = {
        contain: {
          isolate: [true, "✔ Isolated from the network: the attack can't spread or call home, and RAM evidence is kept."],
          shutdown: [false, "✗ Powering off destroys RAM evidence (running processes, keys, connections)."],
          wipe: [false, "✗ Wiping now destroys all evidence — and you still don't know how they got in."],
        },
        comms: {
          oob: [true, "✔ Out-of-band (phone / separate chat): the attacker who owns the mail server can't read it."],
          email: [false, "✗ The attacker may be reading company email — they would see your plan."],
        },
        recover: {
          backup: [true, "✔ Rebuild from a clean, known-good backup, then re-audit the security controls."],
          reboot: [false, "✗ A reboot keeps the attacker's backdoor (the Run key and the backup2 account)."],
        },
      };
      const opt = answers[action]?.[rest[0]];
      if (!opt) fail("usage: ir order|contain|comms|recover …");
      (s.ir as Record<string, unknown>)[action] = rest[0];
      return say(opt![1], [ev(`ir-${action}`, opt![0], { id: rest[0] })], opt![0] ? "ok" : "err");
    },

    /* ---------- 7. forensics ---------- */
    fx: async ({ args }) => {
      const [action, ...rest] = args;
      if (action === "order") {
        const order = rest.join(" ").split(",").map((x) => x.trim());
        const wrongAt = order.findIndex((p, i) => p !== VOLATILITY[i]);
        const ok = wrongAt === -1;
        if (ok) s.fx.ordered = true;
        return say(ok ? "✔ Most volatile first — collect in this order." : `✗ Position ${wrongAt + 1} is wrong — what disappears first?`, [ev("fx-order", ok, { order, wrongAt })], ok ? "ok" : "err");
      }
      if (action === "writeblocker") {
        s.fx.writeBlocker = rest[0] === "on";
        return say(`Write blocker ${s.fx.writeBlocker ? "ON — the evidence disk is read-only" : "OFF"}`, [ev("fx-wb", s.fx.writeBlocker, { id: rest[0] })]);
      }
      if (action === "image") {
        if (!s.fx.writeBlocker) {
          return say("✗ Imaging without a write blocker can change the evidence disk (timestamps, journal) — the evidence may be rejected in court.", [ev("fx-image", false, {})], "err");
        }
        s.fx.imaged = true;
        return say("dcfldd if=/dev/sdb of=evidence.dd hash=sha256 … 500 GB copied (bit-by-bit)", [ev("fx-image", true, {})], "ok");
      }
      if (action === "hash") {
        const which = rest[0];
        if (!["source", "image"].includes(which)) fail("usage: fx hash source|image");
        if (which === "image" && !s.fx.imaged) fail("Create the image first.");
        if (!s.fx.hashed.includes(which)) s.fx.hashed.push(which);
        const both = s.fx.hashed.length === 2;
        return say(
          `sha256(${which === "source" ? "/dev/sdb" : "evidence.dd"}) = 9f2c4e1a…b7d03e55${both ? "\n✔ Both hashes match — the copy is identical (integrity proven)." : ""}`,
          [ev("fx-hash", true, { id: which, hashed: s.fx.hashed, match: both })]
        );
      }
      if (action === "custody") {
        s.fx.custody = true;
        return say("Chain of custody: 2026-11-29 03:10 collected by Analyst → sealed bag #4471 → evidence locker (signed)", [ev("fx-custody", true, {})], "ok");
      }
      return fail("usage: fx order|writeblocker|image|hash|custody …");
    },

    /* ---------- 8. logs ---------- */
    log: async ({ args }) => {
      const [action, src, lineId] = args;
      const log = LOGS[src];
      const line = log?.lines.find((l) => l.id === lineId);
      if (!line) fail("usage: log inspect|mark <source> <line>");
      if (action === "inspect") {
        const m = line!.text.match(/^(\w{3} \d+ [\d:]+) (\S+) ([\w-]+)\[(\d+)\]: (.*)$/);
        const parts = m
          ? { time: m[1], host: m[2], process: m[3], pid: m[4], message: m[5] }
          : { time: line!.text.split(/\s+/)[0], host: src, process: src === "windows" ? "Security" : "firewall", pid: "-", message: line!.text.replace(/^\S+\s+/, "") };
        return say(
          `timestamp: ${parts.time}\nhost:      ${parts.host}\nprocess:   ${parts.process} (pid ${parts.pid})\nmessage:   ${parts.message}`,
          [ev("log-inspect", true, { id: lineId, src, ...parts })]
        );
      }
      if (action === "mark") {
        if (!s.marks.includes(lineId)) s.marks.push(lineId);
        return say(`Marked ${src}:${lineId}${line!.tag ? `  [${line!.tag}]` : ""}`, [ev("log-mark", !!line!.tag, { id: lineId, src, tag: line!.tag ?? "" })]);
      }
      return fail("usage: log inspect|mark <source> <line>");
    },

    /* ---------- 9. SIEM ---------- */
    siem: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "source") {
        if (!SIEM_SOURCES.some((x) => x.id === a)) fail("unknown source");
        if (!s.siem.sources.includes(a)) s.siem.sources.push(a);
        const src = SIEM_SOURCES.find((x) => x.id === a)!;
        return say(`${src.label} connected via ${src.how}.`, [ev("siem-source", true, { id: a, sources: s.siem.sources })]);
      }
      if (action === "normalize") {
        if (s.siem.sources.length < SIEM_SOURCES.length) fail("Connect all log sources first.");
        s.siem.normalized = true;
        return say("Normalized: every event now has the same fields → time (UTC) · source IP · user · action · result", [ev("siem-normalize", true, {})], "ok");
      }
      if (action === "rule") {
        if (!s.siem.normalized) fail("Normalize the data first — the rule needs common fields.");
        s.siem.rule = true;
        return say("Correlation rule ON: ≥ N failed logins from one IP in 5 min FOLLOWED BY a success → ALERT\n🔔 Alert fired: admin from 203.0.113.50", [ev("siem-rule", true, {})], "ok");
      }
      if (action === "triage") {
        const al = ALERTS.find((x) => x.id === a);
        if (!al || !["tp", "fp"].includes(b)) fail("usage: siem triage <alert> tp|fp");
        s.siem.triage[a] = b;
        const ok = al!.truth === b;
        const correct = ALERTS.filter((x) => s.siem.triage[x.id] === x.truth).length;
        return say(`${ok ? "✔" : "✗"} ${a}: ${al!.truth === "tp" ? "real attack (true positive)" : "expected activity (false positive)"}`, [ev("siem-triage", ok, { id: a, choice: b, correct })], ok ? "ok" : "err");
      }
      if (action === "threshold") {
        const n = Number(a);
        if (!n) fail("usage: siem threshold <n>");
        s.siem.threshold = n;
        const fp = FAIL_COUNTS.filter((x) => !x.attack && x.n >= n).length;
        const fn = FAIL_COUNTS.filter((x) => x.attack && x.n < n).length;
        return say(
          `Threshold ${n} failed logins → false positives: ${fp} · missed attacks (false negatives): ${fn}`,
          [ev("siem-threshold", fp === 0 && fn === 0, { id: String(n), fp, fn, threshold: n })],
          fp === 0 && fn === 0 ? "ok" : "err"
        );
      }
      return fail("usage: siem source|normalize|rule|triage|threshold …");
    },

    /* ---------- final mission: ransomware case ---------- */
    case: async ({ args }) => {
      const [action, a, b, c] = args;
      const k = s.case;

      if (action === "mark") {
        const e = CASE_EVENTS.find((x) => x.id === a);
        if (!e) fail("usage: case mark <event>");
        const ok = e!.id === CASE_FIRST;
        if (ok) k.marked = e!.id;
        return say(e!.why, [ev("case-mark", ok, { id: e!.id, time: e!.time, source: e!.source, text: e!.text })], ok ? "ok" : "err");
      }

      if (action === "block") {
        const ioc = CASE_IOCS.find((x) => x.id === a);
        if (!ioc) fail("usage: case block <indicator>");
        if (!ioc!.bad) {
          return say(`✗ ${ioc!.label} is legitimate (${ioc!.kind}) — blocking it would break normal work. Not added.`, [ev("case-block", false, { id: ioc!.id, label: ioc!.label, kind: ioc!.kind, blocked: [...k.blocked] })], "err");
        }
        if (!k.blocked.includes(ioc!.id)) k.blocked.push(ioc!.id);
        const left = CASE_IOCS.filter((x) => x.bad && !k.blocked.includes(x.id)).length;
        return say(`✔ ${ioc!.label} (${ioc!.kind}) added to the blocklist — email gateway, DNS filter, firewall and Endpoint Detection and Response (EDR).${left ? ` ${left} attacker indicator(s) left.` : " All attacker indicators blocked."}`, [ev("case-block", true, { id: ioc!.id, label: ioc!.label, kind: ioc!.kind, blocked: [...k.blocked] })], "ok");
      }

      if (action === "isolate") {
        const h = CASE_HOSTS.find((x) => x.id === a);
        if (!h || (b !== "on" && b !== "off")) fail("usage: case isolate <host> on|off");
        const on = b === "on";
        k.isolated = k.isolated.filter((x) => x !== h!.id).concat(on ? [h!.id] : []);
        const text = !on
          ? `${h!.id} reconnected to the network.`
          : h!.attacker
          ? `✔ ${h!.id} isolated: it can no longer reach the file share or the C2 server. It stays powered on, so memory evidence is kept.`
          : h!.id === "files01"
          ? "✗ files01 is the VICTIM, not the attacker. Isolating it stops the whole company from working — the encryption comes from pc-hr-07."
          : `✗ ${h!.id} shows no signs of infection — isolating it only stops a colleague from working.`;
        return say(text, [ev("case-contain", on ? h!.attacker : true, { id: h!.id, kind: "host", on, attacker: h!.attacker, isolated: [...k.isolated] })], on && !h!.attacker ? "err" : on ? "ok" : undefined);
      }

      if (action === "disable") {
        const acc = CASE_ACCOUNTS.find((x) => x.id === a);
        if (!acc) fail("usage: case disable <account>");
        if (!acc!.bad) {
          return say(`✗ ${acc!.id} has done nothing suspicious — disabling the account only blocks a colleague. Not disabled.`, [ev("case-contain", false, { id: acc!.id, kind: "account", on: false, attacker: false })], "err");
        }
        if (!k.disabled.includes(acc!.id)) k.disabled.push(acc!.id);
        return say(`✔ ${acc!.id} disabled and all its sessions revoked — the attacker can't keep using it from another machine.`, [ev("case-contain", true, { id: acc!.id, kind: "account", on: true, attacker: true })], "ok");
      }

      if (action === "restore") {
        const snap = CASE_SNAPSHOTS.find((x) => x.id === a);
        if (!snap) fail("usage: case restore <snapshot>");
        const ok = snap!.id === "tue0200";
        if (ok) k.restored = snap!.id;
        const text = {
          tue0200: "✔ Restored from Tue 02:00 — the newest snapshot taken before the encryption (02:47). Only 47 minutes of changes need to be redone.",
          tue0300: "✗ This snapshot was taken at 03:00, DURING the encryption: you restored the .locked files.",
          mon0200: "✗ Clean, but a whole day of HR work is lost — a newer clean snapshot exists.",
        }[snap!.id as "tue0200"];
        return say(text, [ev("case-restore", ok, { id: snap!.id, label: snap!.label })], ok ? "ok" : "err");
      }

      if (action === "replay") {
        const src = RULE_SOURCES.find((x) => x.id === a);
        const cond = RULE_CONDITIONS.find((x) => x.id === b);
        const resp = RULE_RESPONSES.find((x) => x.id === c);
        if (!src || !cond || !resp) fail("usage: case replay <source> <condition> <response>");
        const sees = src!.id === "fileaudit" && cond!.id === "renames";
        let result: string;
        let ok = false;
        let files = 4812;
        if (!sees) {
          result =
            cond!.id === "fail1" || cond!.id === "https"
              ? `Replay: the rule fires hundreds of times a day on normal activity (false positives) and is still silent at 02:47 — the ${src!.label} doesn't show mass file renames.`
              : `Replay: no alert last night — the ${src!.label} with “${cond!.label}” never sees the encryption.`;
        } else if (resp!.id === "isolate") {
          files = 61;
          ok = true;
          result = "✔ Replay: ALERT at Tue 02:48 → the SOAR playbook isolated pc-hr-07 after 61 files instead of 4,812.";
        } else if (resp!.id === "ceo") {
          result = "Replay: the right alert fires at 02:48… but only an email to the CEO is sent at night. Nobody acts — all 4,812 files are encrypted.";
        } else {
          result = "Replay: the alert fires at 02:48 and shuts down EVERY server — the attack stops, but so does the whole company (and memory evidence is lost).";
        }
        return say(result, [ev("case-replay", ok, { id: "replay", source: src!.label, condition: cond!.label, response: resp!.label, detected: sees, files })], ok ? "ok" : "err");
      }

      return fail("usage: case mark|block|isolate|disable|restore|replay …");
    },

    /* ---------- 10. monitoring ---------- */
    mon: async ({ args }) => {
      const [action, a] = args;
      if (action === "flag") {
        const f = NETFLOW.find((x) => x.id === a);
        if (!f) fail("unknown flow");
        if (f!.bad && !s.mon.flagged.includes(a)) s.mon.flagged.push(a);
        return say(f!.bad ? `✔ ${f!.src} sent ${f!.bytes} to ${f!.dst} — data exfiltration to the C2 server.` : `✗ ${f!.src} → ${f!.dst} is normal business traffic.`, [ev("mon-flag", f!.bad, { id: a })], f!.bad ? "ok" : "err");
      }
      if (action === "ack") {
        s.mon.acked = true;
        return say("files server: 3 heartbeats missed → acknowledged, failover to files-2 started.", [ev("mon-ack", true, { id: a })], "ok");
      }
      if (action === "trap") {
        const t = TRAPS.find((x) => x.id === a);
        if (!t) fail("unknown trap");
        if (!s.mon.traps.includes(a)) s.mon.traps.push(a);
        return say(t!.insecure ? "✔ Someone probed SNMP with the default community 'public' — SNMPv1 is insecure; this device should use SNMPv3." : `ℹ ${t!.text} — an availability event, not a security issue.`, [ev("mon-trap", t!.insecure, { id: a })]);
      }
      if (action === "scan") {
        s.mon.scanned = true;
        const failed = SCAP_CHECKS.filter((c) => !c.pass && !s.mon.fixed.includes(c.id));
        return say(`SCAP benchmark scan (CIS profile):\n${SCAP_CHECKS.map((c) => `${c.pass || s.mon.fixed.includes(c.id) ? "PASS" : "FAIL"}  ${c.text}`).join("\n")}`, [ev("mon-scan", failed.length === 0, { failed: failed.map((c) => c.id) })]);
      }
      if (action === "fix") {
        const c = SCAP_CHECKS.find((x) => x.id === a);
        if (!c || c.pass) fail("nothing to fix");
        if (!s.mon.scanned) fail("Run the benchmark scan first.");
        if (!s.mon.fixed.includes(a)) s.mon.fixed.push(a);
        const failed = SCAP_CHECKS.filter((x) => !x.pass && !s.mon.fixed.includes(x.id)).map((x) => x.id);
        return say(`✔ Remediated: ${c!.text}. Remaining failures: ${failed.length}`, [ev("mon-fix", failed.length === 0, { id: a, failed })], "ok");
      }
      return fail("usage: mon flag|ack|trap|scan|fix …");
    },
  };
}
