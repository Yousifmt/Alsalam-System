"use client";

/**
 * Live Arena — the pieces that differ per question kind
 * (choice · True/False · multi · order · slider · type, and the optional exhibit).
 *  Host:   KindBadge, Exhibit, HostAnswerArea (bottom), HostRevealCenter (middle, after the answer)
 *  Player: PlayerAnswer (the input), AnswerSummary (what I sent), RightAnswer (the answer as text)
 */

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Binary, Check, CircleDot, Columns2, Shapes, Keyboard, Link2, ListChecks, ListOrdered, Send, SlidersHorizontal, Terminal, TextCursorInput, Undo2, X } from "lucide-react";
import type { AnswerValue, LiveKind, LiveReveal, PublicQuestion } from "@/lib/live/types";
import { isTrueFalse, optStyle } from "@/components/live/arena-ui";

const KIND_UI: Record<LiveKind, { icon: typeof Check; label: string }> = {
  choice: { icon: CircleDot, label: "Pick one" },
  multi: { icon: ListChecks, label: "Select all that apply" },
  order: { icon: ListOrdered, label: "Put in order" },
  slider: { icon: SlidersHorizontal, label: "Guess the number" },
  type: { icon: Keyboard, label: "Type the answer" },
  match: { icon: Link2, label: "Match up" },
  sort: { icon: Columns2, label: "Sort it" },
  blank: { icon: TextCursorInput, label: "Fill the gap" },
  odd: { icon: Shapes, label: "Odd one out" },
};

/** colours that tie a term to the meaning it was linked to */
const PAIR = ["from-[#f7861e] to-amber-500", "from-sky-500 to-cyan-500", "from-emerald-500 to-teal-500", "from-violet-500 to-fuchsia-500"];

/** the question text; "___" becomes a gap (filled with the word once it is known) */
export function QuestionText({ text, fill }: { text: string; fill?: string | null }) {
  const parts = text.split("___");
  if (parts.length < 2) return <>{text}</>;
  return (
    <>
      {parts[0]}
      {fill ? (
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.3 }}
          className="mx-1 inline-block rounded-xl bg-emerald-500 px-3 text-white"
        >
          {fill}
        </motion.span>
      ) : (
        <span className="mx-1 inline-block w-28 translate-y-1 border-b-4 border-dashed border-[#f7861e] sm:w-36" />
      )}
      {parts.slice(1).join("___")}
    </>
  );
}

/** "x of y got it all right" ring (order / match / sort) */
function ExactRing({ reveal, label }: { reveal: LiveReveal; label: string }) {
  const pct = reveal.answered ? Math.round((reveal.correctCount / reveal.answered) * 100) : 0;
  const C = 2 * Math.PI * 42;
  return (
    <div className="flex items-center justify-center gap-6">
      <svg viewBox="0 0 100 100" className="h-32 w-32 -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
        <motion.circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="#34d399"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - pct / 100) }}
          transition={{ duration: 1.2, ease: "easeOut", delay: 0.2 }}
        />
      </svg>
      <div className="text-left">
        <p className="font-headline text-5xl font-black">
          {reveal.correctCount}
          <span className="text-2xl text-white/50"> / {reveal.answered}</span>
        </p>
        <p className="text-sm font-semibold uppercase tracking-wider text-white/60">{label}</p>
      </div>
    </div>
  );
}

const Pct = ({ v }: { v: number }) => <span className="rounded-full bg-black/25 px-2 py-0.5 text-xs font-black">{v}%</span>;

export function kindLabel(q: Pick<PublicQuestion, "kind" | "options" | "count">) {
  if (q.kind === "choice" && q.options && isTrueFalse(q.options)) return "True or false";
  if (q.kind === "multi" && q.count) return `Select ${q.count}`;
  return KIND_UI[q.kind].label;
}

export function KindBadge({ q, dark = false }: { q: Pick<PublicQuestion, "kind" | "options" | "count">; dark?: boolean }) {
  const tf = q.kind === "choice" && q.options && isTrueFalse(q.options);
  const Icon = tf ? Binary : KIND_UI[q.kind].icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${dark ? "bg-[#0d1338] text-white" : "bg-white/15 text-white"}`}>
      <Icon className="h-3.5 w-3.5" /> {kindLabel(q)}
    </span>
  );
}

/** a log line / alert shown with the question */
export function Exhibit({ text, size = "md" }: { text: string; size?: "sm" | "md" }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-400/30 bg-[#0a0f1f] text-left shadow-xl">
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-300/80">
        <Terminal className="h-3.5 w-3.5" /> Exhibit
        <span className="ml-auto flex gap-1">
          <span className="h-2 w-2 rounded-full bg-rose-400/70" />
          <span className="h-2 w-2 rounded-full bg-amber-400/70" />
          <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
        </span>
      </div>
      <pre className={`whitespace-pre-wrap break-all px-4 py-3 font-mono leading-relaxed text-emerald-200 ${size === "sm" ? "text-[12px]" : "text-sm sm:text-base"}`}>{text}</pre>
    </div>
  );
}

/** decimals of a slider step (0.1 → 1) */
const decimals = (step = 1) => (String(step).split(".")[1] ?? "").length;
/** a slider number as text, with the step's decimals */
export const fmtNum = (v: number, step = 1) => v.toFixed(decimals(step));

/* ================================================================== HOST */

/** answer tiles for choice / multi (multi: several right ones) */
function OptionTiles({ q, rev, correct }: { q: PublicQuestion; rev: boolean; correct: number[] }) {
  const opts = q.options ?? [];
  return (
    <div className={`grid gap-3 ${opts.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
      {opts.map((o, i) => {
        const st = optStyle(opts, i);
        const Icon = st.icon;
        const right = rev && correct.includes(i);
        return (
          <motion.div
            key={i}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: rev && !right ? 0.3 : 1, scale: right ? 1.02 : 1 }}
            transition={{ delay: rev ? 0 : i * 0.08, type: "spring", stiffness: 260, damping: 22 }}
            className={`relative flex min-h-[4.5rem] items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br px-5 py-4 shadow-lg ${st.grad} ${right ? "ring-4 ring-white" : ""}`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <Icon className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <span className="flex-1 text-lg font-bold leading-snug sm:text-xl">{o}</span>
            {q.kind === "multi" && !rev && <span className="h-6 w-6 shrink-0 rounded-md border-2 border-white/70" />}
            {right && (
              <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 400, damping: 12, delay: 0.2 }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-emerald-600">
                <Check className="h-6 w-6" strokeWidth={4} />
              </motion.span>
            )}
            {rev && !right && <X className="h-6 w-6 text-white/80" strokeWidth={3} />}
          </motion.div>
        );
      })}
    </div>
  );
}

/** the bottom of the host screen */
export function HostAnswerArea({ q, reveal }: { q: PublicQuestion; reveal: LiveReveal | null }) {
  const rev = !!reveal;
  if (q.kind === "choice" || q.kind === "multi" || q.kind === "blank" || q.kind === "odd") {
    const correct = q.kind === "multi" ? reveal?.correctSet ?? [] : reveal?.correct !== undefined ? [reveal.correct] : [];
    return <OptionTiles q={q} rev={rev} correct={correct} />;
  }

  if (q.kind === "match") {
    if (rev && reveal?.pairs) {
      return (
        <div className="grid gap-2">
          {reveal.pairs.map((p, i) => (
            <motion.div
              key={p.left}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.3, type: "spring", stiffness: 260, damping: 20 }}
              className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.4fr)] items-center gap-3"
            >
              <span className={`rounded-2xl bg-gradient-to-br px-4 py-3 text-lg font-black shadow-lg ${PAIR[i % 4]}`}>{p.left}</span>
              <Link2 className="h-6 w-6 text-white/70" />
              <span className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-lg font-bold text-[#0d1338] shadow-lg">
                {p.right}
                <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-black text-white">{p.pct}%</span>
              </span>
            </motion.div>
          ))}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
        <div className="space-y-2">
          {(q.left ?? []).map((t, i) => (
            <motion.div key={t} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.08 }} className={`rounded-2xl bg-gradient-to-br px-4 py-3 text-lg font-black shadow-lg ${PAIR[i % 4]}`}>
              {t}
            </motion.div>
          ))}
        </div>
        <div className="space-y-2">
          {(q.right ?? []).map((t, i) => (
            <motion.div key={t} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.08 }} className="rounded-2xl bg-white/10 px-4 py-3 text-lg font-bold ring-1 ring-white/20">
              {t}
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  if (q.kind === "sort") {
    const groups = q.groups ?? [];
    return (
      <div className="space-y-3">
        {!rev && (
          <div className="flex flex-wrap justify-center gap-2">
            {(q.items ?? []).map((t, i) => (
              <motion.span key={t} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.08 }} className="rounded-xl bg-white px-4 py-2 text-lg font-bold text-[#0d1338] shadow-lg">
                {t}
              </motion.span>
            ))}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          {groups.map((g, gi) => (
            <div key={g} className={`rounded-2xl p-3 ring-2 ${gi === 0 ? "bg-sky-500/15 ring-sky-400/50" : "bg-[#f7861e]/15 ring-[#f7861e]/50"}`}>
              <p className="mb-2 text-center text-sm font-black uppercase tracking-wider">{g}</p>
              <div className="flex min-h-[3rem] flex-wrap justify-center gap-2">
                {rev &&
                  (reveal?.sorted ?? [])
                    .filter((x) => x.group === gi)
                    .map((x, i) => (
                      <motion.span
                        key={x.text}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.25 + i * 0.2, type: "spring", stiffness: 320, damping: 16 }}
                        className={`flex items-center gap-2 rounded-xl px-3 py-2 text-base font-bold shadow ${gi === 0 ? "bg-sky-500" : "bg-[#f7861e]"}`}
                      >
                        {x.text} <Pct v={x.pct} />
                      </motion.span>
                    ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (q.kind === "order") {
    const items = rev && reveal?.correctOrder ? reveal.correctOrder : q.options ?? [];
    return (
      <div className={`grid gap-3 sm:grid-cols-2 ${items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        {items.map((o, i) => {
          const st = optStyle(["a", "b", "c", "d"], i % 4);
          return (
            <motion.div
              key={`${rev ? "r" : "q"}-${o}`}
              layout
              initial={{ y: rev ? -20 : 30, opacity: 0, rotate: rev ? -4 : 0 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ delay: rev ? 0.3 + i * 0.35 : i * 0.08, type: "spring", stiffness: 260, damping: 20 }}
              className={`flex min-h-[4.5rem] items-center gap-3 rounded-2xl bg-gradient-to-br px-4 py-3 shadow-lg ${rev ? st.grad : "from-white/15 to-white/5 ring-1 ring-white/20"}`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-headline text-xl font-black ${rev ? "bg-white text-[#0d1338]" : "bg-white/15"}`}>{rev ? i + 1 : "?"}</span>
              <span className="text-lg font-bold leading-snug">{o}</span>
            </motion.div>
          );
        })}
      </div>
    );
  }

  if (q.kind === "slider") {
    const min = q.min ?? 0;
    const max = q.max ?? 10;
    return (
      <div className="rounded-3xl bg-white/10 px-6 py-5 ring-1 ring-white/15">
        <div className="relative h-4 rounded-full bg-gradient-to-r from-sky-500 via-violet-500 to-[#f7861e]">
          {reveal?.correctValue !== undefined && (
            <motion.div
              initial={{ left: "50%", opacity: 0 }}
              animate={{ left: `${((reveal.correctValue - min) / Math.max(1e-9, max - min)) * 100}%`, opacity: 1 }}
              transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.3 }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white font-headline text-xl font-black text-[#0d1338] shadow-xl ring-4 ring-emerald-400">{fmtNum(reveal.correctValue, q.step)}</span>
            </motion.div>
          )}
        </div>
        <div className="mt-3 flex justify-between text-sm font-bold text-white/70">
          <span>{fmtNum(min, q.step)}</span>
          <span className="uppercase tracking-wider">{q.unit}</span>
          <span>{fmtNum(max, q.step)}</span>
        </div>
      </div>
    );
  }

  // type
  return rev ? (
    <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="mx-auto flex items-center gap-3 rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-4 shadow-xl">
      <Check className="h-8 w-8" strokeWidth={3.5} />
      <span className="font-headline text-3xl font-black">{reveal?.answer}</span>
    </motion.div>
  ) : (
    <div className="mx-auto flex w-full max-w-2xl items-center gap-3 rounded-3xl bg-white px-6 py-5 text-[#0d1338] shadow-xl">
      <Keyboard className="h-7 w-7 text-[#f7861e]" />
      <span className="text-xl font-bold text-slate-400">Students are typing</span>
      <motion.span className="h-7 w-1 rounded bg-[#0d1338]" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />
    </div>
  );
}

/** the middle of the host screen after the answer is shown */
export function HostRevealCenter({ q, reveal }: { q: PublicQuestion; reveal: LiveReveal }) {
  if (q.kind === "match" || q.kind === "sort") {
    return (
      <Center explain={reveal.explain}>
        <ExactRing reveal={reveal} label={q.kind === "match" ? "matched every pair" : "sorted every item"} />
      </Center>
    );
  }
  if (q.kind === "choice" || q.kind === "multi" || q.kind === "blank" || q.kind === "odd") {
    const opts = q.options ?? [];
    const counts = reveal.counts ?? [];
    const correct = q.kind === "multi" ? reveal.correctSet ?? [] : [reveal.correct ?? -1];
    const max = Math.max(1, ...counts);
    return (
      <Center explain={reveal.explain}>
        <div className="flex h-44 items-end justify-center gap-4 sm:gap-8">
          {opts.map((_, i) => {
            const st = optStyle(opts, i);
            const Icon = st.icon;
            const ok = correct.includes(i);
            return (
              <div key={i} className="flex w-16 flex-col items-center justify-end gap-1 sm:w-20">
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="font-headline text-2xl font-black">
                  {counts[i] ?? 0}
                </motion.span>
                <motion.div
                  className={`w-full rounded-t-xl bg-gradient-to-t ${st.grad} ${ok ? "ring-4 ring-white" : "opacity-60"}`}
                  initial={{ height: 6 }}
                  animate={{ height: 6 + ((counts[i] ?? 0) / max) * 120 }}
                  transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.15 + i * 0.08 }}
                />
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${ok ? "bg-white text-emerald-600" : "bg-white/15"}`}>
                  {ok ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-4 w-4" />}
                </span>
              </div>
            );
          })}
        </div>
      </Center>
    );
  }

  if (q.kind === "order") {
    return (
      <Center explain={reveal.explain}>
        <ExactRing reveal={reveal} label="got the exact order" />
      </Center>
    );
  }

  if (q.kind === "slider") {
    const counts = reveal.counts ?? [];
    const buckets = reveal.buckets ?? [];
    const max = Math.max(1, ...counts);
    const label = (b: { from: number; to: number }) => (b.from === b.to ? fmtNum(b.from, q.step) : `${Math.round(b.from)}–${Math.round(b.to)}`);
    const isRight = (b: { from: number; to: number }) => reveal.correctValue !== undefined && reveal.correctValue >= b.from - (reveal.tolerance ?? 0) && reveal.correctValue <= b.to + (reveal.tolerance ?? 0);
    return (
      <Center explain={reveal.explain}>
        <div className="flex h-40 items-end justify-center gap-1.5 sm:gap-2.5">
          {buckets.map((b, i) => (
            <div key={i} className="flex w-7 flex-col items-center justify-end gap-1 sm:w-10">
              {(counts[i] ?? 0) > 0 && <span className="text-xs font-black">{counts[i]}</span>}
              <motion.div
                className={`w-full rounded-t-lg ${isRight(b) ? "bg-gradient-to-t from-emerald-500 to-emerald-300 ring-2 ring-white" : "bg-gradient-to-t from-violet-500 to-sky-400 opacity-70"}`}
                initial={{ height: 4 }}
                animate={{ height: 4 + ((counts[i] ?? 0) / max) * 110 }}
                transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.1 + i * 0.05 }}
              />
              <span className={`text-[10px] font-bold ${isRight(b) ? "text-emerald-300" : "text-white/60"}`}>{label(b)}</span>
            </div>
          ))}
        </div>
        {reveal.avg !== null && reveal.avg !== undefined && <p className="text-center text-sm font-semibold text-white/70">Class average: {reveal.avg}</p>}
      </Center>
    );
  }

  // type
  const words = reveal.words ?? [];
  const max = Math.max(1, ...words.map((w) => w.count));
  return (
    <Center explain={reveal.explain}>
      <div className="mx-auto w-full max-w-md space-y-1.5">
        {words.length === 0 && <p className="text-center text-white/60">No answers were typed.</p>}
        {words.map((w, i) => (
          <motion.div key={w.text + i} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.1 }} className="relative overflow-hidden rounded-xl bg-white/10">
            <motion.div
              className={`absolute inset-y-0 left-0 ${w.ok ? "bg-emerald-500/70" : "bg-rose-500/50"}`}
              initial={{ width: 0 }}
              animate={{ width: `${(w.count / max) * 100}%` }}
              transition={{ delay: 0.3 + i * 0.1, duration: 0.6 }}
            />
            <div className="relative flex items-center gap-2 px-3 py-1.5">
              {w.ok ? <Check className="h-4 w-4" strokeWidth={3} /> : <X className="h-4 w-4" strokeWidth={3} />}
              <span className="flex-1 truncate font-semibold">{w.text}</span>
              <span className="font-black">{w.count}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </Center>
  );
}

function Center({ children, explain }: { children: React.ReactNode; explain: string }) {
  return (
    <div className="flex h-full flex-col justify-end gap-3">
      {children}
      <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mx-auto max-w-2xl rounded-2xl bg-white/10 px-4 py-2 text-center text-sm font-semibold sm:text-base">
        💡 {explain}
      </motion.p>
    </div>
  );
}

/* ================================================================== PLAYER */

export type MyAnswer = { choice?: number; value?: AnswerValue };

/** the input for one question */
export function PlayerAnswer({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  if (q.kind === "multi") return <MultiInput q={q} onSubmit={onSubmit} />;
  if (q.kind === "order") return <OrderInput q={q} onSubmit={onSubmit} />;
  if (q.kind === "slider") return <SliderInput q={q} onSubmit={onSubmit} />;
  if (q.kind === "type") return <TypeInput q={q} onSubmit={onSubmit} />;
  if (q.kind === "match") return <MatchInput q={q} onSubmit={onSubmit} />;
  if (q.kind === "sort") return <SortInput q={q} onSubmit={onSubmit} />;
  const opts = q.options ?? [];
  return (
    <div className={`grid flex-1 gap-3 ${opts.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
      {opts.map((o, i) => {
        const st = optStyle(opts, i);
        const Icon = st.icon;
        return (
          <motion.button
            key={i}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: i * 0.06, type: "spring", stiffness: 300, damping: 22 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => onSubmit({ choice: i })}
            className={`flex min-h-[5.5rem] items-center gap-3 rounded-2xl bg-gradient-to-br px-4 py-4 text-left shadow-lg ${st.grad} ${opts.length === 2 ? "flex-col justify-center text-center" : ""}`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <Icon className="h-6 w-6" strokeWidth={2.5} />
            </span>
            <span className="text-lg font-bold leading-snug">{o}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

function SubmitButton({ disabled, onClick, label = "Submit" }: { disabled?: boolean; onClick: () => void; label?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#f7861e] to-amber-400 py-4 text-xl font-black text-[#0d1338] shadow-xl shadow-orange-500/30 disabled:opacity-40"
    >
      <Send className="h-5 w-5" /> {label}
    </motion.button>
  );
}

function MultiInput({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const opts = q.options ?? [];
  const toggle = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="text-center text-sm font-bold text-amber-200">Pick {q.count ?? "all that apply"} — then press Submit</p>
      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
        {opts.map((o, i) => {
          const st = optStyle(opts, i);
          const on = sel.includes(i);
          return (
            <motion.button
              key={i}
              whileTap={{ scale: 0.95 }}
              onClick={() => toggle(i)}
              animate={{ scale: on ? 1.02 : 1, opacity: sel.length && !on ? 0.75 : 1 }}
              className={`flex min-h-[4.8rem] items-center gap-3 rounded-2xl bg-gradient-to-br px-4 py-3 text-left shadow-lg ${st.grad} ${on ? "ring-4 ring-white" : ""}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 ${on ? "border-white bg-white text-emerald-600" : "border-white/70"}`}>
                {on && <Check className="h-6 w-6" strokeWidth={4} />}
              </span>
              <span className="text-lg font-bold leading-snug">{o}</span>
            </motion.button>
          );
        })}
      </div>
      <SubmitButton disabled={!sel.length} onClick={() => onSubmit({ value: [...sel].sort((a, b) => a - b) })} label={`Submit${q.count ? ` (${sel.length}/${q.count})` : ""}`} />
    </div>
  );
}

function OrderInput({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  const opts = q.options ?? [];
  const [seq, setSeq] = useState<number[]>([]);
  const left = opts.map((_, i) => i).filter((i) => !seq.includes(i));
  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="text-center text-sm font-bold text-amber-200">Tap the items in the right order — first to last</p>
      <div className="space-y-2">
        {opts.map((_, pos) => {
          const idx = seq[pos];
          return (
            <div key={pos} className="flex items-center gap-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 font-headline text-xl font-black">{pos + 1}</span>
              <AnimatePresence mode="popLayout">
                {idx !== undefined ? (
                  <motion.button
                    key={idx}
                    layoutId={`ord-${idx}`}
                    onClick={() => setSeq((s) => s.slice(0, pos))}
                    className={`flex min-h-[3.2rem] flex-1 items-center justify-between gap-2 rounded-xl bg-gradient-to-br px-3 py-2 text-left font-bold shadow ${optStyle(["a", "b", "c", "d"], idx % 4).grad}`}
                  >
                    {opts[idx]}
                    <Undo2 className="h-4 w-4 shrink-0 opacity-70" />
                  </motion.button>
                ) : (
                  <div className="min-h-[3.2rem] flex-1 rounded-xl border-2 border-dashed border-white/25" />
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {left.map((i) => (
          <motion.button
            key={i}
            layoutId={`ord-${i}`}
            whileTap={{ scale: 0.94 }}
            onClick={() => setSeq((s) => [...s, i])}
            className="rounded-xl bg-white px-4 py-3 text-base font-bold text-[#0d1338] shadow-lg"
          >
            {opts[i]}
          </motion.button>
        ))}
      </div>
      <SubmitButton disabled={seq.length !== opts.length} onClick={() => onSubmit({ value: seq })} />
    </div>
  );
}

function SliderInput({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  const min = q.min ?? 0;
  const max = q.max ?? 10;
  const step = q.step ?? 1;
  // always a clean multiple of the step, inside the range
  const snap = (x: number) => Number(Math.min(max, Math.max(min, min + Math.round((x - min) / step) * step)).toFixed(decimals(step)));
  const [v, setV] = useState(() => snap((min + max) / 2));
  return (
    <div className="flex flex-1 flex-col justify-center gap-6">
      <motion.p key={v} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="text-center font-headline text-8xl font-black tabular-nums">
        {fmtNum(v, step)}
        {q.unit && <span className="ml-2 text-2xl text-white/60">{q.unit}</span>}
      </motion.p>
      <div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={v}
          onChange={(e) => setV(snap(Number(e.target.value)))}
          className="h-4 w-full cursor-pointer accent-[#f7861e]"
          aria-label="Your answer"
        />
        <div className="mt-1 flex justify-between text-sm font-bold text-white/60">
          <span>{fmtNum(min, step)}</span>
          <span>{fmtNum(max, step)}</span>
        </div>
      </div>
      <div className="flex justify-center gap-3">
        <button onClick={() => setV((x) => snap(x - step))} className="h-14 w-14 rounded-2xl bg-white/15 text-3xl font-black hover:bg-white/25" aria-label="Less">
          −
        </button>
        <button onClick={() => setV((x) => snap(x + step))} className="h-14 w-14 rounded-2xl bg-white/15 text-3xl font-black hover:bg-white/25" aria-label="More">
          +
        </button>
      </div>
      <SubmitButton onClick={() => onSubmit({ value: v })} />
    </div>
  );
}

/** tap a term, then its meaning; tap a linked meaning to undo */
function MatchInput({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  const left = q.left ?? [];
  const right = q.right ?? [];
  const [sel, setSel] = useState<number | null>(0);
  const [map, setMap] = useState<(number | undefined)[]>(() => left.map(() => undefined));
  const ownerOf = (ri: number) => map.findIndex((x) => x === ri);
  const nextFree = (m: (number | undefined)[]) => {
    const i = m.findIndex((x) => x === undefined);
    return i === -1 ? null : i;
  };
  const tapRight = (ri: number) => {
    const owner = ownerOf(ri);
    if (sel === null) {
      if (owner === -1) return;
      const m = map.map((x, i) => (i === owner ? undefined : x));
      setMap(m);
      setSel(owner);
      return;
    }
    const m = map.map((x, i) => (i === sel ? ri : x === ri ? undefined : x));
    setMap(m);
    setSel(nextFree(m));
  };
  const done = map.every((x) => x !== undefined);
  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="text-center text-sm font-bold text-amber-200">Tap a term, then its meaning</p>
      <div className="grid flex-1 grid-cols-2 gap-2">
        <div className="space-y-2">
          {left.map((t, i) => (
            <motion.button
              key={t}
              whileTap={{ scale: 0.95 }}
              onClick={() => setSel(i)}
              className={`flex min-h-[3.6rem] w-full items-center rounded-xl bg-gradient-to-br px-3 py-2 text-left text-base font-black shadow ${PAIR[i % 4]} ${sel === i ? "ring-4 ring-white" : ""} ${map[i] !== undefined && sel !== i ? "opacity-70" : ""}`}
            >
              {t}
            </motion.button>
          ))}
        </div>
        <div className="space-y-2">
          {right.map((t, ri) => {
            const owner = ownerOf(ri);
            return (
              <motion.button
                key={t}
                whileTap={{ scale: 0.95 }}
                onClick={() => tapRight(ri)}
                className={`flex min-h-[3.6rem] w-full items-center rounded-xl px-3 py-2 text-left text-sm font-bold leading-snug shadow ${owner === -1 ? "bg-white text-[#0d1338]" : `bg-gradient-to-br text-white ${PAIR[owner % 4]}`}`}
              >
                {t}
              </motion.button>
            );
          })}
        </div>
      </div>
      <SubmitButton disabled={!done} onClick={() => onSubmit({ value: map as number[] })} />
    </div>
  );
}

/** each item goes into one of the two groups */
function SortInput({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  const items = q.items ?? [];
  const groups = q.groups ?? ["A", "B"];
  const [pick, setPick] = useState<(number | undefined)[]>(() => items.map(() => undefined));
  const set = (i: number, g: number) => setPick((p) => p.map((x, k) => (k === i ? g : x)));
  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="text-center text-sm font-bold text-amber-200">Put each one in its group</p>
      <div className="flex-1 space-y-2">
        {items.map((t, i) => (
          <motion.div key={t} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-2xl bg-white/10 p-2 ring-1 ring-white/15">
            <p className="px-1 pb-1.5 text-center text-base font-bold">{t}</p>
            <div className="grid grid-cols-2 gap-2">
              {groups.map((g, gi) => (
                <motion.button
                  key={g}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => set(i, gi)}
                  className={`rounded-xl px-2 py-2 text-sm font-black transition-colors ${
                    pick[i] === gi ? (gi === 0 ? "bg-sky-500 text-white ring-2 ring-white" : "bg-[#f7861e] text-white ring-2 ring-white") : "bg-white/10 text-white/80"
                  }`}
                >
                  {g}
                </motion.button>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
      <SubmitButton disabled={pick.some((x) => x === undefined)} onClick={() => onSubmit({ value: pick as number[] })} />
    </div>
  );
}

function TypeInput({ q, onSubmit }: { q: PublicQuestion; onSubmit: (a: MyAnswer) => void }) {
  const [t, setT] = useState("");
  const send = () => t.trim() && onSubmit({ value: t.trim().slice(0, 60) });
  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[#0d1338] shadow-xl ring-4 ring-[#f7861e]/40">
        <Keyboard className="h-6 w-6 shrink-0 text-[#f7861e]" />
        <input
          autoFocus
          value={t}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          maxLength={60}
          placeholder={q.placeholder ?? "Type your answer…"}
          className="min-w-0 flex-1 bg-transparent text-xl font-bold outline-none placeholder:text-slate-400"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      <p className="text-center text-xs text-white/60">Spelling counts, capital letters don&apos;t.</p>
      <SubmitButton disabled={!t.trim()} onClick={send} />
    </div>
  );
}

/** "what I sent", for the locked-in screen */
export function AnswerSummary({ q, mine }: { q: PublicQuestion; mine: MyAnswer }) {
  const text = useMemo(() => answerText(q, mine), [q, mine]);
  return <p className="max-w-sm text-center text-white/85">&ldquo;{text}&rdquo;</p>;
}

export function answerText(q: PublicQuestion, a: MyAnswer): string {
  const opts = q.options ?? [];
  if (q.kind === "choice" || q.kind === "blank" || q.kind === "odd") return a.choice !== undefined ? opts[a.choice] ?? "" : "";
  if (q.kind === "match") return (Array.isArray(a.value) ? (a.value as number[]) : []).map((ri, li) => `${q.left?.[li]} → ${q.right?.[ri]}`).join(" · ");
  if (q.kind === "sort") {
    const v = Array.isArray(a.value) ? (a.value as number[]) : [];
    return (q.groups ?? []).map((g, gi) => `${g}: ${(q.items ?? []).filter((_, k) => v[k] === gi).join(", ")}`).join(" · ");
  }
  if (q.kind === "multi") return (Array.isArray(a.value) ? (a.value as number[]) : []).map((i) => opts[i]).join(" + ");
  if (q.kind === "order") return (Array.isArray(a.value) ? (a.value as number[]) : []).map((i) => opts[i]).join(" → ");
  if (q.kind === "slider") return typeof a.value === "number" ? `${fmtNum(a.value, q.step)}${q.unit ? ` ${q.unit}` : ""}` : "";
  return typeof a.value === "string" ? a.value : "";
}

/** the right answer as text (result screen) */
export function rightAnswerText(q: PublicQuestion, r: LiveReveal): string {
  const opts = q.options ?? [];
  if (q.kind === "multi") return (r.correctSet ?? []).map((i) => opts[i]).join(" + ");
  if (q.kind === "order") return (r.correctOrder ?? []).join(" → ");
  if (q.kind === "slider") return r.correctValue !== undefined ? `${fmtNum(r.correctValue, q.step)}${q.unit ? ` ${q.unit}` : ""}` : "";
  if (q.kind === "type") return r.answer ?? "";
  if (q.kind === "match") return (r.pairs ?? []).map((p) => `${p.left} → ${p.right}`).join(" · ");
  if (q.kind === "sort") return (r.groups ?? []).map((g, gi) => `${g}: ${(r.sorted ?? []).filter((x) => x.group === gi).map((x) => x.text).join(", ")}`).join(" · ");
  return r.correct !== undefined ? opts[r.correct] ?? "" : "";
}

/** the colour/icon used for "my answer" on the locked-in screen */
export function answerIcon(q: PublicQuestion, a: MyAnswer) {
  if ((q.kind === "choice" || q.kind === "blank" || q.kind === "odd") && a.choice !== undefined && q.options) return optStyle(q.options, a.choice);
  const Icon = KIND_UI[q.kind].icon;
  return { grad: "from-[#f7861e] to-amber-400", hex: "#f7861e", icon: Icon, ring: "ring-amber-300" };
}

/* ================================================================== GET-READY HINT */

const HINT_TEXT: Partial<Record<LiveKind | "tf", string>> = {
  choice: "Tap the right answer",
  tf: "True or false? Tap one",
  blank: "Tap the word that fills the gap",
  odd: "Tap the one that doesn't belong",
  multi: "Tap two, then Submit",
  order: "Tap them in order, then Submit",
  match: "Tap a term, then its meaning",
  sort: "Put each one in its group",
};
const TILE = ["bg-orange-500", "bg-sky-500", "bg-emerald-500", "bg-violet-500"];

/** a tiny looping demo of how to answer the next question (CSS only — very light) */
export function KindHint({ kind, tf = false, big = false }: { kind?: LiveKind; tf?: boolean; big?: boolean }) {
  const k = tf ? "tf" : kind ?? "choice";
  const text = HINT_TEXT[k];
  if (!text) return null;
  const anim = (name: string, delay = 0) => ({ animationName: name, animationDelay: `${delay}s` });
  const finger = (delay = 0) => (
    <span className="hint absolute -bottom-3 -right-2 text-xl drop-shadow" style={anim("hint-press", delay)} aria-hidden>
      👆
    </span>
  );

  let demo: React.ReactNode;
  if (k === "order") {
    demo = (
      <div className="w-40 space-y-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 text-xs font-black">{i + 1}</span>
            <span className="h-6 flex-1 rounded-md border border-dashed border-white/25">
              <span className={`hint block h-full w-full rounded-md ${TILE[i]}`} style={anim("hint-slide", i * 0.35)} />
            </span>
          </div>
        ))}
      </div>
    );
  } else if (k === "match") {
    demo = (
      <div className="grid w-44 grid-cols-2 gap-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="contents">
            <span className={`h-6 rounded-md ${TILE[i]}`} />
            <span className="relative h-6 rounded-md bg-white/15">
              <span className={`hint absolute inset-0 rounded-md ${TILE[[2, 0, 1][i]]}`} style={anim("hint-fill", [2, 0, 1][i] * 0.35)} />
            </span>
          </div>
        ))}
      </div>
    );
  } else if (k === "sort") {
    // like the real question: each item, with the two group buttons under it
    demo = (
      <div className="w-44 space-y-1.5">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-md bg-white/10 p-1 ring-1 ring-white/15">
            <span className="mx-auto mb-1 block h-2 w-20 rounded bg-white/60" />
            <div className="grid grid-cols-2 gap-1">
              {[0, 1].map((g) => {
                const picked = g === i; // item 1 → first group, item 2 → second group
                return (
                  <span key={g} className="relative h-4 rounded bg-white/15">
                    {picked && <span className={`hint absolute inset-0 rounded ring-2 ring-white ${g ? "bg-[#f7861e]" : "bg-sky-500"}`} style={anim("hint-fill", i * 0.7)} />}
                    {picked && finger(i * 0.7)}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  } else if (k === "blank") {
    demo = (
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-10 rounded bg-white/40" />
          <span className="relative h-5 w-12 rounded border-b-2 border-dashed border-[#f7861e]">
            <span className="hint absolute inset-0 rounded bg-emerald-500" style={anim("hint-fill", 0.3)} />
          </span>
          <span className="h-3 w-8 rounded bg-white/40" />
        </div>
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`relative h-5 w-10 rounded ${TILE[i]} ${i === 1 ? "hint" : ""}`} style={i === 1 ? anim("hint-pick") : undefined}>
              {i === 1 && finger()}
            </span>
          ))}
        </div>
      </div>
    );
  } else {
    // choice, true/false, odd one out, select two
    const n = k === "tf" ? 2 : 4;
    const picks = k === "multi" ? [0, 3] : [k === "odd" ? 3 : 1];
    demo = (
      <div className="flex flex-col items-center gap-2">
        <div className={`grid gap-1.5 ${n === 2 ? "grid-cols-2" : "grid-cols-2"}`}>
          {Array.from({ length: n }, (_, i) => {
            const at = picks.indexOf(i);
            const color = k === "tf" ? (i === 0 ? "bg-emerald-500" : "bg-rose-500") : k === "odd" && i === 3 ? "bg-slate-400" : TILE[i];
            return (
              <span key={i} className={`relative h-7 w-14 rounded-md ${color} ${at >= 0 ? "hint" : ""}`} style={at >= 0 ? anim("hint-pick", at * 0.6) : undefined}>
                {at >= 0 && finger(at * 0.6)}
              </span>
            );
          })}
        </div>
        {k === "multi" && (
          <span className="hint rounded-md bg-amber-400 px-3 py-0.5 text-[10px] font-black text-[#0d1338]" style={anim("hint-fill", 1.1)}>
            Submit
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center gap-2 ${big ? "scale-125" : ""}`}>
      <div className="flex h-24 items-center justify-center rounded-2xl bg-white/10 px-5 ring-1 ring-white/15">{demo}</div>
      <p className="text-sm font-bold text-white/85">{text}</p>
    </div>
  );
}
