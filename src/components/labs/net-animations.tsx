"use client";

/* =========================================================
 * Animated scenes for the Lesson 5 network lab.
 * A live map of the company network: packets travel between
 * zones and are stopped at the firewall / IPS / WAF / proxy.
 * ========================================================= */

import React, { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Ban,
  CheckCircle2,
  Cloud,
  KeyRound,
  Laptop,
  Lock,
  Network,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { LabEvent } from "@/lib/labs/types";
import { HOSTS } from "@/lib/labs/net-sim";
import { Box, Caption, Flow, Row, Scramble, Verdict, tones } from "@/components/labs/lab-animations";

type NetEv = Extract<LabEvent, { type: "net" }>;

/* ---------------- map layout (percent of the stage) ---------------- */

const ZONE_BOXES = [
  { id: "internet", label: "Internet", x: 1, y: 8, w: 17, h: 84, cls: "border-slate-400/60 bg-slate-500/5" },
  { id: "clients", label: "Clients · VLAN 10", x: 45, y: 3, w: 26, h: 43, cls: "border-sky-500/50 bg-sky-500/5" },
  { id: "servers", label: "Servers · VLAN 20", x: 73, y: 3, w: 26, h: 43, cls: "border-violet-500/50 bg-violet-500/5" },
  { id: "dmz", label: "DMZ · VLAN 30", x: 45, y: 52, w: 26, h: 45, cls: "border-amber-500/50 bg-amber-500/5" },
  { id: "mgmt", label: "Management · VLAN 99", x: 73, y: 52, w: 26, h: 45, cls: "border-emerald-500/50 bg-emerald-500/5" },
];

const POS: Record<string, { x: number; y: number }> = {
  attacker: { x: 9, y: 28 },
  news: { x: 9, y: 52 },
  casino: { x: 9, y: 76 },
  fw: { x: 29, y: 50 },
  sensor: { x: 38, y: 78 },
  waf: { x: 38, y: 62 },
  you: { x: 51, y: 27 },
  pc2: { x: 64, y: 27 },
  db: { x: 79, y: 27 },
  files: { x: 92, y: 27 },
  web: { x: 50, y: 74 },
  proxy: { x: 50, y: 90 },
  lb: { x: 57, y: 64 },
  web1: { x: 66, y: 62 },
  web2: { x: 66, y: 75 },
  web3: { x: 66, y: 88 },
  jump: { x: 79, y: 74 },
  saw: { x: 92, y: 74 },
  radius: { x: 86, y: 90 },
};

const DEVICE_LABEL: Record<string, string> = { fw: "Firewall", sensor: "IDS/IPS", waf: "WAF" };

function NetworkMap({ e }: { e: NetEv }) {
  const path = (e.path ?? []).filter((p) => POS[p]);
  const stopIdx = e.blockedAt ? path.indexOf(e.blockedAt) : -1;
  const travelled = stopIdx >= 0 ? path.slice(0, stopIdx + 1) : path;
  const pts = travelled.map((p) => POS[p]);
  const hop = 0.45;
  const end = pts[pts.length - 1];
  const down = (e.info?.down as string[] | undefined) ?? [];
  const showDevices = new Set(["fw", ...path.filter((p) => p === "sensor" || p === "waf")]);

  return (
    <div className="relative h-full min-h-[180px] w-full">
      {/* zones */}
      {ZONE_BOXES.map((z) => (
        <div
          key={z.id}
          className={`absolute rounded-lg border border-dashed ${z.cls}`}
          style={{ left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%` }}
        >
          <span className="absolute left-1.5 top-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            {z.id === "internet" && <Cloud className="mr-0.5 inline h-3 w-3" />}
            {z.label}
          </span>
        </div>
      ))}

      {/* path line */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {pts.length > 1 && (
          <motion.polyline
            points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke={e.ok ? "rgb(16 185 129)" : "rgb(239 68 68)"}
            strokeWidth={0.8}
            strokeDasharray="2 1.5"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: hop * (pts.length - 1), ease: "linear" }}
            style={{ strokeWidth: 2 }}
          />
        )}
      </svg>

      {/* security devices */}
      {[...showDevices].map((d) => (
        <div
          key={d}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${POS[d].x}%`, top: `${POS[d].y}%` }}
        >
          <div
            className={`flex flex-col items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${
              e.blockedAt === d ? "border-red-500 bg-red-500/15 text-red-600" : "border-orange-500/60 bg-orange-500/10"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {DEVICE_LABEL[d]}
          </div>
        </div>
      ))}

      {/* hosts */}
      {HOSTS.filter((h) => POS[h.name]).map((h) => {
        const active = path.includes(h.name);
        const isDown = down.includes(h.name);
        const Icon = h.zone === "clients" || h.name === "saw" ? Laptop : h.zone === "internet" ? Cloud : Server;
        return (
          <div
            key={h.name}
            className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-opacity ${active ? "opacity-100" : "opacity-35"}`}
            style={{ left: `${POS[h.name].x}%`, top: `${POS[h.name].y}%` }}
          >
            <Icon className={`h-4 w-4 ${isDown ? "text-red-500" : active ? "text-foreground" : "text-muted-foreground"}`} />
            <span className={`text-[9px] leading-none ${active ? "font-semibold" : ""}`}>
              {h.name}
              {isDown ? " ✗" : ""}
            </span>
          </div>
        );
      })}

      {/* travelling packet */}
      {pts.length > 1 && (
        <motion.span
          className={`absolute z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full shadow ${e.ok ? "bg-emerald-500" : "bg-red-500"}`}
          initial={{ left: `${pts[0].x}%`, top: `${pts[0].y}%` }}
          animate={{ left: pts.map((p) => `${p.x}%`), top: pts.map((p) => `${p.y}%`) }}
          transition={{ duration: hop * (pts.length - 1), ease: "linear" }}
        />
      )}

      {/* result marker */}
      {end && (
        <motion.div
          className="absolute z-20 -translate-x-1/2 -translate-y-[140%]"
          style={{ left: `${end.x}%`, top: `${end.y}%` }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 1.3, 1], opacity: 1 }}
          transition={{ delay: hop * (pts.length - 1) + 0.05, duration: 0.4 }}
        >
          {e.ok ? (
            <CheckCircle2 className="h-5 w-5 rounded-full bg-background text-emerald-600" />
          ) : (
            <Ban className="h-5 w-5 rounded-full bg-background text-red-500" />
          )}
        </motion.div>
      )}
    </div>
  );
}

function mapCaption(e: NetEv): string {
  const why = (e.info?.why as string) ?? "";
  switch (e.kind) {
    case "ping":
    case "traceroute":
      return e.ok ? (e.path?.length === 2 ? "Same VLAN → direct, no firewall." : "Allowed by a firewall rule.") : "Different zone → stopped at the firewall.";
    case "packet":
      return e.ok ? `ALLOW — ${why}` : `DROP — ${why}`;
    case "ssh":
      return e.ok
        ? e.info?.via === "jump"
          ? "Admin → jump server → server: one controlled entry point."
          : `SSH session opened (${e.info?.method ?? "password"} authentication).`
        : "Servers accept SSH only from the jump server.";
    case "http":
      if (e.blockedAt === "proxy") return "The proxy blocked this category (content filter).";
      if (e.blockedAt === "waf") return "The WAF recognised SQL injection → 403 Forbidden.";
      if (e.blockedAt === "sensor") return "IPS is inline → the attack is dropped.";
      if (e.blockedAt === "fw") return "Direct Internet access is blocked — use the proxy.";
      if (e.info?.lb) return `Load balancer sent this request to ${e.info.node}.`;
      if (e.info?.via === "proxy") return "The proxy fetched the page for you.";
      if (e.info?.attack && e.info?.sensor === "ids") return "IDS only watches a copy → the attack reached the server, but an alert was logged.";
      return "Request allowed.";
    case "sensor":
      return e.ok ? "Fail-open: traffic keeps flowing — but nothing is inspected (availability first)." : "Fail-closed: the IPS is down, so all traffic stops (security first).";
    default:
      return "";
  }
}

/* ---------------- dedicated scenes ---------------- */

function IpcalcScene({ e }: { e: NetEv }) {
  const prefix = Number(e.info?.prefix ?? 24);
  return (
    <div className="w-full max-w-xl">
      <div className="mb-2 text-center text-xs font-semibold">{String(e.info?.cidr)}</div>
      <div className="mx-auto flex w-fit gap-[3px]">
        {Array.from({ length: 32 }, (_, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.025 }}
            className={`h-6 w-2.5 rounded-sm ${i < prefix ? "bg-sky-500" : "bg-amber-400"} ${i % 8 === 7 ? "mr-1.5" : ""}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-center gap-4 text-[11px]">
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> {prefix} network bits</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> {32 - prefix} host bits</span>
      </div>
      <Caption delay={1}>
        {String(e.info?.network)} – {String(e.info?.broadcast)} → <b>{String(e.info?.hosts)}</b> usable host addresses in this segment.
      </Caption>
    </div>
  );
}

function NmapScene({ e }: { e: NetEv }) {
  const rows = (e.info?.ports as string[]) ?? [];
  const open = Number(e.info?.open ?? 0);
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
        <Server className="h-4 w-4" /> {e.dst} — attack surface: <span className="text-red-500">{open} open ports</span>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {rows.map((r, i) => {
          const [port, state, svc] = r.split(/\s+/);
          const isOpen = state === "open";
          return (
            <motion.div
              key={r}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 + i * 0.15 }}
              className={`rounded-md border px-2 py-1 text-center text-[11px] ${isOpen ? (svc === "telnet" ? tones.bad : tones.key) : "border-dashed text-muted-foreground"}`}
            >
              <div className="font-mono font-bold">{port}</div>
              <div>{svc}</div>
              <div className="text-[9px] uppercase">{isOpen ? "open" : "filtered 🛡"}</div>
            </motion.div>
          );
        })}
      </div>
      <Caption delay={1.2}>Every open port is a possible way in. Close or filter what is not needed.</Caption>
    </div>
  );
}

function RulesScene({ e }: { e: NetEv }) {
  const rules = (e.info?.rules as string[]) ?? [];
  const changed = e.info?.action === "insert" ? 0 : e.info?.action === "append" ? rules.length - 1 : -1;
  return (
    <div className="w-full max-w-2xl">
      <div className="mb-1 text-xs font-semibold">Chain FORWARD — checked top → bottom, first match wins</div>
      <div className="overflow-hidden rounded-md border font-mono text-[11px]">
        {rules.map((r, i) => (
          <motion.div
            key={r + i}
            initial={i === changed ? { opacity: 0, x: -40, backgroundColor: "rgba(245,158,11,0.4)" } : { opacity: 0 }}
            animate={{ opacity: 1, x: 0, backgroundColor: i === changed ? "rgba(245,158,11,0.12)" : "rgba(0,0,0,0)" }}
            transition={{ delay: i * 0.08, duration: 0.5 }}
            className={`flex gap-2 border-b px-2 py-0.5 last:border-b-0 ${r.startsWith("DROP") ? "text-red-600" : ""}`}
          >
            <span className="w-4 text-muted-foreground">{i + 1}</span>
            {r}
          </motion.div>
        ))}
        <div className="bg-muted/50 px-2 py-0.5 text-muted-foreground">*   policy DROP — everything else (implicit deny)</div>
      </div>
    </div>
  );
}

function ConntrackScene({ e }: { e: NetEv }) {
  const rows = (e.info?.entries as string[]) ?? [];
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <Row>
        <Box icon={<Cloud className="h-3.5 w-3.5" />} title="Request">203.0.113.7 → web :443</Box>
        <Flow delay={0.2} label="allowed" color="bg-emerald-500" />
        <Box icon={<Network className="h-3.5 w-3.5" />} title="State table" tone="key" delay={0.4}>
          {rows.length} connection(s) remembered
        </Box>
        <Flow delay={0.8} label="reply" color="bg-sky-500" />
        <Box title="Reply let back in" tone="ok" delay={1} from="right">ESTABLISHED ✓</Box>
      </Row>
      <Caption delay={1.3}>Stateful firewall: it tracks each connection, so replies don&apos;t need their own rule.</Caption>
    </div>
  );
}

function PlugScene({ e }: { e: NetEv }) {
  const port = Number(e.info?.port ?? 7);
  return (
    <div className="flex flex-col items-center">
      <div className="flex gap-1 rounded-md border bg-slate-900 p-2">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((p) => (
          <motion.div
            key={p}
            animate={p === port ? (e.ok ? { backgroundColor: "#10b981" } : { backgroundColor: ["#334155", "#f59e0b", "#ef4444"] }) : {}}
            transition={{ delay: 0.8, duration: 0.6 }}
            className="flex h-6 w-6 items-center justify-center rounded-sm bg-slate-700 text-[9px] text-slate-200"
          >
            {p}
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6 }} className="mt-2">
        <Box icon={<Laptop className="h-3.5 w-3.5" />} title={String(e.info?.device)} tone={e.ok ? "ok" : "bad"}>
          MAC {String(e.info?.mac)}
        </Box>
      </motion.div>
      <Verdict ok={e.ok} delay={1.1} text={e.ok ? `Port ${port} forwarding` : `Port ${port} err-disabled — unknown MAC`} />
    </div>
  );
}

function Dot1xScene({ e }: { e: NetEv }) {
  const steps = [
    { from: 0, to: 1, label: "EAPOL-Start" },
    { from: 1, to: 0, label: "Who are you?" },
    { from: 0, to: 1, label: `I am ${e.info?.user}` },
    { from: 1, to: 2, label: "RADIUS Access-Request" },
    { from: 2, to: 1, label: e.ok ? "Access-Accept ✓" : "Access-Reject ✗" },
  ];
  const actors = [
    { icon: <Laptop className="h-5 w-5" />, name: "Supplicant", sub: "your PC" },
    { icon: <Network className="h-5 w-5" />, name: "Authenticator", sub: "switch" },
    { icon: <Server className="h-5 w-5" />, name: "Auth server", sub: "RADIUS" },
  ];
  return (
    <div className="w-full max-w-xl">
      <div className="grid grid-cols-3 text-center text-xs">
        {actors.map((a) => (
          <div key={a.name} className="flex flex-col items-center">
            {a.icon}
            <b>{a.name}</b>
            <span className="text-[10px] text-muted-foreground">{a.sub}</span>
          </div>
        ))}
      </div>
      <div className="mt-1 space-y-1">
        {steps.map((st, i) => {
          const left = Math.min(st.from, st.to);
          const width = Math.abs(st.to - st.from);
          const fail = i === steps.length - 1 && !e.ok;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: st.to > st.from ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.35 }}
              className="relative h-5"
            >
              <div
                className={`absolute top-1/2 h-0.5 ${fail ? "bg-red-500" : "bg-primary/60"}`}
                style={{ left: `${16.6 + left * 33.3}%`, width: `${width * 33.3}%` }}
              />
              <span
                className={`absolute -top-0.5 -translate-x-1/2 whitespace-nowrap rounded bg-background px-1 text-[10px] ${fail ? "text-red-600" : ""}`}
                style={{ left: `${16.6 + (left + width / 2) * 33.3}%` }}
              >
                {st.to > st.from ? "→ " : "← "}
                {st.label}
              </span>
            </motion.div>
          );
        })}
      </div>
      <div className="text-center">
        <Verdict ok={e.ok} delay={1.9} text={e.ok ? "Port authorized · VLAN 10" : "Port stays closed"} />
      </div>
    </div>
  );
}

function SensorScene({ e }: { e: NetEv }) {
  const ips = e.info?.mode === "ips";
  return (
    <div className="w-full max-w-xl">
      <div className="relative flex items-center justify-between px-4">
        <Box icon={<Cloud className="h-3.5 w-3.5" />} title="Traffic" />
        <div className="relative mx-2 h-0.5 flex-1 bg-muted-foreground/40">
          <motion.span
            className="absolute -top-1 h-2.5 w-2.5 rounded-full bg-primary"
            animate={{ left: ["0%", "100%"] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
          />
          {ips ? (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="IPS — inline" tone="ok" from="pop" />
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute left-1/2 top-4 flex -translate-x-1/2 flex-col items-center"
            >
              <div className="h-5 w-0.5 border-l-2 border-dashed border-sky-500" />
              <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="IDS — copy (SPAN/TAP)" tone="pub" />
            </motion.div>
          )}
        </div>
        <Box icon={<Server className="h-3.5 w-3.5" />} title="Web server" />
      </div>
      <div className={ips ? "mt-4" : "mt-16"}>
        <Caption delay={0.6}>
          {e.info?.action === "failmode"
            ? e.info?.failmode === "open"
              ? "Fail-open: if the IPS breaks, traffic keeps flowing uninspected (availability)."
              : "Fail-closed: if the IPS breaks, traffic stops (confidentiality & integrity)."
            : ips
            ? "Every packet passes THROUGH the IPS → it can drop attacks."
            : "The IDS only sees a mirrored COPY → it can alert, not block."}
        </Caption>
      </div>
    </div>
  );
}

function LbScene({ e }: { e: NetEv }) {
  const down = (e.info?.down as string[]) ?? [];
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
      <Box icon={<Network className="h-3.5 w-3.5" />} title="Load balancer" tone="key" from="top">round robin + health checks</Box>
      <div className="mt-3 flex gap-3">
        {["web1", "web2", "web3"].map((n, i) => {
          const isDown = down.includes(n);
          return (
            <motion.div key={n} animate={isDown ? { x: [0, -5, 5, -3, 3, 0] } : {}} transition={{ delay: 0.3 + i * 0.1 }}>
              <Box icon={<Server className="h-3.5 w-3.5" />} title={n} tone={isDown ? "bad" : "ok"} delay={0.2 + i * 0.15}>
                {isDown ? "DOWN — removed" : "UP"}
              </Box>
            </motion.div>
          );
        })}
      </div>
      <Caption delay={0.9}>Failed health check → the server leaves the pool. Users keep being served (availability).</Caption>
    </div>
  );
}

function TcpdumpScene({ e }: { e: NetEv }) {
  const lines = (e.info?.lines as string[]) ?? [];
  const enc = !!e.info?.encrypted;
  return (
    <div className="w-full max-w-2xl">
      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
        👂 Eavesdropper on the Internet link sees:
      </div>
      <div className={`space-y-0.5 rounded-md border p-2 font-mono text-[10px] ${tones.dark}`}>
        {lines.map((l, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.3 }}
            className={`truncate ${!enc && /pass=/.test(l) ? "rounded bg-red-500/40 font-bold" : ""}`}
          >
            {enc ? <Scramble text={l.replace(/^\S+\s/, "")} delay={i * 300} /> : l.replace(/^\S+\s/, "")}
          </motion.div>
        ))}
      </div>
      <Verdict
        ok={enc}
        delay={1}
        text={
          enc
            ? "ESP: content is encrypted"
            : e.info?.up && e.info?.proto === "ah"
            ? "AH: packets are signed — but the password is still readable!"
            : "No VPN: password visible in clear text!"
        }
      />
    </div>
  );
}

function IpsecScene({ e }: { e: NetEv }) {
  const up = !!e.info?.up;
  return (
    <div className="w-full max-w-2xl">
      <div className="flex items-center justify-between gap-2">
        <Box icon={<Server className="h-3.5 w-3.5" />} title="HQ gateway" className="w-28">203.0.113.1</Box>
        <div className="relative h-10 flex-1">
          <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground/30" />
          {up && (
            <motion.div
              className="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 rounded-full border-2 border-emerald-500 bg-emerald-500/10"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: e.info?.action === "up" ? 1.1 : 0, duration: 0.7 }}
            />
          )}
          {e.info?.action === "up" && (
            <>
              <motion.span
                className="absolute -top-1 left-0 rounded bg-sky-500/20 px-1 text-[9px] font-semibold"
                animate={{ left: ["0%", "70%", "0%"] }}
                transition={{ duration: 1 }}
              >
                IKE phase 1: who are you? 🔑
              </motion.span>
            </>
          )}
          {up && (
            <motion.span
              className="absolute top-1/2 -translate-y-1/2"
              animate={{ left: ["4%", "92%"] }}
              transition={{ delay: 1.6, duration: 1.2, repeat: Infinity, ease: "linear" }}
            >
              <Lock className="h-4 w-4 text-emerald-600" />
            </motion.span>
          )}
        </div>
        <Box icon={<Server className="h-3.5 w-3.5" />} title="Branch gateway" className="w-28">198.51.100.1</Box>
      </div>
      <Caption delay={up ? 1.6 : 0.3}>
        {e.info?.action === "proto"
          ? e.info?.proto === "esp"
            ? "ESP selected: packets will be signed AND encrypted."
            : "AH selected: packets will be signed (integrity) but NOT encrypted."
          : up
          ? `Tunnel up with ${String(e.info?.proto ?? "esp").toUpperCase()} — ${e.info?.proto === "ah" ? "integrity only, data still readable." : "everything between the sites is encrypted."}`
          : "No tunnel — traffic crosses the Internet unprotected."}
      </Caption>
    </div>
  );
}

function KeygenScene({ e }: { e: NetEv }) {
  return (
    <div className="w-full">
      <Row>
        <Box icon={<KeyRound className="h-3.5 w-3.5 text-amber-500" />} title={String(e.info?.file)} tone="key" from="pop">
          private · stays on your SAW
        </Box>
        <Flow delay={0.4} color="bg-sky-500" />
        <Box icon={<KeyRound className="h-3.5 w-3.5 text-sky-500" />} title={`${e.info?.file}.pub`} tone="pub" delay={0.6} from="right">
          public · goes to the server
        </Box>
      </Row>
      <Caption>SSH key pair: the server checks your public key; your private key never leaves your machine.</Caption>
    </div>
  );
}

const ZONE_TILES: { id: string; label: string; cls: string }[] = [
  { id: "clients", label: "Clients · VLAN 10", cls: "border-sky-500/50 bg-sky-500/5" },
  { id: "servers", label: "Servers · VLAN 20", cls: "border-violet-500/50 bg-violet-500/5" },
  { id: "dmz", label: "DMZ · VLAN 30", cls: "border-amber-500/50 bg-amber-500/5" },
  { id: "mgmt", label: "Management · VLAN 99", cls: "border-emerald-500/50 bg-emerald-500/5" },
];

function AssignScene({ e }: { e: NetEv }) {
  const zone = String(e.info?.zone);
  const correct = String(e.info?.correct);
  return (
    <div className="w-full max-w-xl">
      <div className="grid grid-cols-2 gap-2">
        {ZONE_TILES.map((z) => (
          <div
            key={z.id}
            className={`relative flex h-14 items-center justify-center rounded-lg border-2 border-dashed text-[11px] font-semibold ${z.cls} ${
              !e.ok && z.id === correct ? "ring-2 ring-emerald-500" : ""
            }`}
          >
            <span className="absolute left-2 top-1 text-[10px] text-muted-foreground">{z.label}</span>
            {z.id === zone && (
              <motion.div
                initial={{ y: -60, opacity: 0, scale: 0.6 }}
                animate={e.ok ? { y: 4, opacity: 1, scale: 1 } : { y: 4, opacity: 1, scale: 1, x: [0, -8, 8, -6, 6, 0] }}
                transition={{ duration: 0.6 }}
                className={`flex items-center gap-1 rounded-md border px-2 py-0.5 ${e.ok ? tones.ok : tones.bad}`}
              >
                <Server className="h-3.5 w-3.5" /> {e.dst} {e.ok ? "✓" : "✗"}
              </motion.div>
            )}
          </div>
        ))}
      </div>
      <Caption delay={0.7}>
        {e.ok ? `${e.dst} placed in the right zone.` : `${e.dst} doesn't belong there — it goes in the highlighted zone.`}
      </Caption>
    </div>
  );
}

/* ---------------- dispatcher ---------------- */

export function netScene(ev: LabEvent): React.ReactNode | null {
  if (ev.type !== "net") return null;
  const e = ev;
  switch (e.kind) {
    case "ipcalc":
      return <IpcalcScene e={e} />;
    case "nmap":
      return <NmapScene e={e} />;
    case "rule":
      return <RulesScene e={e} />;
    case "conntrack":
      return <ConntrackScene e={e} />;
    case "plug":
      return <PlugScene e={e} />;
    case "dot1x":
      return <Dot1xScene e={e} />;
    case "sensor":
      return e.info?.action === "crash" ? <MapWithCaption e={e} /> : <SensorScene e={e} />;
    case "assign":
      return <AssignScene e={e} />;
    case "lb":
      return <LbScene e={e} />;
    case "tcpdump":
      return <TcpdumpScene e={e} />;
    case "ipsec":
      return <IpsecScene e={e} />;
    case "keygen":
      return <KeygenScene e={e} />;
    case "ssh":
      if (e.info?.action === "copy-id") {
        return (
          <div className="w-full">
            <Row>
              <Box icon={<KeyRound className="h-3.5 w-3.5 text-sky-500" />} title="admin_key.pub" tone="pub">public key</Box>
              <Flow delay={0.2} label="ssh-copy-id" color="bg-sky-500" />
              <Box icon={<Server className="h-3.5 w-3.5" />} title="jump server" tone="ok" delay={0.6} from="right">authorized_keys ✓</Box>
            </Row>
            <Caption>Only the public key travels. Next logins use the key instead of a password.</Caption>
          </div>
        );
      }
      return <MapWithCaption e={e} />;
    default:
      return <MapWithCaption e={e} />;
  }
}

function MapWithCaption({ e }: { e: NetEv }) {
  const caption = useMemo(() => mapCaption(e), [e]);
  return (
    <div className="flex h-full w-full flex-col">
      <div className="min-h-0 flex-1">
        <NetworkMap e={e} />
      </div>
      {caption && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className={`mt-1 flex items-center justify-center gap-1 text-center text-xs ${e.ok ? "text-muted-foreground" : "text-red-600"}`}
        >
          {e.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
          {caption}
        </motion.p>
      )}
    </div>
  );
}
