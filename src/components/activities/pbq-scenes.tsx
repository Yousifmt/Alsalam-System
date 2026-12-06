"use client";

/* =========================================================
 * Exam-style PBQ pictures (the "Drop Down Questions" activity).
 * Each scene redraws one question of the source pack; every
 * answer box in it is a "dd" question, drawn by the paper's
 * `slot` (a drop-down, a radio list or a "?" icon).
 * ========================================================= */

import React, { useState } from "react";
import {
  BrickWall,
  Cloud,
  Copy,
  Database,
  FileUser,
  HandCoins,
  HousePlug,
  Notebook,
  NotebookText,
  Search,
  Globe,
  Server,
  Network,
  Scaling,
} from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Answers, Section } from "@/lib/activities/types";

export type SlotOpts = {
  /** width of a drop-down box (px) */
  w?: number;
  /** box = drop-down · dark = drop-down on a terminal · radio = option list · circle = "?" icon */
  variant?: "box" | "dark" | "radio" | "radio-row" | "circle" | "check";
  /** text next to a checkbox (defaults to the question's label) */
  label?: string;
  /** text style of a radio / checkbox option */
  className?: string;
  /** an icon per option id (circle variant + the option list) */
  icons?: Record<string, React.ReactNode>;
  placeholder?: string;
};
export type SlotFn = (qid: string, o?: SlotOpts) => React.ReactNode;

type SceneProps = { section: Section; answers: Answers; slot: SlotFn; print: boolean };

export function PbqScene(p: SceneProps) {
  switch (p.section.scene) {
    case "attacks":
      return <Attacks {...p} />;
    case "webarch":
      return <WebArch {...p} />;
    case "infection":
      return <Infection {...p} />;
    case "cloud":
      return <CloudScene {...p} />;
    case "vpn":
      return <Vpn {...p} />;
    case "darkweb":
      return <DarkWeb {...p} />;
    case "resilience":
      return <Resilience {...p} />;
    case "threat":
      return <Threat {...p} />;
    default:
      return null;
  }
}

/* ---------------------------------------------------------------- shared bits */

/** a window with a blue title bar (log viewers, settings panels) */
function Win({ title, children, className = "" }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-md border-2 border-[#2f6fe4] bg-white shadow-sm ${className}`}>
      <div className="bg-[#2f6fe4] px-2.5 py-1 text-[12px] font-bold text-white">{title}</div>
      {children}
    </div>
  );
}

/** a pop-up window (on screen only) */
function Popup({ open, onOpenChange, title, wide, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`gap-0 overflow-hidden border-2 border-[#2f6fe4] p-0 [&>button]:text-white [&>button]:opacity-90 ${wide ? "max-w-3xl" : "max-w-xl"}`}>
        <div className="bg-[#2f6fe4] px-4 py-2.5">
          <DialogTitle className="text-base font-bold text-white">{title}</DialogTitle>
          <DialogDescription className="sr-only">Evidence for this question</DialogDescription>
        </div>
        <div className="max-h-[70vh] overflow-auto">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

const ARROW = "#f0a92b";

/* ================================================================ 1. attacks */

const ATTACK_ROWS = [
  { d: "An attacker sends multiple SYN packets from multiple sources.", t: "Web server" },
  { d: "The attack establishes a connection, which allows remote commands to be executed.", t: "User" },
  { d: "The attack is self propagating and compromises a SQL database using well-known credentials as it moves through the network.", t: "Database server" },
  { d: "The attacker uses hardware to remotely monitor a user's input activity to harvest credentials.", t: "Executive" },
  { d: "The attacker embeds hidden access in an internally developed application that bypasses account login.", t: "Application" },
];

function Attacks({ slot }: SceneProps) {
  return (
    <div className="mt-2 overflow-hidden rounded-md border border-slate-300">
      <div className="grid grid-cols-[1fr_92px_128px_236px] gap-x-2 border-b border-slate-300 bg-white px-2 py-1 text-[11.5px] font-bold text-slate-800">
        <span>Attack Description</span>
        <span>Target</span>
        <span>Attack Identified</span>
        <span>BEST Preventative or Remediation Action</span>
      </div>
      {ATTACK_ROWS.map((row, i) => (
        <div key={i} className={`grid grid-cols-[1fr_92px_128px_236px] items-center gap-x-2 px-2 py-1.5 text-[11.5px] leading-snug ${i % 2 === 0 ? "bg-slate-100" : "bg-white"}`}>
          <span className="text-slate-700">{row.d}</span>
          <span className="font-semibold text-slate-700">{row.t}</span>
          <span>{slot(`P1a${i + 1}`, { w: 124 })}</span>
          <span>{slot(`P1f${i + 1}`, { w: 232 })}</span>
        </div>
      ))}
    </div>
  );
}

/* ================================================================ 2. web architecture */

/** soft white clouds drawn with CSS (no images) */
function Clouds({ className = "" }: { className?: string }) {
  const puff = (l: number, b: number, s: number) => (
    <span key={`${l}-${b}`} className="absolute rounded-full bg-white" style={{ left: l, bottom: b, width: s, height: s, opacity: 0.92 }} />
  );
  return (
    <div className={`pointer-events-none absolute ${className}`} style={{ width: 190, height: 80 }}>
      {puff(0, -10, 60)}
      {puff(35, 5, 70)}
      {puff(85, -5, 64)}
      {puff(130, -14, 56)}
      {puff(60, -24, 60)}
    </div>
  );
}

function WebArch({ slot }: SceneProps) {
  const at = (x: number, y: number, el: React.ReactNode) => (
    <div className="absolute" style={{ left: x, top: y }}>
      {el}
    </div>
  );
  return (
    <div className="mt-2 grid grid-cols-1 gap-2">
      {/* Part 1 */}
      <div>
        <div className="inline-block rounded-t bg-[#2f6fe4] px-3 py-0.5 text-[11px] font-bold text-white">Part 1 · Architecture</div>
        <div className="relative overflow-hidden rounded-b-md rounded-tr-md border-4 border-[#2f6fe4] bg-[#7eaef5]" style={{ height: 144 }}>
          <Clouds className="-bottom-2 left-2" />
          <div className="absolute bottom-3 left-12 text-[13px] font-black text-[#1d4fb8]">Internet</div>
          <svg className="absolute inset-0" width="100%" height="100%" viewBox="0 0 698 136" preserveAspectRatio="none">
            <defs>
              <marker id="wa-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill={ARROW} />
              </marker>
            </defs>
            <g fill="none" stroke={ARROW} strokeWidth={4}>
              <path d="M40 96 V67 H102" markerEnd="url(#wa-arrow)" />
              <path d="M232 67 H262" markerEnd="url(#wa-arrow)" />
              <path d="M392 67 H412 M412 20 V114" />
              <path d="M412 20 H430" markerEnd="url(#wa-arrow)" />
              <path d="M412 114 H430" markerEnd="url(#wa-arrow)" />
              <path d="M562 20 H582 V114 H562 M582 67 H600" />
              <path d="M600 67 H606" markerEnd="url(#wa-arrow)" />
            </g>
          </svg>
          {at(106, 54, slot("P2d1", { w: 124 }))}
          {at(266, 54, slot("P2d2", { w: 124 }))}
          {at(434, 7, slot("P2d3", { w: 124 }))}
          {at(434, 101, slot("P2d4", { w: 124 }))}
          {at(578, 78, slot("P2d5", { w: 112 }))}
        </div>
      </div>
      {/* Part 2 */}
      <div>
        <div className="inline-block rounded-t bg-[#2f6fe4] px-3 py-0.5 text-[11px] font-bold text-white">Part 2 · Certificate request</div>
        <div className="rounded-b-md rounded-tr-md border-4 border-[#2f6fe4] bg-black px-3 py-2 font-mono text-[11.5px] leading-[1.75] text-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>openssl req -new -newkey</span>
            {slot("P2c1", { w: 236, variant: "dark", placeholder: "Select command" })}
            <span>\</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pl-4">
            <span>-key /certificate/csr.key -out</span>
            {slot("P2c2", { w: 236, variant: "dark", placeholder: "Select command" })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Generating RSA private key,</span>
            {slot("P2c3", { w: 236, variant: "dark", placeholder: "Select command" })}
          </div>
          <div className="text-slate-400">...........+++</div>
          <div className="text-slate-400">...............+++</div>
          <div className="text-slate-400">e is 65537 (0x10001)</div>
        </div>
      </div>
    </div>
  );
}

/* ================================================================ 3. infection */

type LogLine = [string, "Info" | "Warn" | "Error", string];

const L17: LogLine[] = [
  ["4/17/2019 14:30", "Info", "Scheduled scan initiated"],
  ["4/17/2019 14:31", "Info", "Checking for update"],
  ["4/17/2019 14:32", "Info", "No update available"],
  ["4/17/2019 14:33", "Info", "Checking for definition update"],
  ["4/17/2019 14:34", "Info", "No definition update available"],
  ["4/17/2019 14:35", "Info", "Scan type = full"],
  ["4/17/2019 14:36", "Info", "Scan start"],
  ["4/17/2019 14:37", "Info", "Scanning system files"],
  ["4/17/2019 14:38", "Info", "Scanning temporary files"],
  ["4/17/2019 14:39", "Info", "Scanning services"],
  ["4/17/2019 14:40", "Info", "Scanning boot sector"],
  ["4/17/2019 14:41", "Info", "Scan complete"],
  ["4/17/2019 14:42", "Info", "Files removed: 0"],
  ["4/17/2019 14:43", "Info", "Files quarantined: 0"],
  ["4/17/2019 14:44", "Info", "Boot sector: clean"],
  ["4/17/2019 14:45", "Info", "Next scheduled scan: 4/18/2019 14:30"],
];
const ORIGIN: LogLine[] = [
  ...L17,
  ["4/18/2019 2:31", "Warn", "Scheduled scan disabled by process svch0st.exe"],
  ["4/18/2019 2:32", "Warn", "Scheduled update disabled by process scvh0st.exe"],
];
const CAUGHT: LogLine[] = [
  ...L17,
  ["4/18/2019 14:30", "Info", "Scheduled scan initiated"],
  ["4/18/2019 14:31", "Info", "Checking for update"],
  ["4/18/2019 14:32", "Info", "No update available"],
  ["4/18/2019 14:33", "Info", "Checking for definition update"],
  ["4/18/2019 14:34", "Info", "Update available v10.2.3.4440"],
  ["4/18/2019 14:33", "Info", "Downloading update"],
  ["4/18/2019 14:35", "Info", "Definition update complete"],
  ["4/18/2019 14:35", "Info", "Scan type = full"],
  ["4/18/2019 14:36", "Info", "Scan start"],
  ["4/18/2019 14:37", "Info", "Scanning system files"],
  ["4/18/2019 14:37", "Warn", "File found svch0st.exe match definition v10.2.3.4440"],
  ["4/18/2019 14:37", "Warn", "File quarantined svch0st.exe"],
  ["4/18/2019 14:38", "Info", "Scanning temporary files"],
  ["4/18/2019 14:39", "Info", "Scanning services"],
  ["4/18/2019 14:40", "Info", "Scanning boot sector"],
  ["4/18/2019 14:41", "Info", "Scan complete"],
  ["4/18/2019 14:42", "Info", "Files removed: 0"],
  ["4/18/2019 14:43", "Info", "Files quarantined: 1"],
  ["4/18/2019 14:44", "Info", "Boot sector: clean"],
  ["4/18/2019 14:45", "Info", "Next scheduled scan: 4/19/2019 14:30"],
];
const MISSED: LogLine[] = [
  ...L17,
  ["4/18/2019 14:30", "Info", "Scheduled scan initiated"],
  ["4/18/2019 14:31", "Info", "Checking for update"],
  ["4/18/2019 14:32", "Info", "No update available"],
  ["4/18/2019 14:33", "Info", "Checking for definition update"],
  ["4/18/2019 14:34", "Error", "Unable to reach update server"],
  ["4/18/2019 14:35", "Info", "Scan type = full"],
  ["4/18/2019 14:36", "Info", "Scan start"],
  ["4/18/2019 14:37", "Info", "Scanning system files"],
  ["4/18/2019 14:37", "Warn", "File svch0st.exe match heuristic pattern 0c09488c08d0f3k"],
  ["4/18/2019 14:37", "Error", "Unable to quarantine file svch0st.exe"],
  ["4/18/2019 14:38", "Info", "Scanning temporary files"],
  ["4/18/2019 14:39", "Info", "Scanning services"],
  ["4/18/2019 14:40", "Info", "Scanning boot sector"],
  ["4/18/2019 14:41", "Info", "Scan complete"],
  ["4/18/2019 14:42", "Info", "Files removed: 0"],
  ["4/18/2019 14:43", "Info", "Files quarantined: 0"],
  ["4/18/2019 14:43", "Warn", "File quarantine failed"],
  ["4/18/2019 14:44", "Info", "Boot sector: clean"],
  ["4/18/2019 14:45", "Info", "Next scheduled scan: 4/19/2019 14:30"],
];

const HOSTS = [
  { qid: "P3h1", ip: "192.168.10.22", log: ORIGIN, net: "rd" },
  { qid: "P3h2", ip: "192.168.10.37", log: CAUGHT, net: "rd" },
  { qid: "P3h3", ip: "192.168.10.41", log: MISSED, net: "rd" },
  { qid: "P3h4", ip: "10.10.9.12", log: CAUGHT, net: "eng" },
  { qid: "P3h5", ip: "10.10.9.18", log: MISSED, net: "eng" },
] as const;

// external addresses are documentation addresses (203.0.113.0/24)
const FW: string[][] = [
  ["4/17/2019 16:01:44", "10.10.9.18", "203.0.113.183", "443", "ssl", "6953", "99427"],
  ["4/17/2019 16:01:58", "192.168.10.37", "203.0.113.221", "443", "ssl", "9301", "199386"],
  ["4/17/2019 16:17:06", "192.168.10.22", "10.10.9.12", "135", "rpc", "175", "1504"],
  ["4/17/2019 16:27:36", "192.168.10.41", "10.10.9.12", "445", "smbv1", "345", "34757"],
  ["4/17/2019 16:28:06", "10.10.9.12", "192.168.10.41", "135", "rpc", "754", "4771"],
  ["4/17/2019 16:33:31", "10.10.9.18", "192.168.10.22", "135", "rpc", "643", "2355"],
  ["4/17/2019 16:35:36", "192.168.10.37", "10.10.9.12", "135", "smbv2", "649", "5644"],
  ["4/17/2019 23:58:36", "10.10.9.12", "192.168.10.41", "", "icmp", "128", "128"],
  ["4/17/2019 23:58:43", "10.10.9.12", "192.168.10.22", "", "icmp", "128", "128"],
  ["4/17/2019 23:58:45", "10.10.9.12", "192.168.10.37", "", "icmp", "128", "128"],
  ["4/18/2019 2:31:36", "10.10.9.18", "192.168.10.41", "445", "smbv2", "1874", "23874"],
  ["4/18/2019 2:31:45", "192.168.10.22", "203.0.113.29", "8080", "http", "7203", "75997"],
  ["4/18/2019 2:31:51", "10.10.9.18", "203.0.113.201", "443", "ssl", "9953", "199730"],
  ["4/18/2019 2:31:02", "192.168.10.22", "203.0.113.234", "443", "http", "4937", "84937"],
  ["4/18/2019 2:39:11", "192.168.10.41", "203.0.113.89", "8080", "http", "8201", "133183"],
  ["4/18/2019 2:39:12", "10.10.9.18", "203.0.113.19", "8080", "ssl", "1284", "9102854"],
  ["4/18/2019 2:39:32", "192.168.10.37", "203.0.113.113", "443", "ssl", "9341", "9938"],
  ["4/18/2019 13:37:36", "192.168.10.22", "10.10.9.18", "445", "smbv3", "1874", "23874"],
  ["4/18/2019 13:39:43", "192.168.10.22", "10.10.9.18", "135", "rpc", "673", "41358"],
  ["4/18/2019 13:45:04", "10.10.9.18", "192.168.10.37", "135", "rpc", "693", "1952"],
  ["4/18/2019 13:47:44", "10.10.9.12", "192.168.10.41", "445", "smbv3", "482", "3505"],
  ["4/18/2019 13:52:57", "10.10.9.18", "192.168.10.22", "135", "rpc", "545", "9063"],
];

function HostLog({ log }: { log: readonly LogLine[] }) {
  return (
    <div className="bg-black px-4 py-3 font-mono text-[12px] leading-[1.55] text-slate-100">
      {log.map(([t, lvl, msg], i) => (
        <div key={i} className="grid grid-cols-[130px_52px_1fr]">
          <span>{t}</span>
          <span className={lvl === "Warn" ? "text-amber-300" : lvl === "Error" ? "text-red-400" : ""}>{lvl}</span>
          <span className={lvl === "Warn" ? "text-amber-300" : lvl === "Error" ? "text-red-400" : ""}>{msg}</span>
        </div>
      ))}
    </div>
  );
}

function FirewallLog() {
  return (
    <div className="bg-black px-4 py-3 font-mono text-[11.5px] leading-[1.55] text-slate-100">
      <div className="grid grid-cols-[140px_104px_104px_44px_52px_56px_58px_1fr] font-bold text-slate-300">
        <span>Timestamp</span>
        <span>Source</span>
        <span>Destination</span>
        <span>Port</span>
        <span>App</span>
        <span>Action</span>
        <span>Client B</span>
        <span>Server B</span>
      </div>
      {FW.map((r, i) => (
        <div key={i} className="grid grid-cols-[140px_104px_104px_44px_52px_56px_58px_1fr]">
          <span>{r[0]}</span>
          <span>{r[1]}</span>
          <span>{r[2]}</span>
          <span>{r[3]}</span>
          <span>{r[4]}</span>
          <span>Permit</span>
          <span>{r[5]}</span>
          <span>{r[6]}</span>
        </div>
      ))}
    </div>
  );
}

/** a tower server icon like the source picture */
function Tower({ small }: { small?: boolean }) {
  const h = small ? 40 : 46;
  return (
    <svg width={h * 0.62} height={h} viewBox="0 0 28 46" className="shrink-0">
      <rect x="2" y="2" width="24" height="42" rx="4" fill="#fff" stroke="#6b7280" strokeWidth="2.5" />
      <path d="M9 10 H19 M9 15 H19 M9 20 H19" stroke="#6b7280" strokeWidth="2.2" />
      <circle cx="14" cy="34" r="4" fill="none" stroke="#6b7280" strokeWidth="2.2" />
    </svg>
  );
}

function FirewallBricks() {
  return (
    <svg width="64" height="56" viewBox="0 0 64 56">
      <rect x="1" y="1" width="62" height="54" rx="5" fill="#e0353f" stroke="#a51d26" strokeWidth="2" />
      <g stroke="#8f1820" strokeWidth="2">
        <path d="M1 14.5 H63 M1 28 H63 M1 41.5 H63" />
        <path d="M22 1 V14.5 M44 1 V14.5 M11 14.5 V28 M33 14.5 V28 M54 14.5 V28 M22 28 V41.5 M44 28 V41.5 M11 41.5 V55 M33 41.5 V55 M54 41.5 V55" />
      </g>
    </svg>
  );
}

function Infection({ slot, print }: SceneProps) {
  const [open, setOpen] = useState<string | null>(null);
  const host = (h: (typeof HOSTS)[number]) => (
    <div key={h.qid} className="flex items-center gap-2 rounded-md border border-slate-300 bg-white px-2 py-1.5">
      <button
        type="button"
        disabled={print}
        onClick={() => setOpen(h.ip)}
        className={`flex flex-col items-center rounded ${print ? "" : "cursor-pointer hover:bg-sky-50"}`}
        title="Open this host's log"
      >
        <Tower small />
        {!print && <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-sky-700">log</span>}
      </button>
      <div className="min-w-0">
        <div className="text-[12.5px] font-black text-slate-800">{h.ip}</div>
        {slot(h.qid, { variant: "radio-row" })}
      </div>
    </div>
  );
  const shown = HOSTS.find((h) => h.ip === open);
  return (
    <div className="mt-2">
      <div className="grid grid-cols-[1fr_118px_1fr] items-center gap-2">
        <div className="rounded-lg border-2 border-slate-400 bg-slate-50 p-1.5">
          <div className="mb-1 text-center text-[11.5px] font-black text-slate-700">R&amp;D Network</div>
          <div className="space-y-1.5">{HOSTS.filter((h) => h.net === "rd").map(host)}</div>
        </div>
        <div className="relative flex flex-col items-center">
          {/* links to both networks + the Internet */}
          <div className="absolute left-[-8px] right-[-8px] top-[30px] h-[3px] bg-slate-500" />
          <div className="absolute bottom-[-6px] left-1/2 top-[56px] w-[3px] -translate-x-1/2 bg-slate-500" />
          <div className="relative flex w-full justify-between px-0.5 text-[10px] font-black text-slate-700">
            <span>Int A</span>
            <span>Int B</span>
          </div>
          <button
            type="button"
            disabled={print}
            onClick={() => setOpen("fw")}
            className={`relative rounded-md ${print ? "" : "cursor-pointer hover:brightness-110"}`}
            title="Open the firewall log"
          >
            <FirewallBricks />
          </button>
          <span className="relative mt-0.5 rounded bg-white px-1 text-[10.5px] font-black text-slate-800">Firewall</span>
          {!print && <span className="relative rounded bg-white px-1 text-[9px] font-bold uppercase tracking-wide text-sky-700">log</span>}
          <span className="relative mt-3 rounded bg-white px-1 text-[10px] font-black text-slate-700">Int C · Internet</span>
        </div>
        <div className="rounded-lg border-2 border-slate-400 bg-slate-50 p-1.5">
          <div className="mb-1 text-center text-[11.5px] font-black text-slate-700">Engineering Network</div>
          <div className="space-y-1.5">{HOSTS.filter((h) => h.net === "eng").map(host)}</div>
        </div>
      </div>
      {!print && (
        <div className="mt-1 text-center text-[11px] text-slate-500">Click a server or the firewall to read its log — the logs are the evidence.</div>
      )}
      {!print && (
        <Popup open={!!open} onOpenChange={(o) => !o && setOpen(null)} title={open === "fw" ? "Firewall" : open ?? ""} wide={open === "fw"}>
          {open === "fw" ? <FirewallLog /> : shown ? <HostLog log={shown.log} /> : null}
        </Popup>
      )}
    </div>
  );
}

/* ================================================================ 4. cloud */

const CLOUD_ICONS: Record<string, React.ReactNode> = {
  "autoscaling-instance": <Scaling className="h-5 w-5" strokeWidth={2.5} />,
  database: <Database className="h-5 w-5" strokeWidth={2.5} />,
  instance: <Copy className="h-5 w-5" strokeWidth={2.5} />,
  "load-balancer": <Network className="h-5 w-5" strokeWidth={2.5} />,
  waf: <BrickWall className="h-5 w-5" strokeWidth={2.5} />,
};

function CloudScene({ slot }: SceneProps) {
  // positions are the centres of the "?" circles
  const C = (qid: string, x: number, y: number) => (
    <div className="absolute" style={{ left: x - 40, top: y - 23 }}>
      {slot(qid, { variant: "circle", icons: CLOUD_ICONS, w: 80 })}
    </div>
  );
  const band = (top: number, h: number, label?: string) => (
    <div className="absolute rounded-lg border-2 border-[#4a86d8] bg-[#c3daf8]" style={{ left: 92, right: 70, top, height: h }}>
      {label && <span className="absolute left-2 top-1 text-[11px] font-black text-[#2d6bc4]">{label}</span>}
    </div>
  );
  return (
    <div className="relative mt-2 rounded-md border border-slate-200 bg-white" style={{ height: 330 }}>
      {/* VPC frame */}
      <div className="absolute rounded-md border-2 border-[#4a86d8]" style={{ left: 50, right: 46, top: 32, bottom: 6 }} />
      {band(52, 64, "Public Subnet")}
      {band(172, 64)}
      {band(248, 66, "Private Subnet")}
      <svg className="absolute inset-0" width="100%" height="100%" viewBox="0 0 706 330" preserveAspectRatio="none">
        <defs>
          <marker id="cl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={ARROW} />
          </marker>
        </defs>
        <g fill="none" stroke={ARROW} strokeWidth={3}>
          {/* public tier → WAF */}
          <path d="M250 70 V30 H322" markerEnd="url(#cl-arrow)" />
          <path d="M470 70 V30 H388" markerEnd="url(#cl-arrow)" />
          {/* autoscaling ↔ load balancer, both → middle instance */}
          <path d="M282 92 H438" markerStart="url(#cl-arrow)" markerEnd="url(#cl-arrow)" />
          <path d="M355 92 V128" markerEnd="url(#cl-arrow)" />
          {/* load balancer → Internet gateway */}
          <path d="M502 92 H560 V156 H650" markerEnd="url(#cl-arrow)" />
          {/* middle tier → middle instance */}
          <path d="M250 186 V152 H322" markerEnd="url(#cl-arrow)" />
          <path d="M470 186 V152 H388" markerEnd="url(#cl-arrow)" />
          <path d="M355 186 V176" markerEnd="url(#cl-arrow)" />
          {/* middle ↔ bottom */}
          <path d="M355 232 V258" markerStart="url(#cl-arrow)" markerEnd="url(#cl-arrow)" />
        </g>
      </svg>
      {/* VPC + Internet gateway */}
      <div className="absolute flex flex-col items-center" style={{ left: 12, top: 132 }}>
        <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#4a86d8] bg-[#d9e8fb] text-[#2d6bc4]">
          <Cloud className="h-6 w-6" fill="currentColor" />
        </span>
        <span className="text-[11px] font-black text-[#2d6bc4]">VPC</span>
      </div>
      <div className="absolute flex flex-col items-center" style={{ right: 4, top: 136 }}>
        <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#4a86d8] bg-white text-[#2d6bc4]">
          <Cloud className="h-6 w-6" />
        </span>
        <span className="text-center text-[10px] font-black leading-tight text-[#2d6bc4]">
          Internet
          <br />
          Gateway
        </span>
      </div>
      {/* the middle subnet's type */}
      <div className="absolute" style={{ left: 100, top: 178 }}>
        {slot("P4s1", { w: 120, placeholder: "Select Subnet" })}
      </div>
      {C("P4r1", 355, 30)}
      {C("P4r2", 250, 92)}
      {C("P4r3", 470, 92)}
      {C("P4r4", 355, 152)}
      {C("P4r5", 250, 208)}
      {C("P4r6", 355, 208)}
      {C("P4r7", 470, 208)}
      {C("P4r8", 355, 284)}
    </div>
  );
}

/* ================================================================ 5. VPN */

/** the orange VPN concentrator of the source picture: a white-ringed circle, a 3D box with two arrows, a check badge */
function ConcentratorSvg({ cx: X, cy: Y }: { cx: number; cy: number }) {
  const cx = 0;
  const cy = 0;
  return (
    <g transform={`translate(${X} ${Y}) scale(3)`}>
      <circle cx={0} cy={0} r={50} fill="#e9a23b" stroke="#fffaf0" strokeWidth={6} />
      {/* the box: top, side and front faces */}
      <polygon points={`${cx - 30},${cy - 22} ${cx - 20},${cy - 31} ${cx + 30},${cy - 31} ${cx + 20},${cy - 22}`} fill="#fbe3bb" stroke="#fff" strokeWidth={1.5} />
      <polygon points={`${cx + 20},${cy - 22} ${cx + 30},${cy - 31} ${cx + 30},${cy + 18} ${cx + 20},${cy + 27}`} fill="#f6d39c" stroke="#fff" strokeWidth={1.5} />
      <rect x={cx - 30} y={cy - 22} width={50} height={49} fill="#fdf0d8" stroke="#fff" strokeWidth={1.5} />
      {/* two pipes with arrows */}
      <rect x={cx - 26} y={cy - 14} width={40} height={13} rx={6.5} fill="#f1c27a" stroke="#fff" strokeWidth={1.5} />
      <rect x={cx - 26} y={cy + 5} width={40} height={13} rx={6.5} fill="#f1c27a" stroke="#fff" strokeWidth={1.5} />
      <path d={`M${cx - 20} ${cy - 7.5} H${cx + 6} M${cx + 1} ${cy - 11.5} L${cx + 7} ${cy - 7.5} L${cx + 1} ${cy - 3.5}`} stroke="#fff" strokeWidth={2.2} fill="none" />
      <path d={`M${cx + 8} ${cy + 11.5} H${cx - 18} M${cx - 13} ${cy + 7.5} L${cx - 19} ${cy + 11.5} L${cx - 13} ${cy + 15.5}`} stroke="#fff" strokeWidth={2.2} fill="none" />
      <ellipse cx={cx + 25} cy={cy - 13} rx={2.5} ry={5} fill="#e9a23b" />
      <ellipse cx={cx + 25} cy={cy + 5} rx={2.5} ry={5} fill="#e9a23b" />
      {/* check badge */}
      <circle cx={cx + 34} cy={cy + 36} r={14} fill="#e9a23b" stroke="#fffaf0" strokeWidth={3.5} />
      <path d={`M${cx + 27} ${cy + 36} L${cx + 32} ${cy + 41} L${cx + 41} ${cy + 31}`} stroke="#fff" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** an office building in a white-ringed circle */
function BranchSvg({ cx, cy }: { cx: number; cy: number }) {
  const win = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) win.push(<rect key={`${r}${c}`} x={-9.5 + c * 6.5} y={-16 + r * 6} width={5} height={4.6} fill="#79adf3" />);
  return (
    <g transform={`translate(${cx} ${cy}) scale(2.8)`}>
      <circle cx={0} cy={0} r={30} fill="#79adf3" stroke="#fff" strokeWidth={4.5} />
      <rect x={-12} y={-18} width={24} height={36} fill="#fff" />
      {win}
      <rect x={-2.5} y={9} width={5} height={9} fill="#79adf3" />
      <rect x={-1.2} y={10.5} width={2.4} height={7.5} fill="#fff" />
    </g>
  );
}

/** the network picture of the source question: same layout, labels and addresses */
function VpnPicture() {
  const RED = "#c0242f";
  const txt = { fill: "#fff", fontSize: 19, fontWeight: 800, fontFamily: "'PT Sans', Arial, sans-serif" } as const;
  const puffs: [number, number, number][] = [
    [610, 85, 78], [530, 130, 76], [700, 120, 80], [440, 190, 66], [790, 185, 70], [355, 240, 52], [875, 232, 52],
    [560, 210, 80], [660, 220, 78], [930, 255, 34], [305, 265, 36], [480, 250, 56], [760, 255, 58],
  ];
  return (
    <svg viewBox="0 0 1188 680" width="100%" className="block">
      <rect x={0} y={0} width={1188} height={680} rx={26} fill="#79adf3" />
      {/* red links (they run up into the cloud) */}
      <g stroke={RED} strokeWidth={5} fill="none">
        <path d="M275 230 V350" />
        <path d="M922 230 V350" />
        <path d="M420 489 H532 V225" />
        <path d="M778 489 H666 V225" />
      </g>
      {/* the Internet cloud */}
      <g opacity={0.93}>
        {puffs.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff" />
        ))}
      </g>
      <text x={603} y={177} textAnchor="middle" fill={RED} fontSize={19} fontWeight={800} fontFamily="'PT Sans', Arial, sans-serif">
        Internet
      </text>
      {/* branch offices */}
      <text x={275} y={49} textAnchor="middle" {...txt}>
        Branch office 1
      </text>
      <BranchSvg cx={275} cy={152} />
      <text x={922} y={49} textAnchor="middle" {...txt}>
        Branch office 2
      </text>
      <BranchSvg cx={922} cy={152} />
      {/* labels above the concentrators */}
      <text x={150} y={328} textAnchor="middle" {...txt}>
        192.168.1.0/24
      </text>
      <text x={425} y={328} textAnchor="middle" {...txt}>
        VPN concentrator 1
      </text>
      <text x={773} y={328} textAnchor="middle" {...txt}>
        VPN concentrator 2
      </text>
      <text x={1058} y={328} textAnchor="middle" {...txt}>
        192.168.2.0/24
      </text>
      <ConcentratorSvg cx={270} cy={497} />
      <ConcentratorSvg cx={928} cy={497} />
      {/* the concentrators' Internet addresses */}
      <text x={436} y={530} {...txt}>
        5.5.5.10/24
      </text>
      <text x={436} y={558} {...txt}>
        255.255.255.0
      </text>
      <text x={766} y={530} textAnchor="end" {...txt}>
        5.5.5.20/24
      </text>
      <text x={766} y={558} textAnchor="end" {...txt}>
        255.255.255.0
      </text>
    </svg>
  );
}

function VpnRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[118px_1fr] items-center gap-2 py-[2px]">
      <span className="text-right text-[11.5px] text-slate-700">{label}:</span>
      <span>{children}</span>
    </div>
  );
}
const Fixed = ({ v }: { v: string }) => <span className="block rounded border border-slate-200 bg-slate-100 px-2 py-[3px] text-[11.5px] text-slate-500">{v}</span>;

function VpnPanel({ n, slot }: { n: 1 | 2; slot: SlotFn }) {
  const q = (k: string) => slot(`P5c${n}${k}`, { w: 188 });
  return (
    <Win title={`VPN Concentrator ${n}`}>
      <div className="px-2 pb-1.5 pt-1">
        <div className="mb-0.5 border-b border-slate-200 pb-0.5 text-[11.5px] font-black text-slate-800">Phase 1</div>
        <VpnRow label="Peer IP address">{q("peer")}</VpnRow>
        <VpnRow label="Auth method">{q("auth")}</VpnRow>
        <VpnRow label="Negotiation mode">
          <Fixed v="MAIN" />
        </VpnRow>
        <VpnRow label="Encryption algorithm">{q("e1")}</VpnRow>
        <VpnRow label="Hash algorithm">{q("h1")}</VpnRow>
        <VpnRow label="DH key group">
          <Fixed v="14" />
        </VpnRow>
        <div className="mb-0.5 mt-1 border-b border-slate-200 pb-0.5 text-[11.5px] font-black text-slate-800">Phase 2</div>
        <VpnRow label="Mode">
          <Fixed v="Tunnel" />
        </VpnRow>
        <VpnRow label="Protocol">{q("p2")}</VpnRow>
        <VpnRow label="Encryption algorithm">{q("e2")}</VpnRow>
        <VpnRow label="Hash algorithm">{q("h2")}</VpnRow>
        <VpnRow label="Local network/mask">{q("ln")}</VpnRow>
        <VpnRow label="Remote network/mask">{q("rn")}</VpnRow>
      </div>
    </Win>
  );
}

function Vpn({ slot }: SceneProps) {
  return (
    <div className="mt-2 space-y-2">
      <VpnPicture />
      <div className="grid grid-cols-2 gap-2">
        <VpnPanel n={1} slot={slot} />
        <VpnPanel n={2} slot={slot} />
      </div>
    </div>
  );
}

/* ================================================================ 6. dark web */

const PEOPLE = [
  { u: "j.carter", pw: "summer", set: "2022-11-03", where: "Email, VPN, HR" },
  { u: "m.haddad", pw: "monkey", set: "2022-08-19", where: "Email, VPN, HR" },
  { u: "s.nasser", pw: "letmein", set: "2023-01-27", where: "Email, VPN" },
  { u: "r.khalil", pw: "dragon", set: "2022-05-11", where: "Email, VPN, HR" },
  { u: "a.saleh", pw: "welcome", set: "2022-12-30", where: "Email, HR" },
];

function Exhibit({ id }: { id: string }) {
  const cell = "border border-slate-300 px-2 py-1";
  if (id === "dir")
    return (
      <div className="space-y-3 p-4 text-sm">
        <div className="rounded bg-black p-3 font-mono text-[12px] leading-relaxed text-slate-100">
          <div className="text-slate-400">$ unzip -l corp-dump.zip</div>
          <div>hr/compensation_report.xlsx</div>
          <div>it/user_export.csv</div>
          <div>it/password_policy.txt</div>
          <div>it/vpn_accounts.csv</div>
          <div>mail/mailbox_list.csv</div>
        </div>
        <div className="rounded border border-slate-300 bg-slate-50 p-3 font-mono text-[12px] leading-relaxed">
          <div className="mb-1 font-sans text-xs font-bold text-slate-500">it/password_policy.txt</div>
          <div>Minimum length ........ 6</div>
          <div>Complexity required ... No</div>
          <div>Maximum age ........... Never expires</div>
          <div>Password history ...... 0 (old passwords may be reused)</div>
          <div>Same password for Email / VPN / HR ... Allowed</div>
        </div>
      </div>
    );
  if (id === "pay")
    return (
      <div className="p-4 text-sm">
        <div className="mb-2 text-xs text-slate-500">hr/compensation_report.xlsx — the workbook was protected with the file password <b className="font-mono">summer</b>.</div>
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className={cell}>Employee</th>
              <th className={cell}>Department</th>
              <th className={cell}>Salary</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["J. Carter", "HR", "$84,000"],
              ["M. Haddad", "Finance", "$91,500"],
              ["S. Nasser", "Engineering", "$102,000"],
              ["R. Khalil", "IT", "$88,200"],
              ["A. Saleh", "Sales", "$76,400"],
            ].map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i} className={cell}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 text-xs text-slate-500">
          Note: <b className="font-mono">summer</b> is also J. Carter&apos;s Email, VPN and HR password.
        </div>
      </div>
    );
  return (
    <div className="p-4 text-sm">
      <div className="mb-2 text-xs text-slate-500">it/user_export.csv — cracked passwords from the leaked hashes (report date: December 2026).</div>
      <table className="w-full border-collapse text-[12.5px]">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className={cell}>User</th>
            <th className={cell}>Password</th>
            <th className={cell}>Last changed</th>
            <th className={cell}>Expires</th>
            <th className={cell}>Same password used on</th>
          </tr>
        </thead>
        <tbody>
          {PEOPLE.map((p) => (
            <tr key={p.u}>
              <td className={`${cell} font-mono`}>{p.u}</td>
              <td className={`${cell} font-mono`}>{p.pw}</td>
              <td className={cell}>{p.set}</td>
              <td className={cell}>Never</td>
              <td className={cell}>{p.where}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** the exhibit icons of the source picture: a notebook with a magnifier, a notebook with a hand, a user file */
function ExhibitIcon({ id }: { id: string }) {
  const c = "h-11 w-11 text-[#1f5fae]";
  if (id === "dir")
    return (
      <span className="relative block h-11 w-11">
        <NotebookText className={c} strokeWidth={2.2} />
        <span className="absolute -bottom-1 -right-2 rounded-full bg-[#e8f0f9] p-0.5">
          <Search className="h-6 w-6 text-[#1f5fae]" strokeWidth={3} />
        </span>
      </span>
    );
  if (id === "pay")
    return (
      <span className="relative block h-11 w-11">
        <Notebook className={c} strokeWidth={2.2} />
        <span className="absolute left-[12px] top-[11px] block">
          <HandCoins className="h-6 w-6 text-[#1f5fae]" strokeWidth={2.4} />
        </span>
      </span>
    );
  return <FileUser className={c} strokeWidth={2.2} />;
}

const EXHIBITS = [
  { id: "dir", label: "Directory contents" },
  { id: "pay", label: "Compensation report" },
  { id: "user", label: "User data" },
];

function DarkWeb({ slot, print }: SceneProps) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = EXHIBITS.find((e) => e.id === open);
  const exhibit = (e: (typeof EXHIBITS)[number]) => {
    const inner = (
      <>
        <span className="flex h-[90px] w-[90px] items-center justify-center rounded-full border-[5px] border-white/70 bg-[#dbe7f3] shadow-[0_2px_10px_rgba(31,95,174,0.25)]">
          <ExhibitIcon id={e.id} />
        </span>
        <span className="mt-1 text-[10.5px] font-black text-[#1f4f8f]">{e.label}</span>
      </>
    );
    return print ? (
      <div key={e.id} className="flex flex-col items-center">
        {inner}
      </div>
    ) : (
      <button key={e.id} type="button" onClick={() => setOpen(e.id)} className="flex cursor-pointer flex-col items-center transition-transform hover:scale-105" title={`Open ${e.label}`}>
        {inner}
      </button>
    );
  };
  const opt = "font-serif text-[12px] text-[#3f78bf]";
  return (
    <div
      className="relative mt-2 grid grid-cols-[1fr_270px] gap-3 overflow-hidden rounded-xl border border-[#9cc0e6] p-3"
      style={{
        // the PDF renderer draws radial gradients grey: a plain gradient there
        background: print
          ? "linear-gradient(135deg, #c4dcf3, #e0edf9 45%, #b6d3f0)"
          : "radial-gradient(ellipse at 20% 30%, rgba(255,255,255,0.75), transparent 45%), radial-gradient(ellipse at 70% 80%, rgba(255,255,255,0.6), transparent 40%), radial-gradient(ellipse at 90% 10%, rgba(120,170,225,0.55), transparent 45%), linear-gradient(135deg, #b8d4f0, #d6e7f7 45%, #a9cbee)",
      }}
    >
      {/* the three exhibits: two on top, one underneath between them */}
      <div className="flex flex-col items-center justify-center">
        <div className="flex gap-6">
          {exhibit(EXHIBITS[0])}
          {exhibit(EXHIBITS[1])}
        </div>
        <div className="-mt-1">{exhibit(EXHIBITS[2])}</div>
      </div>
      {/* the answer panel */}
      <div className="rounded-2xl border-[5px] border-white/60 bg-white/35 px-3 py-2.5">
        <div className="font-serif text-[13px] font-bold leading-tight text-[#1f4f8f]">Identify weak password practices:</div>
        <div className="font-serif text-[11px] text-[#3f78bf]">(select all that apply)</div>
        <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5">
          {slot("P6p1", { variant: "check", label: "Age", className: opt })}
          {slot("P6p2", { variant: "check", label: "Expiration", className: opt })}
          {slot("P6p3", { variant: "check", label: "Reuse", className: opt })}
          {slot("P6p4", { variant: "check", label: "Complexity", className: opt })}
          {slot("P6p5", { variant: "check", label: "Length", className: opt })}
        </div>
        <div className="mt-2.5 font-serif text-[13px] font-bold leading-tight text-[#1f4f8f]">
          Select the containment step that will leave potential evidence on the host uncompromised:
        </div>
        <div className="mt-1">{slot("P6s1", { variant: "radio", className: opt })}</div>
      </div>
      {!print && (
        <Popup open={!!open} onOpenChange={(o) => !o && setOpen(null)} title={shown?.label ?? ""} wide={open === "user"}>
          {open && <Exhibit id={open} />}
        </Popup>
      )}
    </div>
  );
}

/* ================================================================ 7. resilience */

function Nic() {
  return (
    <span className="flex h-[54px] w-[54px] flex-col items-center justify-center gap-[3px] rounded-full border-[3px] border-[#5577d6] bg-[#e4eafb]">
      <span className="text-[8px] font-black leading-none text-[#3355b8]">NIC</span>
      {[0, 1, 2].map((i) => (
        <span key={i} className="flex h-[7px] w-[32px] items-center justify-between rounded-sm border border-[#3355b8] bg-white px-[3px]">
          <span className="h-[2px] w-[8px] bg-[#3355b8]" />
          <span className="h-[3px] w-[3px] rounded-full bg-[#3355b8]" />
        </span>
      ))}
    </span>
  );
}

/**
 * The source picture, top to bottom: Internet → one box → (center box | left & right boxes) →
 * center box → left & right outer boxes → Web Server A / B (two boxes each) → utility row (three boxes).
 */
function Resilience({ slot }: SceneProps) {
  const W = 140; // width of each drop-down
  const at = (qid: string, x: number, y: number) => (
    <div className="absolute" style={{ left: x, top: y }}>
      {slot(qid, { w: W })}
    </div>
  );
  const BLUE = "#4a6fd8";
  return (
    <div className="relative mt-2 overflow-hidden rounded-md border border-slate-200 bg-white" style={{ height: 432 }}>
      {/* data center */}
      <div className="absolute rounded-xl bg-[#dfe6f8]" style={{ left: 150, width: 406, top: 40, height: 222 }} />
      <span className="absolute origin-top-left -rotate-90 text-[10px] font-black text-[#3355b8]" style={{ left: 156, top: 112 }}>
        Datacenter
      </span>
      {/* servers */}
      <div className="absolute rounded-xl border-2 border-[#c3cff3] bg-[#eef2fd]" style={{ left: 10, right: 10, top: 270, height: 52 }} />
      {/* utility */}
      <div className="absolute rounded-xl bg-[#e6ebfa]" style={{ left: 10, right: 10, top: 350, bottom: 4 }} />
      <svg className="absolute inset-0" width="100%" height="100%" viewBox="0 0 706 432" preserveAspectRatio="none">
        <defs>
          <marker id="rs-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={BLUE} />
          </marker>
        </defs>
        <g fill="none" stroke={BLUE} strokeWidth={2.5}>
          {/* Internet ↔ the top box; the outer paths down to the outer boxes */}
          <path d="M335 18 H40 V198" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          <path d="M371 18 H666 V198" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          <path d="M353 36 V48" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          {/* top box → center, left and right */}
          <path d="M353 76 V98" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          <path d="M283 63 H190 V148" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          <path d="M423 63 H516 V148" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          <path d="M353 126 V148" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          {/* left / right boxes → the outer boxes */}
          <path d="M140 176 V198" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          <path d="M566 176 V198" markerStart="url(#rs-arrow)" markerEnd="url(#rs-arrow)" />
          {/* both NICs → the center box */}
          <path d="M239 244 H330 V178" markerEnd="url(#rs-arrow)" />
          <path d="M467 244 H376 V178" markerEnd="url(#rs-arrow)" />
          {/* utility row → the four server boxes */}
          <path d="M154 360 V334 M94 334 H452" />
          <path d="M94 334 V312" markerEnd="url(#rs-arrow)" />
          <path d="M452 334 V312" markerEnd="url(#rs-arrow)" />
          <path d="M370 360 V343 M254 343 H612" />
          <path d="M254 343 V312" markerEnd="url(#rs-arrow)" />
          <path d="M612 343 V312" markerEnd="url(#rs-arrow)" />
          {/* utility row: utility → box 1 → box 2; the bottom line → box 3 */}
          <path d="M58 374 H82" markerEnd="url(#rs-arrow)" />
          <path d="M224 374 H298" markerEnd="url(#rs-arrow)" />
          <path d="M40 392 V418 H586 V390" markerEnd="url(#rs-arrow)" />
        </g>
      </svg>
      {/* Internet */}
      <div className="absolute" style={{ left: 335, top: 0 }}>
        <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#4a6fd8] bg-[#e4eafb] text-[#4a6fd8]">
          <Cloud className="h-5 w-5" fill="#fff" />
        </span>
      </div>
      <span className="absolute text-[10px] font-black text-[#3355b8]" style={{ left: 378, top: 22 }}>
        Internet
      </span>
      {at("P7e1", 283, 50)}
      {at("P7f2", 283, 100)}
      {at("P7f1", 120, 150)}
      {at("P7l2", 283, 150)}
      {at("P7f3", 446, 150)}
      {at("P7l1", 20, 200)}
      {at("P7l3", 546, 200)}
      {/* web servers */}
      <div className="absolute" style={{ left: 186, top: 217 }}>
        <Nic />
      </div>
      <span className="absolute text-[11px] font-black text-[#3355b8]" style={{ left: 98, top: 236 }}>
        Web Server A
      </span>
      <div className="absolute" style={{ left: 466, top: 217 }}>
        <Nic />
      </div>
      <span className="absolute text-[11px] font-black text-[#3355b8]" style={{ left: 528, top: 236 }}>
        Web Server B
      </span>
      {at("P7p1", 24, 282)}
      {at("P7p2", 184, 282)}
      {at("P7p3", 382, 282)}
      {at("P7p4", 542, 282)}
      {/* utility company */}
      <div className="absolute" style={{ left: 22, top: 356 }}>
        <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#4a6fd8] bg-[#e4eafb] text-[#4a6fd8]">
          <HousePlug className="h-5 w-5" />
        </span>
      </div>
      <span className="absolute text-[10px] font-black text-[#3355b8]" style={{ left: 50, top: 400 }}>
        Utility company
      </span>
      {at("P7u1", 84, 361)}
      {at("P7u2", 300, 361)}
      {at("P7g1", 516, 361)}
    </div>
  );
}

/* ================================================================ 8. possible question */

const TI_ROWS = [
  ["185.10.20.5", "SSH", "High", "High"],
  ["192.168.10.8", "HTTP", "Medium", "High"],
  ["172.16.5.20", "FTP", "Low", "Medium"],
];
const LOG_ROWS = [
  ["185.10.20.5", "SSH", "High", "150"],
  ["192.168.10.8", "HTTP", "High", "120"],
  ["172.16.5.20", "FTP", "Low", "8"],
];

function InfoTable({ title, icon, rows }: { title: string; icon: React.ReactNode; rows: string[][] }) {
  return (
    <div className="overflow-hidden rounded-md border border-[#9db3d6]">
      <div className="flex items-center gap-2 bg-[#15305e] px-2.5 py-1.5 text-[13px] font-bold text-white">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#15305e]">{icon}</span>
        {title}
      </div>
      <table className="w-full border-collapse text-center text-[11.5px]">
        <thead>
          <tr className="bg-[#dce7f6] text-[#0f2346]">
            {["Source IP", "Service", "Confidence", "Frequency"].map((h) => (
              <th key={h} className="border border-[#b7c7e3] px-1 py-1 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="bg-white">
              {r.map((c, i) => (
                <td key={i} className={`border border-[#c9d5ea] px-1 py-1 text-slate-800 ${i === 0 ? "text-left" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Threat({ slot }: SceneProps) {
  const cmd = (qid: string) => slot(qid, { w: 132, variant: "dark", placeholder: "Select command" });
  const P = () => <span className="text-emerald-400">analyst@health-center:~$</span>;
  const Note = ({ children }: { children: React.ReactNode }) => <div className="mt-1 text-slate-500"># {children}</div>;
  return (
    <div className="mt-2 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <InfoTable title="Threat Intelligence" icon={<Globe className="h-4 w-4" />} rows={TI_ROWS} />
        <InfoTable title="Health Center Server – Last 30 Days" icon={<Server className="h-4 w-4" />} rows={LOG_ROWS} />
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-[#9db3d6] bg-[#eef3fb] px-2.5 py-1.5">
        <span className="text-[12px] font-bold text-[#15305e]">1. Which source IP must be blocked?</span>
        {slot("P8ip", { variant: "radio-row" })}
      </div>

      <div className="overflow-hidden rounded-md border-2 border-[#15305e]">
        <div className="flex items-center gap-2 bg-[#15305e] px-2.5 py-1 text-[12px] font-bold text-white">
          2. Health Center Server — terminal <span className="font-normal text-slate-300">(complete each command)</span>
        </div>
        <div className="bg-black px-3 py-2 font-mono text-[11.5px] leading-[1.7] text-slate-100">
          <div>
            <P /> help
          </div>
          <div className="grid grid-cols-[120px_1fr] pl-4 text-slate-300">
            <span>netstat</span>
            <span>show network connections</span>
            <span>grep</span>
            <span>search text for a pattern</span>
            <span>chmod</span>
            <span>change file permissions</span>
            <span>systemctl stop</span>
            <span>stop a running service</span>
            <span>iptables</span>
            <span>add host firewall rules</span>
          </div>
          <Note>see the open connections to the server</Note>
          <div className="flex flex-wrap items-center gap-1.5">
            <P /> {cmd("P8c1")} <span>-tunap</span>
          </div>
          <Note>search the SSH log for the suspicious source IP</Note>
          <div className="flex flex-wrap items-center gap-1.5">
            <P /> {cmd("P8c2")} <span>&quot;&lt;source IP&gt;&quot; /var/log/auth.log</span>
          </div>
          <Note>block the attacker at the host firewall</Note>
          <div className="flex flex-wrap items-center gap-1.5">
            <P /> {cmd("P8c3")} <span>-A INPUT -s</span> {slot("P8bip", { w: 116, variant: "dark", placeholder: "Select IP" })} <span>-j</span>
            {slot("P8act", { w: 82, variant: "dark", placeholder: "Select" })}
          </div>
          <Note>stop the insecure FTP service</Note>
          <div className="flex flex-wrap items-center gap-1.5">
            <P /> {cmd("P8c4")} <span>vsftpd</span>
          </div>
        </div>
      </div>

      <div className="rounded-md border border-[#9db3d6] bg-[#eef3fb] px-2.5 py-1.5">
        <div className="text-[12px] font-bold text-[#15305e]">
          3. Select the TWO insecure ports that should be closed on the server: <span className="font-normal text-slate-500">(select two)</span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          {["21", "22", "23", "25", "443", "500"].map((n) => (
            <span key={n}>{slot(`P8p${n}`, { variant: "check", label: n, className: "font-mono text-[13px] font-bold text-slate-700" })}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
