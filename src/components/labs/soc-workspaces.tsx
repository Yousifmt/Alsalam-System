"use client";

/* =========================================================
 * Interactive workspaces for the Lessons 11–12 SOC lab.
 * Every click runs the SOC simulator behind the scenes, so
 * step checks and animations work like the other labs.
 * ========================================================= */

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bug,
  CheckCircle2,
  Database,
  FileText,
  Globe,
  HardDrive,
  HeartPulse,
  Inbox,
  Lock,
  Mail,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Siren,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, ResultBox, type WorkspaceProps } from "@/components/labs/net-workspaces";
import {
  ALERTS,
  CASE_ACCOUNTS,
  CASE_EVENTS,
  CASE_HOSTS,
  CASE_IOCS,
  CASE_SNAPSHOTS,
  RULE_CONDITIONS,
  RULE_RESPONSES,
  RULE_SOURCES,
  DNS_CATEGORIES,
  EMAILS,
  FAIL_COUNTS,
  IOCS,
  IR_PHASES,
  LOGS,
  NETFLOW,
  SANDBOX_TIMELINE,
  SCAP_CHECKS,
  SERVICES,
  SIEM_SOURCES,
  TLS_VERSIONS,
  TRAPS,
  VOLATILITY,
  type SocState,
} from "@/lib/labs/soc-sim";

const st = (p: WorkspaceProps) => p.env?.state as SocState | undefined;

const Mark = ({ ok }: { ok: boolean | undefined }) =>
  ok === undefined ? null : ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="h-4 w-4 shrink-0 text-red-500" />;

/** Build an ordered list by clicking (or dragging) items — used for IR phases and volatility. */
function OrderBuilder({
  items,
  busy,
  onCheck,
  done,
}: {
  items: string[];
  busy: boolean;
  onCheck: (order: string[]) => void;
  done: boolean;
}) {
  // fixed shuffle so the answer is never pre-arranged
  const [pool] = useState(() => [...items].sort((a, b) => (a.length * 7 + a.charCodeAt(0)) % 11 - (b.length * 7 + b.charCodeAt(0)) % 11));
  const [seq, setSeq] = useState<string[]>([]);
  const add = (x: string) => items.includes(x) && setSeq((s) => (s.includes(x) ? s : [...s, x]));
  const move = (i: number, d: -1 | 1) =>
    setSeq((s) => {
      const n = [...s];
      const j = i + d;
      if (j < 0 || j >= n.length) return s;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <div className="mb-1 text-xs text-muted-foreground">Click (or drag) in order →</div>
        <div className="flex flex-wrap gap-1.5">
          {pool.filter((x) => !seq.includes(x)).map((x) => (
            <button
              key={x}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", x)}
              onClick={() => add(x)}
              className="cursor-grab rounded-md border bg-muted/40 px-2 py-1 text-xs hover:bg-muted"
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.getData("text/plain"));
        }}
        className={`min-h-24 rounded-md border-2 border-dashed p-2 ${done ? "border-emerald-500 bg-emerald-500/5" : ""}`}
      >
        {seq.length === 0 && <div className="text-center text-xs text-muted-foreground">drop here (1 → {items.length})</div>}
        {seq.map((x, i) => (
          <div key={x} className="mb-1 flex items-center gap-1 rounded bg-background px-1.5 py-0.5 text-xs">
            <span className="w-4 font-bold text-muted-foreground">{i + 1}</span>
            <span className="flex-1">{x}</span>
            <button onClick={() => move(i, -1)} className="rounded p-0.5 hover:bg-muted"><ArrowUp className="h-3 w-3" /></button>
            <button onClick={() => move(i, 1)} className="rounded p-0.5 hover:bg-muted"><ArrowDown className="h-3 w-3" /></button>
            <button onClick={() => setSeq((s) => s.filter((y) => y !== x))} className="rounded p-0.5 hover:bg-muted"><XCircle className="h-3 w-3" /></button>
          </div>
        ))}
        <div className="mt-1 flex gap-1.5">
          <Button size="sm" disabled={busy || seq.length !== items.length} onClick={() => onCheck(seq)}>Check order</Button>
          <Button size="sm" variant="ghost" onClick={() => setSeq([])}><RotateCcw className="h-3.5 w-3.5" /></Button>
        </div>
      </div>
    </div>
  );
}

const Choice = ({ options, busy, onPick, picked }: { options: { id: string; label: string }[]; busy: boolean; onPick: (id: string) => void; picked?: string }) => (
  <div className="flex flex-col gap-1.5">
    {options.map((o) => (
      <Button key={o.id} size="sm" variant={picked === o.id ? "default" : "outline"} className="h-auto justify-start whitespace-normal py-1.5 text-left" disabled={busy} onClick={() => onPick(o.id)}>
        {o.label}
      </Button>
    ))}
  </div>
);

/* ================= 1. Protocols ================= */

function ProtocolsWS(p: WorkspaceProps) {
  const s = st(p);
  return (
    <div className="space-y-3">
      <Card title="Services on srv01" icon={<Database className="h-4 w-4" />}>
        <div className="space-y-1.5">
          {SERVICES.map((svc) => {
            const chosen = s?.protos[svc.id];
            return (
              <div key={svc.id} className="flex flex-wrap items-center gap-2 rounded-md border px-2 py-1 text-xs">
                <span className="w-32 font-medium">{svc.label}</span>
                <span className={`rounded px-1.5 py-0.5 font-mono ${chosen ? "bg-muted text-muted-foreground line-through" : "bg-red-500/15 text-red-600"}`}>
                  {svc.insecure} :{svc.port}
                </span>
                <span>→</span>
                <select
                  className="h-7 rounded-md border bg-background px-1.5 text-xs"
                  value={chosen ?? ""}
                  disabled={p.busy}
                  onChange={(e) => e.target.value && p.run(`proto ${svc.id} ${e.target.value}`)}
                >
                  <option value="">choose…</option>
                  {[...svc.options].sort().map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
                <Mark ok={chosen ? true : undefined} />
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="Web server TLS versions" icon={<Lock className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-3">
          {TLS_VERSIONS.map((v) => (
            <label key={v} className="flex items-center gap-1.5 text-xs">
              <Switch checked={!!s?.tls[v]} disabled={p.busy} onCheckedChange={(on) => p.run(`tls ${v} ${on ? "on" : "off"}`)} />
              <span className={["TLS1.2", "TLS1.3"].includes(v) ? "" : "text-red-600"}>{v}</span>
            </label>
          ))}
        </div>
      </Card>
      <Button disabled={p.busy} onClick={() => p.run("sniff")}><Search className="mr-1 h-4 w-4" /> Sniff the network</Button>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 2. Email ================= */

function EmailWS(p: WorkspaceProps) {
  const s = st(p);
  return (
    <div className="space-y-3">
      <Card title="Email gateway — incoming" icon={<Inbox className="h-4 w-4" />}>
        <div className="space-y-1.5">
          {EMAILS.map((m) => {
            const v = s?.verdicts[m.id];
            return (
              <div key={m.id} className="rounded-md border px-2 py-1.5 text-xs">
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono">{m.from}</div>
                    <div className="truncate font-semibold">{m.subject}</div>
                  </div>
                  {v && <Mark ok={v === m.verdict} />}
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5 pl-6">
                  <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`mail headers ${m.id}`)}>Headers</Button>
                  <Button size="sm" variant={v === "deliver" ? "default" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`mail verdict ${m.id} deliver`)}>Deliver</Button>
                  <Button size="sm" variant={v === "quarantine" ? "destructive" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`mail verdict ${m.id} quarantine`)}>Quarantine</Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="DLP — outgoing email held" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="rounded-md bg-muted/40 p-2 font-mono text-[11px]">
          From: ali@northwind.example<br />To: ali.home@freemail.example<br />Subject: customer list<br />
          <span className="rounded bg-red-500/20">4532-7781-0093-4821</span>, <span className="rounded bg-red-500/20">5199-2210-6634-7710</span> …
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {["block", "encrypt", "allow"].map((a) => (
            <Button key={a} size="sm" variant={s?.dlp === a ? "default" : "outline"} disabled={p.busy} onClick={() => p.run(`dlp ${a}`)}>
              {a === "block" ? "Block & notify sender" : a === "encrypt" ? "Encrypt & send" : "Allow"}
            </Button>
          ))}
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 3. DNS ================= */

const DNS_BUTTONS = ["intranet.northwind.example", "secure-login-northwind.example", "update-cdn.example", "bank.example"];

function DnsWS(p: WorkspaceProps) {
  const s = st(p);
  return (
    <div className="space-y-3">
      <Card title="A user's browser asks DNS…" icon={<Globe className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-1.5">
          {DNS_BUTTONS.map((d) => (
            <Button key={d} size="sm" variant="outline" className="font-mono text-[11px]" disabled={p.busy} onClick={() => p.run(`dns resolve ${d}`)}>
              {d}
            </Button>
          ))}
        </div>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="DNS filter — blocked categories" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="grid grid-cols-2 gap-2">
            {DNS_CATEGORIES.map((c) => (
              <label key={c} className="flex items-center gap-1.5 text-xs capitalize">
                <Switch checked={!!s?.dnsFilters[c]} disabled={p.busy} onCheckedChange={(on) => p.run(`dns filter ${c} ${on ? "on" : "off"}`)} />
                {c}
              </label>
            ))}
          </div>
        </Card>
        <Card title="DNS integrity" icon={<Lock className="h-4 w-4" />}>
          <label className="flex items-center gap-1.5 text-xs">
            <Switch checked={!!s?.dnssec} disabled={p.busy} onCheckedChange={(on) => p.run(`dns dnssec ${on ? "on" : "off"}`)} />
            DNSSEC validation
          </label>
          <Button size="sm" variant="destructive" className="mt-2" disabled={p.busy} onClick={() => p.run("dns poison")}>
            <Bug className="mr-1 h-4 w-4" /> Poison cache (attacker)
          </Button>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 4. Secure coding ================= */

function CodingWS(p: WorkspaceProps) {
  const s = st(p);
  const a = s?.app;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="shop.northwind.example/login" icon={<Globe className="h-4 w-4" />}>
          <Input readOnly value="' OR '1'='1' --" className="h-8 font-mono text-xs" />
          <Input readOnly value="••••••" className="mt-1.5 h-8 text-xs" />
          <div className="mt-2 flex flex-col gap-1.5">
            <Button size="sm" variant="destructive" disabled={p.busy} onClick={() => p.run("app login sqli")}>
              <Send className="mr-1 h-4 w-4" /> Send from the browser
            </Button>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("app bypass sqli")}>
              <Bug className="mr-1 h-4 w-4" /> Send with intercepting proxy
            </Button>
            <Button size="sm" variant="ghost" disabled={p.busy} onClick={() => p.run("app error")}>
              <AlertTriangle className="mr-1 h-4 w-4" /> Cause a server error
            </Button>
          </div>
        </Card>
        <Card title="Defenses" icon={<ShieldCheck className="h-4 w-4" />}>
          {(
            [
              ["client", "Client-side validation (JavaScript)"],
              ["server", "Server-side validation (allow-list)"],
              ["generic", "Generic error pages"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="mb-2 flex items-center gap-2 text-xs">
              <Switch checked={!!a?.[k]} disabled={p.busy} onCheckedChange={(on) => p.run(`app set ${k} ${on ? "on" : "off"}`)} />
              {label}
            </label>
          ))}
          <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 text-[10px] leading-snug text-slate-200">
{`// server: login(user, pass)
${a?.server ? "if (!/^[a-z0-9]+$/i.test(user)) return 400;" : "// ⚠ no input validation"}
db.query("…WHERE name='" + user + "'…");
${a?.generic ? "catch (e) { log(e); show('Something went wrong'); }" : "catch (e) { show(e.stack); } // ⚠ leaks details"}`}
          </pre>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 5. Sandbox ================= */

function SandboxWS(p: WorkspaceProps) {
  const s = st(p);
  const [tab, setTab] = useState<string | null>(null);
  const sb = s?.sandbox;
  return (
    <div className="space-y-3">
      <Card title="Attachment: invoice.pdf.exe (from m3)" icon={<FileText className="h-4 w-4" />}>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("sandbox open-local")}>Open on my PC</Button>
          <Button size="sm" disabled={p.busy} onClick={() => p.run("sandbox detonate")}><Bug className="mr-1 h-4 w-4" /> Detonate in sandbox</Button>
        </div>
      </Card>
      {sb?.detonated && (
        <>
          <Card title="Sandbox report" icon={<ShieldCheck className="h-4 w-4" />}>
            <div className="mb-2 flex gap-1">
              {["processes", "files", "network"].map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={tab === t ? "default" : "outline"}
                  className="h-7 capitalize"
                  disabled={p.busy}
                  onClick={() => {
                    setTab(t);
                    p.run(`sandbox tab ${t}`);
                  }}
                >
                  {t} {sb.tabs.includes(t) && "✓"}
                </Button>
              ))}
            </div>
            <div className="space-y-1 font-mono text-[11px]">
              {tab && sb.tabs.includes(tab) ? (
                SANDBOX_TIMELINE.filter((x) => x.tab === tab).map((x) => (
                  <div key={x.text} className="rounded bg-muted/50 px-2 py-0.5">+{x.t} {x.text}</div>
                ))
              ) : (
                <div className="text-muted-foreground">Click a tab to load it.</div>
              )}
            </div>
          </Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card title="Verdict" icon={<Siren className="h-4 w-4" />}>
              <div className="flex gap-1.5">
                <Button size="sm" variant={sb.verdict === "malicious" ? "destructive" : "outline"} disabled={p.busy} onClick={() => p.run("sandbox verdict malicious")}>Malicious</Button>
                <Button size="sm" variant={sb.verdict === "benign" ? "default" : "outline"} disabled={p.busy} onClick={() => p.run("sandbox verdict benign")}>Benign</Button>
              </div>
            </Card>
            <Card title="Indicators of compromise" icon={<Bug className="h-4 w-4" />}>
              <div className="space-y-1">
                {IOCS.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-mono">{i.label}</span>
                    <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" disabled={p.busy || sb.blocked.includes(i.id)} onClick={() => p.run(`sandbox block ${i.id}`)}>
                      {sb.blocked.includes(i.id) ? "Blocked" : "Block"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 6. Incident response ================= */

function IncidentWS(p: WorkspaceProps) {
  const s = st(p);
  return (
    <div className="space-y-3">
      <Card title="Incident response phases" icon={<Siren className="h-4 w-4" />}>
        <OrderBuilder items={IR_PHASES} busy={p.busy} done={!!s?.ir.ordered} onCheck={(o) => p.run(`ir order ${o.join(",")}`)} />
      </Card>
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Containment of db">
          <Choice busy={p.busy} picked={s?.ir.contain} onPick={(id) => p.run(`ir contain ${id}`)} options={[
            { id: "isolate", label: "Isolate it from the network (keep it on)" },
            { id: "shutdown", label: "Shut it down" },
            { id: "wipe", label: "Wipe and reinstall now" },
          ]} />
        </Card>
        <Card title="Alert the team">
          <Choice busy={p.busy} picked={s?.ir.comms} onPick={(id) => p.run(`ir comms ${id}`)} options={[
            { id: "email", label: "Company email to all IT staff" },
            { id: "oob", label: "Phone / separate chat (out-of-band)" },
          ]} />
        </Card>
        <Card title="Recovery">
          <Choice busy={p.busy} picked={s?.ir.recover} onPick={(id) => p.run(`ir recover ${id}`)} options={[
            { id: "reboot", label: "Reboot the server and continue" },
            { id: "backup", label: "Restore from a clean backup, then re-audit" },
          ]} />
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 7. Forensics ================= */

function ForensicsWS(p: WorkspaceProps) {
  const s = st(p);
  const fx = s?.fx;
  return (
    <div className="space-y-3">
      <Card title="Order of volatility (most → least)" icon={<HardDrive className="h-4 w-4" />}>
        <OrderBuilder items={VOLATILITY} busy={p.busy} done={!!fx?.ordered} onCheck={(o) => p.run(`fx order ${o.join(",")}`)} />
      </Card>
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="1 · Image the disk" icon={<HardDrive className="h-4 w-4" />}>
          <label className="mb-2 flex items-center gap-2 text-xs">
            <Switch checked={!!fx?.writeBlocker} disabled={p.busy} onCheckedChange={(on) => p.run(`fx writeblocker ${on ? "on" : "off"}`)} />
            Write blocker
          </label>
          <Button size="sm" disabled={p.busy} onClick={() => p.run("fx image")}>Create image</Button>
          {fx?.imaged && <div className="mt-1 text-[11px] text-emerald-600">evidence.dd created ✓</div>}
        </Card>
        <Card title="2 · Verify integrity" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("fx hash source")}>Hash source disk {fx?.hashed.includes("source") && "✓"}</Button>
            <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("fx hash image")}>Hash the image {fx?.hashed.includes("image") && "✓"}</Button>
          </div>
        </Card>
        <Card title="3 · Chain of custody" icon={<FileText className="h-4 w-4" />}>
          <div className="text-[11px] leading-relaxed text-muted-foreground">
            Item: db disk (500 GB) · Bag #4471<br />Collected: 2026-11-29 03:10<br />By: SOC analyst
          </div>
          <Button size="sm" className="mt-1.5" disabled={p.busy || fx?.custody} onClick={() => p.run("fx custody")}>{fx?.custody ? "Signed ✓" : "Sign & seal"}</Button>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 8. Logs ================= */

function LogsWS(p: WorkspaceProps) {
  const s = st(p);
  const [src, setSrc] = useState<keyof typeof LOGS>("auth");
  const [q, setQ] = useState("");
  const lines = LOGS[src].lines.filter((l) => !q || l.text.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(LOGS) as (keyof typeof LOGS)[]).map((k) => (
          <Button key={k} size="sm" variant={src === k ? "default" : "outline"} onClick={() => setSrc(k)}>
            {k === "auth" ? "auth.log" : k === "windows" ? "Windows Security" : "Firewall"}
          </Button>
        ))}
        <div className="relative ml-auto">
          <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="filter (e.g. Failed, 4720, OUT)" className="h-8 w-56 pl-7 text-xs" />
        </div>
      </div>
      <Card title={LOGS[src].title} icon={<FileText className="h-4 w-4" />}>
        <div className="space-y-0.5 font-mono text-[11px]">
          {lines.map((l) => {
            const marked = s?.marks.includes(l.id);
            return (
              <div
                key={l.id}
                className={`group flex items-start gap-1.5 rounded px-1.5 py-0.5 ${marked ? (l.tag ? "bg-amber-500/20" : "bg-muted") : "hover:bg-muted/60"}`}
              >
                <button className="min-w-0 flex-1 break-all text-left" disabled={p.busy} onClick={() => p.run(`log inspect ${src} ${l.id}`)}>
                  {l.text}
                </button>
                <Button size="sm" variant={marked ? "default" : "ghost"} className="h-5 shrink-0 px-1.5 text-[10px]" disabled={p.busy} onClick={() => p.run(`log mark ${src} ${l.id}`)}>
                  {marked ? "Marked" : "Mark"}
                </Button>
              </div>
            );
          })}
          {lines.length === 0 && <div className="text-muted-foreground">No lines match the filter.</div>}
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 9. SIEM ================= */

function SiemWS(p: WorkspaceProps) {
  const s = st(p);
  const si = s?.siem;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="1 · Log sources" icon={<Database className="h-4 w-4" />}>
          <div className="space-y-1">
            {SIEM_SOURCES.map((x) => (
              <div key={x.id} className="flex items-center justify-between text-xs">
                <span>{x.label} <span className="text-muted-foreground">({x.how})</span></span>
                <Button size="sm" variant={si?.sources.includes(x.id) ? "default" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy || si?.sources.includes(x.id)} onClick={() => p.run(`siem source ${x.id}`)}>
                  {si?.sources.includes(x.id) ? "Connected" : "Connect"}
                </Button>
              </div>
            ))}
          </div>
        </Card>
        <Card title="2 · Process" icon={<ShieldCheck className="h-4 w-4" />}>
          <div className="flex flex-col gap-1.5">
            <Button size="sm" variant={si?.normalized ? "default" : "outline"} disabled={p.busy} onClick={() => p.run("siem normalize")}>
              Normalize {si?.normalized && "✓"}
            </Button>
            <Button size="sm" variant={si?.rule ? "default" : "outline"} disabled={p.busy} onClick={() => p.run("siem rule")}>
              Brute-force correlation rule {si?.rule && "✓"}
            </Button>
          </div>
        </Card>
      </div>
      <Card title="3 · Alert queue" icon={<Siren className="h-4 w-4" />}>
        {!si?.rule ? (
          <div className="text-xs text-muted-foreground">No alerts yet — set up the SIEM first.</div>
        ) : (
          <div className="space-y-1">
            {ALERTS.map((a) => {
              const t = si.triage[a.id];
              return (
                <div key={a.id} className="flex items-center gap-2 rounded-md border px-2 py-1 text-xs">
                  <span className="font-bold">{a.id}</span>
                  <span className="flex-1">{a.text}</span>
                  {t && <Mark ok={t === a.truth} />}
                  <Button size="sm" variant={t === "tp" ? "destructive" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`siem triage ${a.id} tp`)}>TP</Button>
                  <Button size="sm" variant={t === "fp" ? "default" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`siem triage ${a.id} fp`)}>FP</Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <Card title="4 · Tune: alert when failed logins ≥ threshold" icon={<HeartPulse className="h-4 w-4" />}>
        <div className="mb-2 space-y-1">
          {FAIL_COUNTS.map((f) => (
            <div key={f.who} className="flex items-center gap-2 text-[11px]">
              <span className="w-40 truncate">{f.who}</span>
              <div className="relative h-3 flex-1 rounded bg-muted">
                <div className={`h-3 rounded ${f.attack ? "bg-red-500" : "bg-sky-500"}`} style={{ width: `${(f.n / 20) * 100}%` }} />
                <div className="absolute top-[-3px] h-[18px] w-0.5 bg-foreground" style={{ left: `${((si?.threshold ?? 3) / 20) * 100}%` }} />
              </div>
              <span className="w-6 text-right">{f.n}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {[3, 5, 8, 10, 12, 15, 20].map((n) => (
            <Button key={n} size="sm" variant={si?.threshold === n ? "default" : "outline"} className="h-7 px-2.5" disabled={p.busy} onClick={() => p.run(`siem threshold ${n}`)}>
              {n}
            </Button>
          ))}
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 10. Monitoring ================= */

function MonitorWS(p: WorkspaceProps) {
  const s = st(p);
  const m = s?.mon;
  return (
    <div className="space-y-3">
      <Card title="NetFlow — top talkers" icon={<Globe className="h-4 w-4" />}>
        <div className="space-y-1">
          {NETFLOW.map((f) => (
            <div key={f.id} className={`flex items-center gap-2 rounded px-1.5 py-0.5 text-[11px] ${m?.flagged.includes(f.id) ? "bg-red-500/15" : ""}`}>
              <span className="w-32 truncate font-mono">{f.src}</span>
              <span className="flex-1 truncate font-mono">→ {f.dst}</span>
              <span className="w-14 text-right font-semibold">{f.bytes}</span>
              <span className="w-16 text-right text-muted-foreground">{f.flows} flows</span>
              <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" disabled={p.busy} onClick={() => p.run(`mon flag ${f.id}`)}>Flag</Button>
            </div>
          ))}
        </div>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Heartbeat" icon={<HeartPulse className="h-4 w-4" />}>
          {["web", "db", "files"].map((h) => {
            const down = h === "files" && !m?.acked;
            return (
              <div key={h} className="flex items-center gap-2 text-xs">
                <span className={`h-2.5 w-2.5 rounded-full ${down ? "bg-red-500" : "animate-pulse bg-emerald-500"}`} />
                <span className="flex-1">{h}</span>
                {h === "files" ? (
                  m?.acked ? <span className="text-[11px] text-muted-foreground">failover → files-2</span> : (
                    <Button size="sm" variant="destructive" className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run("mon ack files")}>3 missed · Acknowledge</Button>
                  )
                ) : <span className="text-[11px] text-muted-foreground">OK</span>}
              </div>
            );
          })}
        </Card>
        <Card title="SNMP traps" icon={<Siren className="h-4 w-4" />}>
          {TRAPS.map((t) => (
            <button key={t.id} disabled={p.busy} onClick={() => p.run(`mon trap ${t.id}`)} className="mb-1 block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] hover:bg-muted">
              {t.text}
            </button>
          ))}
        </Card>
      </div>
      <Card title="SCAP benchmark" icon={<ShieldCheck className="h-4 w-4" />}>
        <Button size="sm" disabled={p.busy} onClick={() => p.run("mon scan")}>Run SCAP scan</Button>
        {m?.scanned && (
          <div className="mt-2 space-y-1">
            {SCAP_CHECKS.map((c) => {
              const pass = c.pass || m.fixed.includes(c.id);
              return (
                <div key={c.id} className="flex items-center gap-2 text-xs">
                  <Mark ok={pass} />
                  <span className="flex-1">{c.text}</span>
                  {!pass && (
                    <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`mon fix ${c.id}`)}>Fix</Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= Final mission · ransomware case ================= */

const NSelect = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-full rounded-md border bg-background px-1.5 text-xs">
    {options.map((o) => (
      <option key={o.id} value={o.id}>
        {o.label}
      </option>
    ))}
  </select>
);

function CaseWS(p: WorkspaceProps) {
  const k = st(p)?.case;
  const sources = ["All", ...Array.from(new Set(CASE_EVENTS.map((e) => e.source)))];
  const [filter, setFilter] = useState("All");
  const [src, setSrc] = useState(RULE_SOURCES[0].id);
  const [cond, setCond] = useState(RULE_CONDITIONS[0].id);
  const [resp, setResp] = useState(RULE_RESPONSES[0].id);
  const rows = CASE_EVENTS.filter((e) => filter === "All" || e.source === filter);
  return (
    <div className="space-y-3">
      <Card title="1 · Timeline — every source, in time order" icon={<FileText className="h-4 w-4" />}>
        <div className="mb-2 flex flex-wrap gap-1">
          {sources.map((x) => (
            <Button key={x} size="sm" variant={filter === x ? "default" : "outline"} className="h-6 px-2 text-[11px]" onClick={() => setFilter(x)}>
              {x}
            </Button>
          ))}
        </div>
        <div className="space-y-1">
          {rows.map((e) => {
            const marked = k?.marked === e.id;
            return (
              <div key={e.id} className={`flex items-start gap-2 rounded-md border px-2 py-1 text-[11px] ${marked ? "border-red-500/60 bg-red-500/10" : ""}`}>
                <span className="w-16 shrink-0 font-mono text-muted-foreground">{e.time}</span>
                <span className="w-20 shrink-0 font-semibold">{e.source}</span>
                <span className="w-16 shrink-0 font-mono">{e.host}</span>
                <span className="min-w-0 flex-1">{e.text}</span>
                {marked ? (
                  <span className="shrink-0 font-semibold text-red-600">First malicious ✓</span>
                ) : (
                  <Button size="sm" variant="ghost" className="h-6 shrink-0 px-1.5 text-[10px]" disabled={p.busy} onClick={() => p.run(`case mark ${e.id}`)}>
                    Mark as first
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="2 · Indicators of compromise" icon={<Bug className="h-4 w-4" />}>
          <div className="space-y-1">
            {CASE_IOCS.map((i) => {
              const done = k?.blocked.includes(i.id);
              return (
                <div key={i.id} className="flex items-center gap-2 text-[11px]">
                  <span className="min-w-0 flex-1">
                    <span className="font-mono font-semibold">{i.label}</span> <span className="text-muted-foreground">· {i.kind}</span>
                  </span>
                  <Button size="sm" variant={done ? "default" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy || done} onClick={() => p.run(`case block ${i.id}`)}>
                    {done ? "Blocked" : "Block"}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="3 · Hosts & accounts" icon={<HardDrive className="h-4 w-4" />}>
          <div className="space-y-1">
            {CASE_HOSTS.map((h) => {
              const iso = k?.isolated.includes(h.id);
              return (
                <div key={h.id} className="flex items-center gap-2 text-[11px]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${iso ? "bg-slate-400" : "bg-emerald-500"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="font-mono font-semibold">{h.id}</span> <span className="text-muted-foreground">· {h.role}</span>
                  </span>
                  <Button size="sm" variant={iso ? "default" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy} onClick={() => p.run(`case isolate ${h.id} ${iso ? "off" : "on"}`)}>
                    {iso ? "Isolated · reconnect" : "Isolate"}
                  </Button>
                </div>
              );
            })}
            <div className="my-1 border-t" />
            {CASE_ACCOUNTS.map((a) => {
              const off = k?.disabled.includes(a.id);
              return (
                <div key={a.id} className="flex items-center gap-2 text-[11px]">
                  <span className="min-w-0 flex-1">
                    👤 <span className="font-mono font-semibold">{a.id}</span> <span className="text-muted-foreground">· {a.role}</span>
                  </span>
                  <Button size="sm" variant={off ? "default" : "outline"} className="h-6 px-2 text-[11px]" disabled={p.busy || off} onClick={() => p.run(`case disable ${a.id}`)}>
                    {off ? "Disabled" : "Disable account"}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="4 · Restore the HR share" icon={<RotateCcw className="h-4 w-4" />}>
          <div className="mb-1.5 text-[11px] text-muted-foreground">Backup snapshots of \\files01\HR</div>
          <div className="flex flex-wrap gap-1.5">
            {CASE_SNAPSHOTS.map((sn) => (
              <Button key={sn.id} size="sm" variant={k?.restored === sn.id ? "default" : "outline"} disabled={p.busy} onClick={() => p.run(`case restore ${sn.id}`)}>
                {sn.label}
              </Button>
            ))}
          </div>
        </Card>

        <Card title="5 · Detection rule (SIEM)" icon={<Siren className="h-4 w-4" />}>
          <div className="space-y-1.5 text-[11px]">
            <label className="block">
              Source
              <NSelect value={src} onChange={setSrc} options={RULE_SOURCES} />
            </label>
            <label className="block">
              Condition
              <NSelect value={cond} onChange={setCond} options={RULE_CONDITIONS} />
            </label>
            <label className="block">
              Response
              <NSelect value={resp} onChange={setResp} options={RULE_RESPONSES} />
            </label>
            <Button size="sm" className="w-full" disabled={p.busy} onClick={() => p.run(`case replay ${src} ${cond} ${resp}`)}>
              Replay last night with this rule
            </Button>
          </div>
        </Card>
      </div>
      <ResultBox lines={p.output} />
    </div>
  );
}

export const SOC_WORKSPACES: Record<string, React.FC<WorkspaceProps>> = {
  "soc-final": CaseWS,
  protocols: ProtocolsWS,
  email: EmailWS,
  dns: DnsWS,
  coding: CodingWS,
  sandbox: SandboxWS,
  incident: IncidentWS,
  forensics: ForensicsWS,
  logs: LogsWS,
  siem: SiemWS,
  monitoring: MonitorWS,
};
