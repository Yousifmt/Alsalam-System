"use client";

/* =========================================================
 * Control panels for the Lessons 14–16 GRC lab.
 * Each part uses a control that matches the idea: file
 * documents, fill in a Request for Change form, build a
 * playbook, place risks on a heat map, fill the SLE/ALE
 * formulas, pick backup and recovery options against the
 * RPO/MTD, sign contracts, write Rules of Engagement, label
 * data, answer a privacy request, write a DLP rule and find
 * the problems on a desk. Every action runs the GRC simulator.
 * ========================================================= */

import React, { useState } from "react";
import {
  AlarmClock,
  Bot,
  Building2,
  Calculator as CalcIcon,
  ClipboardList,
  Clock,
  Database,
  FileSignature,
  FileText,
  Gauge,
  GitBranch,
  Globe,
  Handshake,
  HardDrive,
  Landmark,
  Mail,
  Play,
  Radar,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Siren,
  Tags,
  Trash2,
  Upload,
  User,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, ResultBox, type WorkspaceProps } from "@/components/labs/net-workspaces";
import {
  ANOMALIES,
  APPETITE,
  AGREEMENTS,
  ARRAYS,
  AUDITS,
  AUDIT_KINDS,
  BACKOUTS,
  BACKUP_OPTS,
  BIA_TARGET,
  BLOCKS,
  BREACH_OPTS,
  CALC,
  CARD_ROWS,
  CLASSES,
  CLAUSES,
  COMPENSATING,
  CONSEQUENCES,
  CONSIDERATIONS,
  CONTRACT_EXTRAS,
  CONTROL_COST,
  DATASETS,
  DATA_ITEMS,
  DESK,
  DISPOSAL,
  DISPOSAL_METHODS,
  DLP_ACTIONS,
  DLP_CHANNELS,
  DLP_PATTERNS,
  DOCS,
  ENFORCED,
  ENFORCERS,
  ENTITIES,
  EXPIRY,
  EXTRA_CONTROLS,
  FIN_BIA,
  FIN_CALC,
  FIN_DATA,
  FIN_FINDINGS,
  GUARDS,
  IMPACTS,
  LAWS,
  LEVELS,
  METHODS,
  MONITOR_OPTS,
  PLACES,
  PT_TYPES,
  RECON,
  REGIONS,
  REGISTER,
  RESPONSES,
  RESTORE_OPTS,
  RISKS_MAP,
  ROLES,
  SCOPE,
  STATES,
  TIERS,
  TRAINING,
  VENDORS,
  WINDOWS,
  residualOf,
  type GovState,
  type Lvl,
} from "@/lib/labs/gov-sim";

const st = (p: WorkspaceProps) => p.env?.state as GovState | undefined;
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const LVL_LABEL: Record<Lvl, string> = { low: "Low", med: "Medium", high: "High" };

/* ---------------- small shared pieces ---------------- */

type OptState = "idle" | "ok" | "bad" | "sel";
const OPT_CLS: Record<OptState, string> = {
  idle: "hover:bg-muted",
  ok: "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  bad: "border-red-500/60 bg-red-500/10 text-red-600 dark:text-red-400",
  sel: "border-primary bg-primary text-primary-foreground",
};

/** a small choice button */
function Opt({ children, onClick, disabled, state = "idle", className = "" }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; state?: OptState; className?: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-md border px-2 py-1 text-left text-[11px] font-medium transition disabled:opacity-50 ${OPT_CLS[state]} ${className}`}
    >
      {children}
    </button>
  );
}

/** one item per row, one click on an answer → runs the command. Correct answers stay green. */
function MatchGrid({
  items,
  options,
  done,
  onPick,
  busy,
  cols = 1,
}: {
  items: { id: string; title: React.ReactNode; sub?: React.ReactNode }[];
  options: { id: string; label: string }[];
  done: Record<string, string> | undefined;
  onPick: (id: string, opt: string) => void;
  busy: boolean;
  cols?: 1 | 2;
}) {
  return (
    <div className={`grid gap-1.5 ${cols === 2 ? "md:grid-cols-2" : ""}`}>
      {items.map((it) => {
        const v = done?.[it.id];
        return (
          <div key={it.id} className={`rounded-md border p-2 ${v ? "border-emerald-500/40 bg-emerald-500/5" : ""}`}>
            <div className="text-[11px] font-semibold">
              {it.title} {v ? <span className="text-emerald-600">✔</span> : null}
            </div>
            {it.sub ? <div className="text-[11px] text-muted-foreground">{it.sub}</div> : null}
            <div className="mt-1.5 flex flex-wrap gap-1">
              {options.map((o) => (
                <Opt key={o.id} disabled={busy} state={v === o.id ? "ok" : "idle"} onClick={() => onPick(it.id, o.id)}>
                  {o.label}
                </Opt>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: React.ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={`flex cursor-pointer items-start gap-2 rounded-md border px-2 py-1.5 text-[11px] ${checked ? "border-primary/50 bg-primary/5" : ""}`}>
      <input type="checkbox" className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function Toggle({ label, checked, onChange, busy }: { label: string; checked: boolean; onChange: (on: boolean) => void; busy: boolean }) {
  return (
    <label className={`flex items-start gap-2 rounded-md border px-2 py-1.5 text-[11px] ${checked ? "border-emerald-500/50 bg-emerald-500/5" : ""}`}>
      <Switch className="mt-0.5" checked={checked} disabled={busy} onCheckedChange={onChange} />
      <span className="font-medium">{label}</span>
    </label>
  );
}

/** one-of-many picker (local, nothing runs until the form is submitted) */
function Pick<T extends string>({ options, value, onChange, col }: { options: { id: T; label: string }[]; value: T | undefined; onChange: (v: T) => void; col?: boolean }) {
  return (
    <div className={`flex gap-1 ${col ? "flex-col" : "flex-wrap"}`}>
      {options.map((o) => (
        <Opt key={o.id} state={value === o.id ? "sel" : "idle"} onClick={() => onChange(o.id)}>
          {o.label}
        </Opt>
      ))}
    </div>
  );
}

const toggleIn = (list: string[], id: string, on: boolean) => (on ? [...list.filter((x) => x !== id), id] : list.filter((x) => x !== id));

const Hint = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-[11px] text-muted-foreground">{children}</p>;

/* ---------------- SLE / ALE calculator (risk analysis + final mission) ---------------- */

type Val = { id: string; label: string; value: string };

function Calculator({ values, sle, ale, onCalc, busy }: { values: Val[]; sle?: number; ale?: number; onCalc: (step: "sle" | "ale", a: string, b: string) => void; busy: boolean }) {
  const [slots, setSlots] = useState<{ sle: string[]; ale: string[] }>({ sle: [], ale: [] });
  const active: "sle" | "ale" = sle === undefined ? "sle" : "ale";
  const chips: Val[] = [...values, ...(sle !== undefined ? [{ id: "sle", label: "SLE", value: money(sle) }] : [])];
  const add = (id: string) =>
    setSlots((s) => {
      const cur = s[active];
      if (cur.length >= 2 || cur.includes(id)) return s;
      return { ...s, [active]: [...cur, id] };
    });
  const remove = (step: "sle" | "ale", id: string) => setSlots((s) => ({ ...s, [step]: s[step].filter((x) => x !== id) }));
  const label = (id: string) => chips.find((c) => c.id === id);

  const row = (step: "sle" | "ale", title: string, result?: number) => {
    const cur = slots[step];
    const locked = step === "ale" && sle === undefined;
    return (
      <div className={`flex flex-wrap items-center gap-1.5 rounded-md border p-2 text-xs ${result !== undefined ? "border-emerald-500/50 bg-emerald-500/5" : active === step ? "border-primary/50" : "opacity-60"}`}>
        <span className="w-10 font-bold">{title}</span>
        <span>=</span>
        {[0, 1].map((i) => {
          const id = result !== undefined ? (step === "sle" ? ["av", "ef"][i] : ["sle", "aro"][i]) : cur[i];
          const c = id ? label(id) : undefined;
          return (
            <React.Fragment key={i}>
              {i === 1 && <span>×</span>}
              <button
                type="button"
                disabled={!id || result !== undefined}
                onClick={() => id && remove(step, id)}
                className={`min-w-[5.5rem] rounded-md border border-dashed px-2 py-1 font-mono text-[11px] ${c ? "border-solid bg-muted" : "text-muted-foreground"}`}
              >
                {c ? `${c.label} ${c.value}` : locked ? "—" : "click a value"}
              </button>
            </React.Fragment>
          );
        })}
        <span>=</span>
        {result !== undefined ? (
          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
            {money(result)}
            {step === "ale" ? " / year" : ""}
          </span>
        ) : (
          <Button
            size="sm"
            className="h-7"
            disabled={busy || cur.length !== 2 || locked}
            onClick={() => {
              onCalc(step, cur[0], cur[1]);
              setSlots((s) => ({ ...s, [step]: [] }));
            }}
          >
            <CalcIcon className="mr-1 h-3.5 w-3.5" /> Calculate
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={ale !== undefined}
            onClick={() => add(c.id)}
            className="rounded-md border bg-background px-2 py-1 font-mono text-[11px] shadow-sm hover:border-primary disabled:opacity-50"
          >
            <span className="font-bold">{c.label}</span> {c.value}
          </button>
        ))}
      </div>
      {row("sle", "SLE", sle)}
      {row("ale", "ALE", ale)}
    </div>
  );
}

/* ================= 1. Documents & laws ================= */

function DocsWS(p: WorkspaceProps) {
  const s = st(p);
  const filed = DOCS.filter((d) => s?.docs[d.id] === d.tier).length;
  return (
    <div className="space-y-3">
      <Card title={`Policy folder — ${filed}/${DOCS.length} filed`} icon={<FileText className="h-4 w-4" />}>
        <div className="mb-2 grid grid-cols-2 gap-1 text-[10px] sm:grid-cols-4">
          {TIERS.map((t) => (
            <div key={t.id} className="rounded border bg-muted/40 px-1.5 py-1">
              <span className="font-bold">{t.label}</span>: {t.what}
            </div>
          ))}
        </div>
        <MatchGrid
          cols={2}
          busy={p.busy}
          items={DOCS.map((d) => ({ id: d.id, title: d.title, sub: `“${d.text}”` }))}
          options={TIERS.map((t) => ({ id: t.id, label: t.label }))}
          done={s?.docs}
          onPick={(id, t) => p.run(`doc file ${id} ${t}`)}
        />
      </Card>
      <Card title="Which law or standard covers it?" icon={<Scale className="h-4 w-4" />}>
        <MatchGrid
          busy={p.busy}
          items={DATASETS.map((d) => ({ id: d.id, title: d.label }))}
          options={LAWS.map((l) => ({ id: l, label: l }))}
          done={s?.laws}
          onPick={(id, l) => p.run(`law ${id} ${l}`)}
        />
      </Card>
      <Card title="Who makes it binding?" icon={<Landmark className="h-4 w-4" />}>
        <MatchGrid
          cols={2}
          busy={p.busy}
          items={Object.keys(ENFORCED).map((l) => ({ id: l, title: l }))}
          options={ENFORCERS.map((e) => ({ id: e.id, label: e.label }))}
          done={s?.enforce}
          onPick={(l, who) => p.run(`enforce ${l} ${who}`)}
        />
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 2. Change management ================= */

function ChangeWS(p: WorkspaceProps) {
  const c = st(p)?.chg;
  const [impacts, setImpacts] = useState<string[]>([]);
  const [win, setWin] = useState<string>();
  const [backout, setBackout] = useState<string>();
  const stages = [
    { id: "rfc", label: "RFC", done: !!c?.rfc },
    { id: "cab", label: "CAB approval", done: !!c?.approved },
    { id: "test", label: "Test", done: !!c?.tested },
    { id: "roll", label: "Roll out", done: !!c?.rolled },
    { id: "docs", label: "Docs updated", done: !!c?.rolled },
  ];
  return (
    <div className="space-y-3">
      <Card title="Urgent: security patch for the payment server" icon={<Zap className="h-4 w-4" />}>
        <Hint>A developer: “It&apos;s only a patch, I&apos;ll install it now.” It is 11:00 — the busiest sales hour.</Hint>
        <Button size="sm" variant="outline" className="border-red-500/40 text-red-700 dark:text-red-400" disabled={p.busy} onClick={() => p.run("change now")}>
          <Zap className="mr-1 h-3.5 w-3.5" /> Patch it now (no process)
        </Button>
      </Card>

      <Card title="Request for Change (RFC) form" icon={<ClipboardList className="h-4 w-4" />}>
        <div className="mb-1 text-[11px] font-semibold">1 · Impact analysis — what does this patch affect?</div>
        <div className="mb-2 grid gap-1 sm:grid-cols-2">
          {IMPACTS.map((x) => (
            <Check key={x.id} label={x.label} checked={impacts.includes(x.id)} onChange={(on) => setImpacts((l) => toggleIn(l, x.id, on))} />
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] font-semibold">2 · Maintenance window</div>
            <Pick col options={WINDOWS} value={win} onChange={setWin} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold">3 · Backout plan</div>
            <Pick col options={BACKOUTS} value={backout} onChange={setBackout} />
          </div>
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy || !win || !backout} onClick={() => p.run(`change rfc ${win} ${backout} ${impacts.length ? impacts.join(",") : "none"}`)}>
          <Send className="mr-1 h-3.5 w-3.5" /> Submit RFC
        </Button>
      </Card>

      <Card title="Change process" icon={<GitBranch className="h-4 w-4" />}>
        <div className="mb-2 flex flex-wrap items-center gap-1 text-[11px]">
          {stages.map((x, i) => (
            <React.Fragment key={x.id}>
              {i > 0 && <span className="text-muted-foreground">→</span>}
              <span className={`rounded-full border px-2 py-0.5 ${x.done ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
                {x.done ? "✔ " : ""}
                {x.label}
              </span>
            </React.Fragment>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("change cab")}>
            <Users className="mr-1 h-3.5 w-3.5" /> Send to the CAB
          </Button>
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("change test")}>
            <Search className="mr-1 h-3.5 w-3.5" /> Test in staging
          </Button>
          <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("change rollout")}>
            <Play className="mr-1 h-3.5 w-3.5" /> Roll out
          </Button>
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 3. Automation & orchestration ================= */

const PALETTE_ORDER = ["mailbox", "notify", "account", "laptop", "group"];

function AutoWS(p: WorkspaceProps) {
  const a = st(p)?.auto;
  const [order, setOrder] = useState<string[]>(() => (a?.built ? a.order : []));
  const [cons, setCons] = useState<string[]>([]);
  const left = PALETTE_ORDER.filter((id) => !order.includes(id));
  const label = (id: string) => BLOCKS.find((b) => b.id === id)?.label ?? id;
  return (
    <div className="space-y-3">
      <Card title="Today: onboarding by email and tickets" icon={<User className="h-4 w-4" />}>
        <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("auto manual")}>
          <User className="mr-1 h-3.5 w-3.5" /> Onboard by hand (1 nurse)
        </Button>
      </Card>

      <Card title="Playbook builder — click the blocks in the order they must run" icon={<Workflow className="h-4 w-4" />}>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] font-semibold text-muted-foreground">Blocks</div>
            <div className="space-y-1">
              {left.map((id) => (
                <button key={id} type="button" onClick={() => setOrder((o) => [...o, id])} className="block w-full rounded-md border bg-background px-2 py-1.5 text-left text-[11px] shadow-sm hover:border-primary">
                  + {label(id)}
                </button>
              ))}
              {!left.length && <div className="text-[11px] text-muted-foreground">All blocks used.</div>}
            </div>
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold text-muted-foreground">Onboarding playbook {a?.built ? <span className="text-emerald-600">✔ saved</span> : null}</div>
            <ol className="space-y-1">
              {order.map((id, i) => (
                <li key={id}>
                  <button type="button" title="Remove" onClick={() => setOrder((o) => o.filter((x) => x !== id))} className="flex w-full items-center gap-2 rounded-md border border-primary/40 bg-primary/5 px-2 py-1.5 text-left text-[11px] hover:border-red-400">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">{i + 1}</span>
                    {label(id)}
                  </button>
                </li>
              ))}
              {!order.length && <li className="rounded-md border border-dashed p-2 text-[11px] text-muted-foreground">Empty — click a block.</li>}
            </ol>
            <div className="mt-2 flex gap-2">
              <Button size="sm" disabled={p.busy || order.length !== BLOCKS.length} onClick={() => p.run(`auto build ${order.join(",")}`)}>
                Save playbook
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setOrder([])}>
                Clear
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Guardrails" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {GUARDS.map((g) => (
            <Toggle key={g.id} label={g.label} checked={!!a?.guards[g.id]} busy={p.busy} onChange={(on) => p.run(`auto guard ${g.id} ${on ? "on" : "off"}`)} />
          ))}
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run("auto run")}>
          <Bot className="mr-1 h-3.5 w-3.5" /> Run for 5 nurses
        </Button>
      </Card>

      <Card title="Drawbacks of automation — tick the real ones" icon={<Scale className="h-4 w-4" />}>
        <div className="grid gap-1 sm:grid-cols-2">
          {CONSIDERATIONS.map((x) => (
            <Check key={x.id} label={x.label} checked={cons.includes(x.id)} onChange={(on) => setCons((l) => toggleIn(l, x.id, on))} />
          ))}
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run(`auto cons ${cons.length ? cons.join(",") : "none"}`)}>
          Check
        </Button>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 4. Risk analysis ================= */

const IMPACT_ROWS: Lvl[] = ["high", "med", "low"];
const cellTone = (l: Lvl, i: Lvl) => {
  const score = (LEVELS.indexOf(l) + 1) * (LEVELS.indexOf(i) + 1);
  return score >= 6 ? "bg-red-500/25" : score >= 3 ? "bg-amber-400/25" : "bg-emerald-500/20";
};

function RiskCalcWS(p: WorkspaceProps) {
  const r = st(p)?.risk;
  const [risk, setRisk] = useState<string | null>(null);
  const [tab, setTab] = useState<string | null>(null);
  const [bigger, setBigger] = useState<string>();
  const [buy, setBuy] = useState<string>();
  const cur = tab ?? (r?.ale.flood === undefined ? "flood" : "laptop");
  const c = CALC[cur];
  const pending = RISKS_MAP.filter((x) => !r?.placed[x.id]);

  return (
    <div className="space-y-3">
      <Card title="Qualitative: the heat map" icon={<Gauge className="h-4 w-4" />}>
        <Hint>1. Click a risk · 2. Click its cell (likelihood across, impact up).</Hint>
        <div className="grid gap-3 md:grid-cols-[1fr_15rem]">
          <div className="flex">
            <div className="mr-1 flex w-4 items-center justify-center">
              <span className="-rotate-90 whitespace-nowrap text-[10px] font-semibold text-muted-foreground">Impact →</span>
            </div>
            <div className="flex-1">
              <div className="grid grid-cols-[3.5rem_repeat(3,1fr)] gap-1">
                {IMPACT_ROWS.map((imp) => (
                  <React.Fragment key={imp}>
                    <div className="flex items-center justify-end pr-1 text-[10px] text-muted-foreground">{LVL_LABEL[imp]}</div>
                    {LEVELS.map((lik) => {
                      const here = RISKS_MAP.filter((x) => r?.placed[x.id]?.likely === lik && r?.placed[x.id]?.impact === imp);
                      return (
                        <button
                          key={lik}
                          type="button"
                          disabled={!risk || p.busy}
                          onClick={() => {
                            if (!risk) return;
                            p.run(`risk place ${risk} ${lik} ${imp}`);
                            setRisk(null);
                          }}
                          className={`flex min-h-[3.2rem] flex-col items-center justify-center gap-0.5 rounded-md border p-1 text-[10px] ${cellTone(lik, imp)} ${risk ? "hover:ring-2 hover:ring-primary" : ""}`}
                        >
                          {here.map((x) => (
                            <span key={x.id} className="rounded bg-background/90 px-1 font-semibold shadow-sm">
                              {x.label.split(" ").slice(0, 2).join(" ")}
                            </span>
                          ))}
                        </button>
                      );
                    })}
                  </React.Fragment>
                ))}
                <div />
                {LEVELS.map((l) => (
                  <div key={l} className="text-center text-[10px] text-muted-foreground">
                    {LVL_LABEL[l]}
                  </div>
                ))}
              </div>
              <div className="mt-0.5 text-center text-[10px] font-semibold text-muted-foreground">Likelihood →</div>
            </div>
          </div>
          <div className="space-y-1">
            {pending.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => setRisk(risk === x.id ? null : x.id)}
                className={`block w-full rounded-md border p-1.5 text-left text-[11px] ${risk === x.id ? "border-primary bg-primary/10" : "hover:bg-muted"}`}
              >
                <div className="font-semibold">{x.label}</div>
                <div className="text-[10px] text-muted-foreground">{x.note}</div>
              </button>
            ))}
            {!pending.length && <div className="text-[11px] text-emerald-600">✔ All 4 risks placed.</div>}
          </div>
        </div>
      </Card>

      <Card title="Quantitative: SLE and ALE" icon={<CalcIcon className="h-4 w-4" />}>
        <div className="mb-2 flex gap-1">
          {Object.keys(CALC).map((id) => (
            <Opt key={id} state={cur === id ? "sel" : r?.ale[id] !== undefined ? "ok" : "idle"} onClick={() => setTab(id)}>
              {CALC[id].label}
              {r?.ale[id] !== undefined ? " ✔" : ""}
            </Opt>
          ))}
        </div>
        <Hint>Click two values to fill a formula. Click a filled box to empty it.</Hint>
        <Calculator
          key={cur}
          busy={p.busy}
          sle={r?.sle[cur]}
          ale={r?.ale[cur]}
          values={[
            { id: "av", label: "AV", value: money(c.av) },
            { id: "ef", label: "EF", value: `${c.ef * 100}%` },
            { id: "aro", label: "ARO", value: String(c.aro) },
          ]}
          onCalc={(step, a, b) => p.run(`risk ${step} ${cur} ${a} ${b}`)}
        />
      </Card>

      <Card title="The board's decision" icon={<Landmark className="h-4 w-4" />}>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] font-semibold">Which costs Northwind more per year?</div>
            <Pick options={Object.keys(CALC).map((id) => ({ id, label: CALC[id].label }))} value={bigger} onChange={setBigger} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold">Buy flood sensors for {money(CONTROL_COST)} a year?</div>
            <Pick options={[{ id: "yes", label: "Yes, buy them" }, { id: "no", label: "No" }]} value={buy} onChange={setBuy} />
          </div>
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy || !bigger || !buy} onClick={() => p.run(`risk decide ${bigger} ${buy}`)}>
          Decide
        </Button>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 5. Risk register ================= */

function ScoreBar({ value, max = 9, tone }: { value: number; max?: number; tone: string }) {
  return (
    <div className="relative h-2.5 w-full rounded bg-muted">
      <div className={`h-full rounded ${tone}`} style={{ width: `${(value / max) * 100}%` }} />
      <div className="absolute -top-0.5 h-3.5 w-0.5 bg-slate-900 dark:bg-white" style={{ left: `${(APPETITE / max) * 100}%` }} title={`Risk appetite ${APPETITE}`} />
    </div>
  );
}

function RegisterWS(p: WorkspaceProps) {
  const s = st(p);
  const g = s?.reg;
  const [comp, setComp] = useState<string>();
  const [exp, setExp] = useState<string>();
  return (
    <div className="space-y-3">
      <Card title={`Risk register — board appetite: residual risk ≤ ${APPETITE}`} icon={<ClipboardList className="h-4 w-4" />}>
        <div className="space-y-1.5">
          {REGISTER.map((r) => {
            const picked = g?.resp[r.id];
            const res = s ? residualOf(s, r.id) : r.inherent;
            return (
              <div key={r.id} className="rounded-md border p-2">
                <div className="text-[11px] font-semibold">{r.label}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {RESPONSES.map((x) => (
                    <Opt key={x} disabled={p.busy} state={picked === x ? (x === r.resp ? "ok" : "bad") : "idle"} onClick={() => p.run(`reg resp ${r.id} ${x}`)}>
                      {cap(x)}
                    </Opt>
                  ))}
                </div>
                <div className="mt-1.5 grid grid-cols-[4.5rem_1fr_1.5rem] items-center gap-x-2 gap-y-1 text-[10px]">
                  <span className="text-muted-foreground">Inherent</span>
                  <ScoreBar value={r.inherent} tone="bg-red-500/70" />
                  <span className="font-mono">{r.inherent}</span>
                  {g?.applied && (
                    <>
                      <span className="text-muted-foreground">Residual</span>
                      <ScoreBar value={res} tone={res <= APPETITE ? "bg-emerald-500" : "bg-amber-500"} />
                      <span className="font-mono">{res}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run("reg apply")}>
          Apply the responses
        </Button>
      </Card>

      <Card title="One extra control for ransomware" icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="flex flex-col gap-1">
          {EXTRA_CONTROLS.map((x) => (
            <Opt key={x.id} disabled={p.busy} state={g?.extra === x.id ? (x.cut ? "ok" : "bad") : "idle"} onClick={() => p.run(`reg control ${x.id}`)}>
              {x.label}
            </Opt>
          ))}
        </div>
      </Card>

      <Card title="Exception: the legacy pharmacy-stock app can't be patched yet" icon={<AlarmClock className="h-4 w-4" />}>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] font-semibold">Compensating control</div>
            <Pick col options={COMPENSATING} value={comp} onChange={setComp} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold">Expiry</div>
            <Pick col options={EXPIRY} value={exp} onChange={setExp} />
          </div>
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy || !comp || !exp} onClick={() => p.run(`reg exception ${comp} ${exp}`)}>
          Record exception {g?.exception ? "✔" : ""}
        </Button>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 6. BIA ================= */

const dollars = (n: number) => "$".repeat(n);

function BiaWS(p: WorkspaceProps) {
  const b = st(p)?.bia;
  return (
    <div className="space-y-3">
      <Card title="Targets for the Electronic Health Record (EHR)" icon={<AlarmClock className="h-4 w-4" />}>
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-md border border-sky-500/40 bg-sky-500/10 p-1.5">
            <div className="text-base font-bold">{BIA_TARGET.rpo} h</div>RPO · max data loss
          </div>
          <div className="rounded-md border border-violet-500/40 bg-violet-500/10 p-1.5">
            <div className="text-base font-bold">{BIA_TARGET.wrt} h</div>WRT · check & restart
          </div>
          <div className="rounded-md border border-red-500/40 bg-red-500/10 p-1.5">
            <div className="text-base font-bold">{BIA_TARGET.mtd} h</div>MTD · max downtime
          </div>
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run("bia sim")}>
          <Siren className="mr-1 h-3.5 w-3.5" /> Disaster at 16:00
        </Button>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Backups (decide the RPO)" icon={<HardDrive className="h-4 w-4" />}>
          <div className="space-y-1">
            {BACKUP_OPTS.map((o) => (
              <Opt key={o.id} className="flex w-full justify-between" disabled={p.busy} state={b?.backup === o.id ? "sel" : "idle"} onClick={() => p.run(`bia backup ${o.id}`)}>
                <span>
                  {o.label} <span className="opacity-70">· lose ≤ {o.loss} h</span>
                </span>
                <span className="font-mono">{dollars(o.cost)}</span>
              </Opt>
            ))}
          </div>
        </Card>
        <Card title="Recovery (decides the RTO)" icon={<Clock className="h-4 w-4" />}>
          <div className="space-y-1">
            {RESTORE_OPTS.map((o) => (
              <Opt key={o.id} className="flex w-full justify-between" disabled={p.busy} state={b?.restore === o.id ? "sel" : "idle"} onClick={() => p.run(`bia restore ${o.id}`)}>
                <span>
                  {o.label} <span className="opacity-70">· {o.hours < 1 ? `${o.hours * 60} min` : `${o.hours} h`}</span>
                </span>
                <span className="font-mono">{dollars(o.cost)}</span>
              </Opt>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Storage for the EHR — reliability" icon={<Database className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {ARRAYS.map((a) => (
            <Opt key={a.id} disabled={p.busy} state={b?.array === a.id ? (a.id === "b" ? "ok" : "bad") : "idle"} onClick={() => p.run(`bia hw ${a.id}`)}>
              <div className="font-bold">{a.label}</div>
              <div>MTBF {a.mtbf.toLocaleString("en-US")} h</div>
              <div>MTTR {a.mttr} h</div>
            </Opt>
          ))}
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 7. Vendors ================= */

function VendorWS(p: WorkspaceProps) {
  const v = st(p)?.ven;
  return (
    <div className="space-y-3">
      <Card title="Due diligence: 3 booking vendors" icon={<Building2 className="h-4 w-4" />}>
        <Button size="sm" variant="outline" className="mb-2" disabled={p.busy} onClick={() => p.run("vendor ask")}>
          <Mail className="mr-1 h-3.5 w-3.5" /> Send questionnaire
        </Button>
        <div className="grid gap-1.5 md:grid-cols-3">
          {VENDORS.map((x) => (
            <div key={x.id} className={`flex flex-col rounded-md border p-2 text-[11px] ${v?.picked === x.id ? "border-emerald-500/60 bg-emerald-500/5" : ""}`}>
              <div className="font-bold">{x.name}</div>
              <div className="text-muted-foreground">{x.price}</div>
              {v?.asked ? (
                <ul className="mt-1 flex-1 space-y-0.5">
                  {x.evidence.map((e) => (
                    <li key={e}>• {e}</li>
                  ))}
                  {x.red.map((e) => (
                    <li key={e} className="text-red-600 dark:text-red-400">
                      ⚠ {e}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-1 flex-1 italic text-muted-foreground">No answers yet</div>
              )}
              <Button size="sm" variant="outline" className="mt-1.5 h-7" disabled={p.busy} onClick={() => p.run(`vendor pick ${x.id}`)}>
                Choose {v?.picked === x.id ? "✔" : ""}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Name each agreement" icon={<Handshake className="h-4 w-4" />}>
        <MatchGrid
          busy={p.busy}
          items={CLAUSES.map((c) => ({ id: c.id, title: `“${c.text}”` }))}
          options={AGREEMENTS.map((a) => ({ id: a, label: a }))}
          done={v?.agreements}
          onPick={(id, t) => p.run(`vendor agree ${id} ${t}`)}
        />
      </Card>

      <Card title="Contract clauses" icon={<FileSignature className="h-4 w-4" />}>
        <div className="grid gap-1.5">
          {CONTRACT_EXTRAS.map((x) => (
            <Toggle key={x.id} label={x.label} checked={!!v?.extras[x.id]} busy={p.busy} onChange={(on) => p.run(`vendor clause ${x.id} ${on ? "on" : "off"}`)} />
          ))}
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run("vendor sign")}>
          <FileSignature className="mr-1 h-3.5 w-3.5" /> Sign {v?.signed ? "✔" : ""}
        </Button>
      </Card>

      <Card title="Vendor monitoring — 6 months later" icon={<Gauge className="h-4 w-4" />}>
        <div className="mb-2 flex gap-3 text-[11px]">
          <span>
            SLA promise: <b>99.95%</b>
          </span>
          <span className="text-red-600">
            Measured: <b>99.2%</b> (≈ 6 h down)
          </span>
        </div>
        <div className="flex flex-col gap-1">
          {MONITOR_OPTS.map((m) => (
            <Opt key={m.id} disabled={p.busy} state={v?.monitor === m.id ? "ok" : "idle"} onClick={() => p.run(`vendor monitor ${m.id}`)}>
              {m.label}
            </Opt>
          ))}
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 8. Audits & pen testing ================= */

function AuditWS(p: WorkspaceProps) {
  const t = st(p)?.pt;
  const [scope, setScope] = useState<string[]>([]);
  const [win, setWin] = useState<string>();
  const [contact, setContact] = useState(false);
  return (
    <div className="space-y-3">
      <Card title="Rules of Engagement (RoE)" icon={<FileSignature className="h-4 w-4" />}>
        <div className="mb-1 text-[11px] font-semibold">In scope — tick what may be tested</div>
        <div className="mb-2 grid gap-1 sm:grid-cols-2">
          {SCOPE.map((x) => (
            <Check key={x.id} label={x.label} checked={scope.includes(x.id)} onChange={(on) => setScope((l) => toggleIn(l, x.id, on))} />
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] font-semibold">Time window</div>
            <Pick
              options={[
                { id: "night", label: "Weeknights 22:00–05:00" },
                { id: "any", label: "Any time" },
              ]}
              value={win}
              onChange={setWin}
            />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold">Emergency contact</div>
            <Check label="IT manager on call: +1 555 0142 (stop the test if anything breaks)" checked={contact} onChange={setContact} />
          </div>
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy || !win} onClick={() => p.run(`pt roe ${scope.length ? scope.join(",") : "none"} ${win} ${contact ? "on" : "off"}`)}>
          Sign RoE {t?.roe ? "✔" : ""}
        </Button>
      </Card>

      <Card title="Type of test" icon={<Search className="h-4 w-4" />}>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {PT_TYPES.map((x) => (
            <Opt key={x.id} disabled={p.busy} state={t?.type === x.id ? "ok" : "idle"} onClick={() => p.run(`pt type ${x.id}`)}>
              <div className="font-bold">{x.label}</div>
              <div className="font-normal opacity-80">{x.what}</div>
            </Opt>
          ))}
        </div>
      </Card>

      <Card title="Reconnaissance — passive or active?" icon={<Radar className="h-4 w-4" />}>
        <MatchGrid
          cols={2}
          busy={p.busy}
          items={RECON.map((r) => ({ id: r.id, title: r.label }))}
          options={[
            { id: "passive", label: "Passive" },
            { id: "active", label: "Active" },
          ]}
          done={t?.recon}
          onPick={(id, k) => p.run(`pt recon ${id} ${k}`)}
        />
      </Card>

      <Card title="Which kind of audit?" icon={<ClipboardList className="h-4 w-4" />}>
        <MatchGrid
          busy={p.busy}
          items={AUDITS.map((a) => ({ id: a.id, title: `“${a.text}”` }))}
          options={AUDIT_KINDS}
          done={t?.audits}
          onPick={(id, k) => p.run(`audit match ${id} ${k}`)}
        />
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 9. Data classification & protection ================= */

function DataWS(p: WorkspaceProps) {
  const d = st(p)?.data;
  return (
    <div className="space-y-3">
      <Card title="Label the data" icon={<Tags className="h-4 w-4" />}>
        <MatchGrid
          cols={2}
          busy={p.busy}
          items={DATA_ITEMS.map((x) => ({ id: x.id, title: x.label }))}
          options={CLASSES}
          done={d?.cls}
          onPick={(id, c) => p.run(`data class ${id} ${c}`)}
        />
      </Card>
      <Card title="Protect each data state" icon={<ShieldCheck className="h-4 w-4" />}>
        <MatchGrid
          busy={p.busy}
          items={STATES.map((x) => ({ id: x.id, title: x.label, sub: x.example }))}
          options={METHODS}
          done={d?.protect}
          onPick={(id, m) => p.run(`data protect ${id} ${m}`)}
        />
      </Card>
      <Card title="orders database" icon={<Database className="h-4 w-4" />}>
        <table className="mb-2 w-full font-mono text-[11px]">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="font-normal">customer</th>
              <th className="font-normal">card_number</th>
            </tr>
          </thead>
          <tbody>
            {CARD_ROWS.map((r) => (
              <tr key={r.name}>
                <td>{r.name}</td>
                <td className={d?.tokenized ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}>{d?.tokenized ? r.token : r.card}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="border-red-500/40 text-red-700 dark:text-red-400" disabled={p.busy} onClick={() => p.run("data dump")}>
            <Database className="mr-1 h-3.5 w-3.5" /> Attacker copies the database
          </Button>
          <Button size="sm" disabled={p.busy || d?.tokenized} onClick={() => p.run("data tokenize")}>
            <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Tokenize card numbers {d?.tokenized ? "✔" : ""}
          </Button>
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 10. Privacy ================= */

function PrivacyWS(p: WorkspaceProps) {
  const v = st(p)?.priv;
  const [cons, setCons] = useState<string[]>([]);
  return (
    <div className="space-y-3">
      <Card title="Letter from Maria" icon={<Mail className="h-4 w-4" />}>
        <p className="rounded-md border bg-amber-50/60 p-2 text-[11px] italic dark:bg-amber-500/5">
          “I lived in Boston and was your patient until last year. I now live in Germany. Please delete all my personal data — I don&apos;t want any more newsletters either. — Maria”
        </p>
      </Card>
      <Card title="Who is who?" icon={<Users className="h-4 w-4" />}>
        <MatchGrid busy={p.busy} items={ENTITIES.map((x) => ({ id: x.id, title: x.label }))} options={ROLES} done={v?.roles} onPick={(id, r) => p.run(`priv role ${id} ${r}`)} />
      </Card>
      <Card title="Data inventory — Maria's data" icon={<Trash2 className="h-4 w-4" />}>
        <MatchGrid
          cols={2}
          busy={p.busy}
          items={PLACES.map((x) => ({ id: x.id, title: x.label }))}
          options={[
            { id: "delete", label: "Delete" },
            { id: "keep", label: "Keep (legal reason)" },
          ]}
          done={v?.erase}
          onPick={(id, c) => p.run(`priv erase ${id} ${c}`)}
        />
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Cloud region for EU patients" icon={<Globe className="h-4 w-4" />}>
          <div className="flex flex-col gap-1">
            {REGIONS.map((r) => (
              <Opt key={r.id} disabled={p.busy} state={v?.region === r.id ? "ok" : "idle"} onClick={() => p.run(`priv region ${r.id}`)}>
                {r.label}
              </Opt>
            ))}
          </div>
        </Card>
        <Card title="Breach found — Monday 09:00" icon={<AlarmClock className="h-4 w-4" />}>
          <div className="flex flex-col gap-1">
            {BREACH_OPTS.map((r) => (
              <Opt key={r.id} disabled={p.busy} state={v?.breach === r.id ? "ok" : "idle"} onClick={() => p.run(`priv breach ${r.id}`)}>
                {r.label}
              </Opt>
            ))}
          </div>
        </Card>
      </div>
      <Card title="Consequences of non-compliance — tick the real ones" icon={<Scale className="h-4 w-4" />}>
        <div className="grid gap-1 sm:grid-cols-2">
          {CONSEQUENCES.map((x) => (
            <Check key={x.id} label={x.label} checked={cons.includes(x.id)} onChange={(on) => setCons((l) => toggleIn(l, x.id, on))} />
          ))}
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run(`priv cons ${cons.length ? cons.join(",") : "none"}`)}>
          Check
        </Button>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 11. DLP & destruction ================= */

function DlpWS(p: WorkspaceProps) {
  const d = st(p)?.dlp;
  const [pattern, setPattern] = useState<string>();
  const [chans, setChans] = useState<string[]>([]);
  const [action, setAction] = useState<string>();
  return (
    <div className="space-y-3">
      <Card title="A nurse takes work home" icon={<Upload className="h-4 w-4" />}>
        <Button size="sm" variant="outline" className="border-red-500/40 text-red-700 dark:text-red-400" disabled={p.busy} onClick={() => p.run("dlp upload")}>
          <Upload className="mr-1 h-3.5 w-3.5" /> Upload patient_list.xlsx to personal cloud
        </Button>
        <span className="ml-2 text-[11px] text-muted-foreground">
          leaked: {d?.leaks ?? 0} · blocked: {d?.blocked ?? 0}
        </span>
      </Card>

      <Card title={`Data Loss Prevention (DLP) rule ${d?.rule ? "✔ active" : ""}`} icon={<ShieldCheck className="h-4 w-4" />}>
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-[11px] font-semibold">Look for</div>
            <Pick col options={DLP_PATTERNS} value={pattern} onChange={setPattern} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold">Channels</div>
            <div className="space-y-1">
              {DLP_CHANNELS.map((x) => (
                <Check key={x.id} label={x.label} checked={chans.includes(x.id)} onChange={(on) => setChans((l) => toggleIn(l, x.id, on))} />
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold">Action</div>
            <Pick col options={DLP_ACTIONS} value={action} onChange={setAction} />
          </div>
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy || !pattern || !action} onClick={() => p.run(`dlp rule ${pattern} ${chans.length ? chans.join(",") : "none"} ${action}`)}>
          Activate
        </Button>
      </Card>

      <Card title="Old equipment and paper" icon={<Trash2 className="h-4 w-4" />}>
        <MatchGrid busy={p.busy} items={DISPOSAL.map((x) => ({ id: x.id, title: x.label }))} options={DISPOSAL_METHODS} done={d?.disposal} onPick={(id, m) => p.run(`dlp dispose ${id} ${m}`)} />
        <Button size="sm" variant="outline" className="mt-2" disabled={p.busy} onClick={() => p.run("dlp cert")}>
          <FileSignature className="mr-1 h-3.5 w-3.5" /> Request a certificate of destruction {d?.cert ? "✔" : ""}
        </Button>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= 12. Awareness ================= */

const DESK_ICON: Record<string, string> = { note: "📝", screen: "🔓", file: "📁", usb: "💾", badge: "🪪", mug: "☕", plant: "🪴" };

function AwareWS(p: WorkspaceProps) {
  const a = st(p)?.aware;
  const [rep, setRep] = useState<string[]>([]);
  const total = DESK.filter((x) => x.bad).length;
  return (
    <div className="space-y-3">
      <Card title={`Clean-desk walk-round — found ${a?.spotted.length ?? 0}/${total}`} icon={<Search className="h-4 w-4" />}>
        <div className="relative h-56 overflow-hidden rounded-lg border bg-gradient-to-b from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900">
          {/* desk top */}
          <div className="absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-b from-amber-200 to-amber-300 dark:from-amber-900/60 dark:to-amber-950/60" />
          {/* monitor */}
          <div className="absolute left-[33%] top-[6%] h-[40%] w-[28%] rounded-md border-4 border-slate-700 bg-sky-100 dark:bg-sky-950">
            <div className="p-1 font-mono text-[8px] leading-tight text-slate-600 dark:text-slate-300">
              EHR — Patient: J. Doe
              <br />
              Diagnosis: ████
            </div>
          </div>
          <div className="absolute left-[45%] top-[46%] h-[6%] w-[4%] bg-slate-600" />
          {DESK.map((x) => {
            const found = a?.spotted.includes(x.id);
            return (
              <button
                key={x.id}
                type="button"
                title={x.label}
                disabled={p.busy}
                onClick={() => p.run(`aware spot ${x.id}`)}
                className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xl transition hover:scale-110 ${found ? "bg-emerald-500/25 ring-2 ring-emerald-500" : "hover:bg-white/60"}`}
                style={{ left: `${x.x}%`, top: `${x.y}%` }}
              >
                {DESK_ICON[x.id]}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title={`Phishing simulation — campaigns run: ${a?.campaigns ?? 0}`} icon={<Mail className="h-4 w-4" />}>
        <Button size="sm" disabled={p.busy} onClick={() => p.run("aware phish")}>
          <Send className="mr-1 h-3.5 w-3.5" /> Send simulated phishing (40 staff)
        </Button>
        <div className="mt-2 mb-1 text-[11px] font-semibold">Act on the results</div>
        <div className="flex flex-col gap-1">
          {TRAINING.map((t) => (
            <Opt key={t.id} disabled={p.busy} state={a?.trained && t.ok ? "ok" : "idle"} onClick={() => p.run(`aware train ${t.id}`)}>
              {t.label}
            </Opt>
          ))}
        </div>
      </Card>

      <Card title="Report unusual behaviour — tick what to report" icon={<Siren className="h-4 w-4" />}>
        <div className="grid gap-1">
          {ANOMALIES.map((x) => (
            <Check key={x.id} label={x.label} checked={rep.includes(x.id)} onChange={(on) => setRep((l) => toggleIn(l, x.id, on))} />
          ))}
        </div>
        <Button size="sm" className="mt-2" disabled={p.busy} onClick={() => p.run(`aware report ${rep.length ? rep.join(",") : "none"}`)}>
          Report
        </Button>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

/* ================= Final mission · Smile Dental ================= */

const Step = ({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) => (
  <div className={`rounded-md border p-2 ${done ? "border-emerald-500/50 bg-emerald-500/5" : ""}`}>
    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold">
      <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${done ? "bg-emerald-600 text-white" : "bg-muted"}`}>{done ? "✔" : n}</span>
      {title}
    </div>
    {children}
  </div>
);

function FinalWS(p: WorkspaceProps) {
  const f = st(p)?.fin;
  const [backup, setBackup] = useState<string>();
  const [restore, setRestore] = useState<string>();
  const [win, setWin] = useState<string>();
  const [bo, setBo] = useState<string>();
  return (
    <div className="space-y-3">
      <Card title="Merger console — Smile Dental (3 dentists, US)" icon={<Building2 className="h-4 w-4" />}>
        <div className="space-y-2">
          <Step n={1} title="Laws & standards" done={FIN_DATA.every((d) => f?.laws[d.id] === d.law)}>
            <MatchGrid busy={p.busy} items={FIN_DATA.map((d) => ({ id: d.id, title: d.label }))} options={LAWS.map((l) => ({ id: l, label: l }))} done={f?.laws} onPick={(id, l) => p.run(`fin law ${id} ${l}`)} />
          </Step>

          <Step n={2} title={`Ransomware: SLE, ALE — and the ${money(FIN_CALC.control)}/year backup service`} done={f?.buy === "yes"}>
            <Calculator
              busy={p.busy}
              sle={f?.sle}
              ale={f?.ale}
              values={[
                { id: "av", label: "AV", value: money(FIN_CALC.av) },
                { id: "ef", label: "EF", value: `${FIN_CALC.ef * 100}%` },
                { id: "aro", label: "ARO", value: String(FIN_CALC.aro) },
              ]}
              onCalc={(step, a, b) => p.run(`fin ${step} ${a} ${b}`)}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              Buy the service?
              <Opt disabled={p.busy} state={f?.buy === "yes" ? "ok" : "idle"} onClick={() => p.run("fin buy yes")}>
                Yes
              </Opt>
              <Opt disabled={p.busy} onClick={() => p.run("fin buy no")}>
                No
              </Opt>
            </div>
          </Step>

          <Step n={3} title="Audit findings — risk response" done={FIN_FINDINGS.every((x) => f?.resp[x.id] === x.resp)}>
            <MatchGrid busy={p.busy} items={FIN_FINDINGS.map((x) => ({ id: x.id, title: x.label }))} options={RESPONSES.map((r) => ({ id: r, label: cap(r) }))} done={f?.resp} onPick={(id, r) => p.run(`fin resp ${id} ${r}`)} />
          </Step>

          <Step n={4} title={`Appointment system: RPO ${FIN_BIA.rpo} h · MTD ${FIN_BIA.mtd} h · WRT ${FIN_BIA.wrt} h`} done={!!f?.bia}>
            <div className="grid gap-2 sm:grid-cols-2">
              <Pick col options={BACKUP_OPTS.map((o) => ({ id: o.id, label: `${o.label} · lose ≤ ${o.loss} h · ${dollars(o.cost)}` }))} value={backup} onChange={setBackup} />
              <Pick col options={RESTORE_OPTS.map((o) => ({ id: o.id, label: `${o.label} · ${o.hours < 1 ? `${o.hours * 60} min` : `${o.hours} h`} · ${dollars(o.cost)}` }))} value={restore} onChange={setRestore} />
            </div>
            <Button size="sm" className="mt-1.5" disabled={p.busy || !backup || !restore} onClick={() => p.run(`fin bia ${backup} ${restore}`)}>
              Check the plan
            </Button>
          </Step>

          <Step n={5} title="Join the networks: RFC and CAB" done={!!f?.approved}>
            <div className="grid gap-2 sm:grid-cols-2">
              <Pick col options={WINDOWS} value={win} onChange={setWin} />
              <Pick col options={BACKOUTS} value={bo} onChange={setBo} />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Button size="sm" disabled={p.busy || !win || !bo} onClick={() => p.run(`fin rfc ${win} ${bo}`)}>
                <Send className="mr-1 h-3.5 w-3.5" /> Submit RFC {f?.rfc ? "✔" : ""}
              </Button>
              <Button size="sm" variant="outline" disabled={p.busy} onClick={() => p.run("fin cab")}>
                <Users className="mr-1 h-3.5 w-3.5" /> Send to the CAB
              </Button>
            </div>
          </Step>
        </div>
      </Card>
      <ResultBox lines={p.output} />
    </div>
  );
}

export const GOV_WORKSPACES: Record<string, React.FC<WorkspaceProps>> = {
  "gov-docs": DocsWS,
  "gov-change": ChangeWS,
  "gov-auto": AutoWS,
  "gov-riskcalc": RiskCalcWS,
  "gov-register": RegisterWS,
  "gov-bia": BiaWS,
  "gov-vendor": VendorWS,
  "gov-audit": AuditWS,
  "gov-data": DataWS,
  "gov-privacy": PrivacyWS,
  "gov-dlp": DlpWS,
  "gov-aware": AwareWS,
  "gov-final": FinalWS,
};
