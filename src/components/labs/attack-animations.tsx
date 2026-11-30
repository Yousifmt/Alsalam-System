"use client";

/* =========================================================
 * Animations for the Lesson 13 attack lab.
 * One scene per attack — the goal is that a student can SEE
 * how the attack works, what indicator it leaves, and why
 * the defence stops it.
 * ========================================================= */

import React from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Bomb,
  Bug,
  Camera,
  Cloud,
  Coins,
  Cpu,
  CreditCard,
  Database,
  DoorClosed,
  DoorOpen,
  FileText,
  Flame,
  Folder,
  Gamepad2,
  Globe,
  HardDrive,
  KeyRound,
  Landmark,
  Laptop,
  Lock,
  LockOpen,
  Monitor,
  Network,
  Package,
  Radio,
  Router,
  Scissors,
  Server,
  ShieldCheck,
  ShieldOff,
  Skull,
  Thermometer,
  User,
  UserX,
  Wifi,
  XCircle,
  Zap,
} from "lucide-react";
import type { LabEvent } from "@/lib/labs/types";
import { Box, Caption, Flow, Row, Scramble, Verdict as BaseVerdict, tones, type VerdictKind } from "@/components/labs/lab-animations";
import { AP_INVENTORY, LAN, MW_PCS, MW_SPECIMENS, MW_TYPES } from "@/lib/labs/attack-sim";

type AtkEv = Extract<LabEvent, { type: "atk" }>;
const I = (e: AtkEv, k: string) => e.info?.[k];
const L = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const S = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const RED = "rgb(239 68 68)";
const GREEN = "rgb(16 185 129)";
const AMBER = "rgb(245 158 11)";

/* ---------- verdict type: picked from what the message says ---------- */

/** decides the verdict's icon + colour from its message (first match wins) */
export function verdictKind(ok: boolean, text: React.ReactNode): VerdictKind {
  const t = typeof text === "string" ? text : "";
  if (/^Wrong|in the inventory — it's ours/.test(t)) return "fail";
  if (/^(Nothing (in memory|found)|No luck|No account|No effect|Everything is listed|Too far|No card|Only |Still offers|No version left|You're not in the middle|0 threats on disk$)|Birthday paradox/.test(t)) return "info";
  if (/^0 threats on disk —/.test(t)) return "warn";
  if (/^(Indicator|Found|Detected)|Not in the inventory|Weak options/.test(t)) return "detect";
  if (ok && /blocked|stopped|refused|ignored|rejected|dropped|can't|no table|Filtered|nothing reusable|stays shut|Lockout|caught|No weak version|Nothing weak|won't work/i.test(t)) return "defend";
  if (ok) return "ok";
  if (/^PUP|COLLISION/.test(t)) return "warn";
  if (/full|shut down/.test(t)) return "outage";
  if (/^(Virus|Worm|Trojan|Fileless|Keylogger|Cryptojacking|Logic bomb|The rootkit|Word should never|Persistence|Second persistence|A download cradle)/.test(t)) return "malware";
  return "breach";
}

const Verdict = ({ ok, text, delay }: { ok: boolean; text: React.ReactNode; delay?: number }) => (
  <BaseVerdict ok={ok} text={text} delay={delay} kind={verdictKind(ok, text)} />
);

/* ---------- small shared pieces ---------- */

/** a moving dot along a straight line (SVG) */
function Packet({ x1, y1, x2, y2, delay = 0, color = RED, r = 4, repeat = 0, dur = 0.7 }: { x1: number; y1: number; x2: number; y2: number; delay?: number; color?: string; r?: number; repeat?: number; dur?: number }) {
  return (
    <motion.circle
      r={r}
      fill={color}
      initial={{ cx: x1, cy: y1, opacity: 0 }}
      animate={{ cx: [x1, x2], cy: [y1, y2], opacity: [0, 1, 1, 0] }}
      transition={{ delay, duration: dur, ease: "linear", repeat, repeatDelay: 0.2 }}
    />
  );
}

function ToggleScene({ e }: { e: AtkEv }) {
  const on = !!I(e, "on");
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div initial={{ scale: 0.4, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }}>
        {on ? <ShieldCheck className="h-14 w-14 text-emerald-600" /> : <ShieldOff className="h-14 w-14 text-slate-400" />}
      </motion.div>
      <div className="mt-2 text-sm font-semibold">{S(I(e, "label"))}</div>
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className={`mt-1 rounded-full px-3 py-0.5 text-xs font-bold ${on ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>
        {on ? "ON" : "OFF"}
      </motion.div>
      <Caption delay={0.5}>{on ? "Now repeat the attack and watch what changes." : "Defence removed."}</Caption>
    </div>
  );
}

/* ======================================================================
 * 1 · MALWARE TYPES
 * ====================================================================== */

function VirusScene() {
  const docs = ["invoice_8831.docm", "report.docx", "budget.xlsx", "notes.docx", "memo.docx"];
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="flex w-full items-center justify-center gap-4">
        <div className="rounded-xl border-2 border-red-500/60 p-2">
          <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold">
            <Monitor className="h-3.5 w-3.5" /> PC-01 (user opened the file)
          </div>
          <div className="flex gap-1.5">
            {docs.map((d, i) => (
              <motion.div
                key={d}
                initial={{ backgroundColor: i === 0 ? "rgba(239,68,68,0.25)" : "rgba(0,0,0,0)" }}
                animate={{ backgroundColor: "rgba(239,68,68,0.25)", scale: i === 0 ? 1 : [1, 1.15, 1] }}
                transition={{ delay: i === 0 ? 0 : 0.4 + i * 0.35, duration: 0.4 }}
                className="flex w-14 flex-col items-center rounded border border-red-500/40 p-1 text-center"
              >
                <FileText className="h-5 w-5 text-red-500" />
                <span className="w-full truncate text-[8px]">{d}</span>
                {i > 0 && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 + i * 0.35 }} className="text-[8px] font-bold text-red-600">
                    + macro
                  </motion.span>
                )}
              </motion.div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 opacity-60">
          {["PC-02", "PC-03"].map((p) => (
            <div key={p} className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10px]">
              <Monitor className="h-3.5 w-3.5" /> {p} · clean
            </div>
          ))}
        </div>
      </div>
      <Verdict ok={false} delay={2.2} text="Virus: needs a host file + a user — it stays on PC-01 until someone shares a file" />
    </div>
  );
}

function WormScene({ e }: { e: AtkEv }) {
  const waves = L(I(e, "waves")).map((w) => w.split(","));
  const waveOf = (id: string) => waves.findIndex((w) => w.includes(id));
  const pos: Record<string, [number, number]> = { pc1: [60, 40], pc2: [200, 25], pc3: [340, 40], pc4: [60, 140], pc5: [200, 155], pc6: [340, 140] };
  const sw: [number, number] = [200, 90];
  const T = (wave: number) => 0.3 + wave * 0.9;
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
      <svg viewBox="0 0 400 190" className="w-full" style={{ maxHeight: 200 }}>
        {MW_PCS.map((p) => (
          <line key={p.id} x1={sw[0]} y1={sw[1]} x2={pos[p.id][0]} y2={pos[p.id][1]} stroke="currentColor" className="text-muted-foreground/40" strokeWidth={1.5} />
        ))}
        <circle cx={sw[0]} cy={sw[1]} r={13} className="fill-background" stroke="currentColor" />
        <Network x={sw[0] - 8} y={sw[1] - 8} size={16} />
        {/* packets: from infected PCs to the next wave */}
        {MW_PCS.map((p) => {
          const w = waveOf(p.id);
          if (w <= 0 && !p.patched) return null;
          const fromWave = p.patched ? 0 : w - 1;
          const src = waves[Math.max(0, fromWave)]?.[0] ?? "pc1";
          return (
            <g key={p.id}>
              <Packet x1={pos[src][0]} y1={pos[src][1]} x2={sw[0]} y2={sw[1]} delay={T(Math.max(0, fromWave)) + 0.1} dur={0.35} />
              <Packet x1={sw[0]} y1={sw[1]} x2={pos[p.id][0]} y2={pos[p.id][1]} delay={T(Math.max(0, fromWave)) + 0.45} dur={0.4} />
            </g>
          );
        })}
        {MW_PCS.map((p) => {
          const w = waveOf(p.id);
          const infected = w >= 0;
          const [x, y] = pos[p.id];
          return (
            <g key={p.id}>
              <motion.rect
                x={x - 34} y={y - 15} width={68} height={30} rx={6}
                className="fill-background"
                initial={{ stroke: "rgb(148 163 184)" }}
                animate={{ stroke: infected ? RED : p.patched ? GREEN : "rgb(148 163 184)", strokeWidth: infected || p.patched ? 2.2 : 1.2 }}
                transition={{ delay: infected ? T(w) : T(1) }}
              />
              <Monitor x={x - 28} y={y - 8} size={15} />
              <text x={x - 9} y={y - 1} fontSize={10} fontWeight={600} className="fill-foreground">{p.label}</text>
              <motion.text x={x - 9} y={y + 10} fontSize={8} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: infected ? T(w) : T(1) }} fill={infected ? RED : p.patched ? GREEN : "currentColor"}>
                {infected ? "INFECTED" : p.patched ? "patched ✓" : ""}
              </motion.text>
            </g>
          );
        })}
      </svg>
      <div className="w-full max-w-sm">
        <div className="mb-0.5 flex justify-between text-[10px] text-muted-foreground"><span>network load</span><span>{S(I(e, "load"))}%</span></div>
        <div className="h-2 rounded bg-muted">
          <motion.div className="h-2 rounded bg-red-500" initial={{ width: "8%" }} animate={{ width: `${Number(I(e, "load"))}%` }} transition={{ delay: 0.5, duration: 2 }} />
        </div>
      </div>
      <Verdict ok={false} delay={2.8} text="Worm: spreads by itself through a vulnerable service — patched PCs survive" />
    </div>
  );
}

function TrojanScene() {
  return (
    <div className="flex w-full flex-col items-center">
      <div className="flex items-end gap-6">
        <motion.div initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-col items-center">
          <Package className="h-12 w-12 text-amber-600" />
          <span className="text-[10px] font-mono">FreeGame_Setup.exe</span>
        </motion.div>
        <div className="flex flex-col gap-2">
          <motion.div initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.5 }} className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${tones.ok}`}>
            <Gamepad2 className="h-4 w-4" /> What you see: “Game installed ✓”
          </motion.div>
          <motion.div initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1.3 }} className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${tones.bad}`}>
            <Skull className="h-4 w-4" /> Hidden: service “GameHelper” · listening on TCP 4444
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.9 }} className="flex flex-col items-center">
          <Skull className="h-9 w-9 text-red-600" />
          <span className="text-[10px]">attacker connects in</span>
        </motion.div>
      </div>
      <Verdict ok={false} delay={2.3} text="Trojan: a wanted program with a hidden payload (here a backdoor)" />
    </div>
  );
}

function PupScene() {
  const bars = ["SearchPlus toolbar", "ShopDeals bar", "Weather+ bar"];
  return (
    <div className="flex w-full flex-col items-center">
      <div className="flex items-center justify-center">
        <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="w-48 rounded-lg border bg-background p-2 text-[10px] shadow-sm">
          <div className="mb-1 font-semibold">PDF Converter — Setup</div>
          <div>☑ Install PDF Converter</div>
          <motion.div initial={{ backgroundColor: "rgba(245,158,11,0)" }} animate={{ backgroundColor: "rgba(245,158,11,0.35)" }} transition={{ delay: 0.5 }} className="rounded px-0.5">
            ☑ Install SearchPlus (recommended)
          </motion.div>
          <div className="text-[9px] text-amber-700 dark:text-amber-400">↑ ticked for you already</div>
          <div className="mt-1 text-right">
            <span className="rounded bg-primary px-2 py-0.5 text-primary-foreground">Next ›</span>
          </div>
        </motion.div>
        <Flow delay={0.9} color="bg-amber-500" label="installs" />
        <div className="w-52 overflow-hidden rounded-lg border bg-background text-[10px] shadow-sm">
          <div className="flex items-center gap-1 border-b bg-muted/60 px-1.5 py-0.5 font-mono">
            <Globe className="h-3 w-3" /> home: searchplus.example
          </div>
          {bars.map((b, i) => (
            <motion.div key={b} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.2 + i * 0.3 }} className="border-b bg-amber-500/15 px-1.5 leading-4">
              {b}
            </motion.div>
          ))}
          <div className="space-y-1 p-1.5">
            <div className="text-muted-foreground">your page</div>
            <div className="h-1.5 w-3/4 rounded bg-muted" />
            <div className="h-1.5 w-1/2 rounded bg-muted" />
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 2.3, type: "spring" }}
              className="rounded border border-red-500 bg-red-500/15 px-1.5 py-0.5 text-center font-bold text-red-600"
            >
              🎉 YOU WON! — pop-up ad
            </motion.div>
          </div>
        </div>
      </div>
      <Verdict ok={false} delay={2.7} text="PUP: you “agreed” in a pre-ticked box — unwanted, but not strictly malicious" />
    </div>
  );
}

function FilelessScene() {
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="flex items-center gap-4">
        <Box icon={<Globe className="h-3.5 w-3.5" />} title="attacker's server" tone="bad">stage2.ps1</Box>
        <Flow delay={0.3} color="bg-red-500" label="download" />
        <div className="flex flex-col gap-2">
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }} className="w-56 rounded-md border p-1.5 text-[10px]">
            <div className="mb-1 flex items-center gap-1 font-semibold"><Cpu className="h-3.5 w-3.5" /> Memory (RAM)</div>
            <div className="flex h-4 gap-0.5">
              <div className="w-1/4 rounded bg-sky-500/40" />
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.6, 1] }} transition={{ delay: 1, duration: 1.2 }} className="w-1/3 rounded bg-red-500 text-center text-[8px] font-bold leading-4 text-white">shellcode</motion.div>
              <div className="flex-1 rounded bg-sky-500/20" />
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }} className={`w-56 rounded-md border p-1.5 text-[10px] ${tones.ok}`}>
            <div className="flex items-center gap-1 font-semibold"><HardDrive className="h-3.5 w-3.5" /> Disk</div>
            no new files — nothing for antivirus to scan
          </motion.div>
        </div>
      </div>
      <Verdict ok={false} delay={1.8} text="Fileless: built-in PowerShell runs the code in memory (“living off the land”)" />
    </div>
  );
}

function MwScanScene({ e }: { e: AtkEv }) {
  const memory = I(e, "id") === "memory";
  const found = !!I(e, "found");
  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-16 w-64 items-center justify-center overflow-hidden rounded-lg border bg-background">
        {memory ? <Cpu className="h-8 w-8 text-muted-foreground" /> : <HardDrive className="h-8 w-8 text-muted-foreground" />}
        <span className="ml-2 text-xs font-semibold">{memory ? "Memory (EDR)" : "Disk (antivirus)"}</span>
        <motion.div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-sky-400/40 to-transparent" initial={{ left: "-15%" }} animate={{ left: "110%" }} transition={{ duration: 1.1, ease: "easeInOut" }} />
        {found && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.1, type: "spring" }} className="absolute right-3 top-2">
            <Bug className="h-6 w-6 text-red-600" />
          </motion.div>
        )}
      </div>
      <Verdict ok={found || !memory} delay={1.3} text={found ? "Found in memory — where fileless malware lives" : memory ? "Nothing in memory" : I(e, "fileless") ? "0 threats on disk — the malware never wrote a file" : "0 threats on disk"} />
    </div>
  );
}

function MwLabelScene({ e }: { e: AtkEv }) {
  const spec = MW_SPECIMENS.find((x) => x.id === I(e, "id"));
  const label = MW_TYPES.find((t) => t.id === I(e, "label"))?.label ?? "";
  return (
    <div className="flex flex-col items-center">
      <div className="relative rounded-lg border bg-background px-6 py-4 text-center">
        <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
        <div className="font-mono text-xs">{spec?.file}</div>
        <motion.div
          initial={{ scale: 2.5, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: -10, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 15 }}
          className={`absolute -right-6 -top-3 rounded border-4 px-2 py-0.5 text-sm font-black uppercase ${e.ok ? "border-emerald-600 text-emerald-600" : "border-red-600 text-red-600"}`}
        >
          {label}
        </motion.div>
      </div>
      <Caption delay={0.5}>{S(I(e, "correct"))}/5 samples labelled correctly</Caption>
    </div>
  );
}

/* ======================================================================
 * 2 · PAYLOADS
 * ====================================================================== */

function KeyloggerScene({ e }: { e: AtkEv }) {
  const keys = L(I(e, "keys"));
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="flex items-center gap-4">
        <div className="flex max-w-xs flex-wrap gap-1">
          {keys.map((k, i) => (
            <motion.span
              key={i}
              initial={{ backgroundColor: "rgba(0,0,0,0)" }}
              animate={{ backgroundColor: ["rgba(0,0,0,0)", "rgba(245,158,11,0.6)", "rgba(0,0,0,0)"] }}
              transition={{ delay: i * 0.12, duration: 0.3 }}
              className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
            >
              {k}
            </motion.span>
          ))}
        </div>
        <Flow delay={0.4} color="bg-red-500" label="every key" />
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className={`w-48 rounded-md border p-2 font-mono text-[10px] ${tones.dark}`}>
          <div className="mb-1 text-slate-400">logs.keystroke.example</div>
          <Scramble text="sara ⇥ Summer2025! ⏎" delay={keys.length * 120} />
        </motion.div>
      </div>
      <Verdict ok={false} delay={2.4} text="Keylogger: the password is stolen as it's typed" />
      <Caption delay={2.6}>Indicator: account compromise — logins Sara never made.</Caption>
    </div>
  );
}

function RatScene({ e }: { e: AtkEv }) {
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <svg viewBox="0 0 420 110" className="w-full" style={{ maxHeight: 130 }}>
        <rect x={20} y={35} width={90} height={40} rx={8} className="fill-background" stroke={RED} strokeWidth={2} />
        <Laptop x={30} y={46} size={18} />
        <text x={52} y={58} fontSize={10} fontWeight={600} className="fill-foreground">Sara&apos;s PC</text>
        <rect x={310} y={35} width={95} height={40} rx={8} className="fill-background" stroke={RED} strokeWidth={2} />
        <Server x={318} y={46} size={18} />
        <text x={340} y={53} fontSize={10} fontWeight={600} className="fill-foreground">C2 server</text>
        <text x={340} y={65} fontSize={8} className="fill-muted-foreground">198.51.100.23</text>
        <line x1={110} y1={55} x2={310} y2={55} stroke="currentColor" className="text-muted-foreground/40" strokeDasharray="4 4" />
        {[0, 1, 2].map((k) => (
          <g key={k}>
            <Packet x1={110} y1={50} x2={310} y2={50} delay={0.2 + k * 0.9} color={AMBER} dur={0.6} />
            <motion.text x={150 + k * 45} y={30} fontSize={8} className="fill-amber-600" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + k * 0.9 }}>
              02:0{k}:00
            </motion.text>
          </g>
        ))}
        <Packet x1={310} y1={62} x2={110} y2={62} delay={2.9} color={RED} dur={0.6} />
        <motion.text x={160} y={88} fontSize={9} className="fill-red-600" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.1 }}>
          commands: screenshot · webcam · download passwords.xlsx
        </motion.text>
      </svg>
      <div className="flex items-center gap-2 text-xs">
        <Camera className="h-4 w-4 text-red-500" />
        <span>Botnet size:</span>
        <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.3 }} className="font-mono font-bold text-red-600">
          {Number(I(e, "bots")).toLocaleString()} bots
        </motion.span>
      </div>
      <Verdict ok={false} delay={3.5} text="Indicator: regular beaconing to a command-and-control (C2) server" />
    </div>
  );
}

function RootkitScene({ e }: { e: AtkEv }) {
  if (e.kind === "pay-tasklist") {
    const hidden = !!I(e, "hidden");
    return (
      <div className="flex flex-col items-center">
        <div className="w-60 rounded-lg border bg-background p-2 text-[11px] shadow-sm">
          <div className="mb-1 font-semibold">Task Manager</div>
          {["explorer.exe", "chrome.exe", "svchost.exe", "Teams.exe", "svc_host"].map((p, i) => (
            <motion.div
              key={p}
              initial={{ opacity: 1 }}
              animate={p === "svc_host" && hidden ? { opacity: 0, height: 0 } : { opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.6 }}
              className={`overflow-hidden border-t px-1 py-0.5 font-mono ${p === "svc_host" ? "text-red-600" : ""}`}
            >
              {i + 1}. {p}
            </motion.div>
          ))}
        </div>
        <Verdict ok={false} delay={1.3} text={hidden ? "The rootkit made the tool lie — svc_host vanished from the list" : "Everything is listed"} />
      </div>
    );
  }
  if (e.kind === "pay-offline") {
    const found = !!I(e, "found");
    return (
      <div className="flex w-full flex-col items-center">
        <Row>
          <Box icon={<HardDrive className="h-3.5 w-3.5" />} title="clean USB" tone="ok">boot here</Box>
          <Flow delay={0.2} color="bg-emerald-500" label="scan from outside" />
          <Box icon={<HardDrive className="h-3.5 w-3.5" />} title="Sara's disk" tone={found ? "bad" : "ok"} delay={0.5} from="right">
            {found ? <span className="font-semibold">svc_host.sys · fake tasklist.exe</span> : "clean"}
          </Box>
        </Row>
        <Verdict ok={found} delay={1.1} text={found ? "Found: the rootkit can't hide when it isn't running" : "Nothing found"} />
      </div>
    );
  }
  // installed: layered picture
  const layers = [
    { name: "Applications", tone: "plain" },
    { name: "System tools (tasklist.exe)", tone: "bad", note: "replaced → lies" },
    { name: "Kernel / SYSTEM", tone: "bad", note: "rootkit lives here" },
  ];
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-1">
      {layers.map((l, i) => (
        <motion.div
          key={l.name}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 + i * 0.3 }}
          className={`flex w-full items-center justify-between rounded-md border px-3 py-1.5 text-xs ${l.tone === "bad" ? tones.bad : ""}`}
        >
          <span className="font-semibold">{l.name}</span>
          {l.note && <span className="text-[10px] text-red-600">{l.note}</span>}
        </motion.div>
      ))}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} className="mt-1 text-[11px] text-red-600">
        Security log: cleared ✗
      </motion.div>
      <Verdict ok={false} delay={1.5} text="Indicator: missing or out-of-cycle logs" />
    </div>
  );
}

function MinerScene({ e }: { e: AtkEv }) {
  const cpu = S(I(e, "cpu")).split(",").map(Number);
  const pts = cpu.map((v, i) => `${(i / (cpu.length - 1)) * 300},${100 - v}`).join(" ");
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
    <div className="flex w-full items-center justify-center gap-5">
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 300 100" className="h-28 w-72">
          <rect x={0} y={0} width={300} height={100} className="fill-muted/40" />
          {[25, 50, 75].map((y) => <line key={y} x1={0} x2={300} y1={y} y2={y} stroke="currentColor" className="text-muted-foreground/20" />)}
          <motion.polyline points={pts} fill="none" stroke={RED} strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6 }} />
        </svg>
        <span className="text-[10px] text-muted-foreground">CPU usage over the day</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <motion.div animate={{ rotate: 360 * 6 }} transition={{ duration: 2, ease: "linear" }}>
          <Zap className="h-9 w-9 text-amber-500" />
        </motion.div>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.2, type: "spring" }} className="text-2xl font-black text-red-600">98%</motion.div>
        <div className="flex">
          {[0, 1, 2].map((i) => (
            <motion.span key={i} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.5 + i * 0.25 }}>
              <Coins className="h-5 w-5 text-amber-500" />
            </motion.span>
          ))}
        </div>
        <span className="text-[10px]">→ attacker&apos;s wallet</span>
      </div>
    </div>
      <Verdict ok={false} delay={1.9} text="Cryptojacking — indicator: resource consumption that never drops" />
    </div>
  );
}

function BombScene({ e }: { e: AtkEv }) {
  const phase = S(I(e, "phase"));
  if (phase === "planted") {
    return (
      <div className="flex flex-col items-center">
        <Row>
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Bomb className="h-12 w-12 text-slate-500" />
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 }} className={`ml-4 rounded-md border px-3 py-1.5 font-mono text-[11px] ${tones.key}`}>
            IF account “kevin” is missing<br />THEN delete payroll database
          </motion.div>
        </Row>
        <Caption delay={0.8}>Waiting quietly for its trigger…</Caption>
      </div>
    );
  }
  if (phase === "nothing") {
    return (
      <div className="flex flex-col items-center">
        <UserX className="h-10 w-10 text-muted-foreground" />
        <Caption delay={0.2}>Kevin&apos;s account disabled — no bomb was planted, nothing happens.</Caption>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center">
      <Row>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-1 rounded-md border px-2 py-1 text-xs">
          <UserX className="h-4 w-4 text-red-500" /> kevin: disabled
        </motion.div>
        <Flow delay={0.3} color="bg-red-500" label="trigger" />
        <motion.div animate={{ scale: [1, 1.3, 0.2], opacity: [1, 1, 0] }} transition={{ delay: 0.9, duration: 0.6 }}>
          <Bomb className="h-10 w-10 text-red-600" />
        </motion.div>
        <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.6, 1.2], opacity: [0, 1, 1] }} transition={{ delay: 1.4, duration: 0.5 }}>
          <Flame className="h-12 w-12 text-orange-500" />
        </motion.div>
        <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0.25, rotate: 12, y: 8 }} transition={{ delay: 1.7 }} className="ml-2 flex flex-col items-center">
          <Database className="h-9 w-9 text-red-600" />
          <span className="text-[10px]">payroll DB</span>
        </motion.div>
      </Row>
      <Verdict ok={false} delay={2} text="Logic bomb: it went off when its condition came true" />
    </div>
  );
}

/* ======================================================================
 * 3 · THREAT HUNT (terminal)
 * ====================================================================== */

function HuntScene({ e }: { e: AtkEv }) {
  switch (e.kind) {
    case "hunt-tasklist": {
      const tree = [
        { n: "explorer.exe", d: 0 },
        { n: "WINWORD.EXE", d: 1 },
        { n: "powershell.exe (PID 5532)", d: 2, bad: true },
        { n: "chrome.exe", d: 1 },
        { n: "Teams.exe", d: 1 },
      ];
      return (
        <div className="flex flex-col items-center">
          <div className="space-y-0.5">
            {tree.map((t, i) => (
              <motion.div key={t.n} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.2 }} style={{ marginLeft: t.d * 28 }} className={`flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] ${t.bad ? "bg-red-500/20 font-bold text-red-700 dark:text-red-300" : ""}`}>
                {t.d > 0 && <span className="text-muted-foreground">└─</span>}
                {t.n}
              </motion.div>
            ))}
          </div>
          <Verdict ok={false} delay={1.2} text="Word should never start PowerShell — a macro did" />
        </div>
      );
    }
    case "hunt-netstat":
      return (
        <div className="flex w-full flex-col items-center">
          <Row>
            <Box icon={<Laptop className="h-3.5 w-3.5" />} title="powershell.exe 5532" tone="bad">pc-hr-21</Box>
            <Flow delay={0.2} color="bg-red-500" label="ESTABLISHED" />
            <Box icon={<Server className="h-3.5 w-3.5" />} title="198.51.100.23:8443" tone="bad" delay={0.5} from="right">unknown server</Box>
          </Row>
          <Caption delay={0.8}>Indicator: an office tool talking to an unknown address on an unusual port.</Caption>
        </div>
      );
    case "hunt-reg":
      return (
        <div className="flex flex-col items-center">
          <div className="space-y-0.5 font-mono text-[11px]">
            {["HKCU", "└ Software\\Microsoft\\Windows\\CurrentVersion", "   └ Run"].map((p, i) => (
              <motion.div key={p} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.2 }}>{p}</motion.div>
            ))}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="ml-8">OneDrive → OneDrive.exe ✓</motion.div>
            <motion.div initial={{ opacity: 0, backgroundColor: "rgba(239,68,68,0)" }} animate={{ opacity: 1, backgroundColor: "rgba(239,68,68,0.25)" }} transition={{ delay: 1.1 }} className="ml-8 rounded px-1 font-bold text-red-600">
              OneDriveSync → powershell -w hidden -enc …
            </motion.div>
          </div>
          <Verdict ok={false} delay={1.5} text="Persistence: a look-alike name runs hidden PowerShell at every logon" />
        </div>
      );
    case "hunt-decode":
      return (
        <div className="flex w-full max-w-2xl flex-col items-center">
          <div className={`w-full rounded-md border p-2 font-mono text-[11px] ${tones.dark}`}>
            <Scramble text={S(I(e, "script"))} duration={1300} />
          </div>
          <Row>
            <Box icon={<Globe className="h-3.5 w-3.5" />} title="198.51.100.23" tone="bad" delay={1.4}>stage2.ps1</Box>
            <Flow delay={1.6} color="bg-red-500" label="downloaded into memory" />
            <Box icon={<Cpu className="h-3.5 w-3.5" />} title="RAM" tone="bad" delay={1.8} from="right">runs — no file</Box>
          </Row>
          <Verdict ok={false} delay={2.1} text="A download cradle: fileless, living off the land" />
        </div>
      );
    case "hunt-schtasks":
      return (
        <div className="flex flex-col items-center">
          <div className="relative h-24 w-24 rounded-full border-4 border-muted-foreground/30">
            <motion.div
              className="absolute left-1/2 top-[6px] h-[38px] w-1 -translate-x-1/2 rounded bg-red-500"
              style={{ transformOrigin: "50% 100%" }}
              animate={{ rotate: 360 }}
              transition={{ duration: 1.5, repeat: 2, ease: "linear" }}
            />
            <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500" />
          </div>
          <div className="font-mono text-[11px]">\Microsoft\Windows\WinUpdateCheck · every 10 min · SYSTEM</div>
          <Verdict ok={false} delay={0.6} text="Second persistence: a scheduled task disguised as Windows Update" />
        </div>
      );
    case "hunt-events": {
      if (I(e, "id") !== "4688") return <Caption delay={0}>Try event 4688 (process creation).</Caption>;
      return (
        <div className="flex w-full flex-col items-center">
          <Row>
            <Box icon={<Cpu className="h-3.5 w-3.5" />} title="procdump.exe" tone="bad">02:14</Box>
            <Flow delay={0.3} color="bg-red-500" label="reads memory of" />
            <Box icon={<KeyRound className="h-3.5 w-3.5" />} title="lsass.exe" tone="key" delay={0.5}>passwords & hashes</Box>
          </Row>
          <div className="h-2" />
          <Row>
            <Box icon={<Laptop className="h-3.5 w-3.5" />} title="pc-hr-21" tone="bad" delay={1}>psexec.exe · 02:15</Box>
            <Flow delay={1.2} color="bg-red-500" label="lateral movement" />
            <Box icon={<Server className="h-3.5 w-3.5" />} title="files01" tone="bad" delay={1.4} from="right">as northwind\admin</Box>
          </Row>
          <Verdict ok={false} delay={1.8} text="Credential dumping, then lateral movement with the stolen admin account" />
        </div>
      );
    }
    case "hunt-mitre": {
      const tactics = ["Initial Access", "Execution", "Persistence", "Credential Access", "Lateral Movement", "Command and Control"];
      const hit = S(I(e, "tactic"));
      return (
        <div className="flex w-full max-w-2xl flex-col items-center">
          <div className="grid w-full grid-cols-6 gap-1">
            {tactics.map((t, i) => (
              <motion.div
                key={t}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0, scale: t === hit ? [1, 1.1, 1] : 1 }}
                transition={{ delay: i * 0.1, scale: { delay: 0.8, duration: 0.5 } }}
                className={`rounded-md border px-1 py-2 text-center text-[9px] font-semibold ${t === hit ? "border-red-500 bg-red-500/20 text-red-700 dark:text-red-300" : "text-muted-foreground"}`}
              >
                {t}
                {t === hit && <div className="mt-1 font-mono text-[9px]">{S(I(e, "id"))}</div>}
              </motion.div>
            ))}
          </div>
          {I(e, "name") ? <Caption delay={1}>{S(I(e, "name"))}</Caption> : null}
        </div>
      );
    }
  }
  return null;
}

/* ======================================================================
 * 4 · PHYSICAL
 * ====================================================================== */

function PhysicalScene({ e }: { e: AtkEv }) {
  if (e.kind === "phys-skim" && I(e, "id") === "far") {
    const cm = Number(I(e, "cm")) || 0;
    return (
      <div className="flex w-full flex-col items-center">
        <div className="relative h-14 w-80 rounded-lg border bg-background">
          <div className="absolute inset-y-1 left-1 rounded-md border border-dashed border-amber-500/60 bg-amber-500/10" style={{ width: `${(100 / 400) * 100}%` }} />
          <span className="absolute left-2 top-1 text-[9px] text-amber-700 dark:text-amber-400">reader range ≈ 1 m</span>
          <Radio className="absolute bottom-1.5 left-2 h-5 w-5 text-muted-foreground" />
          <motion.div className="absolute bottom-1 flex flex-col items-center" style={{ left: `calc(${(Math.min(cm, 400) / 400) * 100}% - 20px)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <User className="h-6 w-6" />
          </motion.div>
        </div>
        <div className="mt-1 text-xs">
          Sara is <b>{cm} cm</b> away
        </div>
        <Verdict ok delay={0.5} text={`Too far: ${cm} cm — the hidden reader only reaches about 1 m. Move closer.`} />
      </div>
    );
  }
  if (e.kind === "phys-skim" || e.kind === "phys-clone") {
    const smart = !!I(e, "smart") || I(e, "id") === "smart";
    const clone = e.kind === "phys-clone";
    return (
      <div className="flex w-full flex-col items-center">
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-center">
            <User className="h-10 w-10" />
            <span className="flex items-center gap-1 text-[10px]"><CreditCard className="h-3 w-3" /> Sara&apos;s badge</span>
          </div>
          <div className="relative h-14 w-28">
            {!clone &&
              [0, 1, 2].map((k) => (
                <motion.div
                  key={k}
                  className="absolute left-0 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full border-2 border-amber-500"
                  initial={{ scale: 0.3, opacity: 0.9, x: 0 }}
                  animate={{ scale: 1.6, opacity: 0, x: 60 }}
                  transition={{ delay: k * 0.35, duration: 1.1, repeat: 1 }}
                />
              ))}
            {clone && (
              <motion.div initial={{ x: 0 }} animate={{ x: 70 }} transition={{ duration: 0.8 }}>
                <CreditCard className="h-8 w-8 text-red-500" />
              </motion.div>
            )}
          </div>
          <div className={`rounded-md border px-3 py-2 font-mono text-[11px] ${smart ? tones.ok : tones.dark}`}>
            <Radio className="mb-1 h-4 w-4" />
            {smart ? "challenge → one-time answer ✗ useless" : clone ? <>blank card ← <Scramble text="04:A1:B3:C2" delay={200} /></> : <Scramble text="ID 04:A1:B3:C2" delay={600} />}
          </div>
        </div>
        <Verdict ok={smart} delay={1.5} text={smart ? (clone ? "Copied only a used one-time answer — it won't work again" : "Smart badge: nothing reusable to copy") : clone ? "A perfect copy of a static badge" : `Skimmed from ${S(I(e, "cm"))} cm — a static token`} />
      </div>
    );
  }
  if (e.kind === "phys-door" && I(e, "card") === false) {
    return (
      <div className="flex w-full flex-col items-center">
        <DoorClosed className="h-12 w-12 text-muted-foreground" />
        <Verdict ok delay={0.3} text="No card yet — read Sara's badge (closer than 1 m) and write it to a blank card first" />
      </div>
    );
  }
  if (e.kind === "phys-door") {
    const open = I(e, "id") === "granted";
    return (
      <div className="flex w-full flex-col items-center">
        <Row>
          <Box icon={<CreditCard className="h-3.5 w-3.5" />} title="cloned card" tone="bad">04:A1:B3:C2</Box>
          <Flow delay={0.2} color={open ? "bg-red-500" : "bg-emerald-500"} label={I(e, "smart") ? "challenge 7A3F…" : "badge ID"} />
          <motion.div initial={{ scale: 0.8 }} animate={{ scale: [0.8, 1.15, 1] }} transition={{ delay: 0.6 }}>
            {open ? <DoorOpen className="h-12 w-12 text-red-600" /> : <DoorClosed className="h-12 w-12 text-emerald-600" />}
          </motion.div>
        </Row>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className={`mt-2 rounded-md border px-3 py-1 text-[11px] ${tones.key}`}>
            22:14 · Sara at the server-room door ⟷ 22:14 · Sara on the VPN from home → impossible
          </motion.div>
        )}
        <Verdict ok={!open} delay={1.3} text={open ? "Access granted to a copy" : "The copy can't answer the challenge — door stays shut"} />
      </div>
    );
  }
  if (e.kind === "phys-hvac") {
    const caught = I(e, "id") === "caught";
    const temps = caught ? [22, 24, 26, 27, 26, 24, 22] : [22, 25, 28, 31, 34, 37, 38];
    const pts = temps.map((t, i) => `${i * 50},${100 - (t - 18) * 4}`).join(" ");
    return (
      <div className="flex w-full max-w-xl items-center justify-center gap-6">
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 300 100" className="h-28 w-72">
            <rect x={0} y={0} width={300} height={100} className="fill-muted/40" />
            <line x1={0} x2={300} y1={100 - (27 - 18) * 4} y2={100 - (27 - 18) * 4} stroke={AMBER} strokeDasharray="4 3" />
            <motion.polyline points={pts} fill="none" stroke={caught ? AMBER : RED} strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6 }} />
          </svg>
          <span className="text-[10px] text-muted-foreground">server-room temperature (alert line 27 °C)</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <Thermometer className={`h-10 w-10 ${caught ? "text-amber-500" : "text-red-600"}`} />
          {caught ? (
            <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1], rotate: [0, -15, 15, 0] }} transition={{ delay: 1, duration: 0.6 }}>
              <Bell className="h-7 w-7 text-amber-500" />
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0.3 }} transition={{ delay: 1.5 }} className="flex gap-1">
              <Server className="h-6 w-6 text-red-600" />
              <Server className="h-6 w-6 text-red-600" />
            </motion.div>
          )}
          <span className="text-[11px] font-semibold">{caught ? "alert → backup cooling" : "38 °C → servers shut down"}</span>
        </div>
      </div>
    );
  }
  return null;
}

/* ======================================================================
 * 5 · DDoS
 * ====================================================================== */

function DdosScene({ e }: { e: AtkEv }) {
  if (e.kind === "ddos-syn") {
    const cookies = !!I(e, "synCookies");
    const pct = Number(I(e, "fill")) || 0;
    const fill = cookies ? 0 : Math.round((24 * pct) / 100);
    return (
      <div className="flex w-full max-w-2xl flex-col items-center">
        <svg viewBox="0 0 440 150" className="w-full" style={{ maxHeight: 160 }}>
          {/* botnet */}
          {Array.from({ length: 24 }, (_, i) => {
            const x = 18 + (i % 4) * 22;
            const y = 18 + Math.floor(i / 4) * 20;
            return (
              <g key={i}>
                <circle cx={x} cy={y} r={5} fill={RED} opacity={0.8} />
                {i % 3 === 0 && <Packet x1={x} y1={y} x2={300} y2={75} delay={0.1 + (i % 6) * 0.15} dur={0.8} repeat={2} r={2.5} />}
              </g>
            );
          })}
          <text x={18} y={146} fontSize={9} className="fill-red-600">botnet ({Number(I(e, "bots")).toLocaleString()} bots)</text>
          {/* server + half-open table */}
          <rect x={300} y={40} width={60} height={70} rx={6} className="fill-background" stroke="currentColor" />
          <Server x={318} y={48} size={22} />
          <text x={304} y={84} fontSize={8} className="fill-muted-foreground">half-open</text>
          {Array.from({ length: 24 }, (_, i) => (
            <motion.rect key={i} x={304 + (i % 8) * 6.5} y={88 + Math.floor(i / 8) * 6} width={5} height={4} initial={{ fill: "rgb(203 213 225)" }} animate={{ fill: i < fill ? RED : "rgb(203 213 225)" }} transition={{ delay: 0.4 + i * 0.05 }} />
          ))}
          {/* real users */}
          {[0, 1, 2].map((k) => (
            <g key={k}>
              <User x={395} y={30 + k * 35} size={16} />
              <motion.text x={413} y={42 + k * 35} fontSize={9} fill={e.ok ? GREEN : RED} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 + k * 0.1 }}>
                {e.ok ? "✓" : "⌛"}
              </motion.text>
            </g>
          ))}
        </svg>
        <Verdict
          ok={e.ok}
          delay={2}
          text={
            cookies
              ? `SYN cookies: no table to fill — ${S(I(e, "legit"))}% of real users get in`
              : I(e, "full")
              ? `Table full — only ${S(I(e, "legit"))}% of real users can connect`
              : `Only ${pct}% of the table is full — ${S(I(e, "legit"))}% of real users still get in. More bots needed.`
          }
        />
      </div>
    );
  }
  // amplification
  const scrub = !!I(e, "scrubbing");
  const factor = Number(I(e, "factor")) || 1;
  const gbps = Number(I(e, "gbps")) || 0;
  const full = !!I(e, "full");
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <svg viewBox="0 0 470 160" className="w-full" style={{ maxHeight: 165 }}>
        <Skull x={10} y={60} size={26} color={RED} />
        <text x={4} y={100} fontSize={8} className="fill-red-600">60 B “{S(I(e, "qtype"))}” queries</text>
        <text x={4} y={110} fontSize={8} className="fill-red-600">src = shop&apos;s IP</text>
        {Array.from({ length: 5 }, (_, i) => {
          const y = 6 + i * 25;
          return (
            <g key={i}>
              <Server x={180} y={y} size={20} />
              <Packet x1={40} y1={73} x2={180} y2={y + 10} delay={0.1 + i * 0.1} r={2} dur={0.6} />
              <Packet x1={202} y1={y + 10} x2={scrub ? 310 : 400} y2={75} delay={0.8 + i * 0.12} r={factor >= 20 ? 7 : 3} color={RED} dur={0.7} repeat={1} />
            </g>
          );
        })}
        <text x={190} y={148} fontSize={8} textAnchor="middle" className="fill-muted-foreground">open DNS resolvers</text>
        <text x={290} y={30} fontSize={10} fontWeight={700} textAnchor="middle" fill={RED}>×{factor}</text>
        {scrub && (
          <g>
            <rect x={300} y={45} width={36} height={60} rx={6} fill="rgba(16,185,129,0.15)" stroke={GREEN} />
            <ShieldCheck x={308} y={63} size={20} color={GREEN} />
            <text x={318} y={118} fontSize={8} textAnchor="middle" fill={GREEN}>scrubbing</text>
            <Packet x1={336} y1={75} x2={400} y2={75} delay={1.6} r={2} color={GREEN} repeat={2} />
          </g>
        )}
        <rect x={400} y={55} width={50} height={40} rx={6} className="fill-background" stroke={scrub || !full ? GREEN : RED} strokeWidth={2} />
        <Server x={415} y={63} size={20} />
        <text x={425} y={108} fontSize={8} textAnchor="middle" className="fill-muted-foreground">shop.example</text>
        <text x={425} y={118} fontSize={7.5} textAnchor="middle" className="fill-muted-foreground">10 Gbps link</text>
      </svg>
      <div className="flex w-full max-w-md items-center gap-2 text-[10px]">
        <span className="w-36 shrink-0 whitespace-nowrap text-right">attacker sends 0.2 Gbps</span>
        <div className="h-2 flex-1 rounded bg-muted"><div className="h-2 w-[2%] rounded bg-red-400" /></div>
      </div>
      <div className="flex w-full max-w-md items-center gap-2 text-[10px]">
        <span className="w-36 shrink-0 whitespace-nowrap text-right">{scrub ? "shop gets 0.12 Gbps (clean)" : `shop gets ${gbps} Gbps`}</span>
        <div className="h-2 flex-1 rounded bg-muted">
          <motion.div className={`h-2 rounded ${scrub ? "bg-emerald-500" : full ? "bg-red-600" : "bg-amber-500"}`} initial={{ width: 0 }} animate={{ width: scrub ? "2%" : `${Math.max(2, Math.min(100, gbps * 10))}%` }} transition={{ delay: 1, duration: 1 }} />
        </div>
      </div>
      <Verdict
        ok={e.ok}
        delay={2}
        text={scrub ? "Filtered upstream — the shop's link stays free" : full ? `×${factor} amplification: the link is 100% full` : `Only ×${factor}: ${gbps} Gbps of 10 — pick a query with a bigger answer`}
      />
    </div>
  );
}

/* ======================================================================
 * 6 · ON-PATH
 * ====================================================================== */

const LAN_POS = { victim: [60, 70], attacker: [220, 140], gateway: [380, 70], sw: [220, 70] } as const;

function LanMap({ children, poisoned, dai }: { children?: React.ReactNode; poisoned?: boolean; dai?: boolean }) {
  const node = (k: keyof typeof LAN_POS, label: string, sub: string, icon: React.ReactNode, bad?: boolean) => (
    <g>
      <rect x={LAN_POS[k][0] - 48} y={LAN_POS[k][1] - 18} width={96} height={36} rx={7} className="fill-background" stroke={bad ? RED : "currentColor"} strokeWidth={bad ? 2 : 1.2} />
      {icon}
      <text x={LAN_POS[k][0] - 22} y={LAN_POS[k][1] - 2} fontSize={10} fontWeight={600} className="fill-foreground">{label}</text>
      <text x={LAN_POS[k][0] - 22} y={LAN_POS[k][1] + 10} fontSize={7.5} className="fill-muted-foreground">{sub}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 440 175" className="w-full" style={{ maxHeight: 175 }}>
      <line x1={108} y1={70} x2={200} y2={70} stroke="currentColor" className="text-muted-foreground/40" strokeWidth={2} />
      <line x1={240} y1={70} x2={332} y2={70} stroke="currentColor" className="text-muted-foreground/40" strokeWidth={2} />
      <line x1={220} y1={84} x2={220} y2={122} stroke="currentColor" className="text-muted-foreground/40" strokeWidth={2} />
      <circle cx={220} cy={70} r={15} className="fill-background" stroke={dai ? GREEN : "currentColor"} strokeWidth={dai ? 2.5 : 1.2} />
      <Network x={211} y={61} size={18} />
      {dai && <text x={196} y={48} fontSize={8} fill={GREEN} fontWeight={700}>DAI ON</text>}
      {node("victim", "Sara", `${LAN.victim.ip}`, <Laptop x={18} y={62} size={16} />)}
      {node("gateway", "Gateway", `${LAN.gateway.ip}`, <Router x={338} y={62} size={16} />)}
      {node("attacker", "Attacker", `${LAN.attacker.ip}`, <Skull x={178} y={132} size={16} color={RED} />, true)}
      {poisoned && (
        <g>
          <text x={12} y={118} fontSize={8} fontWeight={700} fill={RED}>Sara now thinks:</text>
          <text x={12} y={130} fontSize={8} fill={RED}>10.0.0.1 = de:ad:be:ef:00:66</text>
        </g>
      )}
      {children}
    </svg>
  );
}

function OnPathScene({ e }: { e: AtkEv }) {
  switch (e.kind) {
    case "op-arp": {
      const poisoned = !!I(e, "poisoned");
      return (
        <div className="flex flex-col items-center">
          <div className="w-80 overflow-hidden rounded-md border text-[11px]">
            <div className="grid grid-cols-2 bg-muted/60 px-2 py-1 font-semibold"><span>IP address</span><span>MAC address</span></div>
            <div className="grid grid-cols-2 border-t px-2 py-1 font-mono">
              <span>{LAN.gateway.ip} (gateway)</span>
              <motion.span initial={{ color: "inherit" }} animate={{ color: poisoned ? RED : "inherit" }} transition={{ delay: 0.5 }} className={poisoned ? "font-bold" : ""}>
                {S(I(e, "gwMac"))}
              </motion.span>
            </div>
            <div className="grid grid-cols-2 border-t px-2 py-1 font-mono"><span>{LAN.attacker.ip}</span><span className={poisoned ? "font-bold text-red-600" : ""}>{LAN.attacker.mac}</span></div>
          </div>
          {poisoned && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.8 }} className={`mt-2 rounded-md border px-2 py-1 text-[11px] ${tones.bad}`}>
              ⚠ two IP addresses → the SAME MAC address
            </motion.div>
          )}
          <Verdict ok={!poisoned} delay={1} text={poisoned ? "Indicator of ARP poisoning" : "Normal: each IP has its own MAC"} />
        </div>
      );
    }
    case "op-poison": {
      const id = S(I(e, "id"));
      const blocked = id === "blocked";
      const wrong = id === "printer" || id === "self";
      return (
        <div className="flex w-full max-w-xl flex-col items-center">
          <LanMap poisoned={id === "poisoned"} dai={blocked}>
            {[0, 1, 2].map((k) => (
              <Packet key={k} x1={220} y1={122} x2={blocked ? 220 : 108} y2={blocked ? 86 : 70} delay={0.2 + k * 0.4} color={RED} dur={0.6} />
            ))}
            {blocked && (
              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
                <circle cx={220} cy={100} r={9} fill={GREEN} />
                <path d="M 215 100 L 219 104 L 226 96" stroke="white" strokeWidth={2} fill="none" />
              </motion.g>
            )}
          </LanMap>
          <Verdict
            ok={blocked || wrong}
            delay={1.3}
            text={
              blocked
                ? "DAI dropped the forged replies at the switch"
                : id === "printer"
                ? "Only her print jobs come to you — claim the GATEWAY to sit in the middle of her Internet traffic"
                : id === "self"
                ? "No effect: claiming Sara's own IP changes nothing — which device carries all her Internet traffic?"
                : "“10.0.0.1 is at de:ad:be:ef:00:66” — Sara believes it"
            }
          />
        </div>
      );
    }
    case "op-login": {
      const captured = I(e, "id") === "captured";
      return (
        <div className="flex w-full max-w-xl flex-col items-center">
          <LanMap poisoned={captured}>
            {captured ? (
              <>
                <Packet x1={108} y1={70} x2={200} y2={70} delay={0.2} color={AMBER} dur={0.5} />
                <Packet x1={220} y1={86} x2={220} y2={122} delay={0.7} color={AMBER} dur={0.4} />
                <Packet x1={220} y1={122} x2={220} y2={86} delay={1.5} color={AMBER} dur={0.4} />
                <Packet x1={240} y1={70} x2={332} y2={70} delay={1.9} color={AMBER} dur={0.5} />
                <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
                  <rect x={262} y={128} width={170} height={22} rx={4} fill="rgba(239,68,68,0.15)" stroke={RED} />
                  <text x={268} y={143} fontSize={9} fill={RED} fontWeight={700}>user=sara&amp;pass=Summer2025!</text>
                </motion.g>
              </>
            ) : (
              <>
                <Packet x1={108} y1={70} x2={200} y2={70} delay={0.2} color={GREEN} dur={0.5} />
                <Packet x1={240} y1={70} x2={332} y2={70} delay={0.7} color={GREEN} dur={0.5} />
              </>
            )}
          </LanMap>
          <Verdict ok={!captured} delay={2.2} text={captured ? "On-path: the password passed through the attacker" : "Straight to the gateway"} />
        </div>
      );
    }
    case "op-tls": {
      const id = S(I(e, "id"));
      const version = S(I(e, "version"));
      const offered = S(I(e, "offered")).split(",").filter(Boolean);
      const versions = ["1.3", "1.2", "1.0"];
      const edited = id !== "normal";
      return (
        <div className="flex w-full max-w-2xl flex-col items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-md border p-2 text-[10px]">
              <div className="mb-1 font-semibold">Sara&apos;s ClientHello</div>
              <div className="flex gap-1">
                {versions.map((v, i) => (
                  <motion.span
                    key={v}
                    initial={{ opacity: 1 }}
                    animate={edited && !offered.includes(v) ? { opacity: 0.25, textDecoration: "line-through" } : { opacity: 1 }}
                    transition={{ delay: 0.8 }}
                    className={`rounded border px-1 ${i < 2 ? "border-emerald-500/60" : "border-red-500/60"}`}
                  >
                    TLS {v}
                  </motion.span>
                ))}
              </div>
            </div>
            {edited && (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5, type: "spring" }} className="flex flex-col items-center text-red-600">
                <Scissors className="h-6 w-6" />
                <span className="text-[9px]">attacker edits</span>
              </motion.div>
            )}
            <Flow delay={1} color={id === "downgraded" ? "bg-red-500" : "bg-emerald-500"} />
            <Box icon={id === "downgraded" ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} title="bank.example" tone={id === "downgraded" ? "bad" : "ok"} delay={1.3} from="right">
              {id === "downgraded" ? "TLS 1.0 + RC4 → broken" : id === "refused" ? "refuses < TLS 1.2" : id === "empty" ? "no common version → error" : id === "strong" ? `picks ${version} ✓` : "TLS 1.3 ✓"}
            </Box>
          </div>
          <Verdict
            ok={id !== "downgraded"}
            delay={1.7}
            text={
              id === "downgraded"
                ? "Downgrade: forced onto a broken version — the cookie is readable"
                : id === "refused"
                ? "No weak version to fall back to — nothing leaks"
                : id === "strong"
                ? `Still offers ${version} — the bank picks the best version left. Untick the strong ones.`
                : id === "empty"
                ? "No version left — the handshake just fails. Leave a weak one ticked."
                : "You're not in the middle — Sara's traffic doesn't pass you. Send the forged ARP reply (gateway) first."
            }
          />
        </div>
      );
    }
    case "op-hosts":
    case "op-hostsfix": {
      const clean = e.kind === "op-hostsfix" || !!I(e, "clean");
      return (
        <div className="flex flex-col items-center">
          <div className={`w-96 rounded-md border p-2 font-mono text-[11px] ${tones.dark}`}>
            <div className="text-slate-400">C:\Windows\System32\drivers\etc\hosts</div>
            <div>127.0.0.1&nbsp;&nbsp;&nbsp;&nbsp;localhost</div>
            <motion.div
              initial={{ opacity: 1, backgroundColor: "rgba(239,68,68,0.35)" }}
              animate={clean ? { opacity: 0, height: 0 } : { opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.5 }}
              className="overflow-hidden rounded text-red-300"
            >
              203.0.113.66&nbsp;bank.example&nbsp;&nbsp;# added by malware
            </motion.div>
          </div>
          <Row>
            <Box icon={<Laptop className="h-3.5 w-3.5" />} title="bank.example ?" tone="plain" delay={0.8}>lookup</Box>
            <Flow delay={1} color={clean ? "bg-emerald-500" : "bg-red-500"} />
            <Box icon={clean ? <Landmark className="h-3.5 w-3.5" /> : <Skull className="h-3.5 w-3.5" />} title={clean ? "198.51.100.10" : "203.0.113.66"} tone={clean ? "ok" : "bad"} delay={1.2} from="right">
              {clean ? "the real bank" : "attacker's copy"}
            </Box>
          </Row>
        </div>
      );
    }
  }
  return null;
}

/* ======================================================================
 * 7 · WIRELESS
 * ====================================================================== */

function WifiMap({ joined, bolts, noise, shield, certFail }: { joined: "real" | "twin" | "none"; bolts?: boolean; noise?: boolean; shield?: boolean; certFail?: boolean }) {
  return (
    <svg viewBox="0 0 440 160" className="w-full" style={{ maxHeight: 165 }}>
      {/* real AP */}
      <rect x={10} y={14} width={120} height={50} rx={7} className="fill-background" stroke={GREEN} strokeWidth={1.8} />
      <Wifi x={18} y={30} size={18} color={GREEN} />
      <text x={42} y={31} fontSize={9.5} fontWeight={600} className="fill-foreground">Northwind-Corp</text>
      <text x={42} y={43} fontSize={7.5} className="fill-muted-foreground">real AP · ch 6</text>
      <text x={42} y={54} fontSize={7.5} className="fill-muted-foreground">−67 dBm</text>
      {/* twin */}
      <rect x={310} y={14} width={120} height={50} rx={7} className="fill-background" stroke={RED} strokeWidth={1.8} />
      <Wifi x={318} y={30} size={18} color={RED} />
      <text x={342} y={31} fontSize={9.5} fontWeight={600} className="fill-foreground">Northwind-Corp</text>
      <text x={342} y={43} fontSize={7.5} fill={RED}>evil twin · ch 11</text>
      <text x={342} y={54} fontSize={7.5} fill={RED}>−38 dBm (stronger)</text>
      {/* laptop */}
      <rect x={180} y={110} width={90} height={36} rx={7} className="fill-background" stroke="currentColor" />
      <Laptop x={188} y={119} size={18} />
      <text x={210} y={132} fontSize={10} fontWeight={600} className="fill-foreground">Sara</text>
      {/* links */}
      <motion.line x1={70} y1={64} x2={210} y2={110} stroke={GREEN} strokeWidth={2.5} initial={{ opacity: 1 }} animate={{ opacity: joined === "real" ? 1 : 0.1 }} transition={{ delay: 1 }} />
      <motion.line x1={370} y1={64} x2={245} y2={110} stroke={RED} strokeWidth={2.5} initial={{ opacity: 0 }} animate={{ opacity: joined === "twin" ? 1 : certFail ? [0, 1, 0] : 0 }} transition={{ delay: 1.4, duration: certFail ? 1 : 0.4 }} />
      {certFail && (
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }}>
          <circle cx={310} cy={85} r={9} fill={RED} />
          <path d="M 306 81 L 314 89 M 314 81 L 306 89" stroke="white" strokeWidth={2} />
          <text x={250} y={78} fontSize={7.5} fill={RED}>certificate ✗</text>
        </motion.g>
      )}
      {/* deauth bolts */}
      {bolts &&
        [0, 1, 2].map((k) => <Packet key={k} x1={370} y1={64} x2={225} y2={110} delay={0.2 + k * 0.25} color={AMBER} dur={0.5} r={3.5} />)}
      {shield && (
        <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.8 }}>
          <circle cx={225} cy={100} r={11} fill="rgba(16,185,129,0.25)" stroke={GREEN} />
          <ShieldCheck x={217} y={92} size={16} color={GREEN} />
        </motion.g>
      )}
      {noise && (
        <motion.path
          d="M 20 85 Q 40 70 60 85 T 100 85 T 140 85 T 180 85 T 220 85 T 260 85 T 300 85"
          fill="none"
          stroke={AMBER}
          strokeWidth={2}
          initial={{ pathLength: 0, opacity: 0.9 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.8 }}
        />
      )}
    </svg>
  );
}

function WirelessScene({ e }: { e: AtkEv }) {
  switch (e.kind) {
    case "wifi-scan":
      return (
        <div className="flex w-full max-w-xl flex-col items-center">
          <WifiMap joined="real" />
          <Caption delay={0.5}>Same name, different BSSID, different channel — and the twin&apos;s signal is stronger.</Caption>
        </div>
      );
    case "wifi-deauth":
    case "wifi-jam": {
      const id = S(I(e, "id"));
      const jam = e.kind === "wifi-jam";
      return (
        <div className="flex w-full max-w-xl flex-col items-center">
          <WifiMap joined={id === "twin" ? "twin" : "real"} bolts={!jam} noise={jam} shield={id === "ignored"} certFail={id === "refused"} />
          {id === "twin" && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8 }} className={`rounded-md border px-2 py-1 text-[11px] ${tones.bad}`}>
              Portal: “Session expired — re-enter your Wi-Fi password” → captured
            </motion.div>
          )}
          <Verdict
            ok={id !== "twin"}
            delay={2}
            text={id === "twin" ? "Evil twin: Sara's laptop joined the attacker" : id === "ignored" ? "PMF: forged deauth frames are ignored" : "WPA3-Enterprise: the twin's certificate is rejected"}
          />
        </div>
      );
    }
    case "wifi-flag": {
      const bssid = S(I(e, "bssid"));
      const rogue = e.ok;
      return (
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-5">
            <motion.div initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} className="rounded-lg border bg-background p-2 text-[11px] shadow-sm">
              <div className="mb-1 font-semibold">IT inventory — our access points</div>
              {AP_INVENTORY.map((b, i) => (
                <motion.div
                  key={b}
                  initial={{ backgroundColor: "rgba(0,0,0,0)" }}
                  animate={{ backgroundColor: b === bssid ? "rgba(16,185,129,0.25)" : ["rgba(0,0,0,0)", "rgba(148,163,184,0.25)", "rgba(0,0,0,0)"] }}
                  transition={{ delay: 0.3 + i * 0.35, duration: 0.4 }}
                  className="rounded px-1 font-mono"
                >
                  {b} ✓
                </motion.div>
              ))}
            </motion.div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] text-muted-foreground">compare</span>
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className={`text-lg font-bold ${rogue ? "text-red-600" : "text-emerald-600"}`}>
                {rogue ? "≠" : "="}
              </motion.span>
            </div>
            <div className="relative pr-4 pt-3">
              <div className="rounded-lg border bg-background px-3 py-2 text-center shadow-sm">
                <Wifi className={`mx-auto h-6 w-6 ${rogue ? "text-red-500" : "text-emerald-600"}`} />
                <div className="font-mono text-xs">{bssid}</div>
                <div className="text-[10px] text-muted-foreground">heard by the WIDS</div>
              </div>
              <motion.div
                initial={{ scale: 2.4, rotate: -25, opacity: 0 }}
                animate={{ scale: 1, rotate: -10, opacity: 1 }}
                transition={{ delay: 1.3, type: "spring", stiffness: 260, damping: 15 }}
                className={`absolute right-0 top-0 rounded border-2 px-1.5 text-[11px] font-black uppercase ${rogue ? "border-red-600 text-red-600" : "border-emerald-600 text-emerald-600"}`}
              >
                {rogue ? "rogue" : "ours"}
              </motion.div>
            </div>
          </div>
          <Verdict
            ok={rogue}
            delay={1.6}
            text={rogue ? "Not in the inventory → a rogue access point (the evil twin). Find it by signal strength and remove it." : "This one is in the inventory — it's ours. Flag the one that isn't."}
          />
        </div>
      );
    }
    case "wifi-wids":
      return (
        <div className="flex flex-col items-center">
          <div className="relative h-28 w-28 rounded-full border-2 border-emerald-500/40">
            <motion.div className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(rgba(16,185,129,0.45), transparent 30%)" }} animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: 1, ease: "linear" }} />
            <span className="absolute left-6 top-8 h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }} transition={{ delay: 1.2 }} className="absolute bottom-6 right-5 h-3 w-3 rounded-full bg-red-600" />
          </div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="mt-1 text-[11px]">
            <span className="font-semibold text-red-600">Rogue AP 66:77:88:99:aa:bb</span> · 2,340 deauth frames/min
          </motion.div>
          <Verdict ok delay={1.8} text="Detected: an unknown access point using our network name" />
        </div>
      );
  }
  return null;
}

/* ======================================================================
 * 8 · PASSWORDS & CREDENTIALS (terminal)
 * ====================================================================== */

function PasswordScene({ e }: { e: AtkEv }) {
  if (e.kind === "pw-hydra") {
    const spray = I(e, "mode") === "spray";
    const found = L(I(e, "found"));
    const locked = L(I(e, "locked"));
    if (!spray) {
      const n = Number(I(e, "attempts"));
      return (
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1.5">
            <User className="h-8 w-8" />
            <span className="font-mono text-xs">admin</span>
            {Array.from({ length: n }, (_, i) => (
              <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2 + i * 0.25 }}>
                <XCircle className="h-5 w-5 text-red-500" />
              </motion.span>
            ))}
            {locked.length > 0 && (
              <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1.3, rotate: 0 }} transition={{ delay: 0.3 + n * 0.25, type: "spring" }}>
                <Lock className="h-7 w-7 text-emerald-600" />
              </motion.span>
            )}
          </div>
          <Verdict ok={found.length === 0} delay={0.6 + n * 0.25} text={locked.length ? "Lockout after 5 tries stopped the brute force" : found.length ? "Password found" : "No luck"} />
          <Caption delay={0.8 + n * 0.25}>Indicator: many failures for ONE account.</Caption>
        </div>
      );
    }
    const users = ["admin", "omar", "sara", "lina", "kevin", "nadia"];
    return (
      <div className="flex flex-col items-center">
        <div className="mb-1 font-mono text-xs">one password: Winter2025!</div>
        <div className="flex gap-2">
          {users.map((u, i) => {
            const hit = found.includes(u);
            return (
              <motion.div key={u} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.25 }} className={`flex flex-col items-center rounded-md border px-2 py-1 text-[10px] ${hit ? tones.bad : ""}`}>
                <User className="h-5 w-5" />
                {u}
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.25 + 0.2 }}>
                  {hit ? <KeyRound className="h-4 w-4 text-red-600" /> : <XCircle className="h-4 w-4 text-muted-foreground" />}
                </motion.span>
              </motion.div>
            );
          })}
        </div>
        <Verdict ok={!found.length} delay={1.8} text={found.length ? `Spraying: 1 try per account → no lockout → ${found.join(", ")} found` : "No account uses it"} />
      </div>
    );
  }
  if (e.kind === "pw-dump") {
    return (
      <div className="flex w-full flex-col items-center">
        <Row>
          <Box icon={<Cpu className="h-3.5 w-3.5" />} title="lsass.exe memory" tone="key">logged-in users</Box>
          <Flow delay={0.3} color="bg-red-500" label="mimikatz" />
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }} className={`rounded-md border p-2 font-mono text-[10px] ${tones.dark}`}>
            sara · 2b576acb…<br />
            <span className="text-red-400">admin · <Scramble text={S(I(e, "hash"))} delay={800} /></span>
          </motion.div>
        </Row>
        <Verdict ok={false} delay={1.6} text="Credential dumping: the admin's NTLM hash is now in the attacker's hands" />
      </div>
    );
  }
  // pass the hash
  const ok = I(e, "id") === "success";
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<KeyRound className="h-3.5 w-3.5" />} title="NTLM hash" tone="bad">no password needed</Box>
        <Flow delay={0.3} color={ok ? "bg-red-500" : "bg-muted"} label="psexec" />
        <Box icon={<Server className="h-3.5 w-3.5" />} title="files01" tone={ok ? "bad" : "plain"} delay={0.6} from="right">
          {ok ? "C:\\> whoami → northwind\\admin" : "logon failure"}
        </Box>
      </Row>
      <Verdict ok={!ok} delay={1} text={ok ? "Pass the hash: the hash itself was accepted as the password" : "Wrong hash — try the admin value from mimikatz"} />
    </div>
  );
}

/* ======================================================================
 * 9 · CRYPTO ATTACKS (terminal)
 * ====================================================================== */

function CollisionScene({ a, b, alg }: { a: string; b: string; alg: string }) {
  const same = a === b;
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="space-y-1">
        {[["msg1.bin", a], ["msg2.bin", b]].map(([f, h], i) => (
          <motion.div key={f} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.4 }} className="flex items-center gap-2 font-mono text-[11px]">
            <span className="w-16 font-sans font-semibold">{f}</span>
            <span className={`rounded px-1 ${same ? "bg-red-500/20 text-red-700 dark:text-red-300" : "bg-emerald-500/15"}`}>
              <Scramble text={h.length > 40 ? h.slice(0, 40) + "…" : h} delay={i * 400} />
            </span>
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-1 text-[11px] text-muted-foreground">
        the two files differ in 6 of 128 bytes
      </motion.div>
      <Verdict ok={!same} delay={1.2} text={same ? `${alg.toUpperCase()} COLLISION: different files, identical hash` : `${alg.toUpperCase()}: different files → different hashes`} />
    </div>
  );
}

function CryptoScene({ e }: { e: AtkEv }) {
  if (e.kind === "cr-birthday") {
    const tries = Number(I(e, "tries"));
    const bits = Number(I(e, "bits"));
    const pre = Number(I(e, "preimage"));
    const logw = (v: number) => `${Math.max(2, (Math.log2(v) / 32) * 100)}%`;
    return (
      <div className="flex w-full max-w-xl flex-col items-center">
        <div className="mb-2 flex flex-wrap justify-center gap-0.5">
          {Array.from({ length: 40 }, (_, i) => (
            <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.02 }} className={`h-2.5 w-2.5 rounded-full ${i === 17 || i === 33 ? "bg-red-500" : "bg-sky-500/50"}`} />
          ))}
        </div>
        <div className="w-full space-y-1 text-[10px]">
          <div className="flex items-center gap-2">
            <span className="w-40 text-right">collision found after</span>
            <div className="h-3 flex-1 rounded bg-muted"><motion.div className="h-3 rounded bg-red-500" initial={{ width: 0 }} animate={{ width: logw(tries) }} transition={{ delay: 0.5, duration: 0.8 }} /></div>
            <span className="w-20 font-mono">{tries.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-40 text-right">hit ONE given {bits}-bit hash</span>
            <div className="h-3 flex-1 rounded bg-muted"><motion.div className="h-3 rounded bg-slate-500" initial={{ width: 0 }} animate={{ width: logw(pre) }} transition={{ delay: 0.8, duration: 0.8 }} /></div>
            <span className="w-20 font-mono">{pre.toLocaleString()}</span>
          </div>
          <div className="text-center text-muted-foreground">(log scale)</div>
        </div>
        <Verdict ok={false} delay={1.4} text={`Birthday paradox: ≈ √(2^${bits}) tries for a collision`} />
      </div>
    );
  }
  // sslscan
  const weak = L(I(e, "weak"));
  const items = [
    { v: "TLS 1.0", bad: weak.includes("TLSv1.0") },
    { v: "TLS 1.1", bad: weak.includes("TLSv1.0") },
    { v: "TLS 1.2", bad: false },
    { v: "RC4", bad: weak.includes("RC4"), hide: !weak.includes("RC4") },
    { v: "3DES (Sweet32)", bad: weak.includes("3DES"), hide: !weak.includes("3DES") },
    { v: "SHA-1 signature", bad: weak.includes("SHA-1"), hide: !weak.includes("SHA-1") },
    { v: "TLS 1.3", bad: false, hide: weak.length > 0 },
  ].filter((x) => !x.hide);
  return (
    <div className="flex flex-col items-center">
      <div className="flex flex-wrap justify-center gap-1.5">
        {items.map((x, i) => (
          <motion.span key={x.v} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }} className={`rounded-md border px-2 py-1 text-xs font-semibold ${x.bad ? tones.bad : tones.ok}`}>
            {x.v} {x.bad ? "✗" : "✓"}
          </motion.span>
        ))}
      </div>
      <Verdict ok={e.ok} delay={1} text={e.ok ? "Nothing weak to downgrade to" : "Weak options = what a downgrade attack forces"} />
    </div>
  );
}

/* ======================================================================
 * 10 · APPLICATION ATTACKS (terminal)
 * ====================================================================== */

function AppScene({ e }: { e: AtkEv }) {
  switch (e.kind) {
    case "app-traversal": {
      const leaked = I(e, "id") === "leaked";
      const dirs = ["/", "/etc", "/var", "/var/www", "/var/www/html  ← web root"];
      return (
        <div className="flex w-full max-w-2xl items-center justify-center gap-5">
          <div className="flex flex-col items-center gap-1">
            <div className={`rounded-md border px-2 py-1 font-mono text-[10px] ${leaked ? tones.bad : tones.key}`}>
              {leaked ? <Scramble text="%2e%2e%2f → ../" /> : "../../../../etc/config"}
            </div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className={`rounded-md border-2 px-3 py-1 text-[10px] font-bold ${leaked ? "border-dashed border-slate-400 text-slate-500" : "border-emerald-500 text-emerald-600"}`}>
              filter: “../”? {leaked ? "not seen" : "BLOCKED"}
            </motion.div>
          </div>
          <div className="space-y-0.5 font-mono text-[11px]">
            {[...dirs].reverse().map((d, i) => (
              <motion.div
                key={d}
                initial={{ opacity: 0.4 }}
                animate={{ opacity: leaked || i === 0 ? 1 : 0.35, x: leaked ? 0 : 0 }}
                transition={{ delay: leaked ? 0.6 + i * 0.25 : 0 }}
                className={`flex items-center gap-1 ${d === "/etc" && leaked ? "font-bold text-red-600" : ""}`}
              >
                <Folder className="h-3.5 w-3.5" /> {d}
                {d === "/etc" && leaked && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.8 }} className="ml-1 rounded bg-red-500/20 px-1">config 🔓</motion.span>
                )}
              </motion.div>
            ))}
          </div>
          <div className="w-40">
            <Verdict ok={!leaked} delay={1.9} text={leaked ? "Encoded ../ slipped past the filter" : "Filter caught the plain ../"} />
          </div>
        </div>
      );
    }
    case "app-cmdi":
      return (
        <div className="flex w-full max-w-2xl flex-col items-center">
          <div className={`w-full max-w-lg rounded-md border p-2 font-mono text-[11px] ${tones.dark}`}>
            <span className="text-slate-400">server runs:</span> ping -c 1 198.51.100.1
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="rounded bg-red-500/50 px-0.5">
              {S(I(e, "sep"))} {S(I(e, "injected"))}
            </motion.span>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-1 text-red-300">
              root:x:0:0:root:/root:/bin/bash<br />www-data:x:33:33:…
            </motion.div>
          </div>
          <Verdict ok={false} delay={1.3} text="Command injection: user input became a second shell command" />
        </div>
      );
    case "app-ssrf":
      return (
        <div className="flex w-full max-w-2xl flex-col items-center">
          <svg viewBox="0 0 440 130" className="w-full" style={{ maxHeight: 140 }}>
            <Skull x={20} y={50} size={24} color={RED} />
            <text x={8} y={92} fontSize={8} className="fill-red-600">you</text>
            <rect x={150} y={42} width={90} height={40} rx={7} className="fill-background" stroke="currentColor" />
            <Server x={158} y={53} size={18} />
            <text x={180} y={60} fontSize={9} fontWeight={600} className="fill-foreground">web server</text>
            <rect x={300} y={42} width={125} height={40} rx={7} className="fill-background" stroke={RED} strokeWidth={1.8} />
            <Cloud x={308} y={53} size={18} color={RED} />
            <text x={330} y={58} fontSize={8.5} fontWeight={600} className="fill-foreground">169.254.169.254</text>
            <text x={330} y={70} fontSize={7.5} className="fill-muted-foreground">internal cloud API</text>
            <line x1={240} y1={62} x2={300} y2={62} stroke="currentColor" className="text-muted-foreground/40" />
            <line x1={50} y1={62} x2={150} y2={62} stroke="currentColor" className="text-muted-foreground/40" />
            <path d="M 40 40 Q 200 0 340 40" fill="none" stroke={RED} strokeDasharray="4 4" opacity={0.6} />
            <text x={150} y={18} fontSize={8} fill={RED}>you can&apos;t reach it directly ✗</text>
            <Packet x1={50} y1={62} x2={150} y2={62} delay={0.2} color={AMBER} />
            <Packet x1={240} y1={62} x2={300} y2={62} delay={0.9} color={AMBER} />
            <Packet x1={300} y1={70} x2={240} y2={70} delay={1.6} color={RED} r={5} />
            <Packet x1={150} y1={70} x2={50} y2={70} delay={2.2} color={RED} r={5} />
            <motion.text x={60} y={115} fontSize={9} fill={RED} fontWeight={700} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.7 }}>
              AccessKeyId · SecretAccessKey · Token
            </motion.text>
          </svg>
          <Verdict ok={false} delay={2.9} text="SSRF: the server fetched an internal address for you" />
        </div>
      );
    case "app-xxe":
      return (
        <div className="flex w-full max-w-2xl items-center justify-center gap-4">
          <div className={`rounded-md border p-2 font-mono text-[10px] ${tones.dark}`}>
            &lt;!ENTITY secret SYSTEM<br />&nbsp;&nbsp;&quot;file:///etc/config&quot;&gt;<br />&lt;customer&gt;<span className="rounded bg-red-500/50">&amp;secret;</span>&lt;/customer&gt;
          </div>
          <Flow delay={0.4} color="bg-red-500" label="XML parser" />
          <div className="flex flex-col items-center gap-1">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="flex items-center gap-1 text-[10px]">
              <FileText className="h-4 w-4" /> /etc/config
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} className={`rounded-md border p-1.5 font-mono text-[10px] ${tones.bad}`}>
              Customer: db_pass=Gr33n!Tea#88 …
            </motion.div>
          </div>
          <div className="w-36">
            <Verdict ok={false} delay={1.6} text="XXE: the parser read a server file into the reply" />
          </div>
        </div>
      );
    case "app-ldap": {
      const filter = S(I(e, "filter"));
      const cut = filter.indexOf("(&))") + 4;
      return (
        <div className="flex flex-col items-center">
          <div className="rounded-md border bg-background px-3 py-2 font-mono text-sm">
            <motion.span initial={{ backgroundColor: "rgba(16,185,129,0)" }} animate={{ backgroundColor: "rgba(16,185,129,0.3)" }} transition={{ delay: 0.5 }} className="rounded">
              {filter.slice(0, cut)}
            </motion.span>
            <motion.span initial={{ opacity: 1 }} animate={{ opacity: 0.3 }} transition={{ delay: 0.9 }} className="line-through">
              {filter.slice(cut)}
            </motion.span>
          </div>
          <Caption delay={1}>The directory evaluates only the green part: uid=admin AND (&amp;) — always true.</Caption>
          <Verdict ok={false} delay={1.2} text="LDAP injection: logged in as admin without the password" />
        </div>
      );
    }
    case "app-replay":
      return (
        <div className="flex w-full flex-col items-center">
          <Row>
            <Box icon={<Laptop className="h-3.5 w-3.5" />} title="Sara's browser" tone="plain">session=9f1c2e7b</Box>
            <Flow delay={0.2} color="bg-amber-500" label="stolen" />
            <Box icon={<Skull className="h-3.5 w-3.5" />} title="attacker" tone="bad" delay={0.4}>replays the cookie</Box>
            <Flow delay={0.7} color="bg-red-500" />
            <Box icon={<Server className="h-3.5 w-3.5" />} title="victim.example" tone="bad" delay={0.9} from="right">“Welcome back, Sara”</Box>
          </Row>
          <Verdict ok={false} delay={1.3} text="Replay: the server trusted the cookie alone" />
        </div>
      );
    case "app-normal":
      return (
        <div className="flex w-full flex-col items-center">
          <Row>
            <Box icon={<Laptop className="h-3.5 w-3.5" />} title="curl" tone="plain">request</Box>
            <Flow delay={0.2} />
            <Box icon={<Server className="h-3.5 w-3.5" />} title="victim.example" tone="plain" delay={0.4} from="right">{S(I(e, "id"))}</Box>
          </Row>
        </div>
      );
  }
  return null;
}

/* ======================================================================
 * dispatcher
 * ====================================================================== */

/** generic animated result card for actions without a dedicated scene */
function ResultCard({ e }: { e: AtkEv }) {
  const title = S(I(e, "label") || I(e, "what") || e.kind.split("-").slice(1).join(" "));
  const detail = S(I(e, "result"));
  return (
    <div className="flex flex-col items-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 18 }}
        className={`max-w-sm rounded-lg border px-4 py-3 text-center shadow-sm ${e.ok ? tones.plain : tones.bad}`}
      >
        <div className="text-sm font-semibold capitalize">{title}</div>
        {detail ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-1 text-[11px]">
            {detail}
          </motion.div>
        ) : null}
      </motion.div>
      <Verdict ok={e.ok} delay={0.7} text={e.ok ? "No effect — read the result in the panel" : "Done — read the result in the panel"} />
    </div>
  );
}

export function attackScene(ev: LabEvent, all: LabEvent[] = []): React.ReactNode | null {
  // a real MD5 collision: show both hashes side by side
  if (ev.type === "hash" && (ev.file === "msg1.bin" || ev.file === "msg2.bin")) {
    const pick = (f: string) => [...all].reverse().find((x) => x.type === "hash" && x.alg === ev.alg && x.file === f) as Extract<LabEvent, { type: "hash" }> | undefined;
    const a = pick("msg1.bin");
    const b = pick("msg2.bin");
    if (a && b) return <CollisionScene a={a.output} b={b.output} alg={ev.alg} />;
    return null;
  }
  if (ev.type !== "atk") return null;
  const e = ev;
  if (e.kind.endsWith("-set")) return <ToggleScene e={e} />;
  switch (e.kind) {
    case "mw-virus": return <VirusScene />;
    case "mw-worm": return <WormScene e={e} />;
    case "mw-trojan": return <TrojanScene />;
    case "mw-pup": return <PupScene />;
    case "mw-fileless": return <FilelessScene />;
    case "mw-scan": return <MwScanScene e={e} />;
    case "mw-label": return <MwLabelScene e={e} />;
    case "pay-keylogger": return <KeyloggerScene e={e} />;
    case "pay-rat": return <RatScene e={e} />;
    case "pay-rootkit":
    case "pay-tasklist":
    case "pay-offline": return <RootkitScene e={e} />;
    case "pay-miner": return <MinerScene e={e} />;
    case "pay-bomb": return <BombScene e={e} />;
    case "pay-installed":
    case "pay-typed":
    case "pay-c2": return <ResultCard e={e} />;
  }
  if (e.kind.startsWith("hunt-")) return <HuntScene e={e} />;
  if (e.kind.startsWith("phys-")) return <PhysicalScene e={e} />;
  if (e.kind.startsWith("ddos-")) return <DdosScene e={e} />;
  if (e.kind.startsWith("op-")) return <OnPathScene e={e} />;
  if (e.kind.startsWith("wifi-")) return <WirelessScene e={e} />;
  if (e.kind.startsWith("pw-")) return <PasswordScene e={e} />;
  if (e.kind.startsWith("cr-")) return <CryptoScene e={e} />;
  if (e.kind.startsWith("app-")) return <AppScene e={e} />;
  return null;
}
