"use client";

/* =========================================================
 * Animated scenes for the Lesson 8 lab
 * (application & web-application vulnerabilities).
 * Each scene shows WHAT happened and WHY in one picture.
 * ========================================================= */

import React from "react";
import { motion } from "framer-motion";
import {
  Bug,
  Cloud,
  Cookie,
  Cpu,
  Database,
  Download,
  Gift,
  Globe,
  Landmark,
  Laptop,
  Lock,
  LockOpen,
  Package,
  Server,
  ShieldCheck,
  ShieldOff,
  Skull,
  Upload,
  User,
  Wrench,
} from "lucide-react";
import type { LabEvent } from "@/lib/labs/types";
import { Box, Caption, Flow, Row, Verdict, tones } from "@/components/labs/lab-animations";
import { BOF, BOF_CELLS, FINDINGS, SBOM, USERS_TABLE, severity } from "@/lib/labs/web-sim";

type WebEv = Extract<LabEvent, { type: "web" }>;
const I = (e: WebEv, k: string) => e.info?.[k];
const L = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const S = (v: unknown) => (v === undefined || v === null ? "" : String(v));

const sevCls = (v: number) =>
  v >= 9 ? "bg-red-600 text-white" : v >= 7 ? "bg-orange-500 text-white" : v >= 4 ? "bg-amber-400 text-black" : "bg-sky-500 text-white";

/* ---------------- generic: a defence switched on/off ---------------- */

function ToggleScene({ e }: { e: WebEv }) {
  const good = e.ok;
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div initial={{ scale: 0.4, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14 }}>
        {good ? <ShieldCheck className="h-14 w-14 text-emerald-600" /> : <ShieldOff className="h-14 w-14 text-slate-400" />}
      </motion.div>
      <div className="mt-2 text-sm font-semibold">{S(I(e, "label"))}</div>
      {e.kind !== "cloud-set" && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className={`mt-1 rounded-full px-3 py-0.5 text-xs font-bold ${good ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>
          {I(e, "on") ? "ON" : "OFF"}
        </motion.div>
      )}
      <Caption delay={0.5}>{good ? "Now repeat the attack and watch it fail." : "Defence removed — the app is vulnerable again."}</Caption>
    </div>
  );
}

/* ================= 1 · buffer overflow ================= */

function BofScene({ e }: { e: WebEv }) {
  const result = S(I(e, "result"));
  const cells = L(I(e, "cells"));
  const len = Number(I(e, "len"));
  const ret = S(I(e, "ret"));
  const fill = Math.min(cells.length, BOF_CELLS);
  const after = fill * 0.07 + 0.3;

  if (result === "exception") {
    return (
      <div className="flex flex-col items-center">
        <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`rounded-lg border px-4 py-2 font-mono text-xs ${tones.ok}`}>
          IndexOutOfRangeException: index 8 is outside the bounds of name[8]
        </motion.div>
        <Verdict ok delay={0.4} text="Type-safe language: the write is refused — memory untouched" />
        <Caption delay={0.6}>Memory-safe languages check every array access, so overflows can&apos;t happen.</Caption>
      </div>
    );
  }

  const outcome: Record<string, { ok: boolean; text: React.ReactNode }> = {
    ok: { ok: true, text: <>↩ return to <b>main()</b> at {ret} — normal</> },
    "overwrite-frame": { ok: false, text: <>saved frame pointer corrupted → the program becomes unstable</> },
    crash: { ok: false, text: <>↩ CPU jumps to <b>{ret}</b> (= &quot;AAAA&quot;) → 💥 Segmentation fault</> },
    shell: { ok: false, text: <>↩ CPU jumps to <b>{ret}</b> = the buffer itself → runs the shellcode</> },
    truncated: { ok: true, text: <>only 7 bytes + \0 copied → ↩ return to <b>main()</b> safely</> },
  };
  const o = outcome[result] ?? outcome.ok;

  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="mb-1 text-[11px] text-muted-foreground">stack of login() · {len} byte(s) copied into an 8-byte buffer</div>
      <div className="flex items-end gap-0.5">
        {Array.from({ length: BOF_CELLS }, (_, i) => {
          const region = i < BOF.buffer ? "buf" : i < BOF.buffer + BOF.saved ? "saved" : "ret";
          const v = cells[i];
          const over = v !== undefined && i >= BOF.buffer;
          return (
            <div key={i} className="flex flex-col items-center">
              <div
                className={`relative flex h-9 w-8 items-center justify-center overflow-hidden rounded border font-mono text-[10px] ${
                  region === "buf" ? "border-sky-500/50" : region === "saved" ? "border-violet-500/50" : "border-amber-500/70"
                }`}
              >
                {v !== undefined && (
                  <motion.span
                    initial={{ y: -22, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: i * 0.07 }}
                    className={`absolute inset-0 flex items-center justify-center ${over ? "bg-red-500/30 text-red-700 dark:text-red-200" : "bg-sky-500/20"}`}
                  >
                    {v.length > 1 && v.startsWith("\\x") ? v.slice(2) : v}
                  </motion.span>
                )}
              </div>
            </div>
          );
        })}
        {len > BOF_CELLS && result !== "truncated" && (
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: after }} className="mb-2 ml-1 text-[10px] font-bold text-red-600">
            +{len - BOF_CELLS}
          </motion.span>
        )}
      </div>
      <div className="mt-0.5 flex gap-0.5 text-[9px] font-semibold uppercase">
        <span style={{ width: "16.875rem" }} className="text-center text-sky-600">name[8]</span>
        <span style={{ width: "8.375rem" }} className="text-center text-violet-600">saved frame</span>
        <span style={{ width: "8.375rem" }} className="text-center text-amber-600">return addr</span>
      </div>
      {result === "truncated" && (
        <motion.div initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: 30 }} transition={{ delay: after, duration: 0.9 }} className="font-mono text-[10px] text-red-500">
          {len - (BOF.buffer - 1)} extra byte(s) dropped ↓
        </motion.div>
      )}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={result === "crash" ? { opacity: 1, y: 0, x: [0, -8, 8, -5, 5, 0] } : { opacity: 1, y: 0 }}
        transition={{ delay: after, duration: 0.5 }}
        className={`mt-2 rounded-md border px-3 py-1 text-xs ${o.ok ? tones.ok : tones.bad}`}
      >
        {o.text}
      </motion.div>
      {result === "shell" && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: after + 0.5 }} className={`mt-1.5 rounded-md border px-3 py-1 font-mono text-[11px] ${tones.dark}`}>
          $ whoami → <span className="text-red-400">shopnova</span>   # attacker has a shell 🐚
        </motion.div>
      )}
    </div>
  );
}

/* ================= 2 · race / TOCTOU timelines ================= */

function TimelineScene({ e }: { e: WebEv }) {
  const tl = L(I(e, "timeline")).map((x) => {
    const [who, text, state] = x.split("|");
    return { who, text, state };
  });
  const toctou = e.kind === "toctou";
  const lanes = toctou ? ["job", "attacker"] : ["A", "B"];
  const laneTitle = (l: string) => (l === "job" ? "Report job (root)" : l === "attacker" ? "Attacker" : `Request ${l}`);
  const stateCls: Record<string, string> = {
    ok: "border-emerald-500/50 bg-emerald-500/10",
    warn: "border-amber-500/60 bg-amber-500/15",
    bad: "border-red-500/60 bg-red-500/15",
    wait: "border-dashed text-muted-foreground",
  };
  const done = tl.length * 0.5 + 0.2;
  const bal = Number(I(e, "balance"));
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <div className="grid w-full grid-cols-[2.5rem_1fr_1fr] gap-x-2 gap-y-1 text-[11px]">
        <div />
        {lanes.map((l) => (
          <div key={l} className="text-center font-semibold">{laneTitle(l)}</div>
        ))}
        {tl.map((x, i) => (
          <React.Fragment key={i}>
            <div className="self-center text-right font-mono text-[10px] text-muted-foreground">t{i + 1}</div>
            {lanes.map((l) => (
              <div key={l}>
                {x.who === l && (
                  <motion.div initial={{ opacity: 0, x: l === lanes[0] ? -14 : 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.5 }} className={`rounded border px-2 py-0.5 ${stateCls[x.state] ?? ""}`}>
                    {x.text}
                  </motion.div>
                )}
              </div>
            ))}
          </React.Fragment>
        ))}
      </div>
      {!toctou && (
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: done }} className={`mt-2 rounded-full px-3 py-0.5 text-sm font-bold ${bal < 0 ? "bg-red-500/15 text-red-600" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"}`}>
          gift card balance: ${bal} · paid out ${S(I(e, "paid"))}
        </motion.div>
      )}
      <Verdict
        ok={e.ok}
        delay={done + 0.2}
        text={
          toctou
            ? e.ok
              ? I(e, "id") === "attack"
                ? "No gap between check and use — swap detected"
                : "Report printed"
              : "Checked one file, used another → /etc/shadow leaked"
            : e.ok
            ? I(e, "id") === "double"
              ? "Lock: the second request waited, then was refused"
              : "Normal withdrawal"
            : "Both checks passed before either withdrawal → money from nothing"
        }
      />
    </div>
  );
}

/* ================= 3 · memory injection / malicious update ================= */

function InjectScene({ e }: { e: WebEv }) {
  const blocked = !!I(e, "blocked");
  const mods = L(I(e, "modules"));
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<Bug className="h-3.5 w-3.5" />} title="evil.dll" tone="bad">malware</Box>
        <Flow delay={0.2} color="bg-red-500" label="write memory" />
        {blocked && (
          <>
            <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="EDR" tone="ok" delay={0.5} from="pop">blocked ✋</Box>
            <Flow delay={0.8} color="bg-muted" />
          </>
        )}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className={`min-w-[9rem] rounded-lg border px-3 py-2 text-xs ${blocked ? tones.ok : "border-border"}`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <Cpu className="h-3.5 w-3.5" /> {S(I(e, "proc"))} <span className="text-[10px] font-normal text-muted-foreground">({S(I(e, "user"))})</span>
          </div>
          <div className="mt-1 space-y-0.5 font-mono text-[10px] text-muted-foreground">
            {mods.map((m) => <div key={m}>{m}</div>)}
            {!blocked && (
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }} className="rounded bg-red-500/25 px-1 font-semibold text-red-600">
                evil.dll ← injected
              </motion.div>
            )}
          </div>
        </motion.div>
      </Row>
      {blocked ? (
        <Verdict ok delay={1} text="EDR caught code being written into another process" />
      ) : (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} className="mt-2 rounded border px-2 py-0.5 font-mono text-[11px]">
            Task Manager: {S(I(e, "proc"))} · Running ✓ <span className="text-muted-foreground">(looks normal!)</span>
          </motion.div>
          <Caption delay={1.5}>The malware hides inside a trusted process and runs with its rights.</Caption>
        </>
      )}
    </div>
  );
}

function UpdateScene({ e }: { e: WebEv }) {
  const blocked = !!I(e, "blocked");
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<Skull className="h-3.5 w-3.5" />} title="Vendor build server" tone="bad">hacked</Box>
        <Flow delay={0.2} color="bg-red-500" label={`update ${S(I(e, "version"))}`} />
        {blocked && (
          <>
            <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Signature check" tone="ok" delay={0.5} from="pop">
              publisher ✗ · hash ✗
            </Box>
            <Flow delay={0.8} color="bg-muted" />
          </>
        )}
        <Box icon={<Laptop className="h-3.5 w-3.5" />} title="Sara's PC" tone={blocked ? "ok" : "bad"} delay={blocked ? 1 : 0.5} from="right">
          {blocked ? "update refused" : "installed + backdoor"}
        </Box>
      </Row>
      {blocked ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-2 space-y-0.5 font-mono text-[10px]">
          <div>expected: {S(I(e, "expectedPublisher"))} · {S(I(e, "expectedHash"))}</div>
          <div className="text-red-600">received: {S(I(e, "actualPublisher"))} · {S(I(e, "actualHash"))}</div>
        </motion.div>
      ) : (
        <Caption delay={1}>The update came from the &quot;official&quot; source — that is why users trust it.</Caption>
      )}
      <Verdict ok={blocked} delay={1.3} text={blocked ? "Signature/hash mismatch → tampered update refused" : "Malicious update installed (supply-chain attack)"} />
    </div>
  );
}

/* ================= 4 · SQL injection ================= */

const SEG_CLS: Record<string, string> = {
  code: "text-sky-300",
  data: "rounded bg-emerald-500/25 text-emerald-200",
  inject: "rounded bg-red-500/40 text-red-100",
  comment: "text-slate-500 line-through",
};
function AnimatedQuery({ e }: { e: WebEv }) {
  const kinds = L(I(e, "segKind"));
  const texts = L(I(e, "segText"));
  return (
    <div className="w-full break-all rounded-md bg-slate-900 p-2 font-mono text-[11px] leading-relaxed">
      {texts.map((t, i) => (
        <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.25 }} className={SEG_CLS[kinds[i]] ?? ""}>
          {t}
        </motion.span>
      ))}
    </div>
  );
}

function SqliLoginScene({ e }: { e: WebEv }) {
  const result = S(I(e, "result"));
  const as = S(I(e, "as"));
  const param = !!I(e, "param");
  const params = L(I(e, "params"));
  const t = L(I(e, "segText")).length * 0.25 + 0.2;
  const hit = (u: string) => (result === "bypass" && as === u) || (result === "ok" && as === u);
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <AnimatedQuery e={e} />
      {param && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-1 self-start rounded border border-emerald-500/50 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px]">
          parameters (sent separately, always DATA): [ {params.map((x) => `"${x}"`).join(", ")} ]
        </motion.div>
      )}
      {result === "error" ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -6, 6, 0] }} transition={{ delay: t }} className={`mt-2 rounded border px-3 py-1 font-mono text-[11px] ${tones.bad}`}>
          500 · SQL syntax error near &apos;
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: t }} className="mt-2 flex items-start gap-2">
          <Database className="mt-1 h-5 w-5 text-muted-foreground" />
          <table className="text-[11px]">
            <tbody>
              {USERS_TABLE.map((r, i) => {
                const returned = result === "bypass" || hit(r.username);
                return (
                  <motion.tr
                    key={r.id}
                    initial={{ backgroundColor: "rgba(0,0,0,0)" }}
                    animate={{ backgroundColor: returned ? (result === "bypass" ? "rgba(239,68,68,0.25)" : "rgba(16,185,129,0.2)") : "rgba(0,0,0,0)" }}
                    transition={{ delay: t + 0.2 + i * 0.15 }}
                    className={hit(r.username) ? "font-bold" : ""}
                  >
                    <td className="px-2">{r.id}</td>
                    <td className="px-2 font-mono">{r.username}</td>
                    <td className="px-2 text-muted-foreground">{r.role}</td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </motion.div>
      )}
      <Verdict
        ok={result !== "bypass" && result !== "error"}
        delay={t + 0.7}
        text={
          result === "bypass"
            ? `'1'='1' is TRUE for every row → logged in as ${as.toUpperCase()}`
            : result === "ok"
            ? `Logged in as ${as}`
            : result === "error"
            ? "The quote broke the query — input reaches SQL!"
            : param && I(e, "injected")
            ? "The payload was just a strange username → no match"
            : result === "precedence"
            ? "AND binds before OR — the password check still applied"
            : "Wrong username or password"
        }
      />
    </div>
  );
}

function SqliSearchScene({ e }: { e: WebEv }) {
  const rows = L(I(e, "rows"));
  const leaked = !!I(e, "leaked");
  const t = L(I(e, "segText")).length * 0.25 + 0.2;
  const users = new Set(USERS_TABLE.map((u) => u.username));
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <AnimatedQuery e={e} />
      <div className="mt-2 w-full max-w-sm space-y-0.5 text-[11px]">
        {rows.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: t }} className="text-center text-muted-foreground">
            {S(I(e, "result")) === "error" ? "500 · SQL syntax error" : "0 results"}
          </motion.div>
        )}
        {rows.map((r, i) => {
          const isUser = users.has(r.split(" | ")[0]);
          return (
            <motion.div key={i} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: t + i * 0.2 }} className={`flex justify-between rounded px-2 py-0.5 font-mono ${isUser ? "bg-red-500/25 font-semibold text-red-700 dark:text-red-200" : "bg-muted/60"}`}>
              {r.split(" | ").map((c, j) => <span key={j}>{c}</span>)}
              {isUser && <span>← users table!</span>}
            </motion.div>
          );
        })}
      </div>
      <Verdict ok={!leaked} delay={t + rows.length * 0.2 + 0.2} text={leaked ? "UNION SELECT appended another table to the results" : "Only products returned"} />
    </div>
  );
}

/* ================= 5 · XSS ================= */

function XssPostScene({ e }: { e: WebEv }) {
  const mal = !!I(e, "malicious");
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<User className="h-3.5 w-3.5" />} title="New review" tone={mal ? "bad" : "plain"}>
          <span className="font-mono">{S(I(e, "text")).slice(0, 42)}{S(I(e, "text")).length > 42 ? "…" : ""}</span>
        </Box>
        <Flow delay={0.2} color={mal ? "bg-red-500" : "bg-primary"} label="save" />
        <Box icon={<Database className="h-3.5 w-3.5" />} title="reviews table" tone={mal ? "bad" : "ok"} delay={0.5} from="right">
          {S(I(e, "count"))} review(s){mal ? " · 1 with <script>" : ""}
        </Box>
      </Row>
      <Caption delay={0.8}>{mal ? "Stored XSS: saved once, it will run in EVERY visitor's browser." : "Normal text — the page will show it as text."}</Caption>
    </div>
  );
}

function XssRunScene({ e }: { e: WebEv }) {
  const reflected = I(e, "source") === "reflected";
  const ran = !!I(e, "ran");
  const encoded = !!I(e, "encoded");
  const stolen = S(I(e, "stolen"));
  const payload = S(I(e, "payload"));
  const enc = payload.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<Server className="h-3.5 w-3.5" />} title="shop.example" tone="plain">{reflected ? "echoes ?q= into the page" : "sends the reviews"}</Box>
        <Flow delay={0.2} label="HTML page" />
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="w-52 overflow-hidden rounded-lg border bg-background text-[10px] shadow-sm">
          <div className="flex items-center gap-1 border-b bg-muted/60 px-1.5 py-0.5 font-mono">
            <Globe className="h-3 w-3" />
            <span className="truncate">{reflected ? "shop.example/search?q=<script>…" : "shop.example/product/laptop"}</span>
          </div>
          <div className="p-1.5">
            <div className="text-[9px] text-muted-foreground">Sara&apos;s browser · cookie {I(e, "httpOnly") ? "HttpOnly 🔒" : "readable"}</div>
            {!payload ? (
              <div>only normal reviews</div>
            ) : encoded ? (
              <div className="break-all font-mono text-emerald-700 dark:text-emerald-400">{enc.slice(0, 60)}…</div>
            ) : (
              <motion.div initial={{ backgroundColor: "rgba(239,68,68,0)" }} animate={{ backgroundColor: "rgba(239,68,68,0.3)" }} transition={{ delay: 0.8 }} className="rounded px-1 font-semibold text-red-600">
                ⚙ &lt;script&gt; is executing…
              </motion.div>
            )}
          </div>
        </motion.div>
        {ran && (
          <>
            <div className="relative mx-1 flex w-16 shrink-0 flex-col items-center sm:w-20">
              <span className="mb-1 text-[10px] text-muted-foreground">{stolen ? "cookie" : "empty"}</span>
              <div className="relative h-0.5 w-full bg-red-500/40">
                <motion.span className="absolute -top-2.5" initial={{ left: "0%", opacity: 0 }} animate={{ left: "80%", opacity: [0, 1, 1, 0.9] }} transition={{ delay: 1.1, duration: 0.8 }}>
                  {stolen ? <Cookie className="h-5 w-5 text-amber-600" /> : <span className="text-xs">∅</span>}
                </motion.span>
              </div>
            </div>
            <Box icon={<Skull className="h-3.5 w-3.5" />} title="evil.example" tone={stolen ? "bad" : "plain"} delay={1.5} from="right">
              {stolen ? <span className="font-mono">{stolen}</span> : "received nothing"}
            </Box>
          </>
        )}
      </Row>
      <Verdict
        ok={!stolen}
        delay={1.8}
        text={
          !payload
            ? "Nothing to run"
            : encoded
            ? "Encoded → displayed as text, never executed"
            : stolen
            ? `${reflected ? "Reflected" : "Stored"} XSS: Sara's session stolen`
            : "Script ran, but HttpOnly hid the cookie — still fix the root cause"
        }
      />
    </div>
  );
}

/* ================= 6 · CSRF ================= */

function CsrfScene({ e }: { e: WebEv }) {
  const prize = e.kind === "csrf-prize";
  const result = S(I(e, "result"));
  const cookie = !!I(e, "cookieSent");
  const tokenSent = !prize && !!I(e, "token");
  const tokenRequired = !!I(e, "token");
  const bankText: Record<string, string> = {
    done: `sent $${S(I(e, "amount"))} → ${S(I(e, "to"))}`,
    "no-session": "401 · who are you?",
    "no-token": "403 · token missing",
    samesite: "401 · no cookie arrived",
  };
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={prize ? <Gift className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />} title={prize ? "prize.example" : "bank.example form"} tone={prize ? "bad" : "ok"}>
          {prize ? "hidden form auto-submits" : "Sara clicked Send"}
        </Box>
        <Flow delay={0.2} color={prize ? "bg-red-500" : "bg-primary"} label="POST /transfer" />
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }} className="rounded-md border bg-background px-2 py-1 font-mono text-[10px] leading-relaxed">
          <div>to={S(I(e, "to"))} amount={S(I(e, "amount"))}</div>
          <motion.div initial={{ backgroundColor: "rgba(0,0,0,0)" }} animate={{ backgroundColor: cookie ? "rgba(245,158,11,0.3)" : "rgba(0,0,0,0)" }} transition={{ delay: 0.8 }} className="rounded px-0.5">
            Cookie: {cookie ? "session=7f3a… ✓ (added by the browser!)" : "— none —"}
          </motion.div>
          {tokenRequired && <div className={tokenSent ? "text-emerald-600" : "text-red-600"}>csrf_token: {tokenSent ? "b81f… ✓" : "missing ✗"}</div>}
        </motion.div>
        <Flow delay={1} color={result === "done" ? (prize ? "bg-red-500" : "bg-emerald-500") : "bg-muted"} />
        <Box icon={<Landmark className="h-3.5 w-3.5" />} title="bank.example" tone={result === "done" ? (prize ? "bad" : "ok") : "ok"} delay={1.3} from="right">
          {bankText[result]}
        </Box>
      </Row>
      <Verdict
        ok={!(prize && result === "done")}
        delay={1.6}
        text={
          prize
            ? result === "done"
              ? "The bank can't tell — the request carried Sara's cookie"
              : result === "no-session"
              ? "No session → the forged request is useless"
              : result === "no-token"
              ? "No secret token → request rejected"
              : "SameSite: the browser kept the cookie home"
            : "A real request from the real page"
        }
      />
    </div>
  );
}

function CsrfAuthScene({ e }: { e: WebEv }) {
  const on = !!I(e, "loggedIn");
  return (
    <div className="flex flex-col items-center">
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: on ? 1 : 0.35 }}>
        <Cookie className={`h-12 w-12 ${on ? "text-amber-600" : "text-slate-400"}`} />
      </motion.div>
      <div className="mt-2 text-sm font-semibold">{on ? "Session cookie stored in Sara's browser" : "Session cookie deleted"}</div>
      <Caption delay={0.3}>{on ? "The browser will attach it to EVERY request to bank.example." : "Requests to the bank now arrive anonymous."}</Caption>
    </div>
  );
}

/* ================= 7 · cloud & supply chain ================= */

function CloudBrowseScene({ e }: { e: WebEv }) {
  const open = !!I(e, "open");
  const files = L(I(e, "files"));
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<Skull className="h-3.5 w-3.5" />} title="Attacker" tone="bad">GET bucket URL</Box>
        <Flow delay={0.2} color={open ? "bg-red-500" : "bg-muted"} />
        <Box icon={open ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} title="shop-backups" tone={open ? "bad" : "ok"} delay={0.4} from="right">
          {open ? "public — 200 OK" : "private — 403 AccessDenied"}
        </Box>
      </Row>
      {open && (
        <div className="mt-2 flex gap-1.5">
          {files.map((f, i) => (
            <motion.div key={f} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 + i * 0.25 }} className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] ${tones.bad}`}>
              <Download className="h-3 w-3" /> {f}
            </motion.div>
          ))}
        </div>
      )}
      <Verdict ok={!open} delay={1.6} text={open ? "One wrong setting = data breach, no hacking needed" : "Private bucket: the URL alone gives nothing"} />
    </div>
  );
}

function CasbScene({ e }: { e: WebEv }) {
  const blocked = !!I(e, "blocked");
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<Upload className="h-3.5 w-3.5" />} title="Employee" tone="plain">customers.xlsx</Box>
        <Flow delay={0.2} color={blocked ? "bg-muted" : "bg-red-500"} />
        {blocked && (
          <>
            <Box icon={<ShieldCheck className="h-3.5 w-3.5" />} title="CASB" tone="ok" delay={0.4} from="pop">policy: blocked</Box>
            <Flow delay={0.7} color="bg-muted" />
          </>
        )}
        <Box icon={<Cloud className="h-3.5 w-3.5" />} title="FileDrop" tone={blocked ? "plain" : "bad"} delay={blocked ? 0.9 : 0.5} from="right" className={blocked ? "opacity-50" : ""}>
          {blocked ? "nothing received" : "unsanctioned app"}
        </Box>
      </Row>
      <Verdict ok={blocked} delay={1.1} text={blocked ? "CASB enforced the data policy on cloud traffic" : "Shadow IT: company data left the company"} />
    </div>
  );
}

function SbomScene({ e }: { e: WebEv }) {
  const vulns = L(I(e, "vulns"));
  const updated = !!I(e, "updated");
  const scanning = e.kind === "sbom-scan";
  const deps = SBOM.slice(1);
  return (
    <div className="flex w-full flex-col items-center">
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className={`flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-semibold ${tones.pub}`}>
        <Package className="h-3.5 w-3.5" /> shopnova-web 3.4.0
      </motion.div>
      <div className="h-3 w-px bg-border" />
      <div className="flex gap-2">
        {deps.map((d, i) => {
          const bad = scanning && !!d.cve && vulns.length > 0;
          const ver = d.cve && updated ? (d.fixed as string) : d.version;
          return (
            <motion.div
              key={d.name}
              initial={{ opacity: 0, y: 10 }}
              animate={bad ? { opacity: 1, y: 0, scale: [1, 1.08, 1] } : { opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.2, scale: { delay: 1, repeat: 2, duration: 0.5 } }}
              className={`rounded-md border px-2 py-1 text-center text-[11px] ${bad ? tones.bad : scanning ? tones.ok : "border-border"}`}
            >
              <div className="font-mono font-semibold">{d.name}</div>
              <div className="font-mono">{ver}</div>
              {bad && <div className="mt-0.5 rounded bg-red-600 px-1 text-[10px] font-bold text-white">{d.cve} · CVSS {d.cvss}</div>}
            </motion.div>
          );
        })}
      </div>
      <Verdict
        ok={!scanning || vulns.length === 0}
        delay={1.2}
        text={!scanning ? "SBOM = the ingredient list of your software" : vulns.length ? "A third-party library makes YOUR app critically vulnerable" : "All components up to date — no known CVEs"}
      />
    </div>
  );
}

function SbomUpdateScene() {
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-2 font-mono text-sm">
        log4j-core
        <motion.span initial={{ opacity: 1 }} animate={{ opacity: 0.35 }} transition={{ delay: 0.5 }} className="text-red-600 line-through">2.14.1</motion.span>
        <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 }} className="font-bold text-emerald-600">2.17.1</motion.span>
      </div>
      <Caption delay={1}>Now scan again to prove the fix.</Caption>
    </div>
  );
}

/* ================= 8 · scanning ================= */

function FindingBars({ ids, delay = 0 }: { ids: string[]; delay?: number }) {
  const list = FINDINGS.filter((f) => ids.includes(f.id)).sort((a, b) => b.cvss - a.cvss);
  return (
    <div className="w-full max-w-md space-y-0.5">
      {list.map((f, i) => (
        <div key={f.id} className="flex items-center gap-1.5 text-[10px]">
          <span className="w-6 font-bold">{f.id}</span>
          <div className="h-3 flex-1 rounded bg-muted">
            <motion.div className={`h-3 rounded ${sevCls(f.cvss)}`} initial={{ width: 0 }} animate={{ width: `${f.cvss * 10}%` }} transition={{ delay: delay + i * 0.15 }} />
          </div>
          <span className="w-24 truncate">{f.cvss.toFixed(1)} {severity(f.cvss)}</span>
        </div>
      ))}
    </div>
  );
}

function ScanRunScene({ e }: { e: WebEv }) {
  const cred = I(e, "id") === "cred";
  return (
    <div className="flex w-full items-center justify-center gap-4">
      <div className="relative h-24 w-24 shrink-0 rounded-full border-2 border-emerald-500/40">
        <motion.div className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(rgba(16,185,129,0.45), transparent 30%)" }} animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: 1, ease: "linear" }} />
        <div className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold">{cred ? "🔑 logged in" : "outside"}</div>
      </div>
      <div className="flex-1">
        <div className="mb-1 text-xs font-semibold">{S(I(e, "count"))} findings · {cred ? "credentialed (inside view)" : "non-credentialed (attacker's view)"}</div>
        <FindingBars ids={L(I(e, "ids"))} delay={1} />
      </div>
    </div>
  );
}

function ScanFindingScene({ e }: { e: WebEv }) {
  const f = FINDINGS.find((x) => x.id === I(e, "id"));
  if (!f) return null;
  const head = (
    <div className="flex items-center gap-2 text-xs">
      <span className={`rounded px-1.5 font-bold ${sevCls(f.cvss)}`}>{f.cvss.toFixed(1)}</span>
      <span className="font-semibold">{f.id} · {f.title}</span>
      <span className="text-muted-foreground">({f.host})</span>
    </div>
  );
  if (e.kind === "scan-logs") {
    return (
      <div className="flex w-full max-w-xl flex-col items-center gap-2">
        {head}
        {f.falsePositive ? (
          <div className="grid w-full grid-cols-2 gap-2 text-[11px]">
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className={`rounded-md border p-2 ${tones.key}`}>
              <div className="font-semibold">Scanner says</div>Apache Struts 2 RCE on {f.host}
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }} className={`rounded-md border p-2 ${tones.pub}`}>
              <div className="font-semibold">Server really runs</div>nginx + Node.js (no Struts)
            </motion.div>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className={`rounded-md border p-2 text-[11px] ${tones.bad}`}>
            {f.evidence}
          </motion.div>
        )}
        <Verdict ok={!!f.falsePositive} delay={0.8} text={f.falsePositive ? "Evidence doesn't match → likely a FALSE POSITIVE" : "Evidence confirms it → a TRUE finding"} />
      </div>
    );
  }
  if (e.kind === "scan-fp") {
    return (
      <div className="flex w-full max-w-xl flex-col items-center gap-2">
        <motion.div animate={e.ok ? { opacity: 0.5 } : { x: [0, -8, 8, 0] }} transition={{ delay: 0.3 }} className={e.ok ? "line-through" : ""}>
          {head}
        </motion.div>
        <Verdict ok={e.ok} delay={0.5} text={e.ok ? "False positive documented and closed" : "Never dismiss a real vulnerability!"} />
      </div>
    );
  }
  // scan-fix
  const how = S(I(e, "how"));
  const reason = S(I(e, "reason"));
  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-2">
      {head}
      {e.ok ? (
        how === "control" ? (
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} className="rounded-xl border-2 border-dashed border-emerald-500 p-2">
            <Box icon={<Server className="h-3.5 w-3.5" />} title={f.host} tone="key">isolated segment · only port 443 to payments</Box>
          </motion.div>
        ) : (
          <motion.div initial={{ rotate: -30, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ delay: 0.3, type: "spring" }}>
            <Wrench className="h-10 w-10 text-emerald-600" />
          </motion.div>
        )
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -6, 6, 0] }} transition={{ delay: 0.2 }} className={`rounded-md border px-2 py-1 text-[11px] ${tones.bad}`}>
          {reason === "priority"
            ? `Highest real risk first: ${S(I(e, "top"))}`
            : f.fix === "control"
            ? "End-of-life: no patch exists → compensating control"
            : "A patch exists → patch it"}
        </motion.div>
      )}
      <Verdict ok={e.ok} delay={0.7} text={e.ok ? (how === "control" ? "Compensating control reduces the risk" : "Patched — vulnerability removed") : "Wrong choice — read why"} />
    </div>
  );
}

function ScanRescanScene({ e }: { e: WebEv }) {
  const left = L(I(e, "left"));
  return (
    <div className="flex w-full flex-col items-center">
      <div className="mb-1 text-xs font-semibold">Re-scan: {left.length} open finding(s)</div>
      {left.length ? <FindingBars ids={left} delay={0.2} /> : <div className="text-xs text-muted-foreground">none</div>}
      <Verdict ok={e.ok} delay={0.9} text={e.ok ? "No Critical/High left — remediation validated" : "Critical/High findings still open"} />
    </div>
  );
}

/* ================= final mission · Partner Portal ================= */

function PortalLookupScene({ e }: { e: WebEv }) {
  const rows = L(I(e, "rows"));
  const leaked = !!I(e, "leaked");
  const result = S(I(e, "result"));
  const t = L(I(e, "segText")).length * 0.25 + 0.2;
  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <AnimatedQuery e={e} />
      <div className="mt-2 w-full max-w-md space-y-0.5 text-[11px]">
        {rows.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: t }} className="text-center text-muted-foreground">
            {result === "error" ? "500 · SQL syntax error" : "No order found"}
          </motion.div>
        )}
        {rows.map((r, i) => {
          const mine = r.includes("(you)");
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: t + i * 0.18 }}
              className={`flex justify-between gap-2 rounded px-2 py-0.5 font-mono ${mine ? "bg-muted/60" : "bg-red-500/25 font-semibold text-red-700 dark:text-red-200"}`}
            >
              {r.split(" | ").map((x, j) => <span key={j}>{x}</span>)}
            </motion.div>
          );
        })}
      </div>
      <Verdict
        ok={!leaked}
        delay={t + rows.length * 0.18 + 0.2}
        text={leaked ? "Other partners' orders leaked — SQL injection" : I(e, "param") && I(e, "injected") ? "Parameters: the payload is just text → no match" : "Only your own data"}
      />
    </div>
  );
}

function PortalNotesScene({ e }: { e: WebEv }) {
  const ran = !!I(e, "ran");
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-56 overflow-hidden rounded-lg border bg-background text-[10px] shadow-sm">
          <div className="flex items-center gap-1 border-b bg-muted/60 px-1.5 py-0.5 font-mono">
            <Globe className="h-3 w-3" /> portal.shop.example/notes
          </div>
          <div className="p-1.5">
            <div className="text-[9px] text-muted-foreground">Note from Ahmad (partner)</div>
            {ran ? (
              <motion.div initial={{ backgroundColor: "rgba(239,68,68,0)" }} animate={{ backgroundColor: "rgba(239,68,68,0.3)" }} transition={{ delay: 0.5 }} className="rounded px-1 font-semibold text-red-600">
                Meeting moved to Sunday ⚙ &lt;script&gt; runs…
              </motion.div>
            ) : (
              <div className="break-all font-mono text-emerald-700 dark:text-emerald-400">Meeting moved to Sunday &lt;script&gt;location=…&lt;/script&gt;</div>
            )}
          </div>
        </motion.div>
        {ran && (
          <>
            <Flow delay={0.9} color="bg-red-500" label="redirect" />
            <Box icon={<Skull className="h-3.5 w-3.5" />} title="partner-login.example" tone="bad" delay={1.2} from="right">
              fake login: “enter your password”
            </Box>
          </>
        )}
      </Row>
      <Verdict
        ok={!ran}
        delay={1.4}
        text={ran ? (I(e, "httpOnly") ? "HttpOnly doesn't help: the script only redirects" : "Stored XSS used for phishing") : "Encoded: the script is shown as text"}
      />
    </div>
  );
}

function PortalEmailScene({ e }: { e: WebEv }) {
  const changed = I(e, "result") === "changed";
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<Gift className="h-3.5 w-3.5" />} title="“Partner survey” email" tone="bad">hidden form</Box>
        <Flow delay={0.2} color="bg-red-500" label="POST /payout" />
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }} className="rounded-md border bg-background px-2 py-1 font-mono text-[10px] leading-relaxed">
          <div>account=KW99 EVIL…</div>
          <div className="rounded bg-amber-500/30 px-0.5">Cookie: session ✓ (added by the browser)</div>
          {I(e, "token") && <div className="text-red-600">csrf_token: missing ✗</div>}
        </motion.div>
        <Flow delay={0.9} color={changed ? "bg-red-500" : "bg-muted"} />
        <Box icon={<Landmark className="h-3.5 w-3.5" />} title="Partner Portal" tone={changed ? "bad" : "ok"} delay={1.2} from="right">
          {changed ? "payout account changed" : "403 · token missing"}
        </Box>
      </Row>
      <Verdict ok={!changed} delay={1.5} text={changed ? "CSRF: the portal trusted the cookie alone" : "No secret token → forged request rejected"} />
    </div>
  );
}

function PortalInvoiceScene({ e }: { e: WebEv }) {
  const open = !!I(e, "open");
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<User className="h-3.5 w-3.5" />} title="Not logged in" tone="plain">private window</Box>
        <Flow delay={0.2} color={open ? "bg-red-500" : "bg-muted"} label="GET INV-2041.pdf" />
        <Box icon={open ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} title="partner-invoices" tone={open ? "bad" : "ok"} delay={0.4} from="right">
          {open ? "public — 200 OK" : "private — 403"}
        </Box>
      </Row>
      {open && (
        <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }} className={`mt-2 flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] ${tones.bad}`}>
          <Download className="h-3 w-3" /> INV-2041.pdf · INV-2042.pdf · INV-2043.pdf …
        </motion.div>
      )}
      <Verdict ok={!open} delay={1.1} text={open ? "Cloud storage misconfiguration: invoices are public" : "Private storage: the link alone is useless"} />
    </div>
  );
}

function PortalRetestScene({ e }: { e: WebEv }) {
  const passed = L(I(e, "passed"));
  const names: Record<string, string> = { lookup: "SQL injection · order lookup", notes: "Stored XSS · shared notes", email: "CSRF · payout account", invoice: "Public storage · invoices" };
  return (
    <div className="flex w-full max-w-md flex-col items-center">
      <div className="w-full space-y-1">
        {Object.keys(names).map((k, i) => {
          const ok = passed.includes(k);
          return (
            <motion.div key={k} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.3 }} className={`flex items-center justify-between rounded-md border px-2 py-1 text-xs ${ok ? tones.ok : tones.bad}`}>
              <span>{names[k]}</span>
              <span className="font-bold">{ok ? "attack fails ✓" : "STILL WORKS ✗"}</span>
            </motion.div>
          );
        })}
      </div>
      <Verdict ok={e.ok} delay={1.4} text={e.ok ? "All four reports fixed and verified" : "Not done yet — check the red ones"} />
    </div>
  );
}

/* ================= dispatcher ================= */

export function webScene(ev: LabEvent): React.ReactNode | null {
  if (ev.type !== "web") return null;
  const e = ev;
  if (e.kind.endsWith("-set")) return <ToggleScene e={e} />;
  switch (e.kind) {
    case "bof": return <BofScene e={e} />;
    case "race":
    case "toctou": return <TimelineScene e={e} />;
    case "inject": return <InjectScene e={e} />;
    case "update": return <UpdateScene e={e} />;
    case "sqli-login": return <SqliLoginScene e={e} />;
    case "sqli-search": return <SqliSearchScene e={e} />;
    case "xss-post": return <XssPostScene e={e} />;
    case "xss-view":
    case "xss-link": return <XssRunScene e={e} />;
    case "csrf-transfer":
    case "csrf-prize": return <CsrfScene e={e} />;
    case "csrf-auth": return <CsrfAuthScene e={e} />;
    case "cloud-browse": return <CloudBrowseScene e={e} />;
    case "casb-upload": return <CasbScene e={e} />;
    case "sbom-generate":
    case "sbom-scan": return <SbomScene e={e} />;
    case "sbom-update": return <SbomUpdateScene />;
    case "scan-run": return <ScanRunScene e={e} />;
    case "scan-logs":
    case "scan-fp":
    case "scan-fix": return <ScanFindingScene e={e} />;
    case "scan-rescan": return <ScanRescanScene e={e} />;
    case "portal-lookup": return <PortalLookupScene e={e} />;
    case "portal-notes": return <PortalNotesScene e={e} />;
    case "portal-email": return <PortalEmailScene e={e} />;
    case "portal-invoice": return <PortalInvoiceScene e={e} />;
    case "portal-retest": return <PortalRetestScene e={e} />;
    default: return null;
  }
}
