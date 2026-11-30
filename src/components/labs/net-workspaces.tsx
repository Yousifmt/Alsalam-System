"use client";

/* =========================================================
 * Interactive workspaces for the Lesson 5 network lab.
 * No terminal: students drag, click and choose. Every action
 * runs the network simulator behind the scenes (run(cmd)), so
 * task checks and animations work exactly like the shell labs.
 * ========================================================= */

import React, { useState } from "react";
import {
  ArrowUp,
  Cable,
  Cloud,
  Eye,
  KeyRound,
  Laptop,
  Lock,
  Network,
  Plug,
  Send,
  Server,
  ShieldCheck,
  Trash2,
  Unlock,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { fromUtf8 } from "@/lib/labs/crypto";
import { HOSTS, ZONES, type NetState, type Rule, type Zone } from "@/lib/labs/net-sim";
import type { ShellEnv, TermLine } from "@/lib/labs/types";

export interface WorkspaceProps {
  run: (cmd: string) => Promise<void>;
  busy: boolean;
  env?: ShellEnv;
  /** output of the last action */
  output: TermLine[];
}

/* ---------------- shared bits ---------------- */

export const Card = ({ title, icon, children, className = "" }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <div className={`rounded-lg border bg-background p-3 ${className}`}>
    <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
      {icon}
      {title}
    </div>
    {children}
  </div>
);

const COLORS: Record<TermLine["kind"], string> = {
  cmd: "text-slate-400",
  out: "text-slate-200",
  err: "text-red-400",
  ok: "text-emerald-400",
  info: "text-sky-400",
};

export function ResultBox({ lines }: { lines: TermLine[] }) {
  const shown = lines.filter((l) => l.kind !== "cmd");
  if (!shown.length) return null;
  return (
    <div className="mt-3 max-h-40 overflow-y-auto rounded-md border border-slate-700 bg-[#0d1117] p-2 font-mono text-[11px] leading-relaxed">
      <div className="mb-1 text-[10px] uppercase tracking-wide text-slate-500">Result</div>
      {shown.map((l, i) => (
        <div key={i} className={`whitespace-pre-wrap break-all ${COLORS[l.kind]}`}>
          {l.text}
        </div>
      ))}
    </div>
  );
}

const st = (env?: ShellEnv) => env?.state as NetState | undefined;

/* ================= 1. Zones ================= */

const DEVICES: { name: string; desc: string }[] = [
  { name: "pc2", desc: "Employee PC" },
  { name: "db", desc: "Customer database" },
  { name: "web", desc: "Public website" },
  { name: "jump", desc: "Admin jump server" },
];
const ZONE_ORDER: Exclude<Zone, "internet">[] = ["clients", "servers", "dmz", "mgmt"];

function ZonesWS({ run, busy, env, output }: WorkspaceProps) {
  const s = st(env);
  const placed = s?.placed ?? {};
  const [picked, setPicked] = useState<string | null>(null);
  const drop = (zone: string, host?: string) => {
    const h = host ?? picked;
    if (!h || busy) return;
    setPicked(null);
    run(`assign ${h} ${zone}`);
  };

  return (
    <div>
      <Card title="Devices to place" icon={<Network className="h-4 w-4" />}>
        <p className="mb-2 text-xs text-muted-foreground">Drag a device onto a zone (or click it, then click a zone).</p>
        <div className="flex flex-wrap gap-2">
          {DEVICES.filter((d) => !placed[d.name]).map((d) => (
            <button
              key={d.name}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", d.name)}
              onClick={() => setPicked(picked === d.name ? null : d.name)}
              className={`flex cursor-grab items-center gap-1.5 rounded-md border px-2 py-1 text-xs active:cursor-grabbing ${
                picked === d.name ? "border-primary bg-primary/10" : "bg-muted/40 hover:bg-muted"
              }`}
            >
              {d.name === "pc2" ? <Laptop className="h-3.5 w-3.5" /> : <Server className="h-3.5 w-3.5" />}
              <b>{d.name}</b> <span className="text-muted-foreground">{d.desc}</span>
            </button>
          ))}
          {DEVICES.every((d) => placed[d.name]) && <span className="text-xs text-emerald-600">All devices placed ✓</span>}
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {ZONE_ORDER.map((z) => {
          const members = HOSTS.filter((h) => (h.name === "you" && z === "clients") || placed[h.name] === z);
          return (
            <div
              key={z}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                drop(z, e.dataTransfer.getData("text/plain"));
              }}
              onClick={() => picked && drop(z)}
              className={`rounded-lg border-2 border-dashed p-2 text-xs transition-colors ${picked ? "cursor-pointer border-primary/60 bg-primary/5" : ""}`}
            >
              <div className="flex items-center justify-between">
                <b>{ZONES[z].label}</b>
                <span className="text-muted-foreground">VLAN {ZONES[z].vlan}</span>
              </div>
              <div className="font-mono text-[10px] text-muted-foreground">{ZONES[z].cidr}</div>
              <div className="mt-1 flex min-h-6 flex-wrap gap-1">
                {members.map((m) => (
                  <span key={m.name} className="rounded bg-muted px-1.5 py-0.5">
                    {m.name} <span className="text-muted-foreground">{m.ip}</span>
                  </span>
                ))}
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="mt-1 h-6 px-2 text-[11px]"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  run(`ipcalc ${ZONES[z].cidr}`);
                }}
              >
                Subnet info
              </Button>
            </div>
          );
        })}
      </div>

      <Card title="Ping from your PC (10.0.10.11)" icon={<Send className="h-4 w-4" />} className="mt-3">
        <div className="flex flex-wrap gap-2">
          {["pc2", "db", "web"].map((h) => (
            <Button key={h} size="sm" variant="outline" disabled={busy} onClick={() => run(`ping ${h === "pc2" ? "10.0.10.12" : h === "db" ? "10.0.20.5" : "10.0.30.10"}`)}>
              Ping {h}
            </Button>
          ))}
        </div>
      </Card>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= 2. Ports & switch ================= */

function PortsWS({ run, busy, env, output }: WorkspaceProps) {
  const s = st(env);
  const web = HOSTS.find((h) => h.name === "web")!;
  const closedIdx = (p: number) => (s?.rules ?? []).findIndex((r) => r.action === "DROP" && r.dst === web.ip && r.dport === p);
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");

  return (
    <div className="space-y-3">
      <Card title="Web server 10.0.30.10 — services" icon={<Server className="h-4 w-4" />}>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {Object.entries(web.ports).map(([p, svc]) => {
            const idx = closedIdx(Number(p));
            const closed = idx !== -1;
            return (
              <label key={p} className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-xs ${closed ? "bg-muted/40" : ""}`}>
                <span>
                  <b className="font-mono">{p}</b> {svc}
                  <span className={`ml-1 text-[10px] ${closed ? "text-muted-foreground" : "text-amber-600"}`}>{closed ? "closed" : "open"}</span>
                </span>
                <Switch
                  checked={!closed}
                  disabled={busy}
                  onCheckedChange={(open) =>
                    run(open ? `iptables -D FORWARD ${idx + 1}` : `iptables -I FORWARD -d ${web.ip} -p tcp --dport ${p} -j DROP`)
                  }
                />
              </label>
            );
          })}
        </div>
        <Button size="sm" className="mt-2" disabled={busy} onClick={() => run("nmap 10.0.30.10")}>
          <Eye className="mr-1 h-4 w-4" /> Scan ports
        </Button>
      </Card>

      <Card title="Switch — port security" icon={<Cable className="h-4 w-4" />}>
        <div className="mb-2 flex gap-1 rounded-md bg-slate-900 p-1.5">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((p) => (
            <div
              key={p}
              className={`flex h-6 flex-1 items-center justify-center rounded-sm text-[10px] ${
                s?.errDisabled.includes(p) ? "bg-red-500 text-white" : p === 7 ? "bg-amber-500/80 text-black" : "bg-slate-700 text-slate-200"
              }`}
              title={p === 7 ? "Port 7: only the printer's MAC is allowed" : undefined}
            >
              {p}
            </div>
          ))}
        </div>
        <p className="mb-2 text-xs text-muted-foreground">Port 7 allows only the printer (MAC 00:1b:a9:44:7c:10).</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run("plug printer 7")}>
            <Plug className="mr-1 h-4 w-4" /> Plug printer → 7
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run("plug rogue-laptop 7")}>
            <Laptop className="mr-1 h-4 w-4" /> Plug rogue laptop → 7
          </Button>
        </div>
      </Card>

      <Card title="802.1X sign-in" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">
          <Input className="h-8 w-32" placeholder="username" value={user} onChange={(e) => setUser(e.target.value)} />
          <Input className="h-8 w-40" placeholder="password" type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
          <Button size="sm" disabled={busy || !user || !pass} onClick={() => run(`8021x-login ${user.trim()} '${pass.replace(/'/g, "")}'`)}>
            Sign in
          </Button>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">Lab account: alice / Welcome#2026</p>
      </Card>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= 3. Firewall ================= */

const SRC_OPTS = [
  { label: "Any", value: "" },
  { label: "Clients 10.0.10.0/24", value: "10.0.10.0/24" },
  { label: "Management 10.0.99.0/24", value: "10.0.99.0/24" },
];
const DST_OPTS = [
  { label: "web 10.0.30.10", value: "10.0.30.10" },
  { label: "db 10.0.20.5", value: "10.0.20.5" },
  { label: "DMZ 10.0.30.0/24", value: "10.0.30.0/24" },
];
const PORTS = [80, 443, 22, 3306, 23];

/* final mission: the new file server, the infected pc2 and SMB (445) */
const FINAL_SRC = [
  { label: "Any", value: "" },
  { label: "Clients 10.0.10.0/24", value: "10.0.10.0/24" },
  { label: "pc2 10.0.10.12", value: "10.0.10.12" },
  { label: "Management 10.0.99.0/24", value: "10.0.99.0/24" },
];
const FINAL_DST = [
  { label: "files 10.0.20.6", value: "10.0.20.6" },
  { label: "db 10.0.20.5", value: "10.0.20.5" },
  { label: "Servers 10.0.20.0/24", value: "10.0.20.0/24" },
  { label: "web 10.0.30.10", value: "10.0.30.10" },
];
const FINAL_PORTS = [445, 22, 3306, 80, 443];
const FINAL_TEST_SRC = [
  { label: "Your PC 10.0.10.11", value: "10.0.10.11" },
  { label: "pc2 10.0.10.12", value: "10.0.10.12" },
  { label: "Internet 203.0.113.7", value: "203.0.113.7" },
];
const FINAL_TEST_DST = [
  { label: "files 10.0.20.6", value: "10.0.20.6" },
  { label: "db 10.0.20.5", value: "10.0.20.5" },
  { label: "web 10.0.30.10", value: "10.0.30.10" },
];

const Select = ({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: React.ReactNode }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 rounded-md border bg-background px-2 text-xs">
    {children}
  </select>
);

const ruleCmd = (r: Rule, verb: "-A" | "-I") =>
  `iptables ${verb} FORWARD ${r.src ? `-s ${r.src} ` : ""}${r.dst ? `-d ${r.dst} ` : ""}-p ${r.proto ?? "tcp"}${r.dport ? ` --dport ${r.dport}` : ""} -j ${r.action}`;

function FirewallWS({ run, busy, env, output, final = false }: WorkspaceProps & { final?: boolean }) {
  const rules = st(env)?.rules ?? [];
  const srcOpts = final ? FINAL_SRC : SRC_OPTS;
  const dstOpts = final ? FINAL_DST : DST_OPTS;
  const ports = final ? FINAL_PORTS : PORTS;
  const testSrc = final ? FINAL_TEST_SRC : [{ label: "Internet 203.0.113.7", value: "203.0.113.7" }, { label: "Client 10.0.10.11", value: "10.0.10.11" }];
  const testDst = final ? FINAL_TEST_DST : [{ label: "web 10.0.30.10", value: "10.0.30.10" }, { label: "db 10.0.20.5", value: "10.0.20.5" }];
  const [src, setSrc] = useState("");
  const [dst, setDst] = useState(final ? "10.0.20.6" : "10.0.30.10");
  const [port, setPort] = useState(final ? "445" : "443");
  const [action, setAction] = useState<"ACCEPT" | "DROP">("ACCEPT");
  const [tSrc, setTSrc] = useState(final ? "10.0.10.11" : "203.0.113.7");
  const [tDst, setTDst] = useState(final ? "10.0.20.6" : "10.0.30.10");
  const [tPort, setTPort] = useState(final ? "445" : "443");

  const moveTop = async (i: number) => {
    // copy the rule FIRST: `rules` is the live simulator list, so after the
    // delete, rules[i] is already the next rule (or undefined for the last one)
    const rule = { ...rules[i] };
    await run(`iptables -D FORWARD ${i + 1}`);
    await run(ruleCmd(rule, "-I"));
  };

  return (
    <div className="space-y-3">
      <Card title="Rules (checked top → bottom)" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="overflow-hidden rounded-md border text-xs">
          <div className="grid grid-cols-[1.5rem_1fr_1fr_3rem_4rem_3.5rem] gap-1 bg-muted/50 px-2 py-1 font-semibold">
            <span>#</span><span>Source</span><span>Destination</span><span>Port</span><span>Action</span><span />
          </div>
          {rules.map((r, i) => (
            <div key={i} className="grid grid-cols-[1.5rem_1fr_1fr_3rem_4rem_3.5rem] items-center gap-1 border-t px-2 py-1">
              <span className="text-muted-foreground">{i + 1}</span>
              <span className="truncate font-mono">{r.src ?? "any"}</span>
              <span className="truncate font-mono">{r.dst ?? "any"}</span>
              <span className="font-mono">{r.dport ?? "all"}</span>
              <span className={r.action === "ACCEPT" ? "font-semibold text-emerald-600" : "font-semibold text-red-600"}>
                {r.action === "ACCEPT" ? "ALLOW" : "DENY"}
              </span>
              <span className="flex gap-0.5">
                <button disabled={busy || i === 0} onClick={() => moveTop(i)} title="Move to top" className="rounded p-0.5 hover:bg-muted disabled:opacity-30">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button disabled={busy} onClick={() => run(`iptables -D FORWARD ${i + 1}`)} title="Delete" className="rounded p-0.5 hover:bg-muted">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
          ))}
          <div className="border-t bg-muted/30 px-2 py-1 text-muted-foreground">* everything else → DENY (implicit deny)</div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Select value={src} onChange={setSrc}>{srcOpts.map((o) => <option key={o.label} value={o.value}>{o.label}</option>)}</Select>
          <span className="text-xs">→</span>
          <Select value={dst} onChange={setDst}>{dstOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
          <Select value={port} onChange={setPort}>{ports.map((p) => <option key={p} value={p}>port {p}</option>)}</Select>
          <Select value={action} onChange={(v) => setAction(v as "ACCEPT" | "DROP")}>
            <option value="ACCEPT">ALLOW</option>
            <option value="DROP">DENY</option>
          </Select>
          <Button size="sm" disabled={busy} onClick={() => run(ruleCmd({ src: src || undefined, dst, proto: "tcp", dport: Number(port), action }, "-A"))}>
            Add rule
          </Button>
        </div>
      </Card>

      <Card title="Test traffic" icon={<Send className="h-4 w-4" />}>
        <div className="flex flex-wrap items-center gap-1.5">
          <Select value={tSrc} onChange={setTSrc}>{testSrc.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
          <span className="text-xs">→</span>
          <Select value={tDst} onChange={setTDst}>{testDst.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
          <Select value={tPort} onChange={setTPort}>{ports.map((p) => <option key={p} value={p}>port {p}</option>)}</Select>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(`packet-tracer ${tSrc} ${tDst} tcp ${tPort}`)}>
            Send packet
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("conntrack -L")}>
            State table
          </Button>
        </div>
      </Card>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= 4. IDS / IPS ================= */

function SensorWS({ run, busy, env, output }: WorkspaceProps) {
  const s = st(env);
  const mode = s?.sensor ?? "none";
  const alerts = env?.files["/var/log/suricata/fast.log"] ? fromUtf8(env.files["/var/log/suricata/fast.log"]).split("\n").filter(Boolean) : [];
  const place = (m: "ids" | "ips") => !busy && mode !== m && run(`sensor mode ${m}`);

  const Slot = ({ m, label }: { m: "ids" | "ips"; label: string }) => (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        place(m);
      }}
      onClick={() => place(m)}
      className={`flex h-12 w-32 cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed text-[10px] ${
        mode === m ? "border-emerald-500 bg-emerald-500/10" : "hover:bg-muted"
      }`}
    >
      {mode === m ? (
        <span
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", "sensor")}
          className="flex cursor-grab items-center gap-1 text-xs font-semibold"
        >
          <ShieldCheck className="h-4 w-4" /> {m.toUpperCase()}
        </span>
      ) : (
        <span className="text-muted-foreground">drop sensor here</span>
      )}
      <span className="text-muted-foreground">{label}</span>
    </div>
  );

  return (
    <div className="space-y-3">
      <Card title="Place the sensor" icon={<ShieldCheck className="h-4 w-4" />}>
        {mode === "none" && (
          <div
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", "sensor")}
            className="mb-2 inline-flex cursor-grab items-center gap-1 rounded-md border bg-amber-500/10 px-2 py-1 text-xs font-semibold"
          >
            <ShieldCheck className="h-4 w-4" /> Sensor (drag me)
          </div>
        )}
        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1"><Cloud className="h-4 w-4" /> Internet</span>
          <span>→</span>
          <span className="rounded border px-1.5 py-0.5">Firewall</span>
          <span>→</span>
          <Slot m="ips" label="Inline" />
          <span>→</span>
          <span className="flex items-center gap-1"><Server className="h-4 w-4" /> web</span>
        </div>
        <div className="ml-[7.5rem] mt-1 flex items-start gap-2">
          <div className="h-6 border-l-2 border-dashed border-sky-500" />
          <Slot m="ids" label="TAP / SPAN (copy)" />
        </div>
      </Card>

      <Card title="Traffic" icon={<Send className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run("curl http://www.corp.example/")}>Send normal request</Button>
          <Button size="sm" variant="destructive" disabled={busy || mode === "none"} onClick={() => run("curl http://www.corp.example/../../etc/passwd")}>
            <Zap className="mr-1 h-4 w-4" /> Send attack
          </Button>
        </div>
        {alerts.length > 0 && (
          <div className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-2 text-[11px]">
            <b>Sensor alerts ({alerts.length})</b>
            {alerts.slice(-3).map((a, i) => (
              <div key={i} className="truncate font-mono">{a}</div>
            ))}
          </div>
        )}
      </Card>

      <Card title="If the IPS fails…" icon={<Zap className="h-4 w-4" />}>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {(["open", "close"] as const).map((f) => (
            <label key={f} className="flex cursor-pointer items-center gap-1">
              <input type="radio" checked={s?.failMode === f} disabled={busy} onChange={() => run(`sensor failmode ${f}`)} />
              {f === "open" ? "Fail-open (keep traffic flowing)" : "Fail-closed (block everything)"}
            </label>
          ))}
          <Button size="sm" variant="outline" disabled={busy || mode !== "ips"} onClick={() => run("sensor crash")}>
            Crash the IPS
          </Button>
        </div>
      </Card>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= 5. Proxy / WAF / LB ================= */

function WebWS({ run, busy, env, output }: WorkspaceProps) {
  const s = st(env);
  const [site, setSite] = useState("news.example");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Forward proxy" icon={<Network className="h-4 w-4" />}>
          <Select value={site} onChange={setSite}>
            <option value="news.example">news.example</option>
            <option value="casino.example">casino.example</option>
          </Select>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(`curl http://${site}`)}>Direct</Button>
            <Button size="sm" disabled={busy} onClick={() => run(`curl -x http://proxy.corp.example:3128 http://${site}`)}>Via proxy</Button>
          </div>
        </Card>
        <Card title="WAF → shop" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run('curl "https://shop.corp.example/item?id=1"')}>Normal request</Button>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => run(`curl "https://shop.corp.example/item?id=1' OR '1'='1"`)}>
              Send SQL injection
            </Button>
          </div>
        </Card>
        <Card title="Load balancer" icon={<Server className="h-4 w-4" />}>
          <div className="mb-2 flex gap-1">
            {["web1", "web2", "web3"].map((n) => (
              <span key={n} className={`rounded px-1.5 py-0.5 text-[11px] ${s?.lbDown.includes(n) ? "bg-red-500/15 text-red-600 line-through" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"}`}>
                {n}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" disabled={busy} onClick={() => run("curl http://lb.corp.example")}>Send request</Button>
            <Button size="sm" variant="outline" disabled={busy || !!s?.lbDown.includes("web2")} onClick={() => run("lbctl stop web2")}>
              Crash web2
            </Button>
          </div>
        </Card>
      </div>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= 6. VPN ================= */

function VpnWS({ run, busy, env, output }: WorkspaceProps) {
  const s = st(env);
  const up = !!s?.ipsecUp;
  return (
    <div className="space-y-3">
      <Card title="Site-to-site VPN: HQ ↔ Branch" icon={up ? <Lock className="h-4 w-4 text-emerald-600" /> : <Unlock className="h-4 w-4" />}>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded border px-2 py-1"><Server className="mr-1 inline h-3.5 w-3.5" />HQ</span>
          <div className={`h-2 flex-1 rounded-full ${up ? (s?.ipsecProto === "esp" ? "bg-emerald-500" : "bg-amber-400") : "bg-muted"}`} />
          <span className="rounded border px-2 py-1"><Server className="mr-1 inline h-3.5 w-3.5" />Branch</span>
        </div>
        <p className="mt-1 text-center text-[11px] text-muted-foreground">
          {up ? `Tunnel UP · ${s?.ipsecProto.toUpperCase()}` : "No tunnel — traffic crosses the Internet as-is"}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold">Protocol:</span>
          {(["ah", "esp"] as const).map((p) => (
            <label key={p} className="flex cursor-pointer items-center gap-1">
              <input type="radio" checked={s?.ipsecProto === p} disabled={busy} onChange={() => run(`ipsec proto ${p}`)} />
              {p === "ah" ? "AH (sign only)" : "ESP (sign + encrypt)"}
            </label>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => run(up ? "ipsec down site-b" : "ipsec up site-b")}>
            {up ? "Disconnect tunnel" : "Connect tunnel"}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run("tcpdump -i wan")}>
            <Eye className="mr-1 h-4 w-4" /> Eavesdrop
          </Button>
        </div>
      </Card>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= 7. SSH / jump server ================= */

function SshWS({ run, busy, env, output }: WorkspaceProps) {
  const s = st(env);
  const hasKey = !!env?.files["admin_key"];
  const installed = !!s?.authorized.includes("jump:admin_key");
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Your SAW 10.0.99.20" icon={<Laptop className="h-4 w-4" />}>
          <div className="mb-2 text-[11px]">
            <KeyRound className={`mr-1 inline h-3.5 w-3.5 ${hasKey ? "text-amber-500" : "text-muted-foreground"}`} />
            {hasKey ? "admin_key + admin_key.pub" : "no SSH key yet"}
          </div>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant="outline" disabled={busy || hasKey} onClick={() => run("ssh-keygen -t ed25519 -f admin_key")}>
              Generate key pair
            </Button>
            <Button size="sm" variant="outline" disabled={busy || !hasKey || installed} onClick={() => run("ssh-copy-id -i admin_key.pub admin@jump.corp.example")}>
              Install public key on jump
            </Button>
          </div>
        </Card>
        <Card title="Jump server 10.0.99.10" icon={<Server className="h-4 w-4" />}>
          <div className="mb-2 text-[11px] text-muted-foreground">{installed ? "your key is authorized ✓" : "password login only"}</div>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" disabled={busy} onClick={() => run("ssh admin@jump.corp.example")}>Connect (password)</Button>
            <Button size="sm" disabled={busy || !installed} onClick={() => run("ssh -i admin_key admin@jump.corp.example")}>Connect (key)</Button>
          </div>
        </Card>
        <Card title="Database server 10.0.20.5" icon={<Server className="h-4 w-4" />}>
          <div className="mb-2 text-[11px] text-muted-foreground">accepts SSH only from the jump server</div>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run("ssh admin@db.corp.example")}>Connect directly</Button>
            <Button size="sm" disabled={busy} onClick={() => run("ssh -J admin@jump.corp.example admin@db.corp.example")}>Connect via jump</Button>
          </div>
        </Card>
      </div>
      <ResultBox lines={output} />
    </div>
  );
}

/* ================= Final mission: the panels it needs, as tabs ================= */

function NetFinalWS(p: WorkspaceProps) {
  const tabs = [
    { id: "firewall", label: "Firewall" },
    { id: "vpn", label: "VPN" },
    { id: "sensor", label: "Sensor" },
  ] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("firewall");
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1 border-b pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${tab === t.id ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/70"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "firewall" ? <FirewallWS {...p} final /> : tab === "vpn" ? <VpnWS {...p} /> : <SensorWS {...p} />}
    </div>
  );
}

export const NET_WORKSPACES: Record<string, React.FC<WorkspaceProps>> = {
  "net-final": NetFinalWS,
  zones: ZonesWS,
  ports: PortsWS,
  firewall: FirewallWS,
  sensor: SensorWS,
  web: WebWS,
  vpn: VpnWS,
  ssh: SshWS,
};
