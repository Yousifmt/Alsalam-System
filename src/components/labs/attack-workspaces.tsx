"use client";

/* =========================================================
 * Control panels for the Lesson 13 attack lab.
 * Every part uses a different kind of control that matches
 * the idea: drag a sample into the sandbox, type into a fake
 * login, drive a C2 console, move a reader closer, size a
 * botnet, forge an ARP reply, strip TLS versions, pick a
 * Wi-Fi channel… Each action runs the attack simulator.
 * ========================================================= */

import React, { useState } from "react";
import {
  Bomb,
  Bug,
  Cpu,
  CreditCard,
  DoorClosed,
  Eye,
  FileText,
  Flame,
  GripVertical,
  HardDrive,
  KeyRound,
  Landmark,
  Monitor,
  Radio,
  Radar,
  ScanSearch,
  Send,
  ShieldCheck,
  Skull,
  Snowflake,
  Trash2,
  User,
  Wifi,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, ResultBox, type WorkspaceProps } from "@/components/labs/net-workspaces";
import {
  APS,
  AP_INVENTORY,
  ARP_CLAIMS,
  C2_COMMANDS,
  DNS_QUERY_TYPES,
  EMPLOYEES,
  HOSTS_LINES,
  LAN,
  MW_SPECIMENS,
  MW_TYPES,
  WIFI_CLIENTS,
  type AtkState,
} from "@/lib/labs/attack-sim";

const st = (p: WorkspaceProps) => p.env?.state as AtkState | undefined;
const enc = (s: string) => "v:" + encodeURIComponent(s);

function Toggle({ label, sub, checked, onChange, busy }: { label: string; sub?: string; checked: boolean; onChange: (on: boolean) => void; busy: boolean }) {
  return (
    <label className={`flex items-start gap-2 rounded-md border px-2 py-1.5 text-xs ${checked ? "border-emerald-500/50 bg-emerald-500/5" : ""}`}>
      <Switch className="mt-0.5" checked={checked} disabled={busy} onCheckedChange={onChange} />
      <span>
        <span className="font-medium">{label}</span>
        {sub && <span className="block text-[11px] text-muted-foreground">{sub}</span>}
      </span>
    </label>
  );
}

/** a target you can drop things on (with a click fallback) */
function DropZone({ onDrop, children, active, className = "" }: { onDrop: (data: string) => void; children: React.ReactNode; active?: boolean; className?: string }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const d = e.dataTransfer.getData("text/plain");
        if (d) onDrop(d);
      }}
      className={`rounded-lg border-2 border-dashed transition-colors ${over ? "border-primary bg-primary/10" : active ? "border-red-500/60 bg-red-500/5" : "border-muted-foreground/30"} ${className}`}
    >
      {children}
    </div>
  );
}

const Draggable = ({ data, children, className = "", onClick, selected }: { data: string; children: React.ReactNode; className?: string; onClick?: () => void; selected?: boolean }) => (
  <div
    draggable
    onDragStart={(e) => e.dataTransfer.setData("text/plain", data)}
    onClick={onClick}
    className={`flex cursor-grab items-center gap-1.5 rounded-md border bg-background px-2 py-1 text-xs shadow-sm active:cursor-grabbing ${selected ? "ring-2 ring-primary" : ""} ${className}`}
  >
    <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
    {children}
  </div>
);

/* ================= 1. Malware types — drag into the sandbox, drag labels onto samples ================= */

function MwTypesWS(p: WorkspaceProps) {
  const s = st(p);
  const [picked, setPicked] = useState<string | null>(null); // click fallback for dragging
  const [scanner, setScanner] = useState<"disk" | "memory">("disk");
  const [chip, setChip] = useState<string | null>(null);
  const last = s?.mw.ran[s.mw.ran.length - 1];
  const run = (id: string) => !p.busy && p.run(`mw run ${id}`);
  const label = (spec: string, type: string) => !p.busy && p.run(`mw label ${spec} ${type}`);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
        <Card title="Samples — drag one into the sandbox" icon={<Bug className="h-4 w-4" />}>
          <div className="space-y-1.5">
            {MW_SPECIMENS.map((m) => (
              <Draggable key={m.id} data={`run:${m.id}`} selected={picked === m.id} onClick={() => setPicked(m.id)}>
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="font-mono font-semibold">{m.file}</span>
                  <span className="block text-[10px] text-muted-foreground">found: {m.from}</span>
                </span>
                {s?.mw.ran.includes(m.id) && <span className="text-[10px] text-red-600">ran</span>}
              </Draggable>
            ))}
          </div>
        </Card>
        <DropZone active={!!last} onDrop={(d) => d.startsWith("run:") && run(d.slice(4))} className="flex flex-col items-center justify-center gap-1 p-3 text-center">
          <Monitor className="h-10 w-10 text-muted-foreground" />
          <div className="text-xs font-semibold">Sandbox PC</div>
          <div className="text-[10px] text-muted-foreground">isolated lab network — drop a sample here</div>
          {picked && (
            <Button size="sm" variant="outline" className="mt-1 h-7 border-red-500/40 text-red-700 dark:text-red-400" disabled={p.busy} onClick={() => run(picked)}>
              Run {MW_SPECIMENS.find((x) => x.id === picked)?.file.split(" ")[0]}
            </Button>
          )}
          {last && <div className="mt-1 text-[10px] text-red-600">last run: {MW_SPECIMENS.find((x) => x.id === last)?.file.split(" ")[0]}</div>}
        </DropZone>
      </div>

      <Card title="Scanner" icon={<ScanSearch className="h-4 w-4" />}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-md border text-xs">
            {(["disk", "memory"] as const).map((x) => (
              <button key={x} type="button" onClick={() => setScanner(x)} className={`flex items-center gap-1 px-3 py-1 ${scanner === x ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                {x === "disk" ? <HardDrive className="h-3.5 w-3.5" /> : <Cpu className="h-3.5 w-3.5" />}
                {x === "disk" ? "Disk (antivirus)" : "Memory (EDR)"}
              </button>
            ))}
          </div>
          <Button size="sm" disabled={p.busy} onClick={() => p.run(`mw scan ${scanner}`)}>
            <ScanSearch className="mr-1 h-4 w-4" /> Scan
          </Button>
        </div>
      </Card>

      <Card title="Classify — drag a type onto each sample" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {MW_TYPES.map((t) => (
            <Draggable key={t.id} data={`type:${t.id}`} selected={chip === t.id} onClick={() => setChip(chip === t.id ? null : t.id)}>
              {t.label}
            </Draggable>
          ))}
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {MW_SPECIMENS.map((m) => {
            const v = s?.mw.labels[m.id];
            const ok = v === m.type;
            return (
              <DropZone key={m.id} onDrop={(d) => d.startsWith("type:") && label(m.id, d.slice(5))} className="px-2 py-1">
                <button type="button" className="flex w-full items-center gap-2 text-left text-[11px]" onClick={() => chip && label(m.id, chip)}>
                  <span className="w-28 truncate font-mono">{m.file.split(" ")[0]}</span>
                  <span className={`flex-1 rounded px-1.5 py-0.5 ${v ? (ok ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-red-500/15 text-red-600") : "text-muted-foreground"}`}>
                    {v ? `${MW_TYPES.find((t) => t.id === v)?.label} ${ok ? "✔" : "✗"}` : "drop a type here"}
                  </span>
                </button>
              </DropZone>
            );
          })}
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 2. Payloads — install, then BE the victim and the attacker ================= */

function PayloadsWS(p: WorkspaceProps) {
  const s = st(p)?.pay;
  const [pass, setPass] = useState("");
  const [cmd, setCmd] = useState(C2_COMMANDS[0].id);
  const [emp, setEmp] = useState(EMPLOYEES[1].id);
  const installs = [
    { id: "keylogger", label: "Keylogger", icon: <KeyRound className="h-5 w-5" />, on: s?.keylogger },
    { id: "rat", label: "RAT", icon: <Radio className="h-5 w-5" />, on: s?.rat },
    { id: "rootkit", label: "Rootkit", icon: <Eye className="h-5 w-5" />, on: s?.rootkit },
    { id: "miner", label: "Cryptominer", icon: <Flame className="h-5 w-5" />, on: s?.miner },
    { id: "bomb", label: "Logic bomb", icon: <Bomb className="h-5 w-5" />, on: s?.bomb },
  ];
  const cpu = s?.miner ? 98 : 12;
  const procs = ["explorer.exe", "chrome.exe", "svchost.exe", "Teams.exe", ...(s?.miner ? ["xmrig.exe  (renamed: winupdate.exe)"] : [])];
  return (
    <div className="space-y-3">
      <Card title="Install a payload on Sara's PC" icon={<Skull className="h-4 w-4" />}>
        <div className="grid grid-cols-5 gap-1.5">
          {installs.map((x) => (
            <button
              key={x.id}
              type="button"
              disabled={p.busy}
              onClick={() => p.run(`pay run ${x.id}`)}
              className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] transition-colors hover:border-red-500/60 hover:bg-red-500/5 ${x.on ? "border-red-500/60 bg-red-500/10 text-red-700 dark:text-red-400" : ""}`}
            >
              {x.icon}
              {x.label}
              <span className="text-[9px]">{x.on ? "installed" : "install"}</span>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Sara: bank login (you type)" icon={<Landmark className="h-4 w-4" />}>
          <div className="space-y-1.5">
            <Input value="sara" readOnly className="h-8 text-xs" />
            <Input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="type any password" type="password" maxLength={30} className="h-8 text-xs" />
            <Button size="sm" className="w-full" disabled={p.busy || !pass} onClick={() => p.run(`pay type ${enc(pass)}`)}>
              Log in
            </Button>
          </div>
        </Card>

        <div className="rounded-lg border border-slate-700 bg-[#0d1117] p-3 text-slate-200">
          <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <Skull className="h-4 w-4 text-red-400" /> C2 console
            <span className={`ml-auto rounded px-1.5 text-[10px] ${s?.rat ? "bg-red-500/30 text-red-300" : "bg-slate-700 text-slate-400"}`}>{s?.rat ? "1 bot online" : "no bots"}</span>
          </div>
          <div className="space-y-1">
            {C2_COMMANDS.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2 font-mono text-[11px]">
                <input type="radio" name="c2" checked={cmd === c.id} onChange={() => setCmd(c.id)} />
                {c.label}
              </label>
            ))}
          </div>
          <Button size="sm" variant="destructive" className="mt-2 w-full" disabled={p.busy} onClick={() => p.run(`pay c2 ${cmd}`)}>
            <Send className="mr-1 h-3.5 w-3.5" /> Send to bot
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Task Manager" icon={<Cpu className="h-4 w-4" />}>
          <div className="mb-1 space-y-0.5 font-mono text-[10px]">
            {procs.map((x) => (
              <div key={x} className={x.startsWith("xmrig") ? "text-red-600" : ""}>{x}</div>
            ))}
          </div>
          <div className="mb-1.5">
            <div className="flex justify-between text-[10px]"><span>CPU</span><span className={cpu > 90 ? "font-bold text-red-600" : ""}>{cpu}%</span></div>
            <div className="h-1.5 rounded bg-muted"><div className={`h-1.5 rounded ${cpu > 90 ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${cpu}%` }} /></div>
          </div>
          <div className="flex flex-col gap-1">
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={p.busy} onClick={() => p.run("pay tasklist")}>Refresh</Button>
            <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={p.busy} onClick={() => p.run("pay offline")}>
              <HardDrive className="mr-1 h-3.5 w-3.5" /> Offline scan (clean USB)
            </Button>
          </div>
        </Card>
        <Card title="HR — offboarding" icon={<User className="h-4 w-4" />} className="md:col-span-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            Employee leaving:
            <select value={emp} onChange={(e) => setEmp(e.target.value)} className="h-8 rounded-md border bg-background px-2 text-xs">
              {EMPLOYEES.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </select>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run(`pay offboard ${emp}`)}>
              Disable account
            </Button>
          </div>
          {s?.offboarded.length ? <div className="mt-1 text-[11px] text-muted-foreground">Disabled: {s.offboarded.join(", ")}</div> : null}
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 4. Physical — distance slider, drag the card to the door, cooling switch ================= */

function PhysicalWS(p: WorkspaceProps) {
  const s = st(p)?.phys;
  const [cm, setCm] = useState(300);
  return (
    <div className="space-y-3">
      <Card title="In the lift — move the hidden reader closer" icon={<Radio className="h-4 w-4" />}>
        <div className="flex items-center gap-2">
          <Skull className="h-6 w-6 shrink-0 text-red-500" />
          <div className="relative h-6 flex-1 rounded bg-muted">
            <div className="absolute inset-y-0 left-0 rounded bg-amber-500/30" style={{ width: `${(100 / 400) * 100}%` }} />
            <div className="absolute inset-y-0 left-1 flex items-center text-[9px] text-amber-700">reader range ≈ 1 m</div>
            <div className="absolute top-0 h-6 w-1 rounded bg-foreground" style={{ left: `${(cm / 400) * 100}%` }} />
          </div>
          <User className="h-6 w-6 shrink-0" />
        </div>
        <input type="range" min={20} max={400} step={10} value={cm} onChange={(e) => setCm(Number(e.target.value))} className="mt-1 w-full" />
        <div className="flex items-center justify-between text-xs">
          <span>Distance to Sara: <b>{cm} cm</b></span>
          <Button size="sm" variant="outline" className="border-red-500/40 text-red-700 dark:text-red-400" disabled={p.busy} onClick={() => p.run(`phys skim ${cm}`)}>
            <Radio className="mr-1 h-3.5 w-3.5" /> Read badge
          </Button>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Clone & use the card" icon={<CreditCard className="h-4 w-4" />}>
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("phys clone")}>Write to blank card</Button>
          <div className="mt-2 flex items-center gap-3">
            {s?.cloned ? (
              <Draggable data="card">
                <CreditCard className="h-4 w-4 text-red-500" />
                <span>
                  cloned card
                  <span className="block font-mono text-[9px] text-muted-foreground">{s.card === "answer" ? "one-time answer" : "ID 04:A1:B3:C2"}</span>
                </span>
              </Draggable>
            ) : (
              <span className="text-[11px] text-muted-foreground">no card yet — read a badge, then write it</span>
            )}
            <span className="text-xs">→</span>
            <DropZone onDrop={() => p.run("phys door")} className="flex flex-col items-center px-3 py-2 text-center">
              <DoorClosed className="h-7 w-7" />
              <span className="text-[10px]">server-room reader</span>
              <button type="button" disabled={p.busy} onClick={() => p.run("phys door")} className="mt-0.5 text-[10px] text-primary underline">
                or tap here
              </button>
            </DropZone>
          </div>
        </Card>
        <Card title="Server room" icon={<Snowflake className="h-4 w-4" />}>
          <Toggle
            label="Cooling"
            sub={s?.coolingOff ? "OFF — the room is heating up" : "running"}
            checked={!s?.coolingOff}
            busy={p.busy}
            onChange={(on) => p.run(`phys cooling ${on ? "on" : "off"}`)}
          />
        </Card>
      </div>

      <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-2">
          <Toggle label="Smart badges (cryptoprocessor)" sub="the door sends a random challenge" checked={!!s?.smart} busy={p.busy} onChange={(on) => p.run(`phys set smart ${on ? "on" : "off"}`)} />
          <Toggle label="Environmental monitoring" sub="temperature alerts to the on-call engineer" checked={!!s?.envmon} busy={p.busy} onChange={(on) => p.run(`phys set envmon ${on ? "on" : "off"}`)} />
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 5. DDoS — size the botnet, choose the DNS query ================= */

function DdosWS(p: WorkspaceProps) {
  const s = st(p)?.ddos;
  const [bots, setBots] = useState(20);
  const [q, setQ] = useState("A");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="SYN flood" icon={<Zap className="h-4 w-4" />}>
          <div className="text-xs">Bots to use: <b>{bots}</b></div>
          <input type="range" min={10} max={2000} step={10} value={bots} onChange={(e) => setBots(Number(e.target.value))} className="w-full" />
          <div className="mb-2 text-[11px] text-muted-foreground">≈ {(bots * 240).toLocaleString()} SYN per second (each bot ~240/s)</div>
          <Button size="sm" variant="destructive" className="w-full" disabled={p.busy} onClick={() => p.run(`ddos syn ${bots}`)}>
            <Zap className="mr-1 h-3.5 w-3.5" /> SYN flood
          </Button>
        </Card>
        <Card title="Reflection via open DNS resolvers" icon={<Radar className="h-4 w-4" />}>
          <div className="mb-1 text-[11px] text-muted-foreground">Your bots send 60-byte queries with the SHOP&apos;s address as the source. Which question?</div>
          <div className="space-y-1">
            {DNS_QUERY_TYPES.map((t) => (
              <label key={t.id} className={`flex cursor-pointer items-center gap-2 rounded border px-2 py-1 text-xs ${q === t.id ? "border-primary bg-primary/5" : ""}`}>
                <input type="radio" name="qtype" checked={q === t.id} onChange={() => setQ(t.id)} />
                <span className="font-mono font-semibold">{t.id}</span> {t.label.replace(/^\w+ /, "")}
              </label>
            ))}
          </div>
          <Button size="sm" variant="destructive" className="mt-2 w-full" disabled={p.busy} onClick={() => p.run(`ddos amp ${q}`)}>
            Launch reflection
          </Button>
        </Card>
      </div>
      <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-2">
          <Toggle label="SYN cookies" sub="no memory used until the handshake completes" checked={!!s?.synCookies} busy={p.busy} onChange={(on) => p.run(`ddos set syncookies ${on ? "on" : "off"}`)} />
          <Toggle label="DDoS scrubbing service" sub="traffic cleaned upstream, before your link" checked={!!s?.scrubbing} busy={p.busy} onChange={(on) => p.run(`ddos set scrubbing ${on ? "on" : "off"}`)} />
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 6. On-path — forge the ARP reply, edit the ClientHello, edit HOSTS ================= */

function OnPathWS(p: WorkspaceProps) {
  const s = st(p)?.op;
  const [claim, setClaim] = useState(ARP_CLAIMS[1].ip);
  const [keep, setKeep] = useState<Record<string, boolean>>({ "1.3": true, "1.2": true, "1.0": true });
  const offered = ["1.3", "1.2", "1.0"].filter((v) => keep[v]).join(",");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Forge an ARP reply (attacker)" icon={<Skull className="h-4 w-4" />}>
          <div className="space-y-1.5 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-24 text-muted-foreground">“IP address</span>
              <select value={claim} onChange={(e) => setClaim(e.target.value)} className="h-7 flex-1 rounded border bg-background px-1 text-[11px]">
                {ARP_CLAIMS.map((c) => (
                  <option key={c.ip} value={c.ip}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-24 text-muted-foreground">is at MAC</span>
              <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-red-600">{LAN.attacker.mac}”</span>
            </div>
            <div className="text-[10px] text-muted-foreground">sent to: Sara ({LAN.victim.ip}) every 2 s</div>
          </div>
          <Button size="sm" variant="destructive" className="mt-2 w-full" disabled={p.busy} onClick={() => p.run(`op poison ${claim}`)}>
            <Send className="mr-1 h-3.5 w-3.5" /> Send forged reply
          </Button>
        </Card>
        <Card title="Sara's PC" icon={<Monitor className="h-4 w-4" />}>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("op arp")}>Show ARP table (arp -a)</Button>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("op login")}>
              <KeyRound className="mr-1 h-3.5 w-3.5" /> Sara logs in to the intranet (HTTP)
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Intercepted: Sara's ClientHello → bank.example" icon={<Landmark className="h-4 w-4" />}>
          <div className="mb-1 text-[11px] text-muted-foreground">Versions Sara offers (untick to remove them before forwarding):</div>
          <div className="flex flex-wrap gap-2">
            {(["1.3", "1.2", "1.0"] as const).map((v) => (
              <label key={v} className={`flex cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono text-xs ${keep[v] ? (v === "1.0" ? "border-red-500/50" : "border-emerald-500/50") : "line-through opacity-50"}`}>
                <input type="checkbox" checked={keep[v]} onChange={(e) => setKeep((k) => ({ ...k, [v]: e.target.checked }))} />
                TLS {v}
              </label>
            ))}
          </div>
          <Button size="sm" className="mt-2 w-full" disabled={p.busy} onClick={() => p.run(`op tls ${offered || "none"}`)}>
            Forward to the bank
          </Button>
        </Card>
        <Card title="C:\Windows\System32\drivers\etc\hosts" icon={<FileText className="h-4 w-4" />}>
          <div className="space-y-1 rounded bg-slate-900 p-1.5 font-mono text-[11px] text-slate-200">
            {HOSTS_LINES.filter((l) => s?.hosts.includes(l.id)).map((l) => (
              <div key={l.id} className="group flex items-center gap-2 rounded px-1 hover:bg-slate-800">
                <span className="flex-1 whitespace-pre">{l.text}</span>
                <button type="button" title="Delete this line" disabled={p.busy} onClick={() => p.run(`op hostsdel ${l.id}`)} className="rounded p-0.5 text-slate-400 hover:bg-red-500/30 hover:text-red-300">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-2">
          <Toggle label="Bank: only TLS 1.2 and 1.3" sub="old versions are refused" checked={!!s?.tls12} busy={p.busy} onChange={(on) => p.run(`op set tls12 ${on ? "on" : "off"}`)} />
          <Toggle label="Dynamic ARP Inspection (switch)" sub="forged ARP replies are dropped" checked={!!s?.dai} busy={p.busy} onChange={(on) => p.run(`op set dai ${on ? "on" : "off"}`)} />
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 7. Wireless — live Wi-Fi list, pick the target, pick the channel, flag the rogue ================= */

const Bars = ({ dbm }: { dbm: number }) => {
  const n = dbm > -45 ? 4 : dbm > -60 ? 3 : dbm > -70 ? 2 : 1;
  return (
    <span className="inline-flex items-end gap-0.5">
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={`w-1 rounded-sm ${i <= n ? "bg-foreground" : "bg-muted"}`} style={{ height: 3 + i * 3 }} />
      ))}
    </span>
  );
};

function WirelessWS(p: WorkspaceProps) {
  const s = st(p)?.wifi;
  const [target, setTarget] = useState(WIFI_CLIENTS[1].id);
  const [ch, setCh] = useState(11);
  return (
    <div className="space-y-3">
      <Card title="Wi-Fi networks" icon={<Wifi className="h-4 w-4" />}>
        <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("wifi scan")}>
          <Radar className="mr-1 h-3.5 w-3.5" /> Scan
        </Button>
        {s?.scanned && (
          <div className="mt-2 space-y-1">
            {APS.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded border px-2 py-1 text-[11px]">
                <Bars dbm={a.signal} />
                <span className="w-28 font-semibold">{a.ssid}</span>
                <span className="font-mono text-muted-foreground">{a.bssid}</span>
                <span className="ml-auto">ch {a.ch}</span>
                <span className="w-16 text-right text-muted-foreground">{a.signal} dBm</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Deauthentication attack" icon={<Skull className="h-4 w-4" />}>
          <div className="mb-1 text-[11px] text-muted-foreground">Target device:</div>
          <div className="space-y-1">
            {WIFI_CLIENTS.map((c) => (
              <label key={c.id} className={`flex cursor-pointer items-center gap-2 rounded border px-2 py-1 text-xs ${target === c.id ? "border-primary bg-primary/5" : ""}`}>
                <input type="radio" name="target" checked={target === c.id} onChange={() => setTarget(c.id)} />
                <span className="font-mono">{c.label}</span>
              </label>
            ))}
          </div>
          <Button size="sm" variant="destructive" className="mt-2 w-full" disabled={p.busy} onClick={() => p.run(`wifi deauth ${target}`)}>
            Send deauth frames
          </Button>
        </Card>
        <Card title="Radio jammer" icon={<Zap className="h-4 w-4" />}>
          <div className="mb-1 text-[11px] text-muted-foreground">Channel to flood with noise:</div>
          <div className="flex overflow-hidden rounded-md border text-xs">
            {[1, 6, 11].map((c) => (
              <button key={c} type="button" onClick={() => setCh(c)} className={`flex-1 px-3 py-1 ${ch === c ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                ch {c}
              </button>
            ))}
          </div>
          <Button size="sm" variant="destructive" className="mt-2 w-full" disabled={p.busy} onClick={() => p.run(`wifi jam ${ch}`)}>
            Jam channel {ch}
          </Button>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Wireless IDS" icon={<ScanSearch className="h-4 w-4" />}>
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("wifi wids")}>Run WIDS</Button>
          {s?.widsRan && (
            <div className="mt-2 space-y-1">
              {APS.map((a) => (
                <div key={a.id} className="flex items-center gap-2 text-[11px]">
                  <span className="font-mono">{a.bssid}</span>
                  <span className="text-muted-foreground">{a.ssid}</span>
                  <Button
                    size="sm"
                    variant={s.flagged.includes(a.bssid) ? "destructive" : "outline"}
                    className="ml-auto h-6 px-2 text-[10px]"
                    disabled={p.busy}
                    onClick={() => p.run(`wifi flag ${a.bssid}`)}
                  >
                    {s.flagged.includes(a.bssid) ? "Rogue ✓" : "Flag rogue"}
                  </Button>
                </div>
              ))}
              <div className="mt-1 rounded bg-muted/50 p-1.5 text-[10px]">
                <b>IT inventory (installed APs):</b> {AP_INVENTORY.join(" · ")}
              </div>
            </div>
          )}
        </Card>
        <Card title="Defences" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="space-y-1.5">
            <Toggle label="802.11w Protected Management Frames" sub="deauth frames must be signed" checked={!!s?.pmf} busy={p.busy} onChange={(on) => p.run(`wifi set pmf ${on ? "on" : "off"}`)} />
            <Toggle label="WPA3-Enterprise" sub="the laptop checks the network's certificate" checked={!!s?.enterprise} busy={p.busy} onChange={(on) => p.run(`wifi set enterprise ${on ? "on" : "off"}`)} />
          </div>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

export const ATTACK_WORKSPACES: Record<string, React.FC<WorkspaceProps>> = {
  "mw-types": MwTypesWS,
  "mw-payloads": PayloadsWS,
  physical: PhysicalWS,
  ddos: DdosWS,
  onpath: OnPathWS,
  wireless: WirelessWS,
};
