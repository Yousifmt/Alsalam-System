"use client";

/* =========================================================
 * Animated scenes for the Lessons 11–12 SOC lab.
 * ========================================================= */

import React from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Bug,
  Building2,
  CheckCircle2,
  Database,
  Eye,
  FileText,
  Globe,
  HardDrive,
  HeartPulse,
  Inbox,
  Laptop,
  Lock,
  Mail,
  Phone,
  Plug,
  Server,
  Network,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import type { LabEvent } from "@/lib/labs/types";
import { Box, Caption, Flow, Row, Scramble, Verdict, tones } from "@/components/labs/lab-animations";
import { CASE_EVENTS, EMAILS, FAIL_COUNTS, IR_PHASES, LOGS, NETFLOW, SANDBOX_TIMELINE, SERVICES, SIEM_SOURCES, TLS_VERSIONS, VOLATILITY } from "@/lib/labs/soc-sim";

type SocEv = Extract<LabEvent, { type: "soc" }>;
const I = (e: SocEv, k: string) => e.info?.[k];
const L = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

const Pill = ({ label, state, delay = 0 }: { label: string; state: "pass" | "fail" | "none" | "on" | "off"; delay?: number }) => (
  <motion.span
    initial={{ opacity: 0, scale: 0.6 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ delay }}
    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
      state === "pass" || state === "on" ? tones.ok : state === "fail" ? tones.bad : "border-dashed text-muted-foreground"
    }`}
  >
    {label} {state === "pass" ? "✓" : state === "fail" ? "✗" : state === "none" ? "—" : ""}
  </motion.span>
);

const Lines = ({ items, bad }: { items: string[]; bad: (s: string) => boolean }) => (
  <div className={`w-full max-w-xl space-y-0.5 rounded-md border p-2 font-mono text-[10px] ${tones.dark}`}>
    {items.map((l, i) => (
      <motion.div key={i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.12 }} className={`truncate ${bad(l) ? "rounded bg-red-500/40" : ""}`}>
        {l}
      </motion.div>
    ))}
  </div>
);

/* ================= L11 ================= */

function ProtoScene({ e }: { e: SocEv }) {
  const svc = SERVICES.find((s) => s.id === I(e, "id"));
  return (
    <div className="w-full">
      <Row>
        <Box icon={<Eye className="h-3.5 w-3.5" />} title={`${I(e, "from")}`} tone="bad">clear text — {svc?.label}</Box>
        <Flow delay={0.2} label="replace with" color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        <Box icon={e.ok ? <Lock className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />} title={String(I(e, "to"))} tone={e.ok ? "ok" : "bad"} delay={0.5} from="right">
          {e.ok ? "encrypted ✓" : "not a secure alternative"}
        </Box>
      </Row>
      <Caption delay={0.8}>{L(I(e, "done")).length}/6 services secured</Caption>
    </div>
  );
}

function SniffScene({ e }: { e: SocEv }) {
  const n = Number(I(e, "exposed"));
  return (
    <div className="flex w-full flex-col items-center">
      <div className="mb-1 text-xs font-semibold">👂 Attacker on the LAN captures:</div>
      <Lines items={L(I(e, "lines"))} bad={(l) => l.includes("⚠")} />
      <Verdict ok={n === 0} delay={0.9} text={n === 0 ? "Nothing readable — all traffic encrypted" : `${n} services leak data in clear text`} />
    </div>
  );
}

function TlsScene({ e }: { e: SocEv }) {
  const on = L(I(e, "enabled"));
  return (
    <div className="flex flex-col items-center">
      <div className="flex gap-2">
        {TLS_VERSIONS.map((v, i) => (
          <motion.div key={v} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: on.includes(v) ? 1 : 0.35 }} transition={{ delay: i * 0.1 }}
            className={`rounded-md border px-2 py-1 text-xs font-semibold ${on.includes(v) ? (["TLS1.2", "TLS1.3"].includes(v) ? tones.ok : tones.bad) : "line-through"}`}>
            {v}
          </motion.div>
        ))}
      </div>
      <Verdict ok={!!I(e, "safe")} delay={0.6} text={I(e, "safe") ? "Only TLS 1.2/1.3 — no downgrade possible" : "Weak versions still accepted (downgrade attack)"} />
    </div>
  );
}

function HeadersScene({ e }: { e: SocEv }) {
  const st = (k: string) => (I(e, k) === "pass" ? "pass" : I(e, k) === "fail" ? "fail" : "none") as "pass";
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
      <Box icon={<Mail className="h-3.5 w-3.5" />} title={String(I(e, "from"))} from="top">checking the sender…</Box>
      <div className="mt-3 flex gap-2">
        <Pill label="SPF" state={st("spf")} delay={0.3} />
        <Pill label="DKIM" state={st("dkim")} delay={0.6} />
        <Pill label="DMARC" state={st("dmarc")} delay={0.9} />
      </div>
      {I(e, "url") ? <Caption delay={1.1}>🔗 {String(I(e, "url"))}</Caption> : null}
      <Caption delay={1.2}>SPF = allowed server? · DKIM = valid signature? · DMARC = policy when they fail</Caption>
    </div>
  );
}

/** Arrow between two boxes; the envelope travels along it (left or right) only when active. */
function MailLane({ dir, active }: { dir: "left" | "right"; active: boolean }) {
  return (
    <div className={`relative mx-1 h-6 w-12 shrink-0 sm:w-20 ${active ? "" : "opacity-25"}`}>
      <div className={`absolute top-1/2 h-0.5 w-full -translate-y-1/2 ${active ? "bg-primary/60" : "bg-muted-foreground/40"}`} />
      <span className={`absolute top-1/2 -translate-y-1/2 text-xs text-muted-foreground ${dir === "left" ? "-left-1" : "-right-1"}`}>
        {dir === "left" ? "◀" : "▶"}
      </span>
      {active && (
        <motion.div
          className="absolute top-1/2 -translate-y-1/2"
          initial={{ left: dir === "left" ? "70%" : "0%", opacity: 0 }}
          animate={{ left: dir === "left" ? "0%" : "70%", opacity: [0, 1, 1, 0] }}
          transition={{ delay: 0.3, duration: 0.8, ease: "easeInOut" }}
        >
          <Mail className="h-4 w-4 text-primary" />
        </motion.div>
      )}
    </div>
  );
}

function VerdictScene({ e }: { e: SocEv }) {
  const toInbox = I(e, "choice") === "deliver";
  const mail = EMAILS.find((m) => m.id === I(e, "id"));
  const landed = (
    <motion.span initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.05 }} className="flex items-center gap-1">
      <Mail className="h-3.5 w-3.5" /> {mail?.id ?? "email"}
    </motion.span>
  );
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="flex w-full items-center justify-center">
        <Box icon={<Inbox className="h-3.5 w-3.5" />} title="Inbox" tone={toInbox ? "pub" : "plain"} className={toInbox ? "" : "opacity-50"}>
          {toInbox ? landed : "—"}
        </Box>
        <MailLane dir="left" active={toInbox} />
        <Box icon={<Mail className="h-3.5 w-3.5" />} title="Email gateway" tone="key" from="top" className="max-w-[12rem]">
          <span className="block truncate">{mail?.from}</span>
        </Box>
        <MailLane dir="right" active={!toInbox} />
        <Box icon={<ShieldAlert className="h-3.5 w-3.5" />} title="Quarantine" tone={!toInbox ? "bad" : "plain"} className={!toInbox ? "" : "opacity-50"}>
          {!toInbox ? landed : "—"}
        </Box>
      </div>
      <Verdict ok={e.ok} delay={1.2} text={e.ok ? "Correct decision" : "Wrong decision — read the explanation"} />
      <Caption delay={1.3}>
        {String(I(e, "correct"))}/{EMAILS.length} emails decided correctly
      </Caption>
    </div>
  );
}

function DlpScene({ e }: { e: SocEv }) {
  return (
    <div className="w-full">
      <Row>
        <Box icon={<Mail className="h-3.5 w-3.5" />} title="Outgoing email" tone="bad">4532-7781-…</Box>
        <Flow delay={0.2} />
        <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="DLP scan" tone="key" delay={0.4}>2 card numbers found</Box>
        <Flow delay={0.7} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        <Box icon={e.ok ? <XCircle className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />} title={e.ok ? "Blocked" : "Sent outside"} tone={e.ok ? "ok" : "bad"} delay={0.9} from="right">
          {String(I(e, "id"))}
        </Box>
      </Row>
    </div>
  );
}

function ResolveScene({ e }: { e: SocEv }) {
  const blocked = !!I(e, "blocked");
  const poisoned = !!I(e, "poisoned");
  const validated = !!I(e, "validated");
  const ip = String(I(e, "ip") ?? "0.0.0.0");
  return (
    <div className="w-full">
      <Row>
        <Box icon={<Laptop className="h-3.5 w-3.5" />} title="User">{String(I(e, "id"))}?</Box>
        <Flow delay={0.2} />
        <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="DNS filter" tone={blocked ? "ok" : "plain"} delay={0.3}>{blocked ? `blocked: ${I(e, "category")}` : "allowed"}</Box>
        {!blocked && (
          <>
            <Flow delay={0.6} />
            <Box icon={<Server className="h-3.5 w-3.5" />} title="DNS server" tone={poisoned && !validated ? "bad" : validated ? "ok" : "plain"} delay={0.8}>
              {validated ? "DNSSEC ✓ signature" : poisoned ? "poisoned cache ⚠" : "lookup"}
            </Box>
          </>
        )}
        <Flow delay={1} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        <Box title={blocked ? "0.0.0.0 (sinkhole)" : ip} tone={e.ok ? "ok" : "bad"} delay={1.2} from="right">
          {blocked ? "user is safe" : poisoned && !validated ? "attacker's server!" : e.ok ? "real address" : "dangerous site"}
        </Box>
      </Row>
    </div>
  );
}

function DnsToggleScene({ e }: { e: SocEv }) {
  if (e.kind === "poison") {
    return (
      <div className="flex w-full flex-col items-center">
        <Row>
          <Box icon={<Bug className="h-3.5 w-3.5" />} title="Attacker" tone="bad">forged answer</Box>
          <Flow delay={0.2} color="bg-red-500" label="inject" />
          <Box icon={<Database className="h-3.5 w-3.5" />} title="DNS cache" tone="bad" delay={0.5}>bank.example → 203.0.113.66</Box>
        </Row>
        <Caption delay={0.8}>Everyone asking for bank.example is now sent to the attacker.</Caption>
      </div>
    );
  }
  if (e.kind === "dnssec") {
    return <Verdict ok={e.ok} text={e.ok ? "DNSSEC ON — unsigned / forged answers will be rejected" : "DNSSEC OFF"} />;
  }
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {["phishing", "malware", "gambling", "social"].map((c, i) => (
        <Pill key={c} label={c} state={L(I(e, "on")).includes(c) ? "on" : "off"} delay={i * 0.1} />
      ))}
    </div>
  );
}

function AppScene({ e }: { e: SocEv }) {
  const result = String(I(e, "result"));
  if (result.startsWith("error")) {
    const verbose = result === "error-verbose";
    return (
      <div className="flex w-full max-w-xl flex-col items-center">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`w-full rounded-md border p-2 font-mono text-[10px] ${verbose ? tones.bad : tones.ok}`}>
          {verbose ? (
            <>500 Internal Server Error<br /><span className="bg-red-500/30">MySQLException: Access denied for &apos;shop_app&apos;@&apos;10.0.20.5&apos;</span><br />at /var/www/shop/db.js:14</>
          ) : (
            <>Something went wrong. Please try again. (ref #8812)</>
          )}
        </motion.div>
        {!verbose && <Caption delay={0.4}>📝 full details written to the server log only</Caption>}
        <Verdict ok={!verbose} delay={0.5} text={verbose ? "Error page leaks the DB user, server IP and file paths" : "No internal details shown to the user"} />
      </div>
    );
  }
  const via = I(e, "via");
  const stopAt = result === "blocked-client" ? 1 : result === "blocked-server" ? 2 : -1;
  const nodes = [
    { icon: <Laptop className="h-3.5 w-3.5" />, title: "Browser", sub: via === "proxy" ? "skipped by proxy" : "JS check" },
    { icon: <Globe className="h-3.5 w-3.5" />, title: via === "proxy" ? "Intercepting proxy" : "Network", sub: "request" },
    { icon: <Server className="h-3.5 w-3.5" />, title: "Server", sub: "input validation" },
    { icon: <Database className="h-3.5 w-3.5" />, title: "Database", sub: result === "bypassed" ? "injected SQL ran!" : "safe" },
  ];
  return (
    <div className="w-full">
      <Row>
        {nodes.map((n, i) => (
          <React.Fragment key={n.title}>
            {i > 0 && <Flow delay={i * 0.25} color={stopAt !== -1 && i > stopAt ? "bg-muted" : result === "bypassed" ? "bg-red-500" : "bg-emerald-500"} />}
            <Box
              icon={n.icon}
              title={n.title}
              tone={i === (stopAt === 1 ? 0 : stopAt) && stopAt !== -1 ? "ok" : result === "bypassed" && i === 3 ? "bad" : "plain"}
              delay={i * 0.25}
              className={stopAt !== -1 && i > (stopAt === 1 ? 0 : stopAt) ? "opacity-40" : ""}
            >
              {n.sub}
            </Box>
          </React.Fragment>
        ))}
      </Row>
      <div className="text-center">
        <Verdict
          ok={result !== "bypassed"}
          delay={1.1}
          text={
            result === "bypassed" ? "SQL injection worked — logged in as admin" : result === "blocked-client" ? "Stopped in the browser (but this can be skipped!)" : result === "blocked-server" ? "Stopped by the server — cannot be bypassed" : "Normal login"
          }
        />
      </div>
    </div>
  );
}

function SandboxScene({ e }: { e: SocEv }) {
  const id = String(I(e, "id"));
  if (id === "open-local") {
    return (
      <div className="flex flex-col items-center">
        <motion.div animate={{ x: [0, -8, 8, -6, 6, 0] }} transition={{ duration: 0.5 }}>
          <Laptop className="h-12 w-12 text-red-500" />
        </motion.div>
        <Verdict ok={false} text="Stopped! Unknown files never run on a real PC" />
      </div>
    );
  }
  if (id === "detonate") {
    return (
      <div className="w-full max-w-xl">
        <div className="relative rounded-xl border-2 border-dashed border-sky-500 bg-sky-500/5 p-2">
          <span className="absolute -top-2.5 left-3 bg-card px-1 text-[10px] font-semibold text-sky-600">🧪 Sandbox VM — isolated, no network</span>
          {SANDBOX_TIMELINE.map((x, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.35 }}
              className={`truncate font-mono text-[10px] ${x.tab === "network" ? "text-sky-600" : x.text.includes("locked") || x.text.includes("Run") ? "text-red-600" : ""}`}>
              +{x.t} {x.text}
            </motion.div>
          ))}
        </div>
        <Caption delay={2.6}>Everything happened inside the box — the real network was never touched.</Caption>
      </div>
    );
  }
  if (id === "verdict") {
    return (
      <motion.div initial={{ scale: 2, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ type: "spring" }}
        className={`rounded-md border-4 px-4 py-2 text-xl font-black ${e.ok ? "border-red-600 text-red-600" : "border-slate-400 text-slate-500"}`}>
        {String(I(e, "verdict")).toUpperCase()}
      </motion.div>
    );
  }
  if (id === "block") {
    return (
      <div className="w-full">
        <Row>
          <Box icon={<Bug className="h-3.5 w-3.5" />} title="IOC" tone={e.ok ? "bad" : "plain"}>{String(I(e, "ioc"))}</Box>
          <Flow delay={0.2} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
          <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Blocklist" tone={e.ok ? "ok" : "bad"} delay={0.4} from="right">
            {e.ok ? "email · DNS · EDR updated" : "not an IOC"}
          </Box>
        </Row>
      </div>
    );
  }
  return (
    <div className="w-full max-w-xl">
      <div className="mb-1 text-center text-xs font-semibold capitalize">{String(I(e, "tab"))}</div>
      <Lines items={SANDBOX_TIMELINE.filter((x) => x.tab === I(e, "tab")).map((x) => `+${x.t} ${x.text}`)} bad={() => false} />
      <Caption>{L(I(e, "tabs")).length}/3 report sections reviewed</Caption>
    </div>
  );
}

/* ================= L12 ================= */

function OrderScene({ e, items }: { e: SocEv; items: string[] }) {
  const order = L(I(e, "order"));
  const wrongAt = Number(I(e, "wrongAt"));
  return (
    <div className="flex w-full max-w-2xl flex-wrap justify-center gap-1.5">
      {order.map((p, i) => (
        <motion.div key={p} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }}
          className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${e.ok || i < wrongAt ? tones.ok : i === wrongAt ? tones.bad : "opacity-50"}`}>
          {i + 1}. {p}
        </motion.div>
      ))}
      <div className="w-full text-center">
        <Verdict ok={e.ok} delay={items.length * 0.15} text={e.ok ? "Correct order" : `Check position ${wrongAt + 1}`} />
      </div>
    </div>
  );
}

function IrDecisionScene({ e }: { e: SocEv }) {
  const id = String(I(e, "id"));
  const scenes: Record<string, React.ReactNode> = {
    isolate: (
      <Row>
        <Box icon={<Server className="h-3.5 w-3.5" />} title="db (still running)" tone="ok">RAM evidence kept</Box>
        <motion.div initial={{ scaleX: 1 }} animate={{ scaleX: [1, 1, 0.2] }} transition={{ duration: 0.8 }} className="mx-2 flex items-center gap-1">
          <Plug className="h-5 w-5" /><span className="text-red-500">✂</span>
        </motion.div>
        <Box icon={<Globe className="h-3.5 w-3.5" />} title="Network" tone="bad" delay={0.6}>disconnected</Box>
      </Row>
    ),
    shutdown: (
      <Row>
        <Box icon={<Server className="h-3.5 w-3.5" />} title="db powered off" tone="bad">
          <motion.span animate={{ opacity: [1, 0] }} transition={{ delay: 0.4, duration: 1 }}>RAM: processes, keys, connections…</motion.span>
        </Box>
      </Row>
    ),
    wipe: <Row><Box icon={<Trash2 className="h-3.5 w-3.5" />} title="Disk wiped" tone="bad">all evidence gone</Box></Row>,
    email: (
      <Row>
        <Box icon={<Mail className="h-3.5 w-3.5" />} title="Response plan by email" tone="bad" />
        <Flow delay={0.3} color="bg-red-500" />
        <Box icon={<Eye className="h-3.5 w-3.5" />} title="Attacker reads it" tone="bad" delay={0.5} />
      </Row>
    ),
    oob: (
      <Row>
        <Box icon={<Phone className="h-3.5 w-3.5" />} title="Phone / separate chat" tone="ok" />
        <Flow delay={0.3} color="bg-emerald-500" />
        <Box icon={<Building2 className="h-3.5 w-3.5" />} title="Response team" tone="ok" delay={0.5}>attacker can&apos;t see it</Box>
      </Row>
    ),
    reboot: <Row><Box icon={<Bug className="h-3.5 w-3.5" />} title="Rebooted" tone="bad">backdoor still there</Box></Row>,
    backup: (
      <Row>
        <Box icon={<HardDrive className="h-3.5 w-3.5" />} title="Clean backup" tone="ok" />
        <Flow delay={0.3} color="bg-emerald-500" label="restore" />
        <Box icon={<Server className="h-3.5 w-3.5" />} title="db rebuilt" tone="ok" delay={0.5}>then re-audit</Box>
      </Row>
    ),
  };
  return (
    <div className="flex w-full flex-col items-center">
      {scenes[id]}
      <Verdict ok={e.ok} delay={0.9} text={e.ok ? "Good decision" : "Bad decision — see why below"} />
    </div>
  );
}

function FxScene({ e }: { e: SocEv }) {
  if (e.kind === "fx-order") return <OrderScene e={e} items={VOLATILITY} />;
  if (e.kind === "fx-wb") return <Verdict ok={e.ok} text={e.ok ? "Write blocker ON — evidence disk is read-only" : "Write blocker OFF"} />;
  if (e.kind === "fx-image") {
    return (
      <div className="w-full">
        <Row>
          <Box icon={<HardDrive className="h-3.5 w-3.5" />} title="Evidence disk" tone={e.ok ? "plain" : "bad"}>{e.ok ? "untouched" : "being modified!"}</Box>
          <Flow delay={0.2} />
          <Box icon={<Lock className="h-3.5 w-3.5" />} title="Write blocker" tone={e.ok ? "ok" : "bad"} delay={0.3}>{e.ok ? "read-only" : "missing"}</Box>
          <Flow delay={0.6} />
          <Box icon={<HardDrive className="h-3.5 w-3.5" />} title="evidence.dd" tone={e.ok ? "ok" : "plain"} delay={0.8} from="right">
            {e.ok ? <motion.div className="h-1.5 w-20 rounded bg-emerald-500" initial={{ width: 0 }} animate={{ width: 80 }} transition={{ delay: 0.9, duration: 1 }} /> : "stopped"}
          </Box>
        </Row>
      </div>
    );
  }
  if (e.kind === "fx-hash") {
    const hashed = L(I(e, "hashed"));
    return (
      <div className="w-full max-w-xl space-y-1.5">
        {["source", "image"].map((h, i) => (
          <motion.div key={h} initial={{ opacity: 0 }} animate={{ opacity: hashed.includes(h) ? 1 : 0.3 }} transition={{ delay: i * 0.3 }}
            className={`flex items-center gap-2 rounded-md border px-2 py-1 font-mono text-[11px] ${I(e, "match") ? tones.ok : ""}`}>
            <span className="w-24 font-sans font-semibold">{h === "source" ? "Source disk" : "Image"}</span>
            {hashed.includes(h) ? <Scramble text="9f2c4e1a…b7d03e55" delay={i * 300} /> : "not hashed yet"}
          </motion.div>
        ))}
        {I(e, "match") ? <div className="text-center"><Verdict ok delay={0.8} text="Hashes match — the copy is identical" /></div> : null}
      </div>
    );
  }
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        {["Collected", "Sealed bag #4471", "Evidence locker", "Court"].map((x, i) => (
          <React.Fragment key={x}>
            {i > 0 && <Flow delay={i * 0.3} color="bg-emerald-500" />}
            <Box icon={<FileText className="h-3.5 w-3.5" />} title={x} tone="ok" delay={i * 0.3}>signed</Box>
          </React.Fragment>
        ))}
      </Row>
      <Caption delay={1.3}>Chain of custody: every hand-over is recorded.</Caption>
    </div>
  );
}

function LogScene({ e }: { e: SocEv }) {
  const src = String(I(e, "src"));
  const line = LOGS[src]?.lines.find((l) => l.id === I(e, "id"));
  if (e.kind === "log-inspect") {
    const parts: [string, string, string][] = [
      ["timestamp", String(I(e, "time")), "bg-sky-500/20"],
      ["host", String(I(e, "host")), "bg-violet-500/20"],
      ["process[pid]", `${I(e, "process")}[${I(e, "pid")}]`, "bg-amber-500/20"],
      ["message", String(I(e, "message")), "bg-emerald-500/20"],
    ];
    return (
      <div className="flex w-full max-w-2xl flex-wrap justify-center gap-1.5">
        {parts.map(([label, val, cls], i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.2 }} className={`max-w-full rounded-md px-2 py-1 ${cls}`}>
            <div className="text-[9px] font-bold uppercase text-muted-foreground">{label}</div>
            <div className="break-all font-mono text-[11px]">{val}</div>
          </motion.div>
        ))}
      </div>
    );
  }
  const tag = String(I(e, "tag"));
  const meaning: Record<string, string> = {
    failed: "Brute-force attempt (failed password from the attacker)",
    "success-attacker": "Break-in: the attacker guessed the password",
    "user-created": "Persistence: a backdoor account was created (4720)",
    c2: "Exfiltration: 4.8 GB sent to the C2 server",
  };
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <motion.div initial={{ backgroundColor: "rgba(245,158,11,0.5)" }} animate={{ backgroundColor: tag ? "rgba(245,158,11,0.15)" : "rgba(148,163,184,0.15)" }} transition={{ duration: 1 }}
        className="w-full break-all rounded-md px-2 py-1 font-mono text-[11px]">
        {line?.text}
      </motion.div>
      <Verdict ok={!!tag} delay={0.5} text={tag ? meaning[tag] : "Normal activity — not part of the attack"} />
    </div>
  );
}

function SiemScene({ e }: { e: SocEv }) {
  if (e.kind === "siem-source") {
    const on = L(I(e, "sources"));
    return (
      <div className="flex w-full max-w-xl items-center justify-between">
        <div className="space-y-1">
          {SIEM_SOURCES.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: on.includes(s.id) ? 1 : 0.3, x: 0 }} transition={{ delay: i * 0.1 }}
              className={`rounded border px-2 py-0.5 text-[11px] ${on.includes(s.id) ? tones.ok : ""}`}>{s.label} · {s.how}</motion.div>
          ))}
        </div>
        <Flow delay={0.3} label="logs" />
        <Box icon={<Database className="h-3.5 w-3.5" />} title="SIEM" tone="key" delay={0.5}>{on.length}/4 sources</Box>
      </div>
    );
  }
  if (e.kind === "siem-normalize") {
    return (
      <div className="w-full max-w-2xl">
        <Row>
          <div className="space-y-0.5 font-mono text-[9px]">
            <div className="rounded bg-muted px-1">Nov 29 02:31:07 db sshd: Failed password … 203.0.113.50</div>
            <div className="rounded bg-muted px-1">4625 · administrator · 203.0.113.50</div>
            <div className="rounded bg-muted px-1">DENY IN 203.0.113.50:40112 → 10.0.30.10:23</div>
          </div>
          <Flow delay={0.3} label="normalize" />
          <Box title="Same fields" tone="ok" delay={0.6} from="right">time · src IP · user · action · result</Box>
        </Row>
      </div>
    );
  }
  if (e.kind === "siem-rule") {
    return (
      <div className="w-full">
        <Row>
          <Box title="auth: 12× failed" tone="plain">203.0.113.50</Box>
          <span className="mx-1 text-lg">+</span>
          <Box title="auth: success" tone="plain" delay={0.3}>same IP</Box>
          <Flow delay={0.6} label="correlate" />
          <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1], rotate: [0, -15, 15, 0] }} transition={{ delay: 0.9, duration: 0.6 }}>
            <Bell className="h-9 w-9 text-red-500" />
          </motion.div>
        </Row>
        <Caption delay={1.2}>Two ordinary events from one source become one high-priority alert.</Caption>
      </div>
    );
  }
  if (e.kind === "siem-triage") {
    return (
      <div className="flex flex-col items-center">
        <Box title={String(I(e, "id"))} tone={e.ok ? "ok" : "bad"} from="pop">marked {String(I(e, "choice")).toUpperCase()}</Box>
        <Verdict ok={e.ok} delay={0.3} text={e.ok ? "Correct triage" : "Wrong — reconsider"} />
        <Caption delay={0.5}>{String(I(e, "correct"))}/5 alerts triaged correctly</Caption>
      </div>
    );
  }
  const t = Number(I(e, "threshold"));
  return (
    <div className="w-full max-w-xl space-y-1">
      {FAIL_COUNTS.map((f, i) => {
        const alert = f.n >= t;
        const label = alert ? (f.attack ? "TP" : "FP") : f.attack ? "FN" : "ok";
        return (
          <div key={f.who} className="flex items-center gap-2 text-[11px]">
            <span className="w-40 truncate">{f.who}</span>
            <div className="relative h-3.5 flex-1 rounded bg-muted">
              <motion.div className={`h-3.5 rounded ${f.attack ? "bg-red-500" : "bg-sky-500"}`} initial={{ width: 0 }} animate={{ width: `${(f.n / 20) * 100}%` }} transition={{ delay: i * 0.1 }} />
              <motion.div className="absolute -top-1 h-5 w-0.5 bg-foreground" initial={{ left: 0 }} animate={{ left: `${(t / 20) * 100}%` }} />
            </div>
            <span className={`w-8 rounded text-center font-bold ${label === "TP" ? "bg-emerald-500/20" : label === "ok" ? "" : "bg-red-500/20 text-red-600"}`}>{label}</span>
          </div>
        );
      })}
      <div className="text-center">
        <Verdict ok={e.ok} delay={0.4} text={`threshold ${t}: ${I(e, "fp")} false positives · ${I(e, "fn")} false negatives`} />
      </div>
    </div>
  );
}

function MonScene({ e }: { e: SocEv }) {
  if (e.kind === "mon-flag") {
    return (
      <div className="w-full max-w-xl space-y-1">
        {NETFLOW.map((f, i) => (
          <div key={f.id} className="flex items-center gap-2 text-[11px]">
            <span className="w-28 truncate">{f.src}</span>
            <motion.div className={`h-3 rounded ${f.bad ? "bg-red-500" : "bg-sky-500/60"}`} initial={{ width: 0 }} animate={{ width: `${parseFloat(f.bytes) * (f.bytes.includes("GB") ? 60 : 0.06)}px` }} transition={{ delay: i * 0.1 }} />
            <span>{f.bytes}</span>
            {f.id === I(e, "id") && (e.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-red-500" />)}
          </div>
        ))}
        <Caption delay={0.6}>NetFlow shows volume and destinations — enough to spot exfiltration.</Caption>
      </div>
    );
  }
  if (e.kind === "mon-ack") {
    return (
      <div className="flex w-full flex-col items-center">
        <svg viewBox="0 0 200 40" className="h-12 w-72">
          <motion.polyline points="0,20 30,20 38,5 46,35 54,20 90,20 100,20 200,20" fill="none" stroke="rgb(239 68 68)" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
        </svg>
        <Row>
          <Box icon={<HeartPulse className="h-3.5 w-3.5" />} title="files" tone="bad">3 heartbeats missed</Box>
          <Flow delay={0.8} label="failover" color="bg-emerald-500" />
          <Box icon={<Server className="h-3.5 w-3.5" />} title="files-2" tone="ok" delay={1}>serving users</Box>
        </Row>
      </div>
    );
  }
  if (e.kind === "mon-trap") {
    return (
      <div className="w-full">
        <Row>
          <Box icon={<Server className="h-3.5 w-3.5" />} title="Network device">SNMP agent</Box>
          <Flow delay={0.2} label="trap" color={e.ok ? "bg-red-500" : "bg-sky-500"} />
          <Box icon={e.ok ? <ShieldAlert className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />} title="Monitoring" tone={e.ok ? "bad" : "pub"} delay={0.4} from="right">
            {e.ok ? "security issue: SNMPv1 'public'" : "availability event"}
          </Box>
        </Row>
      </div>
    );
  }
  const failed = L(I(e, "failed")).length;
  const pct = Math.round(((5 - failed) / 5) * 100);
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-24 w-24">
        <svg viewBox="0 0 36 36" className="h-24 w-24 -rotate-90">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="3.5" />
          <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke={pct === 100 ? "rgb(16 185 129)" : "rgb(245 158 11)"} strokeWidth="3.5" strokeDasharray="100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - pct }} transition={{ duration: 1 }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-lg font-bold">{pct}%</div>
      </div>
      <Caption delay={0.6}>SCAP baseline compliance — {failed === 0 ? "all checks pass ✓" : `${failed} failed check(s)`}</Caption>
    </div>
  );
}

/* ================= final mission · ransomware case ================= */

/** Isolating a host: a small network map — the cut cable, quarantine, and who can still work. */
const MAP = {
  hub: { x: 220, y: 34 },
  hosts: [
    { id: "pc-hr-07", label: "pc-hr-07", sub: "HR PC", x: 75, y: 128, server: false },
    { id: "pc-hr-02", label: "pc-hr-02", sub: "HR PC", x: 220, y: 128, server: false },
    { id: "files01", label: "files01", sub: "HR share", x: 365, y: 128, server: true },
  ],
};

function IsolateMap({ e }: { e: SocEv }) {
  const acted = String(I(e, "id"));
  const on = !!I(e, "on");
  const isolated = L(I(e, "isolated"));
  const serverCut = isolated.includes("files01");
  const { hub, hosts } = MAP;
  const W = 110;
  const H = 40;

  return (
    <div className="flex w-full max-w-lg flex-col items-center">
      <svg viewBox="0 0 440 170" className="w-full" style={{ maxHeight: 190 }}>
        {/* cables */}
        {hosts.map((h, i) => {
          const cut = isolated.includes(h.id);
          const justCut = cut && h.id === acted && on;
          const mx = (hub.x + h.x) / 2;
          const my = (hub.y + 16 + h.y - H / 2) / 2;
          const y1 = hub.y + 16;
          const y2 = h.y - H / 2;
          return (
            <g key={h.id}>
              {/* the working cable fades out when it is cut */}
              <motion.line
                x1={hub.x} y1={y1} x2={h.x} y2={y2}
                strokeWidth={2.5}
                stroke="currentColor"
                className="text-muted-foreground/50"
                initial={{ opacity: justCut ? 1 : cut ? 0 : 1 }}
                animate={{ opacity: cut ? 0 : 1 }}
                transition={{ delay: 0.35, duration: 0.4 }}
              />
              {cut && (
                <>
                  {/* two broken ends */}
                  <motion.line x1={hub.x} y1={y1} x2={hub.x + (mx - hub.x) * 0.8} y2={y1 + (my - y1) * 0.8} stroke="rgb(239 68 68)" strokeWidth={2.5} strokeDasharray="5 4"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: justCut ? 0.5 : 0 }} />
                  <motion.line x1={h.x + (mx - h.x) * 0.8} y1={y2 + (my - y2) * 0.8} x2={h.x} y2={y2} stroke="rgb(239 68 68)" strokeWidth={2.5} strokeDasharray="5 4"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: justCut ? 0.5 : 0 }} />
                  {/* the cut */}
                  <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: justCut ? 0.6 : 0, type: "spring", stiffness: 300, damping: 14 }}>
                    <circle cx={mx} cy={my} r={10} fill="rgb(239 68 68)" />
                    <path d={`M ${mx - 4} ${my - 4} L ${mx + 4} ${my + 4} M ${mx + 4} ${my - 4} L ${mx - 4} ${my + 4}`} stroke="white" strokeWidth={2.2} strokeLinecap="round" />
                  </motion.g>
                </>
              )}
              {/* traffic keeps flowing on cables that are still connected */}
              {!cut &&
                [0, 1].map((k) => (
                  <motion.circle
                    key={k}
                    r={3.5}
                    fill={h.server && serverCut ? "rgb(239 68 68)" : "rgb(16 185 129)"}
                    initial={{ cx: hub.x, cy: y1, opacity: 0 }}
                    animate={{ cx: [hub.x, h.x], cy: [y1, y2], opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 1.3, delay: 0.9 + i * 0.25 + k * 0.65, repeat: Infinity, repeatDelay: 0.3, ease: "linear" }}
                  />
                ))}
            </g>
          );
        })}

        {/* switch */}
        <g>
          <circle cx={hub.x} cy={hub.y} r={16} className="fill-background" stroke="currentColor" strokeWidth={1.5} />
          <Network x={hub.x - 9} y={hub.y - 9} size={18} />
          <text x={hub.x + 24} y={hub.y + 4} fontSize={10} className="fill-muted-foreground">network switch</text>
        </g>

        {/* hosts */}
        {hosts.map((h) => {
          const cut = isolated.includes(h.id);
          const isActed = h.id === acted;
          const bad = cut && !h.id.startsWith("pc-hr-07"); // isolating the victim or a clean PC
          const stroke = cut ? (bad ? "rgb(239 68 68)" : "rgb(245 158 11)") : isActed ? "rgb(16 185 129)" : "currentColor";
          return (
            <motion.g key={h.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <motion.rect
                x={h.x - W / 2} y={h.y - H / 2} width={W} height={H} rx={8}
                className="fill-background"
                stroke={stroke}
                strokeWidth={cut || isActed ? 2.2 : 1.2}
                strokeDasharray={cut ? "6 4" : undefined}
                animate={isActed && on ? { scale: [1, 1.06, 1] } : {}}
                transition={{ delay: 0.6, duration: 0.5 }}
              />
              {h.server ? <Server x={h.x - W / 2 + 7} y={h.y - 9} size={16} /> : <Laptop x={h.x - W / 2 + 7} y={h.y - 9} size={16} />}
              <text x={h.x - W / 2 + 28} y={h.y - 3} fontSize={11} fontWeight={600} className="fill-foreground">{h.label}</text>
              <text x={h.x - W / 2 + 28} y={h.y + 10} fontSize={9} className="fill-muted-foreground">{h.sub}</text>
              {cut && (
                <motion.g initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: isActed ? 0.8 : 0 }}>
                  <rect x={h.x - 38} y={h.y + H / 2 + 4} width={76} height={15} rx={7.5} fill={bad ? "rgb(239 68 68)" : "rgb(245 158 11)"} />
                  <text x={h.x} y={h.y + H / 2 + 14.5} fontSize={8.5} fontWeight={700} textAnchor="middle" fill="white">🔒 QUARANTINED</text>
                </motion.g>
              )}
            </motion.g>
          );
        })}
      </svg>
      <Verdict
        ok={e.ok}
        delay={1.1}
        text={
          !on
            ? `${acted} reconnected — traffic flows again`
            : acted === "pc-hr-07"
            ? "pc-hr-07 is cut off: the ransomware can't reach the HR share"
            : acted === "files01"
            ? "files01 is the VICTIM — now nobody can open any file"
            : "pc-hr-02 is clean — a colleague just lost their network"
        }
      />
      {on && acted === "pc-hr-07" && <Caption delay={1.3}>Still powered on, so the evidence in memory is kept for the investigation.</Caption>}
    </div>
  );
}

function CaseScene({ e }: { e: SocEv }) {
  if (e.kind === "case-mark") {
    const idx = CASE_EVENTS.findIndex((x) => x.id === I(e, "id"));
    return (
      <div className="flex w-full max-w-2xl flex-col items-center">
        <div className="relative flex w-full items-center justify-between px-2">
          <div className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground/30" />
          {CASE_EVENTS.map((x, i) => (
            <motion.div
              key={x.id}
              initial={{ scale: 0 }}
              animate={{ scale: i === idx ? [0, 1.6, 1.3] : 1 }}
              transition={{ delay: i * 0.06 }}
              className={`relative z-10 h-3 w-3 rounded-full border-2 ${i === idx ? (e.ok ? "border-red-600 bg-red-500" : "border-amber-500 bg-amber-400") : "border-muted-foreground/40 bg-background"}`}
              title={x.time}
            />
          ))}
        </div>
        <div className="mt-1 flex w-full justify-between px-1 text-[9px] text-muted-foreground">
          <span>{CASE_EVENTS[0].time}</span>
          <span>{CASE_EVENTS[CASE_EVENTS.length - 1].time}</span>
        </div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className={`mt-2 w-full rounded-md border px-2 py-1 text-[11px] ${e.ok ? tones.bad : tones.key}`}>
          <b>{String(I(e, "time"))} · {String(I(e, "source"))}</b> — {String(I(e, "text"))}
        </motion.div>
        <Verdict ok={e.ok} delay={0.9} text={e.ok ? "Patient zero found: the phishing email" : "Not the first malicious event — look earlier"} />
      </div>
    );
  }
  if (e.kind === "case-block") {
    return (
      <div className="flex w-full flex-col items-center">
        <Row>
          <Box icon={<Bug className="h-3.5 w-3.5" />} title={String(I(e, "label"))} tone={e.ok ? "bad" : "plain"}>{String(I(e, "kind"))}</Box>
          <Flow delay={0.2} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
          <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Blocklist" tone={e.ok ? "ok" : "bad"} delay={0.4} from="right">
            {e.ok ? `${L(I(e, "blocked")).length}/4 attacker indicators` : "refused — legitimate"}
          </Box>
        </Row>
        <Caption delay={0.7}>{e.ok ? "Email gateway · DNS filter · firewall · EDR all learn it at once." : "Blocking legitimate things breaks the business."}</Caption>
      </div>
    );
  }
  if (e.kind === "case-contain") {
    const host = I(e, "kind") === "host";
    return (
      <div className="flex w-full flex-col items-center">
        {host ? (
          <IsolateMap e={e} />
        ) : (
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`rounded-lg border px-4 py-2 text-sm ${e.ok ? tones.ok : tones.bad}`}>
            <Lock className="mr-1 inline h-4 w-4" /> {String(I(e, "id"))} {e.ok ? "disabled · sessions revoked" : "not disabled"}
          </motion.div>
        )}
        {!host && <Verdict ok={e.ok} delay={0.8} text={e.ok ? "The attacker can't keep using this account" : "That blocks a colleague, not the attacker"} />}
      </div>
    );
  }
  if (e.kind === "case-restore") {
    const picked = String(I(e, "id"));
    const points = [
      { id: "mon0200", label: "Mon 02:00", x: 5 },
      { id: "tue0200", label: "Tue 02:00", x: 62 },
      { id: "tue0300", label: "Tue 03:00", x: 92 },
    ];
    return (
      <div className="flex w-full max-w-xl flex-col items-center">
        <div className="relative h-14 w-full">
          <div className="absolute inset-x-0 top-6 h-0.5 bg-muted-foreground/30" />
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute top-0 h-12 border-l-2 border-dashed border-red-500" style={{ left: "75%" }}>
            <span className="ml-1 whitespace-nowrap text-[9px] font-semibold text-red-600">encryption 02:47</span>
          </motion.div>
          {points.map((pt, i) => (
            <motion.div key={pt.id} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.15 }} className="absolute top-4 -translate-x-1/2 text-center" style={{ left: `${pt.x}%` }}>
              <div className={`mx-auto h-4 w-4 rounded-full border-2 ${pt.id === picked ? (e.ok ? "border-emerald-600 bg-emerald-500" : "border-red-600 bg-red-500") : "border-muted-foreground/40 bg-background"}`} />
              <div className="mt-0.5 whitespace-nowrap text-[9px]">{pt.label}</div>
            </motion.div>
          ))}
        </div>
        <Verdict ok={e.ok} delay={0.8} text={e.ok ? "Newest clean snapshot → least data lost" : picked === "tue0300" ? "Taken after 02:47 — it contains .locked files" : "Clean, but a newer clean snapshot exists"} />
      </div>
    );
  }
  // case-replay
  const files = Number(I(e, "files"));
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
      <div className="mb-1 text-[11px] text-muted-foreground">
        {String(I(e, "source"))} · {String(I(e, "condition"))}
      </div>
      <div className="relative h-4 w-full rounded bg-muted">
        <motion.div className={`h-4 rounded ${e.ok ? "bg-emerald-500" : "bg-red-500"}`} initial={{ width: 0 }} animate={{ width: `${Math.max(2, (files / 4812) * 100)}%` }} transition={{ delay: 0.3, duration: 1 }} />
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-1 text-sm font-bold">
        {files.toLocaleString()} / 4,812 files encrypted
      </motion.div>
      {I(e, "detected") ? (
        <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1], rotate: [0, -15, 15, 0] }} transition={{ delay: 0.5, duration: 0.6 }}>
          <Bell className="h-7 w-7 text-red-500" />
        </motion.div>
      ) : null}
      <Verdict ok={e.ok} delay={1.4} text={e.ok ? "Detected at 02:48 and contained automatically" : "This rule would not have saved the HR share"} />
    </div>
  );
}

/* ================= dispatcher ================= */

export function socScene(ev: LabEvent): React.ReactNode | null {
  if (ev.type !== "soc") return null;
  const e = ev;
  switch (e.kind) {
    case "proto": return <ProtoScene e={e} />;
    case "sniff": return <SniffScene e={e} />;
    case "tls": return <TlsScene e={e} />;
    case "headers": return <HeadersScene e={e} />;
    case "verdict": return <VerdictScene e={e} />;
    case "dlp": return <DlpScene e={e} />;
    case "resolve": return <ResolveScene e={e} />;
    case "filter":
    case "poison":
    case "dnssec": return <DnsToggleScene e={e} />;
    case "app": return <AppScene e={e} />;
    case "app-set": return <Verdict ok={!!I(e, "on")} text={`${String(I(e, "id"))} protection ${I(e, "on") ? "ON" : "OFF"}`} />;
    case "sandbox": return <SandboxScene e={e} />;
    case "ir-order": return <OrderScene e={e} items={IR_PHASES} />;
    case "ir-contain":
    case "ir-comms":
    case "ir-recover": return <IrDecisionScene e={e} />;
    case "log-inspect":
    case "log-mark": return <LogScene e={e} />;
    default:
      if (e.kind.startsWith("fx-")) return <FxScene e={e} />;
      if (e.kind.startsWith("siem-")) return <SiemScene e={e} />;
      if (e.kind.startsWith("mon-")) return <MonScene e={e} />;
      if (e.kind.startsWith("case-")) return <CaseScene e={e} />;
      return null;
  }
}
