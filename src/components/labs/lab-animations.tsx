"use client";

/* =========================================================
 * Animated scenes for the Crypto Workshop.
 * Every terminal command replays a short animation that shows
 * what the command actually did (encrypt, hash, sign, crack…).
 * ========================================================= */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bug,
  Building2,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Info,
  KeyRound,
  Laptop,
  Lock,
  LockOpen,
  Mail,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stamp,
  Terminal,
  TriangleAlert,
  XCircle,
  Zap,
} from "lucide-react";
import type { LabEvent, ShellEnv } from "@/lib/labs/types";
import type { LabCert } from "@/lib/labs/shell";
import { b64ToBytes, fromUtf8, isText, pemBody } from "@/lib/labs/crypto";

type Ev<T extends LabEvent["type"]> = Extract<LabEvent, { type: T }>;

const ANIMATED: LabEvent["type"][] = [
  "enc", "rand", "genpkey", "pubout", "pkeyutl", "hash", "sign", "verify",
  "csr", "csr-view", "x509", "grep", "john", "strings", "cat",
];

/* ---------------- primitives ---------------- */

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789+/=";
const rnd = (n: number) => Array.from({ length: n }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
const short = (s: string, n = 42) => (s.length > n ? s.slice(0, n) + "…" : s);

/** Text that scrambles and then settles into its final value. */
export function Scramble({ text, delay = 0, duration = 900, className = "" }: { text: string; delay?: number; duration?: number; className?: string }) {
  const [shown, setShown] = useState(() => rnd(text.length));
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / duration));
      const n = Math.floor(p * text.length);
      setShown(text.slice(0, n) + rnd(text.length - n).replace(/./g, (c, i) => (text[n + i] === " " ? " " : c)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, delay, duration]);
  return <span className={`font-mono ${className}`}>{shown}</span>;
}

export const tones = {
  plain: "border-border bg-background",
  key: "border-amber-500/60 bg-amber-500/10",
  pub: "border-sky-500/60 bg-sky-500/10",
  ok: "border-emerald-500/60 bg-emerald-500/10",
  bad: "border-red-500/60 bg-red-500/10",
  dark: "border-slate-600 bg-slate-900 text-slate-100",
};

export function Box({
  icon,
  title,
  children,
  tone = "plain",
  delay = 0,
  from = "left",
  className = "",
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  children?: React.ReactNode;
  tone?: keyof typeof tones;
  delay?: number;
  from?: "left" | "right" | "top" | "pop";
  className?: string;
}) {
  const initial =
    from === "pop" ? { opacity: 0, scale: 0.6 } : { opacity: 0, x: from === "left" ? -24 : from === "right" ? 24 : 0, y: from === "top" ? -24 : 0 };
  return (
    <motion.div
      initial={initial}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      transition={{ delay, type: "spring", stiffness: 260, damping: 22 }}
      className={`flex min-w-0 flex-col items-center gap-1 rounded-lg border px-3 py-2 text-center text-xs shadow-sm ${tones[tone]} ${className}`}
    >
      <div className="flex items-center gap-1.5 font-semibold">
        {icon}
        <span className="truncate">{title}</span>
      </div>
      {children ? <div className="max-w-full break-all text-[11px] leading-snug">{children}</div> : null}
    </motion.div>
  );
}

/** Arrow with a packet travelling along it. */
export function Flow({ delay = 0, label, color = "bg-primary" }: { delay?: number; label?: string; color?: string }) {
  return (
    <div className="relative mx-1 flex w-14 shrink-0 flex-col items-center sm:w-20">
      {label ? <span className="mb-1 text-[10px] text-muted-foreground">{label}</span> : null}
      <div className="relative h-0.5 w-full bg-muted-foreground/30">
        <motion.span
          className={`absolute -top-1 h-2.5 w-2.5 rounded-full ${color}`}
          initial={{ left: "0%", opacity: 0 }}
          animate={{ left: "100%", opacity: [0, 1, 1, 0] }}
          transition={{ delay, duration: 0.7, ease: "easeInOut" }}
        />
      </div>
      <ArrowRight className="-mt-2 ml-auto h-3.5 w-3.5 text-muted-foreground" />
    </div>
  );
}

export const Row = ({ children }: { children: React.ReactNode }) => (
  <div className="flex w-full items-center justify-center">{children}</div>
);

/**
 * What a verdict means — each kind has its own colour and icon, so students
 * don't read every message as just "right" or "wrong".
 */
export type VerdictKind = "ok" | "fail" | "malware" | "breach" | "outage" | "detect" | "defend" | "warn" | "info";

const VERDICT_STYLE: Record<VerdictKind, { cls: string; Icon: React.ComponentType<{ className?: string }>; shake: boolean }> = {
  ok: { cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400", Icon: CheckCircle2, shake: false },
  fail: { cls: "bg-red-500/15 text-red-600 dark:text-red-400", Icon: XCircle, shake: true },
  malware: { cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300", Icon: Bug, shake: true },
  breach: { cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300", Icon: LockOpen, shake: true },
  outage: { cls: "bg-orange-500/15 text-orange-700 dark:text-orange-300", Icon: Zap, shake: true },
  detect: { cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300", Icon: Search, shake: false },
  defend: { cls: "bg-teal-500/15 text-teal-700 dark:text-teal-300", Icon: ShieldCheck, shake: false },
  warn: { cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400", Icon: TriangleAlert, shake: false },
  info: { cls: "bg-slate-500/15 text-slate-700 dark:text-slate-300", Icon: Info, shake: false },
};

export function Verdict({ ok, text, delay = 0, kind }: { ok: boolean; text: React.ReactNode; delay?: number; kind?: VerdictKind }) {
  const k: VerdictKind = kind ?? (ok ? "ok" : "fail");
  const { cls, Icon, shake } = VERDICT_STYLE[k];
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.5 }}
      animate={shake ? { opacity: 1, scale: 1, x: [0, -10, 10, -6, 6, 0] } : { opacity: 1, scale: [0.5, 1.15, 1] }}
      transition={{ delay, duration: 0.5 }}
      className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${cls}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {text}
    </motion.div>
  );
}

export const Caption = ({ children, delay = 0.9 }: { children: React.ReactNode; delay?: number }) => (
  <motion.p
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className="mt-3 text-center text-xs text-muted-foreground"
  >
    {children}
  </motion.p>
);

/** Key that slides into a padlock, which then opens or refuses. */
function LockAnim({ open, fail, keyLabel, delay = 0.3 }: { open: boolean; fail?: boolean; keyLabel: string; delay?: number }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-12 w-24 items-center justify-center">
        <motion.div
          className="absolute left-0 flex items-center"
          initial={{ x: -10, opacity: 0 }}
          animate={fail ? { x: [-10, 26, 6], opacity: 1 } : { x: [-10, 30], opacity: [0, 1, 1, 0.9] }}
          transition={{ delay, duration: 0.7 }}
        >
          <KeyRound className={`h-6 w-6 ${fail ? "text-red-500" : "text-amber-500"}`} />
        </motion.div>
        <motion.div
          className="absolute right-1"
          animate={fail ? { x: [0, -4, 4, -3, 3, 0] } : {}}
          transition={{ delay: delay + 0.6, duration: 0.4 }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={open ? "o" : "c"}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: delay + 0.6 }}
            >
              {open ? (
                <LockOpen className="h-9 w-9 text-emerald-600" />
              ) : (
                <Lock className={`h-9 w-9 ${fail ? "text-red-500" : "text-slate-500"}`} />
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
      <span className="font-mono text-[10px] text-muted-foreground">{keyLabel}</span>
    </div>
  );
}

/* ---------------- scenes ---------------- */

function EncScene({ e }: { e: Ev<"enc"> }) {
  const cipher = useMemo(() => "U2FsdGVkX1" + rnd(30), []);
  if (!e.decrypt) {
    return (
      <div className="w-full">
        <Row>
          <Box icon={<FileText className="h-3.5 w-3.5" />} title="Plaintext">{short(e.plaintext ?? "", 34)}</Box>
          <Flow delay={0.25} label="encrypt" />
          <Box icon={<Lock className="h-3.5 w-3.5" />} title="AES-256" tone="key" delay={0.35} from="top">
            🔑 {short(e.pass, 16)}
          </Box>
          <Flow delay={0.75} color="bg-amber-500" />
          <Box icon={<Lock className="h-3.5 w-3.5" />} title="Ciphertext" tone="dark" delay={0.9} from="right">
            <Scramble text={cipher} delay={900} />
          </Box>
        </Row>
        <Caption delay={1.6}>Same text + same key → unreadable ciphertext. Only that key can reverse it.</Caption>
      </div>
    );
  }
  return (
    <div className="w-full">
      <Row>
        <Box icon={<Lock className="h-3.5 w-3.5" />} title="Ciphertext" tone="dark">{cipher.slice(0, 18)}…</Box>
        <Flow delay={0.25} label="decrypt" />
        <LockAnim open={e.ok} fail={!e.ok} keyLabel={`key: ${short(e.pass, 14)}`} />
        <Flow delay={1} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        {e.ok ? (
          <Box icon={<FileText className="h-3.5 w-3.5" />} title="Plaintext" tone="ok" delay={1.1} from="right">
            <Scramble text={short(e.plaintext ?? "", 34)} delay={1100} />
          </Box>
        ) : (
          <Box icon={<XCircle className="h-3.5 w-3.5" />} title="bad decrypt" tone="bad" delay={1.1} from="pop">
            wrong key
          </Box>
        )}
      </Row>
      <Caption delay={1.6}>{e.ok ? "Symmetric: the SAME key unlocks it." : "Wrong key → the lock refuses. Ciphertext stays secret."}</Caption>
    </div>
  );
}

function RandScene({ e, all }: { e: Ev<"rand">; all: LabEvent[] }) {
  const bits = e.bytes * 8;
  const seen = new Set(all.filter((x): x is Ev<"rand"> => x.type === "rand").map((x) => x.bytes));
  const space: Record<number, string> = { 16: "2¹²⁸ ≈ 3.4 × 10³⁸", 32: "2²⁵⁶ ≈ 1.2 × 10⁷⁷", 8: "2⁶⁴ ≈ 1.8 × 10¹⁹" };
  const pattern = useMemo(() => Array.from({ length: bits }, () => Math.random() > 0.5), [bits]);
  return (
    <div className="w-full max-w-lg">
      <div className="mb-2 text-center text-xs font-semibold">{bits}-bit key</div>
      <div className="mx-auto grid w-fit gap-[3px]" style={{ gridTemplateColumns: `repeat(32, minmax(0, 1fr))` }}>
        {pattern.map((on, i) => (
          <motion.span
            key={i}
            className={`h-2.5 w-2.5 rounded-[2px] ${on ? "bg-amber-500" : "bg-muted-foreground/25"}`}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * (0.8 / bits) }}
          />
        ))}
      </div>
      <Caption delay={1}>
        Possible keys: <b>{space[e.bytes] ?? `2^${bits}`}</b>
        {seen.has(16) && seen.has(32) ? " — doubling the length squares the number of keys." : " — every extra bit doubles it."}
      </Caption>
    </div>
  );
}

function KeyScene({ e }: { e: Ev<"genpkey"> | Ev<"pubout"> }) {
  if (e.type === "genpkey") {
    return (
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: [0, 1.2, 1], rotate: 0 }}
          transition={{ duration: 0.7 }}
          className="rounded-full border-2 border-amber-500 bg-amber-500/10 p-4"
        >
          <KeyRound className="h-10 w-10 text-amber-500" />
        </motion.div>
        <Box title={`PRIVATE KEY · ${e.out ?? "stdout"}`} tone="key" delay={0.6} from="pop" className="mt-3">
          🔒 keep it secret — never share
        </Box>
      </div>
    );
  }
  return (
    <div className="w-full">
      <Row>
        <Box icon={<KeyRound className="h-3.5 w-3.5 text-amber-500" />} title="Private key" tone="key">{e.keyFile} · stays with you</Box>
        <Flow delay={0.3} label="-pubout" color="bg-sky-500" />
        <motion.div initial={{ x: -60, opacity: 0, scale: 0.6 }} animate={{ x: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.6, type: "spring" }}>
          <Box icon={<KeyRound className="h-3.5 w-3.5 text-sky-500" />} title="Public key" tone="pub">{e.out ?? "stdout"} · share it ✓</Box>
        </motion.div>
      </Row>
      <Caption>The public key is calculated from the private key — but the private key can&apos;t be calculated back.</Caption>
    </div>
  );
}

function PkeyScene({ e }: { e: Ev<"pkeyutl"> }) {
  const owner = e.keyFile.split("/").pop()!.replace(/\.(pub|key|pem)$/, "");
  if (!e.decrypt && e.tooLarge) {
    // a big file does not fit into RSA → why hybrid encryption exists
    const size = e.size ?? 0;
    return (
      <div className="flex w-full flex-col items-center">
        <Row>
          <Box icon={<Mail className="h-3.5 w-3.5" />} title={e.inFile ?? "file"}>{size.toLocaleString()} bytes</Box>
          <Flow delay={0.2} label="RSA encrypt" color="bg-red-500" />
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, x: [0, -8, 8, -5, 5, 0] }}
            transition={{ delay: 0.6, duration: 0.6 }}
            className="flex flex-col items-center"
          >
            <Lock className="h-9 w-9 text-red-500" />
            <span className="font-mono text-[10px] text-muted-foreground">{e.keyFile}</span>
          </motion.div>
        </Row>
        <div className="mt-3 w-full max-w-sm">
          <div className="mb-0.5 flex justify-between text-[10px] text-muted-foreground">
            <span>RSA-2048 limit: 190 bytes</span>
            <span>your file: {size.toLocaleString()} bytes</span>
          </div>
          <div className="relative h-3 rounded bg-muted">
            <motion.div className="absolute inset-y-0 left-0 rounded bg-red-500/70" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ delay: 0.3, duration: 0.8 }} />
            <div className="absolute inset-y-0 left-0 rounded bg-emerald-500" style={{ width: `${Math.max(2, Math.min(100, (190 / Math.max(size, 1)) * 100))}%` }} />
          </div>
        </div>
        <Caption delay={1.1}>Asymmetric encryption only fits small data. Encrypt the FILE with a fast symmetric key, then lock that small key with RSA.</Caption>
      </div>
    );
  }
  if (!e.decrypt) {
    return (
      <div className="w-full">
        <Row>
          <Box icon={<Mail className="h-3.5 w-3.5" />} title="Message">{short(e.plaintext ?? "", 28)}</Box>
          <Flow delay={0.2} label="encrypt" color="bg-sky-500" />
          <div className="flex flex-col items-center">
            <motion.div initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }}>
              <KeyRound className="h-5 w-5 text-sky-500" />
            </motion.div>
            <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ delay: 0.8 }}>
              <Lock className="h-9 w-9 text-slate-500" />
            </motion.div>
            <span className="font-mono text-[10px] text-muted-foreground">{e.keyFile}</span>
          </div>
          <Flow delay={1} />
          <Box icon={<Lock className="h-3.5 w-3.5" />} title={e.outFile ?? "ciphertext"} tone="dark" delay={1.2} from="right">
            <Scramble text={rnd(18)} delay={1200} />
          </Box>
        </Row>
        <Caption delay={1.5}>Locked with {owner}&apos;s PUBLIC key → only {owner}&apos;s PRIVATE key can open it.</Caption>
      </div>
    );
  }
  return (
    <div className="w-full">
      <Row>
        <Box icon={<Lock className="h-3.5 w-3.5" />} title={e.inFile ?? "ciphertext"} tone="dark">locked</Box>
        <Flow delay={0.2} label="decrypt" />
        <LockAnim open={e.ok} fail={!e.ok} keyLabel={`${e.keyFile} (${e.publicKey ? "public" : "private"})`} />
        <Flow delay={1} color={e.ok ? "bg-emerald-500" : "bg-red-500"} />
        {e.ok ? (
          <Box icon={<Mail className="h-3.5 w-3.5" />} title="Message" tone="ok" delay={1.1} from="right">
            <Scramble text={short(e.plaintext ?? "", 28)} delay={1100} />
          </Box>
        ) : (
          <Box icon={<XCircle className="h-3.5 w-3.5" />} title="Refused" tone="bad" delay={1.1} from="pop">
            {e.publicKey ? "a public key can't decrypt" : "wrong private key"}
          </Box>
        )}
      </Row>
      <Caption delay={1.6}>{e.ok ? "The matching PRIVATE key opens it." : "Only the matching PRIVATE key can decrypt."}</Caption>
    </div>
  );
}

function HashScene({ batch, all, env }: { batch: Ev<"hash">[]; all: LabEvent[]; env?: ShellEnv }) {
  const official = env?.meta.official;
  if (batch.length > 1 || (official && batch[0]?.file?.includes("download"))) {
    return (
      <div className="w-full max-w-xl space-y-1.5">
        {official && (
          <Box title="Official hash" tone="pub" from="top">
            <span className="font-mono">{official.slice(0, 32)}…</span>
          </Box>
        )}
        {batch.map((h, i) => {
          const match = official ? h.output === official : undefined;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.35 }}
              className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-xs ${
                match === undefined ? "" : match ? tones.ok : tones.bad
              }`}
            >
              <span className="shrink-0 font-semibold">{h.file ?? "stdin"}</span>
              <Scramble text={h.output.slice(0, 32) + "…"} delay={300 + i * 350} className="truncate text-[11px]" />
              {match !== undefined && (match ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="h-4 w-4 shrink-0 text-red-500" />)}
            </motion.div>
          );
        })}
        {official && <Caption delay={1.2}>Same hash as the official one = the file is genuine.</Caption>}
      </div>
    );
  }

  const h = batch[0];
  const texts = all.filter((x): x is Ev<"hash"> => x.type === "hash" && !x.file && x.alg === h.alg);
  const prev = !h.file && texts.length > 1 ? texts[texts.length - 2] : null;
  const diffCount = prev ? h.output.split("").filter((c, i) => prev.output[i] !== c).length : 0;
  return (
    <div className="w-full">
      <Row>
        <Box icon={<FileText className="h-3.5 w-3.5" />} title={h.file ?? "Input"}>
          {h.file ? `${h.input.length.toLocaleString()} characters` : `"${short(h.input, 24)}"`}
        </Box>
        <Flow delay={0.2} />
        <motion.div
          initial={{ rotate: 0 }}
          animate={{ rotate: 360 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary/50 bg-primary/10 text-[10px] font-bold"
        >
          {h.alg.toUpperCase()}
        </motion.div>
        <Flow delay={0.9} />
        <Box title={`${h.output.length * 4}-bit hash`} tone="dark" delay={1} from="right" className="max-w-[45%]">
          <Scramble text={h.output} delay={1000} duration={700} className="text-[10px]" />
        </Box>
      </Row>
      <Caption delay={1.8}>
        {prev && prev.input !== h.input
          ? `"${short(prev.input, 10)}" → "${short(h.input, 10)}": ${diffCount} of ${h.output.length} hash characters changed (avalanche).`
          : h.file
          ? `Any size in → always ${h.output.length} hex characters out.`
          : "Same input will always give this exact hash."}
      </Caption>
    </div>
  );
}

function SignScene({ e }: { e: Ev<"sign"> | Ev<"verify"> }) {
  if (e.type === "sign") {
    return (
      <div className="w-full">
        <Row>
          <Box icon={<FileText className="h-3.5 w-3.5" />} title={e.file}>document</Box>
          <Flow delay={0.2} label="SHA-256" />
          <Box title="Hash" tone="dark" delay={0.4}>
            <Scramble text={rnd(16)} delay={400} />
          </Box>
          <Flow delay={0.8} label="private key" color="bg-amber-500" />
          <div className="relative">
            <Box icon={<FileText className="h-3.5 w-3.5" />} title={e.out ?? "signature"} delay={1} from="right">signed</Box>
            <motion.div
              initial={{ y: -40, opacity: 0, rotate: -20 }}
              animate={{ y: 0, opacity: 1, rotate: -12 }}
              transition={{ delay: 1.3, type: "spring", stiffness: 300 }}
              className="absolute -right-3 -top-3 rounded border-2 border-red-500 bg-background px-1 text-[10px] font-black text-red-500"
            >
              <Stamp className="mr-0.5 inline h-3 w-3" />SIGNED
            </motion.div>
          </div>
        </Row>
        <Caption delay={1.7}>Signed with {e.keyFile} (PRIVATE) — only its owner could have made this.</Caption>
      </div>
    );
  }
  return (
    <div className="flex w-full flex-col items-center">
      <Row>
        <Box icon={<FileText className="h-3.5 w-3.5" />} title={e.file}>+ {e.sigFile}</Box>
        <Flow delay={0.2} label="public key" color="bg-sky-500" />
        <motion.div
          initial={{ x: -10 }}
          animate={{ x: [-10, 10, -10, 0] }}
          transition={{ delay: 0.4, duration: 1 }}
          className="flex flex-col items-center"
        >
          <Search className="h-9 w-9 text-sky-500" />
          <span className="font-mono text-[10px] text-muted-foreground">{e.keyFile}</span>
        </motion.div>
      </Row>
      <Verdict ok={e.ok} delay={1.3} text={e.ok ? "Verified OK" : "Verification failure"} />
      <Caption delay={1.6}>
        {e.ok ? "Unchanged AND signed by this key's owner." : "The file was changed OR someone else signed it."}
      </Caption>
    </div>
  );
}

function CsrScene({ e }: { e: Ev<"csr"> | Ev<"csr-view"> }) {
  if (e.type === "csr-view") {
    return (
      <div className="flex flex-col items-center">
        <Box icon={<FileText className="h-3.5 w-3.5" />} title={e.file} from="pop">{e.subject}</Box>
        <div className="mt-2 flex gap-2">
          <Box icon={<KeyRound className="h-3.5 w-3.5 text-sky-500" />} title="Public key" tone="ok" delay={0.4}>inside ✓</Box>
          <Box icon={<KeyRound className="h-3.5 w-3.5 text-amber-500" />} title="Private key" tone="bad" delay={0.7}>NOT inside ✗</Box>
        </div>
        <Caption>A CSR is safe to send: it only carries your public key and name.</Caption>
      </div>
    );
  }
  return (
    <div className="w-full">
      <div className="flex w-full items-center justify-between gap-2">
        <Box icon={<Laptop className="h-3.5 w-3.5" />} title="Your computer" className="w-32">
          <div className="flex items-center justify-center gap-1 text-amber-600">
            <KeyRound className="h-3.5 w-3.5" /> {e.keyFile} stays
          </div>
        </Box>
        <div className="relative h-10 flex-1">
          <div className="absolute top-1/2 h-0.5 w-full bg-muted-foreground/30" />
          <motion.div
            className="absolute top-0 flex items-center gap-1 rounded-md border border-sky-500/60 bg-sky-500/10 px-2 py-1 text-[10px] font-semibold"
            initial={{ left: "0%", opacity: 0 }}
            animate={{ left: "60%", opacity: [0, 1, 1] }}
            transition={{ delay: 0.3, duration: 1.2, ease: "easeInOut" }}
          >
            <Mail className="h-3 w-3" /> CSR · {short(e.subject, 26)} · public key
          </motion.div>
        </div>
        <Box icon={<Building2 className="h-3.5 w-3.5" />} title="Certificate Authority" tone="pub" from="right" className="w-32">
          checks & signs
        </Box>
      </div>
      <Caption delay={1.5}>Only the public key and the name travel to the CA. The private key never leaves.</Caption>
    </div>
  );
}

function hostMatches(san: string[], host: string) {
  return san.some((s) =>
    s.startsWith("*.") ? host.endsWith(s.slice(1)) && host.split(".").length === s.split(".").length : s === host
  );
}

function CertScene({ e, env }: { e: Ev<"x509">; env?: ShellEnv }) {
  let cert: LabCert | null = null;
  try {
    if (env?.files[e.file]) cert = JSON.parse(fromUtf8(b64ToBytes(pemBody(fromUtf8(env.files[e.file])))));
  } catch {
    cert = null;
  }
  if (!cert) return <Idle text="Inspect a certificate with openssl x509" />;
  const site = env?.meta[`site:${e.file}`] ?? "";
  const checks = [
    { label: "Trusted root CA", ok: !!cert.chain[0]?.trusted && !cert.selfSigned },
    { label: "Not self-signed", ok: !cert.selfSigned },
    { label: `SAN covers ${site}`, ok: hostMatches(cert.san, site) },
  ];
  const ok = checks.every((c) => c.ok);
  return (
    <div className="grid w-full max-w-2xl grid-cols-2 items-center gap-4">
      <div className="space-y-1">
        {cert.chain.map((n, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.4 }}
            style={{ marginLeft: i * 14 }}
            className={`rounded-md border px-2 py-1 text-[11px] ${
              i === 0 ? (n.trusted ? tones.ok : tones.bad) : tones.plain
            }`}
          >
            {i === 0 ? (n.trusted ? "🛡 " : "⚠ ") : "└ "}
            {n.name}
          </motion.div>
        ))}
      </div>
      <div>
        {checks.map((c, i) => (
          <motion.div
            key={c.label}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 + i * 0.35 }}
            className="flex items-center gap-1.5 text-xs"
          >
            {c.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-red-500" />}
            {c.label}
          </motion.div>
        ))}
        <Verdict ok={ok} delay={1.8} text={ok ? "Browser trusts it 🔒" : "Browser warns ⚠"} />
      </div>
    </div>
  );
}

function GrepScene({ e }: { e: Ev<"grep"> }) {
  const revoked = e.file === "revoked.crl";
  const vault = e.file === "token_vault.txt";
  return (
    <div className="flex w-full max-w-xl flex-col items-center">
      <div className="mb-2 flex items-center gap-1.5 text-xs">
        <Search className="h-4 w-4" /> searching <span className="font-mono">{e.file ?? "output"}</span> for{" "}
        <span className="rounded bg-amber-500/25 px-1 font-mono">{e.pattern}</span>
      </div>
      {e.found ? (
        e.lines.slice(0, 3).map((l, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, backgroundColor: "rgba(245,158,11,0)" }}
            animate={{ opacity: 1, backgroundColor: ["rgba(245,158,11,0)", "rgba(245,158,11,0.35)", "rgba(245,158,11,0.12)"] }}
            transition={{ delay: 0.3 + i * 0.2, duration: 1 }}
            className="w-full truncate rounded px-2 py-0.5 font-mono text-[11px]"
          >
            {l}
          </motion.div>
        ))
      ) : (
        <Verdict ok={false} text="no match" delay={0.3} />
      )}
      {e.found && revoked && <Verdict ok={false} delay={1} text="REVOKED — do not trust this certificate" />}
      {e.found && vault && <Caption>token → real card number. Only the secure vault knows the mapping.</Caption>}
    </div>
  );
}

function JohnScene({ e, all, env }: { e: Ev<"john">; all: LabEvent[]; env?: ShellEnv }) {
  const words = useMemo(
    () => (env?.files["words.txt"] ? fromUtf8(env.files["words.txt"]).split("\n").filter(Boolean) : ["password", "123456"]),
    [env]
  );
  const [i, setI] = useState(0);
  const [spinning, setSpinning] = useState(true);
  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), 60);
    const stop = setTimeout(() => {
      setSpinning(false);
      clearInterval(t);
    }, 1200);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, []);
  const runs = all.filter((x): x is Ev<"john"> => x.type === "john");
  const rate = (r: Ev<"john">) => r.guesses / Math.max(r.ms / 1000, 0.000001);
  const best = new Map<string, number>();
  runs.forEach((r) => best.set(r.format, Math.max(best.get(r.format) ?? 0, rate(r))));
  const maxLog = Math.max(...[...best.values()].map((v) => Math.log10(v + 1)), 1);

  return (
    <div className="grid w-full max-w-2xl grid-cols-2 gap-4">
      <div className="flex flex-col items-center">
        <div className="mb-1 text-[11px] text-muted-foreground">trying words…</div>
        <div className="flex h-9 w-40 items-center justify-center overflow-hidden rounded-md border bg-slate-900 font-mono text-sm text-amber-300">
          {spinning ? words[i % words.length] : "done"}
        </div>
        <div className="mt-2 w-full space-y-1">
          {[...best.entries()].map(([f, v]) => (
            <div key={f} className="flex items-center gap-1.5 text-[10px]">
              <span className="w-20 shrink-0 font-mono">{f === "raw-md5" ? "MD5" : f === "pbkdf2-hmac-sha256" ? "PBKDF2" : f}</span>
              <div className="h-2 flex-1 rounded bg-muted">
                <motion.div
                  className={`h-2 rounded ${f === "raw-md5" ? "bg-red-500" : "bg-emerald-500"}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(4, (Math.log10(v + 1) / maxLog) * 100)}%` }}
                  transition={{ delay: 1.2, duration: 0.6 }}
                />
              </div>
              <span className="w-16 shrink-0 text-right font-mono">{Math.round(v).toLocaleString()}/s</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 text-[11px] text-muted-foreground">
          cracked {e.cracked.length}/{e.total}
        </div>
        <div className="space-y-1">
          {e.cracked.map((c, k) => (
            <motion.div
              key={c.user + k}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1.2 + k * 0.15 }}
              className="flex justify-between rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px]"
            >
              <span>{c.user}</span>
              <span className="font-mono">{c.password}</span>
            </motion.div>
          ))}
          {e.cracked.length < e.total && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.4 + e.cracked.length * 0.15 }}
              className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px]"
            >
              🛡 {e.total - e.cracked.length} password(s) survived
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

function StringsScene({ e }: { e: Ev<"strings"> }) {
  const pixels = useMemo(() => Array.from({ length: 96 }, () => `hsl(${Math.floor(Math.random() * 360)} 55% 55%)`), []);
  return (
    <div className="grid w-full max-w-2xl grid-cols-[auto_1fr] items-center gap-4">
      <div className="flex flex-col items-center">
        <div className="grid grid-cols-12 gap-[2px] rounded border p-1">
          {pixels.map((c, i) => (
            <motion.span
              key={i}
              className="h-2.5 w-2.5"
              style={{ background: c }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.004 }}
            />
          ))}
        </div>
        <span className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
          <ImageIcon className="h-3 w-3" /> {e.file}
        </span>
      </div>
      <div className="space-y-1">
        {e.found.slice(0, 4).map((s, i) => {
          const secret = /secret/i.test(s);
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + i * 0.3 }}
              className={`truncate rounded px-2 py-0.5 font-mono text-[11px] ${secret ? "bg-amber-500/25 font-bold" : "bg-muted"}`}
            >
              {secret ? "🔎 " : ""}
              {s}
            </motion.div>
          );
        })}
        <Caption delay={1.5}>Readable text hidden among the image bytes = steganography.</Caption>
      </div>
    </div>
  );
}

function FileScene({ e, env }: { e: Ev<"cat">; env?: ShellEnv }) {
  const data = env?.files[e.file];
  if (!data) return <Idle text={`cat ${e.file}`} />;
  const text = isText(data) ? fromUtf8(data) : "";
  const cipher = text.startsWith("U2FsdGVkX1");
  const lines = text.split("\n").filter(Boolean).slice(0, 5);
  return (
    <div className="flex w-full flex-col items-center">
      <motion.div
        initial={{ y: 20, opacity: 0, rotate: -2 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        className={`w-full max-w-md rounded-md border p-2 shadow ${cipher ? tones.dark : "bg-background"}`}
      >
        <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold">
          {cipher ? <Lock className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />} {e.file}
          <span className="ml-auto rounded bg-muted px-1 text-[10px] font-normal text-muted-foreground">
            {cipher ? "ciphertext" : text ? "plaintext" : "binary"}
          </span>
        </div>
        {lines.map((l, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.1 }}
            className="truncate font-mono text-[11px]"
          >
            {cipher ? <Scramble text={short(l, 60)} delay={150 + i * 100} /> : short(l, 70)}
          </motion.div>
        ))}
      </motion.div>
      <Caption delay={0.6}>
        {cipher ? "Encrypted: unreadable without the key." : lines.some((l) => l.includes("****")) ? "Masked: part of each value is hidden." : "Readable data."}
      </Caption>
    </div>
  );
}

function NoticeScene({ text }: { text: string }) {
  const [title, ...rest] = text.split("\n");
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1, x: [0, -6, 6, -4, 4, 0] }}
      transition={{ duration: 0.5 }}
      className="max-w-md rounded-lg border-2 border-amber-500/60 bg-amber-500/10 px-4 py-3 text-center"
    >
      <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">⏸ {title}</div>
      {rest.map((l, i) => (
        <p key={i} className={`mt-1 text-xs ${i === 0 ? "font-medium" : "text-muted-foreground"}`}>
          {l}
        </p>
      ))}
    </motion.div>
  );
}

export function Idle({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center text-center text-muted-foreground">
      <motion.div animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
        <Terminal className="h-10 w-10" />
      </motion.div>
      <p className="mt-2 text-sm">{text}</p>
    </div>
  );
}

/* ---------------- stage ---------------- */

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Keeps every scene inside the live panel: measures the scene and scales it
 * DOWN (never up) until it fits both the panel's height and width.
 */
function FitToStage({ children }: { children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useIsoLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      const ow = o.clientWidth;
      const oh = o.clientHeight;
      const iw = Math.max(i.offsetWidth, i.scrollWidth);
      const ih = Math.max(i.offsetHeight, i.scrollHeight);
      if (!ow || !oh || !iw || !ih) return;
      const next = Math.min(1, ow / iw, oh / ih);
      setK((prev) => (Math.abs(prev - next) < 0.005 ? prev : next));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="flex h-full w-full items-center justify-center overflow-hidden">
      <div ref={inner} className="flex w-full shrink-0 flex-col items-center" style={{ transform: `scale(${k})`, transformOrigin: "center center" }}>
        {children}
      </div>
    </div>
  );
}

export function LabStage({
  all,
  batch,
  batchId,
  env,
  extraScene,
  notice,
  idleText = "Run the step's command — it will be animated here.",
}: {
  /** shown instead of an animation (e.g. "follow the steps in order") */
  notice?: string;
  idleText?: string;
  /** lab-specific scenes (e.g. the network map); return null to use the defaults */
  extraScene?: (e: LabEvent, all: LabEvent[]) => React.ReactNode | null;
  /** every event in this challenge so far */
  all: LabEvent[];
  /** events produced by the most recent command */
  batch: LabEvent[];
  /** changes on every command → replays the animation */
  batchId: number;
  env?: ShellEnv;
}) {
  const primary = [...batch].reverse().find((e) => ANIMATED.includes(e.type) || e.type === "net" || e.type === "soc" || e.type === "web" || e.type === "atk" || e.type === "gov");

  let scene: React.ReactNode = primary && extraScene ? extraScene(primary, all) : null;
  if (notice) {
    scene = <NoticeScene text={notice} />;
  } else if (scene) {
    /* lab-specific scene */
  } else if (!primary) scene = <Idle text={idleText} />;
  else if (primary.type === "enc") scene = <EncScene e={primary} />;
  else if (primary.type === "rand") scene = <RandScene e={primary} all={all} />;
  else if (primary.type === "genpkey" || primary.type === "pubout") scene = <KeyScene e={primary} />;
  else if (primary.type === "pkeyutl") scene = <PkeyScene e={primary} />;
  else if (primary.type === "hash")
    scene = <HashScene batch={batch.filter((x): x is Ev<"hash"> => x.type === "hash")} all={all} env={env} />;
  else if (primary.type === "sign" || primary.type === "verify") scene = <SignScene e={primary} />;
  else if (primary.type === "csr" || primary.type === "csr-view") scene = <CsrScene e={primary} />;
  else if (primary.type === "x509") scene = <CertScene e={primary} env={env} />;
  else if (primary.type === "grep") scene = <GrepScene e={primary} />;
  else if (primary.type === "john") scene = <JohnScene e={primary} all={all} env={env} />;
  else if (primary.type === "strings") scene = <StringsScene e={primary} />;
  else if (primary.type === "cat") scene = <FileScene e={primary} env={env} />;

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden p-4">
      <AnimatePresence mode="wait">
        <motion.div
          key={batchId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          className="flex h-full w-full items-center justify-center"
        >
          {/* the network map already fills the panel by itself */}
          {primary?.type === "net" && !notice ? scene : <FitToStage>{scene}</FitToStage>}
        </motion.div>
      </AnimatePresence>
      {primary && (
        <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
          {primary.type === "verify" ? (primary.ok ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />) : null}
          live
        </span>
      )}
    </div>
  );
}
