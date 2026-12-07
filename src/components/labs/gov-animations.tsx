"use client";

/* =========================================================
 * Animations for the Lessons 14–16 GRC lab.
 * Each scene shows the IDEA behind the click: the document
 * pyramid, a change crashing the shop vs going through the
 * CAB, a playbook running, risks on a heat map, the SLE/ALE
 * formulas, inherent vs residual against the appetite line,
 * the BIA timeline (RPO · RTO · WRT · MTD), vendors, scope
 * and recon, data labels, tokens, the 72-hour clock, DLP and
 * the phishing results before and after training.
 * ========================================================= */

import React from "react";
import { motion } from "framer-motion";
import {
  AlarmClock,
  Award,
  Ban,
  Bot,
  Building2,
  Check,
  Cloud,
  CreditCard,
  Database,
  FileText,
  Flame,
  Globe,
  HardDrive,
  Handshake,
  KeyRound,
  Landmark,
  Lock,
  Mail,
  Monitor,
  Moon,
  Radar,
  Scale,
  Server,
  Shield,
  ShieldCheck,
  ShieldOff,
  Siren,
  Stamp,
  Tags,
  Trash2,
  Umbrella,
  Upload,
  User,
  Users,
  Vault,
} from "lucide-react";
import type { LabEvent } from "@/lib/labs/types";
import { Box, Caption, Flow, Row, Verdict, type VerdictKind } from "@/components/labs/lab-animations";
import {
  AGREEMENTS,
  APPETITE,
  ARRAYS,
  AUDIT_KINDS,
  AUDITS,
  BIA_TARGET,
  BLOCKS,
  CALC,
  CARD_ROWS,
  CLASSES,
  CLAUSES,
  CONSEQUENCES,
  CONTROL_COST,
  DATASETS,
  DATA_ITEMS,
  DESK,
  DISPOSAL,
  DISPOSAL_METHODS,
  DLP_CHANNELS,
  DOCS,
  ENTITIES,
  FIN_BIA,
  FIN_CALC,
  FIN_DATA,
  FIN_FINDINGS,
  LEVELS,
  METHODS,
  PLACES,
  PT_TYPES,
  RECON,
  REGISTER,
  RISKS_MAP,
  ROLES,
  SCOPE,
  STATES,
  TIERS,
  VENDORS,
  type Lvl,
} from "@/lib/labs/gov-sim";

type GovEv = Extract<LabEvent, { type: "gov" }>;
const I = (e: GovEv, k: string) => e.info?.[k];
const S = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const N = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0));
const L = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const V = ({ ok, text, kind, delay = 0.8 }: { ok: boolean; text: React.ReactNode; kind?: VerdictKind; delay?: number }) => (
  <Verdict ok={ok} text={text} kind={kind} delay={delay} />
);

const Title = ({ children }: { children: React.ReactNode }) => <div className="mb-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</div>;

/** a card that flies in and lands (ok) or bounces back (wrong) */
function Fly({ ok, children, className = "" }: { ok: boolean; children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ y: -40, opacity: 0, scale: 0.8 }}
      animate={ok ? { y: 0, opacity: 1, scale: 1 } : { y: [-40, 0, -14, 0], x: [0, 0, -8, 8, -4, 0], opacity: 1, scale: 1 }}
      transition={{ duration: 0.7 }}
      className={`rounded-md border px-3 py-1.5 text-center text-xs font-semibold shadow-sm ${ok ? "border-emerald-500/60 bg-emerald-500/10" : "border-red-500/60 bg-red-500/10"} ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* ================================================ 1 · documents & laws */

const TIER_STYLE: Record<string, string> = {
  policy: "bg-indigo-500/80 text-white",
  standard: "bg-sky-500/80 text-white",
  procedure: "bg-teal-500/80 text-white",
  guideline: "border border-dashed border-amber-500 bg-amber-400/20",
};

function PyramidScene({ e }: { e: GovEv }) {
  const d = DOCS.find((x) => x.id === S(I(e, "id")));
  const tier = S(I(e, "tier"));
  const mandatory = ["policy", "standard", "procedure"];
  return (
    <div className="flex w-[30rem] flex-col items-center">
      <Fly ok={e.ok}>
        <FileText className="mr-1 inline h-3.5 w-3.5" />
        {d?.title}
      </Fly>
      <div className="mt-3 flex w-full items-end gap-3">
        <div className="flex flex-1 flex-col items-center gap-1">
          {mandatory.map((t, i) => (
            <motion.div
              key={t}
              animate={tier === t ? { scale: [1, 1.08, 1] } : {}}
              transition={{ delay: 0.6 }}
              className={`rounded px-2 py-1.5 text-center text-[11px] font-semibold ${TIER_STYLE[t]} ${tier === t ? (e.ok ? "ring-4 ring-emerald-400" : "ring-4 ring-red-400") : ""}`}
              style={{ width: `${45 + i * 27}%` }}
            >
              {TIERS.find((x) => x.id === t)?.label} — {["WHAT & WHY", "exact requirement", "HOW, step by step"][i]}
            </motion.div>
          ))}
          <div className="text-[10px] font-semibold text-red-600">mandatory</div>
        </div>
        <div className="flex w-32 flex-col items-center gap-1">
          <motion.div
            animate={tier === "guideline" ? { scale: [1, 1.08, 1] } : {}}
            transition={{ delay: 0.6 }}
            className={`w-full rounded px-2 py-1.5 text-center text-[11px] font-semibold ${TIER_STYLE.guideline} ${tier === "guideline" ? (e.ok ? "ring-4 ring-emerald-400" : "ring-4 ring-red-400") : ""}`}
          >
            Guideline — advice
          </motion.div>
          <div className="text-[10px] font-semibold text-amber-600">optional</div>
        </div>
      </div>
      <V ok={e.ok} kind={e.ok ? "ok" : "fail"} text={e.ok ? `Filed ${N(I(e, "filed"))}/${N(I(e, "total"))}` : `Not a ${tier}`} />
    </div>
  );
}

const LAW_STYLE: Record<string, { icon: React.ReactNode; tone: string; what: string }> = {
  HIPAA: { icon: <Shield className="h-5 w-5" />, tone: "border-rose-500/60 bg-rose-500/10", what: "US health information" },
  "PCI DSS": { icon: <CreditCard className="h-5 w-5" />, tone: "border-amber-500/60 bg-amber-500/10", what: "card payments" },
  GDPR: { icon: <Globe className="h-5 w-5" />, tone: "border-sky-500/60 bg-sky-500/10", what: "people in the EU" },
  GLBA: { icon: <Landmark className="h-5 w-5" />, tone: "border-violet-500/60 bg-violet-500/10", what: "US financial services customers" },
};

function LawScene({ e, label }: { e: GovEv; label?: string }) {
  const law = S(I(e, "law"));
  const st = LAW_STYLE[law];
  return (
    <div className="flex flex-col items-center">
      <Row>
        <Box icon={<Database className="h-4 w-4" />} title="Data set" className="w-44">
          {label}
        </Box>
        <Flow delay={0.2} color={e.ok ? "bg-emerald-500" : "bg-red-500"} label="covered by" />
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.5, type: "spring", stiffness: 220, damping: 12 }}
          className={`flex w-40 flex-col items-center rounded-xl border-2 p-2 text-center ${st?.tone ?? ""} ${e.ok ? "" : "opacity-60 grayscale"}`}
        >
          {st?.icon}
          <div className="text-sm font-black">{law}</div>
          <div className="text-[10px]">{st?.what}</div>
        </motion.div>
      </Row>
      <V ok={e.ok} text={e.ok ? `${law} applies` : `${law} doesn't cover this`} />
    </div>
  );
}

function EnforceScene({ e }: { e: GovEv }) {
  const law = S(I(e, "law"));
  const who = S(I(e, "who"));
  const cols = [
    { id: "us", label: "US federal law", icon: <Landmark className="h-5 w-5" /> },
    { id: "eu", label: "EU regulation", icon: <Globe className="h-5 w-5" /> },
    { id: "contract", label: "Industry contract", icon: <Handshake className="h-5 w-5" /> },
  ];
  return (
    <div className="flex flex-col items-center">
      <Fly ok={e.ok}>{law}</Fly>
      <div className="mt-3 flex gap-2">
        {cols.map((c) => (
          <motion.div
            key={c.id}
            animate={who === c.id ? { y: [0, -6, 0] } : {}}
            transition={{ delay: 0.5 }}
            className={`flex w-32 flex-col items-center rounded-lg border p-2 text-[11px] ${who === c.id ? (e.ok ? "border-emerald-500 bg-emerald-500/10" : "border-red-500 bg-red-500/10") : ""}`}
          >
            {c.icon}
            <span className="mt-1 font-semibold">{c.label}</span>
            {c.id === "contract" && <span className="text-[10px] text-muted-foreground">not a law — the card brands</span>}
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? (who === "contract" ? "Not a law — enforced by contract" : "Binding by law") : "Who really enforces it?"} />
    </div>
  );
}

/* ================================================ 2 · change management */

function YoloScene() {
  const bars = [60, 72, 80, 85, 12, 8, 10, 14];
  return (
    <div className="flex flex-col items-center">
      <Title>11:00 · patch installed with no process</Title>
      <Row>
        <Box icon={<Server className="h-4 w-4" />} title="Payment server" tone="bad">
          restarting… 12 min
        </Box>
        <Flow delay={0.2} color="bg-red-500" />
        <Box icon={<Monitor className="h-4 w-4" />} title="Legacy stock app" tone="bad" delay={0.4}>
          Java 8 removed → crash
        </Box>
      </Row>
      <div className="mt-3 flex h-20 items-end gap-1.5">
        {bars.map((h, i) => (
          <motion.div key={i} initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ delay: 0.3 + i * 0.08 }} className={`w-5 rounded-t ${i >= 4 ? "bg-red-500" : "bg-emerald-500"}`} />
        ))}
      </div>
      <div className="text-[10px] text-muted-foreground">orders per 10 minutes</div>
      <V ok={false} kind="outage" text="Outage: ≈ $40,000 lost — no approval, no test, no way back" delay={1} />
    </div>
  );
}

function RfcScene({ e, fin }: { e: GovEv; fin?: boolean }) {
  const impacts = L(I(e, "impacts"));
  const rows = [
    ...(fin ? [] : [{ k: "Impact analysis", ok: impacts.length === 3 && !impacts.includes("printers"), v: impacts.length && impacts[0] !== "none" ? `${impacts.length} effects` : "none" }]),
    { k: "Maintenance window", ok: S(I(e, "window")) === "sun", v: S(I(e, "window")) === "sun" ? "Sunday 02:00" : S(I(e, "window")) === "now" ? "today 11:00" : "Friday 17:00" },
    { k: "Backout plan", ok: S(I(e, "backout")) === "snapshot", v: S(I(e, "backout")) === "snapshot" ? "snapshot" : S(I(e, "backout")) || "none" },
  ];
  return (
    <div className="flex w-80 flex-col items-center">
      <div className="w-full rounded-lg border-2 bg-background p-3 shadow">
        <div className="mb-2 text-center text-sm font-black">Request for Change (RFC)</div>
        {rows.map((r, i) => (
          <motion.div key={r.k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.25 }} className="flex items-center justify-between border-b py-1 text-[11px] last:border-0">
            <span className="font-semibold">{r.k}</span>
            <span className={r.ok ? "text-emerald-600" : "text-red-600"}>
              {r.v} {r.ok ? "✔" : "✗"}
            </span>
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "RFC complete — ready for the CAB" : "RFC not ready"} delay={1} />
    </div>
  );
}

function CabScene({ e }: { e: GovEv }) {
  const members = ["Security", "IT ops", "Finance", "Pharmacy", "Change mgr"];
  return (
    <div className="flex flex-col items-center">
      <Title>Change Advisory Board (CAB)</Title>
      <div className="flex gap-2">
        {members.map((m, i) => (
          <div key={m} className="flex w-16 flex-col items-center text-[10px]">
            <User className="h-7 w-7 text-muted-foreground" />
            {m}
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3 + i * 0.15, type: "spring" }}
              className={`mt-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${e.ok ? "bg-emerald-500" : "bg-red-500"}`}
            >
              {e.ok ? "✔" : "✗"}
            </motion.span>
          </div>
        ))}
      </div>
      <V ok={e.ok} kind={e.ok ? "ok" : "fail"} text={e.ok ? "Approved" : "Rejected — the RFC is incomplete"} delay={1.2} />
    </div>
  );
}

function TestScene({ e }: { e: GovEv }) {
  const tests = ["Card API restarts in 40 s", "Legacy app still on Java 8", "Update server allowed", "Backout restore: 4 min"];
  return (
    <div className="flex w-72 flex-col items-center">
      <Title>Staging environment</Title>
      {e.ok ? (
        tests.map((t, i) => (
          <motion.div key={t} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.25 }} className="flex w-full items-center gap-2 py-0.5 text-xs">
            <Check className="h-4 w-4 text-emerald-600" /> {t}
          </motion.div>
        ))
      ) : (
        <div className="text-xs text-muted-foreground">No approval yet.</div>
      )}
      <V ok={e.ok} text={e.ok ? "Tested and recorded" : "Approval first"} delay={1.3} />
    </div>
  );
}

function RolloutScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      <Row>
        <Box icon={<Moon className="h-4 w-4" />} title="Sunday 02:00">
          maintenance window
        </Box>
        <Flow delay={0.2} color="bg-emerald-500" />
        <Box icon={<Server className="h-4 w-4" />} title="Payment server" tone="ok" delay={0.4}>
          40 s restart
        </Box>
        <Flow delay={0.6} color="bg-sky-500" />
        <Box icon={<FileText className="h-4 w-4" />} title="Docs & version control" tone="pub" delay={0.8}>
          <motion.span initial={{ opacity: 1 }} animate={{ opacity: [1, 0.2, 1] }} transition={{ delay: 1 }}>
            config v1.4 → <b>v1.5</b>
          </motion.span>
        </Box>
      </Row>
      <V ok={e.ok} text={e.ok ? "Changed safely — nobody noticed" : "Test it first"} delay={1.2} />
    </div>
  );
}

/* ================================================ 3 · automation */

function ManualScene() {
  const teams = ["HR", "IT", "Facilities"];
  return (
    <div className="flex flex-col items-center">
      <Title>Onboarding by hand · 1 nurse</Title>
      <div className="relative flex gap-10">
        {teams.map((t, i) => (
          <Box key={t} icon={<Users className="h-4 w-4" />} title={t} delay={i * 0.1} />
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.div
            key={i}
            className="absolute top-1/2 h-4 w-6 rounded-sm border bg-amber-200 text-[8px] dark:bg-amber-700"
            initial={{ left: "0%", opacity: 0 }}
            animate={{ left: ["0%", "45%", "90%", "45%"], opacity: [0, 1, 1, 0] }}
            transition={{ delay: 0.3 + i * 0.25, duration: 1.4 }}
          >
            📧
          </motion.div>
        ))}
      </div>
      <Caption delay={1.2}>5 tickets · 2 days · copied permissions → also in FINANCE ✗</Caption>
      <V ok={false} kind="warn" text="Slow and inconsistent" delay={1.5} />
    </div>
  );
}

function BuildScene({ e }: { e: GovEv }) {
  const order = L(I(e, "order"));
  return (
    <div className="flex flex-col items-center">
      <Title>Orchestration = automated tasks in the right order</Title>
      <div className="flex items-center gap-1">
        {order.map((id, i) => (
          <React.Fragment key={id}>
            {i > 0 && <span className="text-muted-foreground">→</span>}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.15 }}
              className={`w-20 rounded-md border p-1.5 text-center text-[10px] ${!e.ok && ((i === 0 && id !== "account") || (i === order.length - 1 && id !== "notify")) ? "border-red-500 bg-red-500/10" : "bg-background"}`}
            >
              {BLOCKS.find((b) => b.id === id)?.label}
            </motion.div>
          </React.Fragment>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Playbook saved" : "Wrong order"} delay={1} />
    </div>
  );
}

function GuardScene({ e }: { e: GovEv }) {
  const on = e.ok;
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div initial={{ scale: 0.4, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }}>
        {on ? <ShieldCheck className="h-14 w-14 text-emerald-600" /> : <ShieldOff className="h-14 w-14 text-slate-400" />}
      </motion.div>
      <div className="mt-2 text-sm font-semibold">Guardrail {on ? "ON" : "OFF"}</div>
      <Caption delay={0.4}>A guardrail stops the automation doing something dangerous — even by mistake.</Caption>
    </div>
  );
}

function RunScene({ e }: { e: GovEv }) {
  const guarded = !!I(e, "guarded");
  if (!e.ok && I(e, "guarded") === undefined)
    return (
      <div className="flex flex-col items-center">
        <Bot className="h-12 w-12 text-muted-foreground" />
        <V ok={false} text="Build the playbook first" />
      </div>
    );
  return (
    <div className="flex flex-col items-center">
      <Title>Playbook · 5 nurses · 3 minutes</Title>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <motion.div key={n} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: n * 0.15 }} className="flex flex-col items-center rounded-md border border-emerald-500/50 bg-emerald-500/10 p-1.5 text-[10px]">
            <User className="h-5 w-5" />
            nurse{n}
          </motion.div>
        ))}
      </div>
      <div className="mt-4 w-full">
      <Row>
        <Box icon={<Bot className="h-4 w-4" />} title="old script" tone="bad" delay={1}>
          add nurse5 → Domain Admins
        </Box>
        <Flow delay={1.2} color="bg-red-500" />
        {guarded ? (
          <Box icon={<ShieldCheck className="h-4 w-4" />} title="Guardrail" tone="ok" from="pop" delay={1.4}>
            blocked
          </Box>
        ) : (
          <Box icon={<KeyRound className="h-4 w-4" />} title="Domain Admins" tone="bad" from="pop" delay={1.4}>
            nurse5 added!
          </Box>
        )}
      </Row>
      </div>
      <V ok={guarded} kind={guarded ? "defend" : "breach"} text={guarded ? "Fast, identical — and the guardrail stopped the mistake" : "Automation repeats mistakes fast — add a guardrail"} delay={1.7} />
    </div>
  );
}

function ConsScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      <Scale className="h-10 w-10 text-muted-foreground" />
      <div className="mt-2 grid grid-cols-2 gap-3 text-[11px]">
        <div className="rounded-md border border-emerald-500/50 bg-emerald-500/5 p-2">
          <div className="font-bold text-emerald-700 dark:text-emerald-400">Benefits</div>
          efficiency · consistency · guardrails · faster reaction · staff free for other work
        </div>
        <div className="rounded-md border border-red-500/50 bg-red-500/5 p-2">
          <div className="font-bold text-red-600">Drawbacks</div>
          complexity · cost · single point of failure · technical debt · ongoing support
        </div>
      </div>
      <V ok={e.ok} text={e.ok ? "All four drawbacks found" : "Not quite"} />
    </div>
  );
}

/* ================================================ 4 · risk analysis */

const IMPACT_ROWS: Lvl[] = ["high", "med", "low"];
const tone = (l: Lvl, i: Lvl) => {
  const s = (LEVELS.indexOf(l) + 1) * (LEVELS.indexOf(i) + 1);
  return s >= 6 ? "bg-red-500/30" : s >= 3 ? "bg-amber-400/30" : "bg-emerald-500/25";
};

function HeatScene({ e }: { e: GovEv }) {
  const r = RISKS_MAP.find((x) => x.id === S(I(e, "id")));
  const lik = S(I(e, "likely")) as Lvl;
  const imp = S(I(e, "impact")) as Lvl;
  return (
    <div className="flex flex-col items-center">
      <div className="mb-2 text-xs font-semibold">{r?.label}</div>
      <div className="grid grid-cols-3 gap-1">
        {IMPACT_ROWS.map((i) =>
          LEVELS.map((l) => (
            <div key={i + l} className={`relative flex h-12 w-16 items-center justify-center rounded ${tone(l, i)}`}>
              {l === lik && i === imp && (
                <motion.span
                  initial={{ scale: 0, y: -30 }}
                  animate={e.ok ? { scale: 1, y: 0 } : { scale: [0, 1, 1, 0], y: [-30, 0, 0, -30] }}
                  transition={{ delay: 0.3, duration: e.ok ? 0.4 : 1.4 }}
                  className={`h-5 w-5 rounded-full border-2 border-white ${e.ok ? "bg-slate-900 dark:bg-white" : "bg-red-600"}`}
                />
              )}
            </div>
          )),
        )}
      </div>
      <div className="mt-1 text-[10px] text-muted-foreground">likelihood → · impact ↑</div>
      <V ok={e.ok} text={e.ok ? `Risk = likelihood × impact` : "Read the note again"} />
    </div>
  );
}

function CalcScene({ e, fin }: { e: GovEv; fin?: boolean }) {
  const step = S(I(e, "step"));
  const c = fin ? { av: FIN_CALC.av, ef: FIN_CALC.ef, aro: FIN_CALC.aro } : CALC[S(I(e, "id"))];
  if (!c) return null;
  const sle = c.av * c.ef;
  const ale = sle * c.aro;
  const Term = ({ k, v, d }: { k: string; v: string; d: number }) => (
    <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d }} className="flex flex-col items-center rounded-md border bg-background px-2 py-1">
      <span className="text-[10px] font-bold text-muted-foreground">{k}</span>
      <span className="font-mono text-sm font-bold">{v}</span>
    </motion.div>
  );
  return (
    <div className="flex flex-col items-center">
      <Title>{step === "sle" ? "Single Loss Expectancy — ONE event" : "Annualized Loss Expectancy — per YEAR"}</Title>
      {e.ok ? (
        <div className="flex items-center gap-2 text-lg">
          {step === "sle" ? (
            <>
              <Term k="AV" v={money(c.av)} d={0.1} />×<Term k="EF" v={`${c.ef * 100}%`} d={0.3} />=<Term k="SLE" v={money(sle)} d={0.7} />
            </>
          ) : (
            <>
              <Term k="SLE" v={money(sle)} d={0.1} />×<Term k="ARO" v={String(c.aro)} d={0.3} />=<Term k="ALE" v={`${money(ale)}/yr`} d={0.7} />
            </>
          )}
        </div>
      ) : (
        <div className="font-mono text-sm">{step === "sle" ? "SLE = AV × EF" : "ALE = SLE × ARO"}</div>
      )}
      <V ok={e.ok} text={e.ok ? (step === "sle" ? "Loss from one event" : "Expected loss per year") : "Wrong values in the formula"} delay={1} />
    </div>
  );
}

function DecideScene({ e }: { e: GovEv }) {
  const flood = CALC.flood.av * CALC.flood.ef * CALC.flood.aro;
  const laptop = CALC.laptop.av * CALC.laptop.ef * CALC.laptop.aro;
  const max = 14_000;
  const bar = (label: string, v: number, cls: string, d: number) => (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-28 text-right">{label}</span>
      <div className="relative h-4 w-64 rounded bg-muted">
        <motion.div initial={{ width: 0 }} animate={{ width: `${(v / max) * 100}%` }} transition={{ delay: d, duration: 0.6 }} className={`h-full rounded ${cls}`} />
      </div>
      <span className="w-20 font-mono">{money(v)}</span>
    </div>
  );
  return (
    <div className="flex flex-col items-center gap-1.5">
      <Title>Per year</Title>
      {bar("Flood ALE", flood, "bg-sky-500", 0.1)}
      {bar("Laptops ALE", laptop, "bg-red-500", 0.3)}
      {bar("Flood sensors cost", CONTROL_COST, "bg-amber-500", 0.5)}
      <Caption delay={0.9}>A control should cost less than the loss it prevents.</Caption>
      <V ok={e.ok} text={e.ok ? "Laptops first · no flood sensors" : "Compare the yearly numbers"} delay={1.1} />
    </div>
  );
}

/* ================================================ 5 · risk register */

const RESP_ICON: Record<string, { icon: React.ReactNode; what: string }> = {
  avoid: { icon: <Ban className="h-6 w-6" />, what: "stop the activity" },
  transfer: { icon: <Umbrella className="h-6 w-6" />, what: "insurance / contract" },
  mitigate: { icon: <ShieldCheck className="h-6 w-6" />, what: "add controls" },
  accept: { icon: <Check className="h-6 w-6" />, what: "live with it" },
};

function RespScene({ e, label }: { e: GovEv; label?: string }) {
  const resp = S(I(e, "resp"));
  return (
    <div className="flex flex-col items-center">
      <div className="mb-3 max-w-md text-center text-xs font-semibold">{label}</div>
      <div className="flex gap-2">
        {Object.keys(RESP_ICON).map((k) => (
          <motion.div
            key={k}
            animate={resp === k ? { y: [0, -8, 0], scale: [1, 1.1, 1] } : { opacity: 0.45 }}
            transition={{ delay: 0.3 }}
            className={`flex w-24 flex-col items-center rounded-lg border p-2 text-center text-[11px] ${resp === k ? (e.ok ? "border-emerald-500 bg-emerald-500/10" : "border-red-500 bg-red-500/10") : ""}`}
          >
            {RESP_ICON[k].icon}
            <span className="font-bold">{cap(k)}</span>
            <span className="text-[10px] text-muted-foreground">{RESP_ICON[k].what}</span>
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? `${cap(resp)} ✔` : "Not the best response"} />
    </div>
  );
}

function ResidualBars({ rows }: { rows: { id: string; inh: number; res: number }[] }) {
  return (
    <div className="relative space-y-2">
      {rows.map((r, i) => (
        <div key={r.id} className="flex items-center gap-2 text-[11px]">
          <span className="w-20 text-right">{r.id}</span>
          <div className="relative h-4 w-64 rounded bg-muted">
            <motion.div
              initial={{ width: `${(r.inh / 9) * 100}%` }}
              animate={{ width: `${(r.res / 9) * 100}%` }}
              transition={{ delay: 0.4 + i * 0.15, duration: 0.8 }}
              className={`h-full rounded ${r.res <= APPETITE ? "bg-emerald-500" : "bg-amber-500"}`}
            />
            <div className="absolute -top-1 h-6 w-0.5 bg-slate-900 dark:bg-white" style={{ left: `${(APPETITE / 9) * 100}%` }} />
          </div>
          <span className="w-12 font-mono">
            {r.inh} → {r.res}
          </span>
        </div>
      ))}
      <div className="text-center text-[10px] text-muted-foreground">| = risk appetite ({APPETITE})</div>
    </div>
  );
}

function ApplyScene({ e }: { e: GovEv }) {
  const rows = L(I(e, "rows")).map((s) => {
    const [id, inh, res] = s.split(":");
    return { id, inh: Number(inh), res: Number(res) };
  });
  return (
    <div className="flex flex-col items-center">
      <Title>Inherent → residual risk</Title>
      <ResidualBars rows={rows} />
      <V ok={e.ok} kind={e.ok ? "info" : "fail"} text={e.ok ? "Ransomware is still above the appetite" : "Some responses are wrong — they don't reduce the risk"} delay={1.4} />
    </div>
  );
}

function ControlScene({ e }: { e: GovEv }) {
  const res = N(I(e, "residual"));
  return (
    <div className="flex flex-col items-center">
      <Title>Ransomware residual risk</Title>
      <ResidualBars rows={[{ id: "ransom", inh: 4, res }]} />
      <V ok={e.ok} kind={e.ok ? "defend" : "warn"} text={e.ok ? "Within the risk appetite" : "Still above the appetite"} delay={1.2} />
    </div>
  );
}

function ExceptionScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      <div className="w-80 rounded-lg border-2 border-dashed bg-background p-3 text-[11px] shadow">
        <div className="mb-1 text-center text-sm font-black">Risk exception</div>
        <div>System: legacy pharmacy-stock app (unpatched)</div>
        <div className={S(I(e, "comp")) === "segment" ? "text-emerald-600" : "text-red-600"}>Compensating control: {S(I(e, "comp")) === "segment" ? "own network segment ✔" : "none ✗"}</div>
        <div className={S(I(e, "expiry")) === "90d" ? "text-emerald-600" : "text-red-600"}>Review: {S(I(e, "expiry")) === "90d" ? "in 90 days ✔" : "never ✗"}</div>
      </div>
      <V ok={e.ok} text={e.ok ? "Accepted for a limited time — with a compensating control" : "An exception needs both"} />
    </div>
  );
}

/* ================================================ 6 · BIA */

function BiaScene({ e, target = BIA_TARGET }: { e: GovEv; target?: { rpo: number; mtd: number; wrt: number } }) {
  const loss = N(I(e, "loss"));
  const rto = N(I(e, "rto"));
  const wrt = N(I(e, "wrt"));
  const rpoOk = !!I(e, "rpoOk");
  const mtdOk = !!I(e, "mtdOk");
  const fmt = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : `${h} h`);
  // the scale adapts so both sides of the disaster stay readable
  const before = Math.max(loss, target.rpo) * 1.25 + 1;
  const after = Math.max(target.mtd, rto + wrt) * 1.15 + 1;
  const W = 600;
  const pad = 70;
  const k = (W - 2 * pad) / (before + after);
  const x0 = pad + before * k; // the disaster
  const BAR = 78;
  return (
    <div className="flex flex-col items-center">
      <svg width={W} height={190} className="overflow-visible text-foreground">
        {/* RPO target (looking back) */}
        <line x1={x0 - target.rpo * k} y1={50} x2={x0} y2={50} stroke="rgb(14 165 233)" strokeWidth={3} />
        <line x1={x0 - target.rpo * k} y1={44} x2={x0 - target.rpo * k} y2={56} stroke="rgb(14 165 233)" strokeWidth={2} />
        <text x={x0 - target.rpo * k - 6} y={54} fontSize={12} textAnchor="end" fill="rgb(14 165 233)" fontWeight={700}>
          RPO target {fmt(target.rpo)}
        </text>
        {/* MTD target (looking forward) */}
        <line x1={x0} y1={140} x2={x0 + target.mtd * k} y2={140} stroke="rgb(239 68 68)" strokeWidth={3} />
        <line x1={x0 + target.mtd * k} y1={134} x2={x0 + target.mtd * k} y2={146} stroke="rgb(239 68 68)" strokeWidth={2} />
        <text x={x0 + target.mtd * k + 6} y={144} fontSize={12} fill="rgb(239 68 68)" fontWeight={700}>
          MTD {fmt(target.mtd)}
        </text>
        {/* time axis */}
        <line x1={pad - 20} y1={BAR + 10} x2={W - pad + 20} y2={BAR + 10} stroke="currentColor" strokeOpacity={0.15} strokeWidth={20} />
        {/* data lost since the last backup */}
        <motion.rect initial={{ width: 0, x: x0 }} animate={{ width: loss * k, x: x0 - loss * k }} transition={{ delay: 0.3, duration: 0.7 }} y={BAR} height={20} rx={3} fill={rpoOk ? "rgb(16 185 129)" : "rgb(239 68 68)"} />
        <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} x={x0 - 6} y={BAR + 40} fontSize={12} textAnchor="end" fill={rpoOk ? "rgb(5 150 105)" : "rgb(220 38 38)"} fontWeight={600}>
          {loss ? `data lost: ${fmt(loss)} ${rpoOk ? "✔" : "✗"}` : "no data lost ✔"}
        </motion.text>
        {/* RTO then WRT */}
        <motion.rect initial={{ width: 0 }} animate={{ width: rto * k }} transition={{ delay: 1, duration: 0.7 }} x={x0} y={BAR} height={20} fill="rgb(245 158 11)" />
        <motion.rect initial={{ width: 0 }} animate={{ width: wrt * k }} transition={{ delay: 1.7, duration: 0.4 }} x={x0 + rto * k} y={BAR} height={20} fill="rgb(139 92 246)" />
        <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} x={x0 + 6} y={BAR - 8} fontSize={12} fill="rgb(217 119 6)" fontWeight={700}>
          RTO {fmt(rto)}
        </motion.text>
        <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9 }} x={x0 + (rto + wrt) * k + 6} y={BAR + 15} fontSize={12} fill="rgb(139 92 246)" fontWeight={700}>
          + WRT {fmt(wrt)} = {fmt(rto + wrt)} {mtdOk ? "✔" : "✗"}
        </motion.text>
        {/* the disaster */}
        <line x1={x0} y1={22} x2={x0} y2={160} stroke="rgb(239 68 68)" strokeWidth={2} strokeDasharray="4 3" />
        <text x={x0} y={14} fontSize={13} textAnchor="middle" fill="rgb(239 68 68)" fontWeight={800}>
          ⚡ disaster 16:00
        </text>
        <text x={pad - 20} y={178} fontSize={10} fill="currentColor" opacity={0.6}>← last backup</text>
        <text x={W - pad + 20} y={178} fontSize={10} textAnchor="end" fill="currentColor" opacity={0.6}>back to work →</text>
      </svg>
      <div className="flex gap-2">
        <V ok={rpoOk} text={`RPO ${rpoOk ? "met" : "missed"}`} delay={2} />
        <V ok={mtdOk} kind={mtdOk ? "ok" : "outage"} text={`MTD ${mtdOk ? "met" : "missed"}`} delay={2.2} />
      </div>
    </div>
  );
}

function HwScene({ e }: { e: GovEv }) {
  const id = S(I(e, "id"));
  return (
    <div className="flex flex-col items-center gap-1.5">
      <Title>Higher MTBF = fails less · lower MTTR = fixed faster</Title>
      {ARRAYS.map((a, i) => (
        <div key={a.id} className={`flex items-center gap-2 rounded px-1 text-[11px] ${a.id === id ? "ring-2 ring-primary" : ""}`}>
          <span className="w-14 font-bold">{a.label}</span>
          <div className="h-3 w-40 rounded bg-muted">
            <motion.div initial={{ width: 0 }} animate={{ width: `${(a.mtbf / 200_000) * 100}%` }} transition={{ delay: 0.2 + i * 0.1 }} className="h-full rounded bg-emerald-500" />
          </div>
          <span className="w-24 font-mono">MTBF {a.mtbf / 1000}k h</span>
          <div className="h-3 w-24 rounded bg-muted">
            <motion.div initial={{ width: 0 }} animate={{ width: `${(a.mttr / 8) * 100}%` }} transition={{ delay: 0.4 + i * 0.1 }} className="h-full rounded bg-amber-500" />
          </div>
          <span className="w-16 font-mono">MTTR {a.mttr} h</span>
        </div>
      ))}
      <V ok={e.ok} text={e.ok ? "Most reliable" : "Look at both numbers"} />
    </div>
  );
}

/* ================================================ 7 · vendors */

function VendorScene({ e }: { e: GovEv }) {
  const picked = S(I(e, "id"));
  return (
    <div className="flex flex-col items-center">
      <Title>Due diligence</Title>
      <div className="flex gap-2">
        {VENDORS.map((v, i) => (
          <motion.div
            key={v.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: picked && picked !== v.id ? 0.4 : 1, y: 0 }}
            transition={{ delay: i * 0.15 }}
            className={`w-40 rounded-lg border p-2 text-[10px] ${picked === v.id ? (v.ok ? "border-emerald-500 bg-emerald-500/10" : "border-red-500 bg-red-500/10") : ""}`}
          >
            <div className="flex items-center gap-1 text-xs font-bold">
              <Building2 className="h-3.5 w-3.5" />
              {v.name}
            </div>
            <div className="text-muted-foreground">{v.price}</div>
            {v.evidence.slice(0, 2).map((x) => (
              <div key={x} className="truncate">
                ✔ {x}
              </div>
            ))}
            {v.red.slice(0, 2).map((x) => (
              <div key={x} className="truncate text-red-600">
                ⚠ {x}
              </div>
            ))}
          </motion.div>
        ))}
      </div>
      {e.kind === "ven-pick" && <V ok={e.ok} kind={e.ok ? "ok" : "warn"} text={e.ok ? "Evidence, no red flags" : "Red flags — not this one"} />}
    </div>
  );
}

function AgreeScene({ e }: { e: GovEv }) {
  const c = CLAUSES.find((x) => x.id === S(I(e, "id")));
  const type = S(I(e, "type"));
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-80 rounded-lg border bg-background p-4 text-center text-xs shadow">
        <FileText className="mx-auto mb-1 h-6 w-6 text-muted-foreground" />“{c?.text}”
        <motion.div
          initial={{ scale: 3, opacity: 0, rotate: -20 }}
          animate={{ scale: 1, opacity: 1, rotate: -12 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 260, damping: 15 }}
          className={`absolute -right-4 -top-4 flex items-center gap-1 rounded-md border-4 px-2 py-0.5 text-lg font-black ${e.ok ? "border-emerald-600 text-emerald-600" : "border-red-600 text-red-600"}`}
        >
          <Stamp className="h-4 w-4" />
          {type}
        </motion.div>
      </div>
      <div className="mt-3 flex gap-1">
        {AGREEMENTS.map((a) => (
          <span key={a} className={`rounded px-1.5 py-0.5 text-[10px] ${a === type ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            {a}
          </span>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? `It's an ${type}` : `Not an ${type}`} />
    </div>
  );
}

function SignScene({ e }: { e: GovEv }) {
  const extras = L(I(e, "extras"));
  return (
    <div className="flex flex-col items-center">
      <div className="w-80 rounded-lg border bg-background p-3 text-[11px] shadow">
        <div className="mb-1 text-center text-sm font-black">Contract · CloudBook Ltd</div>
        <div className={extras.includes("audit") ? "text-emerald-600" : "text-red-600"}>{extras.includes("audit") ? "✔" : "✗"} Right-to-audit clause</div>
        <div className={extras.includes("breach") ? "text-emerald-600" : "text-muted-foreground"}>{extras.includes("breach") ? "✔" : "–"} Breach notice in 24 h</div>
        <div className={extras.includes("eu") ? "text-emerald-600" : "text-muted-foreground"}>{extras.includes("eu") ? "✔" : "–"} Data stays in the EU</div>
        {e.ok && (
          <motion.svg width="160" height="30" className="mx-auto mt-1">
            <motion.path d="M5 20 C 25 0, 35 30, 55 12 S 90 25, 110 8 S 140 20, 155 14" fill="none" stroke="currentColor" strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 0.8 }} />
          </motion.svg>
        )}
      </div>
      <V ok={e.ok} text={e.ok ? "Signed — and we can audit them" : "Add the right-to-audit clause"} />
    </div>
  );
}

function MonitorScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      <Title>Uptime this month</Title>
      <div className="flex items-end gap-6">
        {[
          { k: "SLA promise", v: 99.95, cls: "bg-emerald-500" },
          { k: "Measured", v: 99.2, cls: "bg-red-500" },
        ].map((b, i) => (
          <div key={b.k} className="flex flex-col items-center text-[11px]">
            <div className="flex h-28 w-14 items-end rounded bg-muted">
              <motion.div initial={{ height: 0 }} animate={{ height: `${(b.v - 98.5) * 70}%` }} transition={{ delay: 0.2 + i * 0.2 }} className={`w-full rounded ${b.cls}`} />
            </div>
            <span className="font-mono font-bold">{b.v}%</span>
            {b.k}
          </div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Service credit claimed + vendor review" : "Act on the missed SLA — proportionately"} />
    </div>
  );
}

/* ================================================ 8 · audits & pen testing */

function RoeScene({ e }: { e: GovEv }) {
  const inScope = L(I(e, "inScope"));
  return (
    <div className="flex flex-col items-center">
      <Title>Rules of Engagement (RoE) — scope</Title>
      <div className="flex gap-2">
        {SCOPE.map((s, i) => {
          const picked = inScope.includes(s.id);
          const right = picked === s.inScope;
          return (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.12 }}
              className={`w-28 rounded-lg border-2 p-2 text-center text-[10px] ${picked ? "border-emerald-500" : "border-dashed border-slate-400"} ${right ? "" : "bg-red-500/10"}`}
            >
              {s.id === "payprov" ? <Building2 className="mx-auto h-5 w-5" /> : s.id === "ehr" ? <Database className="mx-auto h-5 w-5" /> : <Globe className="mx-auto h-5 w-5" />}
              <div className="font-semibold">{s.label.split(" (")[0]}</div>
              <div className={picked ? "text-emerald-600" : "text-slate-500"}>{picked ? "IN scope" : "OUT of scope"}</div>
            </motion.div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3 text-[11px]">
        <span className={S(I(e, "window")) === "night" ? "text-emerald-600" : "text-red-600"}>
          <Moon className="mr-0.5 inline h-3.5 w-3.5" /> {S(I(e, "window")) === "night" ? "weeknights 22:00–05:00" : "any time"}
        </span>
        <span className={S(I(e, "contact")) === "on" ? "text-emerald-600" : "text-red-600"}>☎ emergency contact {S(I(e, "contact")) === "on" ? "✔" : "✗"}</span>
      </div>
      <V ok={e.ok} text={e.ok ? "RoE signed" : "RoE not ready"} />
    </div>
  );
}

function PtTypeScene({ e }: { e: GovEv }) {
  const id = S(I(e, "id"));
  const shades: Record<string, string> = { known: "bg-white text-slate-900", partial: "bg-slate-400 text-slate-900", unknown: "bg-slate-900 text-white" };
  return (
    <div className="flex flex-col items-center">
      <div className="flex gap-3">
        {PT_TYPES.map((t) => (
          <motion.div
            key={t.id}
            animate={t.id === id ? { y: [0, -8, 0] } : { opacity: 0.5 }}
            transition={{ delay: 0.3 }}
            className={`flex h-28 w-28 flex-col items-center justify-center rounded-lg border-2 p-2 text-center text-[10px] ${shades[t.id]} ${t.id === id ? (e.ok ? "ring-4 ring-emerald-400" : "ring-4 ring-red-400") : ""}`}
          >
            <div className="text-xs font-bold">{t.label}</div>
            {t.what}
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Like a real outside attacker" : "The board wants the outsider's view"} />
    </div>
  );
}

function ReconScene({ e }: { e: GovEv }) {
  const r = RECON.find((x) => x.id === S(I(e, "id")));
  const active = r?.kind === "active";
  return (
    <div className="flex flex-col items-center">
      <div className="mb-2 text-xs font-semibold">{r?.label}</div>
      <Row>
        <Box icon={<Radar className="h-4 w-4" />} title="Tester" />
        {active ? <Flow delay={0.2} color="bg-red-500" label="packets" /> : <div className="mx-3 text-[10px] text-muted-foreground">public sources only</div>}
        <Box icon={<Server className="h-4 w-4" />} title="Clinic server" tone={active ? "bad" : "plain"} delay={0.3}>
          {active ? "sees it · logs it" : "sees nothing"}
        </Box>
      </Row>
      <V ok={e.ok} kind={e.ok ? (active ? "detect" : "info") : "fail"} text={e.ok ? (active ? "Active reconnaissance" : "Passive reconnaissance") : "Does it touch their systems?"} />
    </div>
  );
}

function AuditScene({ e }: { e: GovEv }) {
  const a = AUDITS.find((x) => x.id === S(I(e, "id")));
  const kind = S(I(e, "kind"));
  const icons: Record<string, React.ReactNode> = {
    internal: <Users className="h-6 w-6" />,
    external: <Building2 className="h-6 w-6" />,
    regulatory: <Landmark className="h-6 w-6" />,
    attestation: <Award className="h-6 w-6" />,
  };
  return (
    <div className="flex flex-col items-center">
      <div className="mb-3 max-w-md text-center text-xs">“{a?.text}”</div>
      <div className="flex gap-2">
        {AUDIT_KINDS.map((k) => (
          <motion.div
            key={k.id}
            animate={k.id === kind ? { y: [0, -8, 0] } : { opacity: 0.45 }}
            transition={{ delay: 0.3 }}
            className={`flex w-24 flex-col items-center rounded-lg border p-2 text-center text-[10px] ${k.id === kind ? (e.ok ? "border-emerald-500 bg-emerald-500/10" : "border-red-500 bg-red-500/10") : ""}`}
          >
            {icons[k.id]}
            {k.label}
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Right kind of audit" : "Who is checking?"} />
    </div>
  );
}

/* ================================================ 9 · data */

const CLASS_TONE: Record<string, string> = {
  public: "bg-emerald-500 text-white",
  private: "bg-sky-500 text-white",
  confidential: "bg-amber-500 text-white",
  restricted: "bg-red-600 text-white",
};

function ClassScene({ e }: { e: GovEv }) {
  const d = DATA_ITEMS.find((x) => x.id === S(I(e, "id")));
  const cls = S(I(e, "cls"));
  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <Box icon={<FileText className="h-4 w-4" />} title={d?.label ?? ""} className="w-64 py-4" />
        <motion.div
          initial={{ x: 120, y: -40, rotate: 30, opacity: 0 }}
          animate={e.ok ? { x: 0, y: 0, rotate: -6, opacity: 1 } : { x: [120, 0, 120], y: [-40, 0, -40], opacity: [0, 1, 0] }}
          transition={{ delay: 0.2, duration: e.ok ? 0.5 : 1.3 }}
          className={`absolute -right-6 -top-3 flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold ${CLASS_TONE[cls]}`}
        >
          <Tags className="h-3.5 w-3.5" />
          {CLASSES.find((c) => c.id === cls)?.label}
        </motion.div>
      </div>
      <div className="mt-4 flex items-center gap-1 text-[10px]">
        {CLASSES.map((c, i) => (
          <React.Fragment key={c.id}>
            {i > 0 && <span className="text-muted-foreground">›</span>}
            <span className={`rounded px-1.5 py-0.5 ${CLASS_TONE[c.id]}`}>{c.label}</span>
          </React.Fragment>
        ))}
        <span className="ml-1 text-muted-foreground">more protection →</span>
      </div>
      <V ok={e.ok} text={e.ok ? "Labelled" : "Who would be harmed?"} />
    </div>
  );
}

function ProtectScene({ e }: { e: GovEv }) {
  const state = S(I(e, "state"));
  const method = S(I(e, "method"));
  const icons: Record<string, React.ReactNode> = { rest: <HardDrive className="h-6 w-6" />, transit: <Globe className="h-6 w-6" />, use: <Monitor className="h-6 w-6" /> };
  return (
    <div className="flex flex-col items-center">
      <div className="flex gap-3">
        {STATES.map((s) => (
          <motion.div key={s.id} animate={s.id === state ? { scale: [1, 1.1, 1] } : { opacity: 0.45 }} transition={{ delay: 0.2 }} className={`flex w-32 flex-col items-center rounded-lg border p-2 text-center text-[10px] ${s.id === state ? (e.ok ? "border-emerald-500 bg-emerald-500/10" : "border-red-500 bg-red-500/10") : ""}`}>
            {icons[s.id]}
            <span className="text-xs font-bold">{s.label}</span>
            {s.id === state && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-1 font-mono">
                {s.id === "use" && e.ok ? "**** **** **** 4821" : <Lock className="inline h-3.5 w-3.5" />} {METHODS.find((m) => m.id === method)?.label.split(" (")[0]}
              </motion.span>
            )}
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Protected in this state" : method === "hash" ? "Hashing is one-way" : "Wrong method for this state"} />
    </div>
  );
}

function DumpScene({ e }: { e: GovEv }) {
  const tokens = !!I(e, "tokenized");
  return (
    <div className="flex flex-col items-center">
      <Row>
        <Box icon={<Database className="h-4 w-4" />} title="orders DB" />
        <Flow delay={0.2} color={tokens ? "bg-sky-500" : "bg-red-500"} label="copied" />
        <Box icon={<User className="h-4 w-4" />} title="Attacker" tone="bad" delay={0.4}>
          {CARD_ROWS.map((r) => (
            <div key={r.name} className={`font-mono ${tokens ? "text-slate-500" : "text-red-600"}`}>
              {tokens ? r.token : r.card}
            </div>
          ))}
        </Box>
      </Row>
      <V ok={tokens} kind={tokens ? "defend" : "breach"} text={tokens ? "Only worthless tokens" : "Real card numbers stolen"} delay={1} />
    </div>
  );
}

function TokenScene() {
  return (
    <div className="flex flex-col items-center">
      <Title>Tokenization</Title>
      <div className="flex items-center gap-4">
        <div className="space-y-1">
          {CARD_ROWS.map((r, i) => (
            <motion.div key={r.name} initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0.3] }} transition={{ delay: 0.2 + i * 0.1, duration: 1 }} className="font-mono text-[11px] text-red-600">
              {r.card}
            </motion.div>
          ))}
        </div>
        <div className="flex flex-col items-center">
          <Vault className="h-10 w-10 text-amber-600" />
          <span className="text-[10px]">token vault</span>
        </div>
        <div className="space-y-1">
          {CARD_ROWS.map((r, i) => (
            <motion.div key={r.name} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 + i * 0.15 }} className="font-mono text-[11px] text-emerald-600">
              {r.token}
            </motion.div>
          ))}
        </div>
      </div>
      <Caption delay={1.3}>The real numbers live only in the vault — the database keeps random tokens.</Caption>
    </div>
  );
}

/* ================================================ 10 · privacy */

function RolesScene({ e }: { e: GovEv }) {
  const id = S(I(e, "id"));
  const role = S(I(e, "role"));
  const x = ENTITIES.find((y) => y.id === id);
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-1">
        {["subject", "controller", "processor"].map((r, i) => (
          <React.Fragment key={r}>
            {i > 0 && <Flow delay={0.2 * i} color="bg-sky-500" label={i === 1 ? "data" : "instructions"} />}
            <Box
              icon={r === "subject" ? <User className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
              title={ROLES.find((y) => y.id === r)?.label ?? r}
              tone={role === r ? (e.ok ? "ok" : "bad") : "plain"}
            >
              {ENTITIES.find((y) => y.role === r)?.label}
            </Box>
          </React.Fragment>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {["owner", "custodian"].map((r) => (
          <Box key={r} icon={<User className="h-4 w-4" />} title={ROLES.find((y) => y.id === r)?.label ?? r} tone={role === r ? (e.ok ? "ok" : "bad") : "plain"} delay={0.5}>
            {ENTITIES.find((y) => y.role === r)?.label}
          </Box>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? `${x?.label}: ${ROLES.find((y) => y.id === role)?.label}` : "Not that role"} />
    </div>
  );
}

function EraseScene({ e, all }: { e: GovEv; all: LabEvent[] }) {
  const done = new Map<string, string>();
  for (const x of all) if (x.type === "gov" && x.kind === "priv-erase" && x.ok) done.set(S(x.info?.id), S(x.info?.choice));
  return (
    <div className="flex w-80 flex-col items-center">
      <Title>Right to be forgotten · Maria</Title>
      {PLACES.map((p) => {
        const c = done.get(p.id);
        return (
          <div key={p.id} className="flex w-full items-center justify-between border-b py-1 text-[11px]">
            <motion.span animate={c === "delete" ? { opacity: 0.4 } : {}} className={c === "delete" ? "line-through" : ""}>
              {p.label}
            </motion.span>
            {c === "delete" && <Trash2 className="h-3.5 w-3.5 text-red-500" />}
            {c === "keep" && <span className="flex items-center gap-1 text-[10px] text-sky-600"><Lock className="h-3 w-3" /> legal hold</span>}
          </div>
        );
      })}
      <V ok={e.ok} text={e.ok ? (S(I(e, "choice")) === "keep" ? "Kept — another law requires it" : "Deleted") : "Check the legal reason"} />
    </div>
  );
}

function RegionScene({ e }: { e: GovEv }) {
  const id = S(I(e, "id"));
  return (
    <div className="flex flex-col items-center">
      <Row>
        <Box icon={<User className="h-4 w-4" />} title="EU patients" />
        <Flow delay={0.2} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        <Box icon={<Cloud className="h-4 w-4" />} title={id === "eu" ? "EU-Frankfurt" : id === "us" ? "US-East" : "Unknown region"} tone={e.ok ? "ok" : "bad"} delay={0.4}>
          {id === "eu" ? "EU law applies" : id === "us" ? "data leaves the EU" : "which laws apply?"}
        </Box>
      </Row>
      <V ok={e.ok} text={e.ok ? "Data sovereignty respected" : "Data sovereignty problem"} />
    </div>
  );
}

function BreachScene({ e }: { e: GovEv }) {
  const id = S(I(e, "id"));
  return (
    <div className="flex flex-col items-center">
      <Title>General Data Protection Regulation (GDPR): 72 hours</Title>
      <div className="relative h-6 w-96 rounded-full bg-muted">
        <motion.div initial={{ width: 0 }} animate={{ width: id === "notify" ? "85%" : "100%" }} transition={{ duration: 1.2 }} className={`h-full rounded-full ${id === "notify" ? "bg-emerald-500" : "bg-red-500"}`} />
        <span className="absolute -bottom-5 left-0 text-[10px]">Mon 09:00 · found</span>
        <span className="absolute -bottom-5 right-0 text-[10px]">Thu 09:00 · deadline</span>
      </div>
      <div className="mt-6 flex items-center gap-1 text-xs">
        <AlarmClock className="h-4 w-4" /> {id === "notify" ? "Data Protection Officer (DPO) → regulator → patients" : id === "wait" ? "investigation still running… deadline missed" : "hidden — discovered later"}
      </div>
      <V ok={e.ok} kind={e.ok ? "ok" : "breach"} text={e.ok ? "Notified in time" : "Late or hidden — fines"} />
    </div>
  );
}

function ConsequenceScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex flex-wrap justify-center gap-1.5">
        {CONSEQUENCES.filter((c) => c.real).map((c, i) => (
          <motion.span key={c.id} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.15 }} className="rounded-full border border-red-500/50 bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300">
            {c.label.split(" (")[0]}
          </motion.span>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Non-compliance is expensive" : "Not quite"} delay={1} />
    </div>
  );
}

/* ================================================ 11 · DLP & destruction */

function UploadScene({ e }: { e: GovEv }) {
  const blocked = e.ok;
  return (
    <div className="flex flex-col items-center">
      <Row>
        <Box icon={<FileText className="h-4 w-4" />} title="patient_list.xlsx">
          412 patients
        </Box>
        <Flow delay={0.2} color={blocked ? "bg-sky-500" : "bg-red-500"} />
        {blocked ? (
          <Box icon={<ShieldCheck className="h-4 w-4" />} title="DLP" tone="ok" from="pop" delay={0.5}>
            patient IDs found → blocked
          </Box>
        ) : (
          <Box icon={<Cloud className="h-4 w-4" />} title="Personal cloud" tone="bad" delay={0.5}>
            uploaded
          </Box>
        )}
      </Row>
      <V ok={blocked} kind={blocked ? "defend" : "breach"} text={blocked ? "Blocked — nurse and privacy team notified" : "Data left the company"} />
    </div>
  );
}

function DlpRuleScene({ e }: { e: GovEv }) {
  const chans = L(I(e, "chans"));
  const icons: Record<string, React.ReactNode> = { email: <Mail className="h-5 w-5" />, web: <Upload className="h-5 w-5" />, usb: <HardDrive className="h-5 w-5" /> };
  return (
    <div className="flex flex-col items-center">
      <Title>Data Loss Prevention (DLP) rule</Title>
      <div className="flex gap-3">
        {DLP_CHANNELS.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.15 }} className={`flex w-24 flex-col items-center rounded-lg border p-2 text-[10px] ${chans.includes(c.id) ? "border-emerald-500 bg-emerald-500/10" : "border-red-500 bg-red-500/10"}`}>
            {icons[c.id]}
            {c.label.split(" (")[0]}
            <span className="font-bold">{chans.includes(c.id) ? "watched" : "open ✗"}</span>
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} text={e.ok ? "Patient data blocked on every channel" : "The rule has gaps"} />
    </div>
  );
}

function DisposeScene({ e }: { e: GovEv }) {
  const d = DISPOSAL.find((x) => x.id === S(I(e, "id")));
  const m = S(I(e, "method"));
  const icon = m === "sanitize" ? <KeyRound className="h-6 w-6" /> : m === "destroy" || m === "shred" ? <Flame className="h-6 w-6" /> : <Trash2 className="h-6 w-6" />;
  return (
    <div className="flex flex-col items-center">
      <Row>
        <Box icon={<HardDrive className="h-4 w-4" />} title={d?.label.split(" (")[0] ?? ""} className="w-48" />
        <Flow delay={0.2} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        <Box icon={icon} title={DISPOSAL_METHODS.find((x) => x.id === m)?.label ?? m} tone={e.ok ? "ok" : "bad"} delay={0.4} className="w-44">
          {e.ok ? (m === "sanitize" ? "data gone · drive reusable" : "data and media gone") : m === "delete" || m === "bin" ? "data can be recovered" : "wrong method"}
        </Box>
      </Row>
      <V ok={e.ok} text={e.ok ? "Disposed correctly" : "Not safe"} />
    </div>
  );
}

function CertScene() {
  return (
    <div className="flex flex-col items-center">
      <motion.div initial={{ rotate: -8, scale: 0.6, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: "spring" }} className="w-72 rounded-lg border-4 border-double border-amber-500 bg-amber-50 p-3 text-center text-[11px] dark:bg-amber-500/10">
        <Award className="mx-auto h-7 w-7 text-amber-600" />
        <div className="text-sm font-black">Certificate of Destruction</div>
        drives SN 7781-A, 7781-B, 7782-C · shredded
      </motion.div>
      <Caption delay={0.5}>Written proof — for audits and regulators.</Caption>
    </div>
  );
}

/* ================================================ 12 · awareness */

function SpotScene({ e }: { e: GovEv }) {
  const d = DESK.find((x) => x.id === S(I(e, "id")));
  const found = N(I(e, "found"));
  const total = N(I(e, "total"));
  return (
    <div className="flex flex-col items-center">
      <div className="text-sm font-semibold">{d?.label}</div>
      <div className="mt-2 max-w-sm text-center text-xs text-muted-foreground">{d?.why}</div>
      <div className="mt-3 flex gap-1">
        {Array.from({ length: total }).map((_, i) => (
          <motion.span key={i} initial={{ scale: 0.6 }} animate={{ scale: i < found ? 1 : 0.8 }} className={`h-3 w-8 rounded ${i < found ? "bg-emerald-500" : "bg-muted"}`} />
        ))}
      </div>
      <V ok={e.ok} kind={e.ok ? "detect" : "info"} text={e.ok ? `Clean-desk violation · ${found}/${total}` : "That's fine"} />
    </div>
  );
}

function PhishScene({ e, all }: { e: GovEv; all: LabEvent[] }) {
  const runs = all.filter((x): x is GovEv => x.type === "gov" && x.kind === "aware-phish");
  const first = runs[0] ?? e;
  const cols = [
    { k: "Clicked", a: N(first.info?.clicked), b: N(I(e, "clicked")), cls: "bg-red-500" },
    { k: "Entered password", a: N(first.info?.typed), b: N(I(e, "typed")), cls: "bg-rose-700" },
    { k: "Reported", a: N(first.info?.reported), b: N(I(e, "reported")), cls: "bg-emerald-500" },
  ];
  const compare = runs.length > 1 && !!I(e, "after");
  return (
    <div className="flex flex-col items-center">
      <Title>Phishing simulation · 40 staff</Title>
      <div className="flex items-end gap-5">
        {cols.map((c) => (
          <div key={c.k} className="flex flex-col items-center text-[10px]">
            <div className="flex h-28 items-end gap-1">
              {compare && (
                <motion.div initial={{ height: 0 }} animate={{ height: `${(c.a / 30) * 100}%` }} className={`w-6 rounded-t opacity-40 ${c.cls}`} title="before" />
              )}
              <motion.div initial={{ height: 0 }} animate={{ height: `${(c.b / 30) * 100}%` }} transition={{ delay: 0.3 }} className={`w-6 rounded-t ${c.cls}`} />
            </div>
            <span className="font-mono font-bold">{compare ? `${c.a} → ${c.b}` : c.b}</span>
            {c.k}
          </div>
        ))}
      </div>
      <V ok={e.ok} kind={e.ok ? "ok" : "warn"} text={e.ok ? "Training worked" : "A real gap — train where it's needed"} delay={0.9} />
    </div>
  );
}

function TrainScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      {e.ok ? <Monitor className="h-12 w-12 text-emerald-600" /> : <Siren className="h-12 w-12 text-red-500" />}
      <div className="mt-2 text-sm font-semibold">{e.ok ? "Phishing course for reception" : "Wrong reaction"}</div>
      <Caption delay={0.3}>{e.ok ? "Targeted, engaging training — then measure again." : "Punishing or ignoring it doesn't change behaviour."}</Caption>
    </div>
  );
}

function ReportScene({ e }: { e: GovEv }) {
  return (
    <div className="flex flex-col items-center">
      <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
        {[
          { k: "Risky", t: "02:00 bulk download", i: <Database className="mx-auto h-5 w-5" /> },
          { k: "Unexpected", t: "impossible travel", i: <Globe className="mx-auto h-5 w-5" /> },
          { k: "Unintentional / social engineering", t: "tailgating", i: <Users className="mx-auto h-5 w-5" /> },
        ].map((x, i) => (
          <motion.div key={x.k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.2 }} className="w-32 rounded-lg border border-amber-500/50 bg-amber-500/10 p-2">
            {x.i}
            <div className="font-bold">{x.k}</div>
            {x.t}
          </motion.div>
        ))}
      </div>
      <V ok={e.ok} kind={e.ok ? "detect" : "fail"} text={e.ok ? "Reported to security" : "Check the list again"} />
    </div>
  );
}

/* ================================================ final mission */

function BuyScene({ e }: { e: GovEv }) {
  const ale = FIN_CALC.av * FIN_CALC.ef * FIN_CALC.aro;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <Title>Per year</Title>
      {[
        { k: "Expected loss (ALE)", v: ale, cls: "bg-red-500" },
        { k: "Backup service", v: FIN_CALC.control, cls: "bg-emerald-500" },
      ].map((b, i) => (
        <div key={b.k} className="flex items-center gap-2 text-[11px]">
          <span className="w-32 text-right">{b.k}</span>
          <div className="h-4 w-56 rounded bg-muted">
            <motion.div initial={{ width: 0 }} animate={{ width: `${(b.v / ale) * 100}%` }} transition={{ delay: 0.2 + i * 0.2 }} className={`h-full rounded ${b.cls}`} />
          </div>
          <span className="w-16 font-mono">{money(b.v)}</span>
        </div>
      ))}
      <V ok={e.ok} text={e.ok ? "Worth buying" : "Compare cost and loss"} />
    </div>
  );
}

export function govScene(ev: LabEvent, all: LabEvent[] = []): React.ReactNode | null {
  if (ev.type !== "gov") return null;
  const e = ev;
  switch (e.kind) {
    case "doc-file": return <PyramidScene e={e} />;
    case "law": return <LawScene e={e} label={DATASETS.find((d) => d.id === S(I(e, "id")))?.label} />;
    case "enforce": return <EnforceScene e={e} />;
    case "chg-now": return <YoloScene />;
    case "chg-rfc": return <RfcScene e={e} />;
    case "chg-cab": return <CabScene e={e} />;
    case "chg-test": return <TestScene e={e} />;
    case "chg-roll": return <RolloutScene e={e} />;
    case "auto-manual": return <ManualScene />;
    case "auto-build": return <BuildScene e={e} />;
    case "auto-guard": return <GuardScene e={e} />;
    case "auto-run": return <RunScene e={e} />;
    case "auto-cons": return <ConsScene e={e} />;
    case "risk-place": return <HeatScene e={e} />;
    case "risk-calc": return <CalcScene e={e} />;
    case "risk-decide": return <DecideScene e={e} />;
    case "reg-resp": return <RespScene e={e} label={REGISTER.find((r) => r.id === S(I(e, "id")))?.label} />;
    case "reg-apply": return <ApplyScene e={e} />;
    case "reg-control": return <ControlScene e={e} />;
    case "reg-exception": return <ExceptionScene e={e} />;
    case "bia-backup":
    case "bia-restore":
    case "bia-sim": return <BiaScene e={e} />;
    case "bia-hw": return <HwScene e={e} />;
    case "ven-ask":
    case "ven-pick": return <VendorScene e={e} />;
    case "ven-agree": return <AgreeScene e={e} />;
    case "ven-clause":
    case "ven-sign": return <SignScene e={{ ...e, info: { ...e.info, extras: e.kind === "ven-clause" ? currentExtras(all) : L(I(e, "extras")) } }} />;
    case "ven-monitor": return <MonitorScene e={e} />;
    case "pt-roe": return <RoeScene e={e} />;
    case "pt-type": return <PtTypeScene e={e} />;
    case "pt-recon": return <ReconScene e={e} />;
    case "audit-match": return <AuditScene e={e} />;
    case "data-class": return <ClassScene e={e} />;
    case "data-protect": return <ProtectScene e={e} />;
    case "data-dump": return <DumpScene e={e} />;
    case "data-token": return <TokenScene />;
    case "priv-role": return <RolesScene e={e} />;
    case "priv-erase": return <EraseScene e={e} all={all} />;
    case "priv-region": return <RegionScene e={e} />;
    case "priv-breach": return <BreachScene e={e} />;
    case "priv-cons": return <ConsequenceScene e={e} />;
    case "dlp-upload": return <UploadScene e={e} />;
    case "dlp-rule": return <DlpRuleScene e={e} />;
    case "dlp-dispose": return <DisposeScene e={e} />;
    case "dlp-cert": return <CertScene />;
    case "aware-spot": return <SpotScene e={e} />;
    case "aware-phish": return <PhishScene e={e} all={all} />;
    case "aware-train": return <TrainScene e={e} />;
    case "aware-report": return <ReportScene e={e} />;
    case "fin-law": return <LawScene e={e} label={FIN_DATA.find((d) => d.id === S(I(e, "id")))?.label} />;
    case "fin-calc": return <CalcScene e={e} fin />;
    case "fin-buy": return <BuyScene e={e} />;
    case "fin-resp": return <RespScene e={e} label={FIN_FINDINGS.find((f) => f.id === S(I(e, "id")))?.label} />;
    case "fin-bia": return <BiaScene e={e} target={FIN_BIA} />;
    case "fin-rfc": return <RfcScene e={e} fin />;
    case "fin-cab": return <CabScene e={e} />;
  }
  return null;
}

/** contract clauses switched on so far (from the clause events) */
function currentExtras(all: LabEvent[]): string[] {
  const on = new Map<string, boolean>();
  for (const x of all) if (x.type === "gov" && x.kind === "ven-clause") on.set(S(x.info?.id), !!x.info?.on);
  return [...on].filter(([, v]) => v).map(([k]) => k);
}
