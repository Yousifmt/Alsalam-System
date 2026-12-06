"use client";

/* =========================================================
 * The activity paper: fixed A4 sheets (794 × 1123 px).
 * Used by the student page (interactive, animated) and by the
 * admin PDF export (print mode: static, with the name box).
 * ========================================================= */

import React, { createContext, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, Bomb, Brain, Briefcase, Bug, Building2, Check, Cpu, Crown, Database, Eye, FileText, Ghost, Keyboard, Layers, LockOpen, Radio, Route, Settings, Shield, User, Fingerprint, Gavel, Laptop, Lightbulb, MoveHorizontal, Network, Search, Server, ChevronDown, ChevronUp, Globe, KeyRound, Landmark, Lock, Mail, MessageSquare, ShieldCheck, Trophy, Usb, X } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TooltipProvider } from "@/components/ui/tooltip";
import { activityLabel } from "@/lib/activities";
import { PbqScene, type SlotOpts } from "./pbq-scenes";
import { KEYS, LETTERS, dialSide, marksOf, maxScore, parseMystery, questionCount, seededOrder, startOrder, type Grade, type QuestionResult } from "@/lib/activities/grading";
import type { ActivityDefinition, Answers, DropdownQ, Evidence, Question, Section } from "@/lib/activities/types";

export const SHEET_W = 794; // A4 at 96 dpi
export const SHEET_H = 1123;
export const SHEET_GAP = 24;
const PAD_X = 44;
const PAD_TOP = 36;
const PAD_BOTTOM = 56; // room for the sheet footer
const AVAIL_W = SHEET_W - 2 * PAD_X;
const AVAIL_H = SHEET_H - PAD_TOP - PAD_BOTTOM;

const NAVY = "#16164f";
const PEN = "text-blue-700"; // the student's "pen"

/** print mode: no animation, no hover, small boxes drawn as SVG */
const PrintCtx = createContext(false);
const usePrint = () => useContext(PrintCtx);

/** model answer (admin preview): every answer right, with an explanation on each */
const ModelCtx = createContext(false);

/**
 * Open a popover by hovering with a mouse, or by tapping (touch screens) — a tooltip
 * can't be opened with a tap, so the "i" and "!" badges use a popover.
 */
const hoverOpen = (setOpen: (o: boolean) => void) => ({
  onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setOpen(true),
  onPointerLeave: (e: React.PointerEvent) => e.pointerType === "mouse" && setOpen(false),
});

/** blue "i" next to a model answer — hover (or tap) for the explanation */
function InfoBadge({ explain }: { explain: string }) {
  const [open, setOpen] = useState(false);
  const model = useContext(ModelCtx);
  const print = usePrint();
  if (!model || print) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          {...hoverOpen(setOpen)}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 font-serif text-sm font-bold italic text-white shadow ring-2 ring-sky-200 hover:bg-sky-700"
          aria-label="Why is this the answer?"
        >
          i
        </button>
      </PopoverTrigger>
      <PopoverContent side="left" collisionPadding={10} className="w-auto max-w-[min(20rem,calc(100vw-2rem))] border-sky-300 p-3 text-left text-xs leading-relaxed">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-sky-700">Why this is the answer</div>
        {explain}
      </PopoverContent>
    </Popover>
  );
}

export const sheetsOf = (def: ActivityDefinition) => Array.from(new Set(def.sections.map((s) => s.page ?? 1))).sort((a, b) => a - b);

/** size of all sheets side by side ("row") or one under another ("column") */
export const stackSize = (pages: number, layout: "row" | "column") =>
  layout === "row"
    ? { w: pages * SHEET_W + (pages - 1) * SHEET_GAP, h: SHEET_H }
    : { w: SHEET_W, h: pages * SHEET_H + (pages - 1) * SHEET_GAP };

/* ---------------------------------------------------------------- small pieces */

/**
 * Text in a small box, drawn as SVG for the PDF: html2canvas shifts HTML text
 * down inside small boxes, an SVG stays exactly centred.
 */
function SvgLabel({
  text,
  w,
  h,
  bg = "none",
  border,
  fg,
  size = 12,
  rx = 4,
  bw = 2,
  dashed,
  strike,
  double,
}: {
  text: string;
  w: number;
  h: number;
  bg?: string;
  border?: string;
  fg: string;
  size?: number;
  rx?: number;
  bw?: number;
  dashed?: boolean;
  strike?: boolean;
  double?: boolean;
}) {
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block shrink-0">
      <rect x={bw / 2} y={bw / 2} width={w - bw} height={h - bw} rx={rx} fill={bg} stroke={border ?? "none"} strokeWidth={border ? bw : 0} strokeDasharray={dashed ? "4 3" : undefined} />
      {double && border && <rect x={bw + 2} y={bw + 2} width={w - 2 * bw - 4} height={h - 2 * bw - 4} rx={Math.max(0, rx - 2)} fill="none" stroke={border} strokeWidth={1} />}
      <text x={w / 2} y={h / 2} textAnchor="middle" dominantBaseline="central" fontFamily="'PT Sans', Arial, sans-serif" fontSize={size} fontWeight={800} fill={fg}>
        {text}
      </text>
      {strike && <line x1={w * 0.15} x2={w * 0.85} y1={h / 2} y2={h / 2} stroke={fg} strokeWidth={2} />}
    </svg>
  );
}

/**
 * A <button> on screen; a plain <div> in the PDF (html2canvas drops a button's border).
 */
function Press(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const print = usePrint();
  if (print) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { type, disabled, onClick, ...rest } = props;
    return <div {...(rest as React.HTMLAttributes<HTMLDivElement>)} />;
  }
  return <button type="button" {...props} />;
}

/** a hand-drawn circle around the picked option */
function PenCircle({ color, dashed }: { color: string; dashed?: boolean }) {
  const print = usePrint();
  const d = "M 10 21 C 9 7, 90 4, 95 18 C 99 33, 12 39, 5 23 C 2 14, 22 6, 34 6";
  // PDF: html2canvas squashes an overlaid SVG, so draw a plain bordered ellipse
  if (print)
    return (
      <span
        className="pointer-events-none absolute rounded-[50%]"
        style={{ top: -4, bottom: -4, left: -7, right: -7, border: `2px ${dashed ? "dashed" : "solid"} ${color}` }}
      />
    );
  return (
    <svg className="pointer-events-none absolute -inset-x-1.5 -inset-y-1 h-[calc(100%+8px)] w-[calc(100%+12px)]" viewBox="0 0 100 40" preserveAspectRatio="none">
      <motion.path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeDasharray={dashed ? "4 3" : undefined}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        />
    </svg>
  );
}

/** "!" next to a wrong answer — hover (or tap) to see why */
function WhyBadge({ r, explain }: { r: QuestionResult; explain: string }) {
  const [open, setOpen] = useState(false);
  if (usePrint()) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <motion.button
          type="button"
          {...hoverOpen(setOpen)}
          initial={{ scale: 0 }}
          animate={{ scale: [0, 1.35, 1] }}
          transition={{ delay: 0.25, duration: 0.4 }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-sm font-black text-white shadow ring-2 ring-amber-200 hover:bg-amber-600"
          aria-label="Why is this wrong?"
        >
          !
        </motion.button>
      </PopoverTrigger>
      <PopoverContent side="left" collisionPadding={10} className="w-auto max-w-[min(20rem,calc(100vw-2rem))] space-y-1.5 border-amber-300 p-3 text-left text-xs leading-relaxed">
        <div className="text-[11px] font-bold uppercase tracking-wide text-amber-600">Why it&apos;s wrong</div>
        <div>
          <span className="text-muted-foreground">Your answer: </span>
          <span className="font-semibold text-red-600">{r.given || "—"}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Correct answer: </span>
          <span className="font-semibold text-emerald-600">{r.expected}</span>
        </div>
        {r.why && <div className="border-t pt-1.5">{r.why}</div>}
        <div className="border-t pt-1.5 text-muted-foreground">{explain}</div>
      </PopoverContent>
    </Popover>
  );
}

/** the dashed "/1" box on the right of each question; after marking it shows the marks won */
function MarkBox({ r, explain, max = 1 }: { r?: QuestionResult; explain: string; max?: number }) {
  const print = usePrint();
  const multi = max > 1;
  const w = multi ? 52 : 44;
  // full marks green, some marks amber, none red
  const tone = !r ? "none" : r.correct ? "ok" : r.points > 0 ? "part" : "bad";
  const label = !r ? `/${max}` : multi ? `${r.points}/${max}` : r.correct ? "✓ 1" : "✗ 0";
  if (print)
    return tone === "none" ? (
      <SvgLabel text={label} w={w} h={28} border="#fb923c" fg="#f97316" dashed bw={1} />
    ) : (
      <SvgLabel
        text={label}
        w={w}
        h={28}
        bg={tone === "ok" ? "#ecfdf5" : tone === "part" ? "#fffbeb" : "#fef2f2"}
        border={tone === "ok" ? "#10b981" : tone === "part" ? "#f59e0b" : "#ef4444"}
        fg={tone === "ok" ? "#047857" : tone === "part" ? "#b45309" : "#dc2626"}
      />
    );
  if (!r)
    return (
      <div className="flex h-7 shrink-0 items-center justify-center rounded border border-dashed border-orange-400 text-xs font-bold text-orange-500" style={{ width: w }}>
        /{max}
      </div>
    );
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {!r.correct && <WhyBadge r={r} explain={explain} />}
      {r.correct && <InfoBadge explain={explain} />}
      <motion.div
        initial={{ scale: 2.2, opacity: 0, rotate: -15 }}
        animate={r.correct ? { scale: 1, opacity: 1, rotate: 0 } : { scale: 1, opacity: 1, rotate: 0, x: [0, -4, 4, -2, 2, 0] }}
        transition={{ duration: 0.4, type: r.correct ? "spring" : "tween" }}
        style={{ width: w }}
        className={`flex h-7 items-center justify-center gap-0.5 rounded border-2 text-xs font-black ${
          tone === "ok" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : tone === "part" ? "border-amber-500 bg-amber-50 text-amber-700" : "border-red-500 bg-red-50 text-red-600"
        }`}
      >
        {multi ? (
          label
        ) : (
          <>
            {r.correct ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" strokeWidth={3} />}
            {r.correct ? "1" : "0"}
          </>
        )}
      </motion.div>
    </div>
  );
}

/** a small ✓ / ✗ inside a card (sorting) */
function MiniMark({ r, explain }: { r: QuestionResult; explain: string }) {
  if (usePrint())
    return r.correct ? (
      <SvgLabel text="✓" w={18} h={18} rx={9} bw={0} bg="#10b981" fg="#fff" size={11} />
    ) : (
      <SvgLabel text="✗" w={18} h={18} rx={9} bw={0} bg="#ef4444" fg="#fff" size={11} />
    );
  return (
    <span className="flex items-center gap-1">
      <motion.span
        initial={{ scale: 2, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-white ${r.correct ? "bg-emerald-500" : "bg-red-500"}`}
      >
        {r.correct ? <Check className="h-3 w-3" strokeWidth={3.5} /> : <X className="h-3 w-3" strokeWidth={3.5} />}
      </motion.span>
      {!r.correct && <WhyBadge r={r} explain={explain} />}
      {r.correct && <InfoBadge explain={explain} />}
    </span>
  );
}

/** a compact letter chooser (matching) */
function Picker({
  value,
  options,
  onPick,
  disabled,
  children,
  className = "",
}: {
  value?: string;
  options: { id: string; label: string; sub?: string; used?: boolean }[];
  onPick: (id: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={(o) => !disabled && setOpen(o)}>
      <PopoverTrigger asChild disabled={disabled}>
        <button type="button" className={`${className} ${disabled ? "cursor-default" : "cursor-pointer hover:bg-blue-50"}`}>
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-xs p-1" align="start">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              onPick(o.id);
              setOpen(false);
            }}
            className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted ${o.id === value ? "bg-muted font-semibold" : ""} ${o.used && o.id !== value ? "opacity-50" : ""}`}
          >
            <span className="font-semibold">{o.label}</span>
            {o.sub && <span className="text-xs text-muted-foreground">{o.sub}</span>}
            {o.used && o.id !== value && <span className="ml-auto text-[10px] text-muted-foreground">used</span>}
          </button>
        ))}
        {value && (
          <button
            type="button"
            onClick={() => {
              onPick("");
              setOpen(false);
            }}
            className="mt-1 w-full rounded border-t px-2 py-1 text-left text-xs text-muted-foreground hover:bg-muted"
          >
            Clear
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * one answer box of an exam-style PBQ: a drop-down ("box" / "dark"), a radio list, or a
 * "?" icon (circle). After marking a ✓ / ✗ sits on its corner.
 */
function DdBox({ q, section, value, set, r, locked, o }: { q: DropdownQ; section: Section; value: string; set: (v: string) => void; r?: QuestionResult; locked: boolean; o: SlotOpts }) {
  const print = usePrint();
  const [open, setOpen] = useState(false);
  const list = section.lists?.[q.list] ?? [];
  const picked = list.find((x) => x.id === value);
  const variant = o.variant ?? "box";
  const mark = r ? <MiniMark r={r} explain={q.explain} /> : null;

  if (variant === "check") {
    const on = value === q.answer || (!!value && value !== "not-ticked");
    const box = !r ? (on ? "border-blue-700 bg-blue-700" : "border-slate-400 bg-white") : r.correct ? (on ? "border-emerald-600 bg-emerald-600" : "border-emerald-600 bg-white") : on ? "border-red-500 bg-red-500" : "border-red-500 bg-white";
    return (
      <span className="flex items-center gap-1">
        <Press
          disabled={locked}
          onClick={() => set(on ? "" : "ticked")}
          className={`flex items-center gap-1.5 rounded px-0.5 text-left leading-tight ${o.className ?? "text-[12px]"} ${locked ? "cursor-default" : "cursor-pointer hover:bg-white/60"}`}
        >
          <span className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border-2 ${box}`}>{on && <Check className="h-2.5 w-2.5 text-white" strokeWidth={4} />}</span>
          <span className={on ? `font-semibold ${!r ? PEN : r.correct ? "text-emerald-700" : "text-red-600"}` : ""}>{o.label ?? q.label}</span>
        </Press>
        {mark}
      </span>
    );
  }

  if (variant === "radio" || variant === "radio-row")
    return (
      <div className={`flex ${variant === "radio-row" ? "flex-row flex-wrap items-center gap-x-2.5" : "flex-col"} gap-y-0.5`}>
        {list.map((opt) => {
          const on = value === opt.id;
          const tone = !on ? "" : !r ? PEN : r.correct ? "text-emerald-700" : "text-red-600";
          const dot = !on ? "border-slate-400 bg-white" : !r ? "border-blue-700 bg-blue-700" : r.correct ? "border-emerald-600 bg-emerald-600" : "border-red-500 bg-red-500";
          return (
            <Press
              key={opt.id}
              disabled={locked}
              onClick={() => set(on ? "" : opt.id)}
              className={`flex items-center gap-1 rounded px-0.5 leading-tight ${o.className ?? "text-[11.5px]"} ${locked ? "cursor-default" : "cursor-pointer hover:bg-blue-50"}`}
            >
              <span className={`block h-3 w-3 shrink-0 rounded-full border-2 ${dot}`} style={on ? { boxShadow: "inset 0 0 0 1.5px #fff" } : undefined} />
              <span className={on ? `font-bold ${tone}` : o.className ? "" : "text-slate-600"}>{opt.text}</span>
            </Press>
          );
        })}
        {mark}
      </div>
    );

  const options = (
    <PopoverContent className="w-auto min-w-[10rem] max-w-xs p-1" align="start" collisionPadding={10}>
      <div className="max-h-[min(23rem,60vh)] overflow-y-auto">
        {list.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              set(opt.id);
              setOpen(false);
            }}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted ${opt.id === value ? "bg-muted font-semibold" : ""}`}
          >
            {o.icons?.[opt.id] && <span className="text-amber-500">{o.icons[opt.id]}</span>}
            {opt.text}
          </button>
        ))}
      </div>
      {value && (
        <button
          type="button"
          onClick={() => {
            set("");
            setOpen(false);
          }}
          className="mt-1 w-full rounded border-t px-2 py-1 text-left text-xs text-muted-foreground hover:bg-muted"
        >
          Clear
        </button>
      )}
    </PopoverContent>
  );

  let face: React.ReactNode;
  if (variant === "circle") {
    const ring = r ? (r.correct ? "#10b981" : "#ef4444") : picked ? "#1d4ed8" : "#f0a92b";
    face = (
      <div className="flex flex-col items-center" style={{ width: o.w ?? 80 }}>
        <span
          className={`flex h-[46px] w-[46px] items-center justify-center rounded-full border-[3px] border-white text-white shadow ${picked ? "bg-[#f2a93b]" : "bg-[#f7c55a]"}`}
          style={{ boxShadow: `0 0 0 2.5px ${ring}` }}
        >
          {picked ? o.icons?.[picked.id] : <span className="text-[22px] font-black leading-none">?</span>}
        </span>
        <span className={`mt-0.5 min-h-[12px] rounded bg-white/90 px-1 text-center text-[9.5px] font-bold leading-tight ${picked ? PEN : "text-slate-400"}`}>{picked?.text ?? "choose"}</span>
      </div>
    );
  } else {
    const dark = variant === "dark";
    const tone = r
      ? r.correct
        ? dark
          ? "border-emerald-400 bg-emerald-950"
          : "border-emerald-500 bg-emerald-50"
        : dark
        ? "border-red-400 bg-red-950"
        : "border-red-500 bg-red-50"
      : picked
      ? dark
        ? "border-sky-400 bg-black"
        : "border-blue-600 bg-white"
      : dark
      ? "border-slate-300 bg-black"
      : "border-slate-400 bg-white";
    face = (
      <div className={`flex min-h-[25px] items-center gap-1 rounded border-[1.5px] px-1.5 py-[3px] text-left text-[11.5px] leading-tight ${tone}`} style={{ width: o.w }}>
        <span className={`min-w-0 flex-1 ${picked ? `font-semibold ${dark ? "text-sky-300" : PEN}` : dark ? "text-slate-400" : "text-slate-400"}`}>{picked?.text ?? o.placeholder ?? "Select"}</span>
        {!print && <ChevronDown className={`h-3 w-3 shrink-0 ${dark ? "text-slate-300" : "text-slate-500"}`} />}
      </div>
    );
  }

  return (
    <span className="relative inline-block align-middle">
      {print ? (
        face
      ) : (
        <Popover open={open} onOpenChange={(v) => !locked && setOpen(v)}>
          <PopoverTrigger asChild disabled={locked}>
            <button type="button" className={`block rounded ${locked ? "cursor-default" : "cursor-pointer hover:brightness-95"}`} aria-label={q.label}>
              {face}
            </button>
          </PopoverTrigger>
          {options}
        </Popover>
      )}
      {mark && <span className={`absolute z-10 ${variant === "circle" ? "-right-0 -top-1.5" : "-right-2 -top-2.5"}`}>{mark}</span>}
    </span>
  );
}

/** count up from 0 */
function CountUp({ to }: { to: number }) {
  const print = usePrint();
  const [n, setN] = useState(print ? to : 0);
  useLayoutEffect(() => {
    if (print) return;
    setN(0);
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setN(Math.min(i, to));
      if (i >= to) clearInterval(timer);
    }, Math.max(40, 900 / Math.max(1, to)));
    return () => clearInterval(timer);
  }, [to, print]);
  return <>{print ? to : n}</>;
}

/* ---------------------------------------------------------------- drag & drop */

/** a word / stamp being carried: picked up by drag, or by a tap (for touch screens) */
export type Carry = { sec: string; id: string };
const DND_TYPE = "text/plain";
const readCarry = (e: React.DragEvent): Carry | null => {
  try {
    const c = JSON.parse(e.dataTransfer.getData(DND_TYPE));
    return c && typeof c.sec === "string" && typeof c.id === "string" ? c : null;
  } catch {
    return null;
  }
};

export type Dnd = {
  /** the token picked up with a tap, waiting to be placed */
  armed: Carry | null;
  arm: (c: Carry | null) => void;
  /** put token `id` of section `sec` on question `qid` ("" = take it off) */
  place: (sec: string, qid: string, id: string) => void;
  locked: boolean;
};
const NO_DND: Dnd = { armed: null, arm: () => {}, place: () => {}, locked: true };

/** a place a word / stamp can be dropped on */
function DropSlot({
  sec,
  qid,
  value,
  dnd,
  className,
  children,
}: {
  sec: string;
  qid: string;
  value: string;
  dnd: Dnd;
  className: (s: { over: boolean; waiting: boolean }) => string;
  children: React.ReactNode;
}) {
  const [over, setOver] = useState(false);
  const waiting = !dnd.locked && dnd.armed?.sec === sec;
  return (
    <span
      role="button"
      tabIndex={dnd.locked ? -1 : 0}
      draggable={!dnd.locked && !!value}
      onDragStart={(e) => {
        e.dataTransfer.setData(DND_TYPE, JSON.stringify({ sec, id: value }));
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => {
        if (dnd.locked) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const c = readCarry(e);
        if (!dnd.locked && c?.sec === sec) dnd.place(sec, qid, c.id);
      }}
      onClick={() => {
        if (dnd.locked) return;
        if (dnd.armed?.sec === sec) {
          dnd.place(sec, qid, dnd.armed.id);
          dnd.arm(null);
        } else if (value) dnd.place(sec, qid, ""); // tap a placed word to send it back
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && dnd.armed?.sec === sec) {
          e.preventDefault();
          dnd.place(sec, qid, dnd.armed.id);
          dnd.arm(null);
        }
      }}
      className={`${className({ over, waiting })} ${dnd.locked ? "cursor-default" : value ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
    >
      {children}
    </span>
  );
}

const SUSPECT_ICON = {
  lock: Lock,
  cpu: Cpu,
  ghost: Ghost,
  radio: Radio,
  bug: Bug,
  bomb: Bomb,
  keyboard: Keyboard,
  crown: Crown,
  briefcase: Briefcase,
  server: Server,
  user: User,
  shield: Shield,
} as const;

/** a police lineup: suspect cards in front of a height chart — drag a suspect onto a case file */
function LineupTray({ section, placed, dnd }: { section: Section; placed: Record<string, string>; dnd: Dnd }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        if (dnd.locked) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const c = readCarry(e);
        if (!dnd.locked && c?.sec === section.id && placed[c.id]) dnd.place(section.id, placed[c.id], "");
      }}
      className={`mt-2 overflow-hidden rounded-lg border-2 px-3 pb-2 pt-3 ${over ? "border-blue-500" : "border-slate-700"}`}
      style={{ background: "repeating-linear-gradient(180deg, #1e293b 0px, #1e293b 21px, #475569 21px, #475569 22px)" }}
    >
      <div className="flex justify-center gap-2.5">
        {section.pool!.map((p, i) => {
          const Icon = SUSPECT_ICON[p.icon ?? "bug"];
          const used = !!placed[p.id];
          const armed = dnd.armed?.sec === section.id && dnd.armed.id === p.id;
          const live = !used && !dnd.locked;
          return (
            <span
              key={p.id}
              role={live ? "button" : undefined}
              tabIndex={live ? 0 : -1}
              draggable={live}
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_TYPE, JSON.stringify({ sec: section.id, id: p.id }));
                e.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => live && dnd.arm(armed ? null : { sec: section.id, id: p.id })}
              className={`flex w-[92px] select-none flex-col items-center rounded-md border-2 pb-1 pt-1.5 transition-transform ${
                used ? "border-dashed border-slate-500 bg-slate-800 opacity-40" : "border-slate-300 bg-white shadow"
              } ${live ? "cursor-grab hover:-translate-y-1 active:cursor-grabbing" : ""} ${armed ? "-translate-y-1.5 ring-2 ring-blue-400" : ""}`}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-full ${used ? "bg-slate-600 text-slate-400" : "bg-[#16164f] text-white"}`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className={`mt-1 text-center text-[11px] font-black leading-tight ${used ? "text-slate-400 line-through" : "text-[#16164f]"}`}>{p.text}</span>
              <span className="mt-0.5 rounded bg-slate-900 px-1 text-[9px] font-bold text-amber-300">#{i + 1}</span>
            </span>
          );
        })}
      </div>
      {!dnd.locked && <div className="mt-1.5 text-center text-[11px] text-slate-300">Drag a card onto a case file — or tap a card, then tap the case. Tap a placed card to send it back.</div>}
    </div>
  );
}

/** the word bank / stamp tray — drag from here, or drop a placed token back here */
function TokenTray({ section, placed, dnd, stamps }: { section: Section; placed: Record<string, string>; dnd: Dnd; stamps?: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        if (dnd.locked) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const c = readCarry(e);
        if (!dnd.locked && c?.sec === section.id && placed[c.id]) dnd.place(section.id, placed[c.id], "");
      }}
      className={`mt-2 rounded-md border-2 border-dashed px-3 py-1.5 transition-colors ${over ? "border-blue-500 bg-blue-50" : "border-[#16164f]/40"}`}
    >
      <div className="flex flex-wrap justify-center gap-2">
        {section.pool!.map((p, i) => {
          const used = !!placed[p.id];
          const armed = dnd.armed?.sec === section.id && dnd.armed.id === p.id;
          const tilt = stamps ? (i % 2 ? "rotate-2" : "-rotate-2") : "";
          if (used || dnd.locked)
            return (
              <span
                key={p.id}
                className={`select-none rounded-md border border-dashed px-2.5 py-0.5 text-sm font-semibold ${
                  used ? "border-slate-300 text-slate-300 line-through" : "border-slate-300 text-slate-500"
                } ${stamps ? "uppercase tracking-wider" : ""}`}
              >
                {p.text}
              </span>
            );
          return (
            <span
              key={p.id}
              role="button"
              tabIndex={0}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DND_TYPE, JSON.stringify({ sec: section.id, id: p.id }));
                e.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => dnd.arm(armed ? null : { sec: section.id, id: p.id })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  dnd.arm(armed ? null : { sec: section.id, id: p.id });
                }
              }}
              className={`cursor-grab select-none px-2.5 py-0.5 text-sm font-semibold shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:shadow active:cursor-grabbing ${tilt} ${
                stamps
                  ? "rounded-md border-[3px] border-double border-[#16164f] bg-white uppercase tracking-wider text-[#16164f]"
                  : "rounded-md border border-[#16164f]/30 bg-white text-[#16164f]"
              } ${armed ? "-translate-y-1 scale-105 ring-2 ring-blue-500 ring-offset-1" : ""}`}
            >
              {p.text}
            </span>
          );
        })}
      </div>
      {!dnd.locked && (
        <div className="mt-1 text-center text-[11px] text-slate-400">
          {stamps ? "Drag a stamp onto a case" : "Drag a word into a blank"} — or tap it, then tap the place. Tap a placed {stamps ? "stamp" : "word"} to take it back.
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- question rows */

type RowProps = {
  q: Question;
  section: Section;
  n: number;
  value: string;
  set: (v: string) => void;
  r?: QuestionResult;
  locked: boolean;
  seed: string;
  usedPool: Set<string>;
  dnd: Dnd;
};

function McqRow({ q, n, value, set, r, locked, seed }: RowProps & { q: Extract<Question, { kind: "mcq" }> }) {
  const order = useMemo(() => seededOrder(q.options.length, `${seed}:${q.id}`), [q, seed]);
  const done = !!r;
  return (
    <div className="flex items-start gap-3 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        <div className="mt-1 grid grid-cols-4 gap-x-5 pl-4">
          {order.map((idx, k) => {
            const o = q.options[idx];
            const picked = value === o.id;
            const isAnswer = o.id === q.answer;
            const color = !done ? NAVY : picked ? (isAnswer ? "#059669" : "#dc2626") : "#059669";
            return (
              <Press
                key={o.id}
                type="button"
                disabled={locked}
                onClick={() => set(picked ? "" : o.id)}
                className={`relative w-fit rounded px-1 text-left text-[15px] transition-colors ${locked ? "cursor-default" : "hover:bg-blue-50"} ${
                  done && picked && !isAnswer ? "text-red-600 line-through decoration-2" : done && isAnswer ? "font-semibold text-emerald-700" : ""
                }`}
              >
                {LETTERS[k].toLowerCase()}) {o.text}
                {(picked || (done && isAnswer)) && <PenCircle key={done ? "marked" : "pen"} color={color} dashed={done && isAnswer && !picked} />}
              </Press>
            );
          })}
        </div>
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

function TfRow({ q, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "tf" }> }) {
  const print = usePrint();
  const done = !!r;
  const right = q.answer ? "T" : "F";
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className="min-w-0 flex-1 text-[15px]">
        <b>{n}.</b> {q.statement}
      </div>
      <div className="flex shrink-0 gap-1.5">
        {(["T", "F"] as const).map((v) => {
          const picked = value === v;
          if (print) {
            const [bg, border, fg] = !done
              ? picked
                ? ["#1d4ed8", "#1d4ed8", "#fff"]
                : ["none", "#cbd5e1", "#64748b"]
              : picked
              ? v === right
                ? ["#10b981", "#10b981", "#fff"]
                : ["#ef4444", "#ef4444", "#fff"]
              : v === right
              ? ["none", "#10b981", "#059669"]
              : ["none", "#e2e8f0", "#cbd5e1"];
            return <SvgLabel key={v} text={v} w={36} h={32} bg={bg} border={border} fg={fg} size={14} rx={6} dashed={done && !picked && v === right} />;
          }
          const cls = !done
            ? picked
              ? "border-blue-700 bg-blue-700 text-white"
              : `border-slate-300 text-slate-500 ${locked ? "" : "hover:border-blue-500 hover:text-blue-700"}`
            : picked
            ? v === right
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-red-500 bg-red-500 text-white"
            : v === right
            ? "border-dashed border-emerald-500 text-emerald-600"
            : "border-slate-200 text-slate-300";
          return (
            <motion.button
              key={v}
              type="button"
              disabled={locked}
              onClick={() => set(picked ? "" : v)}
              animate={done && picked && v !== right ? { x: [0, -3, 3, -2, 2, 0] } : {}}
              transition={{ duration: 0.4 }}
              className={`h-8 w-9 rounded-md border-2 text-sm font-black transition-colors ${cls}`}
            >
              {v}
            </motion.button>
          );
        })}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

function MatchRow({ q, section, n, value, set, r, locked, usedPool }: RowProps & { q: Extract<Question, { kind: "match" }> }) {
  const print = usePrint();
  const done = !!r;
  const letter = (id: string) => LETTERS[section.pool!.findIndex((p) => p.id === id)] ?? "";
  return (
    <div className="flex items-center gap-3 py-1">
      <div className="w-36 text-[15px]">
        <b>{n}.</b> {q.term}
      </div>
      {print ? (
        <SvgLabel
          text={value ? letter(value) : ""}
          w={48}
          h={32}
          rx={6}
          size={16}
          bg={!done ? "none" : r!.correct ? "#ecfdf5" : "#fef2f2"}
          border={!done ? NAVY : r!.correct ? "#10b981" : "#ef4444"}
          fg={!done ? "#1d4ed8" : r!.correct ? "#047857" : "#dc2626"}
          strike={done && !r!.correct && !!value}
        />
      ) : (
        <Picker
          value={value}
          disabled={locked}
          onPick={set}
          options={section.pool!.map((p, i) => ({ id: p.id, label: LETTERS[i], sub: p.text, used: usedPool.has(p.id) }))}
          className={`flex h-8 w-12 items-center justify-center rounded-md border-2 text-base font-black ${
            !done ? `border-[#16164f] ${PEN}` : r!.correct ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-red-500 bg-red-50 text-red-600 line-through"
          }`}
        >
          {value ? letter(value) : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </Picker>
      )}
      {done && !r!.correct && (
        <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="text-sm font-bold text-emerald-600">
          → {r!.expected}
        </motion.span>
      )}
      <div className="flex-1" />
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

function BlankRow({ q, section, n, value, r, dnd }: RowProps & { q: Extract<Question, { kind: "blank" }> }) {
  const done = !!r;
  const word = section.pool!.find((p) => p.id === value)?.text;
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className="min-w-0 flex-1 text-[15px] leading-8">
        <b>{n}.</b> {q.before}{" "}
        <DropSlot
          sec={section.id}
          qid={q.id}
          value={value}
          dnd={dnd}
          className={({ over, waiting }) =>
            `inline-flex min-w-[9.5rem] items-center justify-center rounded-t px-2 align-middle leading-7 transition-colors ${
              done
                ? r!.correct
                  ? "border-b-2 border-emerald-500 font-semibold text-emerald-700"
                  : "border-b-2 border-red-500 font-semibold text-red-600 line-through"
                : value
                ? `border-b-2 border-slate-500 font-semibold ${PEN} hover:bg-blue-50`
                : `border-2 border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-slate-300 bg-slate-50"}`
            }`
          }
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {word ? (
              <motion.span key={value} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
                {word}
              </motion.span>
            ) : (
              <span className="text-xs font-normal text-slate-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to place" : "drop here"}</span>
            )}
          </AnimatePresence>
        </DropSlot>
        {done && !r!.correct && (
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="ml-1.5 font-bold text-emerald-600">
            {r!.expected}
          </motion.span>
        )}{" "}
        {q.after}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/** a small picture of the case: a car park, a text message, an email or a contract */
function EvidenceCard({ ev }: { ev: Evidence }) {
  if (ev.type === "doc")
    return (
      <div className="relative overflow-hidden rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm">
        <div className="absolute inset-y-0 left-0 w-1 bg-[#16164f]" />
        <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#16164f]">
          <FileText className="h-3.5 w-3.5" /> {ev.title}
        </div>
        {ev.lines.map((l) => (
          <div key={l} className="mt-0.5 font-serif text-[13px] italic leading-snug text-slate-700">
            “{l}”
          </div>
        ))}
      </div>
    );
  if (ev.type === "scene")
    return (
      <div className="flex items-center gap-3 rounded-lg bg-slate-700 px-3 py-2 text-white">
        <div className="flex gap-1">
          {["-rotate-12", "rotate-0", "rotate-12"].map((rot) => (
            <span key={rot} className={`flex h-8 w-5 items-center justify-center rounded-sm bg-amber-400 text-slate-900 ${rot}`}>
              <Usb className="h-3.5 w-3.5" />
            </span>
          ))}
        </div>
        <div className="min-w-0 text-xs leading-snug">
          <div className="font-bold text-amber-300">{ev.title}</div>
          {ev.lines.map((l) => (
            <div key={l} className="text-slate-200">
              {l}
            </div>
          ))}
        </div>
      </div>
    );
  if (ev.type === "sms")
    return (
      <div className="rounded-lg border bg-slate-50 px-3 py-1.5">
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
          <MessageSquare className="h-3.5 w-3.5" /> Text message · {ev.from}
        </div>
        <div className="w-fit max-w-full rounded-2xl rounded-tl-sm bg-slate-200 px-3 py-1.5 text-xs leading-snug text-slate-800">
          {ev.text.split(/(https?:\/\/\S+)/).map((part, i) =>
            /^https?:\/\//.test(part) ? (
              <span key={i} className="break-all text-blue-600 underline">
                {part}
              </span>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </div>
      </div>
    );
  return (
    <div className="overflow-hidden rounded-lg border bg-white text-xs">
      <div className="flex items-center gap-1.5 border-b bg-slate-50 px-3 py-0.5 font-semibold text-slate-500">
        <Mail className="h-3.5 w-3.5" /> Email
      </div>
      <div className="space-y-0.5 px-3 py-1.5 leading-snug text-slate-700">
        <div>
          <span className="text-slate-400">From: </span>
          <span className="font-mono font-semibold">{ev.from}</span>
        </div>
        <div>
          <span className="text-slate-400">Subject: </span>
          {ev.subject}
        </div>
        <div className="text-slate-500">{ev.text}</div>
      </div>
    </div>
  );
}

/** an ink stamp, landing with a thud */
function Stamp({ text, tone }: { text: string; tone: "ink" | "right" | "wrong" }) {
  const print = usePrint();
  if (print) {
    const c = tone === "ink" ? NAVY : tone === "right" ? "#059669" : "#dc2626";
    return (
      <span className="inline-block -rotate-6">
        <SvgLabel text={text.toUpperCase()} w={Math.round(text.length * 10 + 30)} h={34} border={c} fg={c} size={13} rx={6} bw={2.5} double strike={tone === "wrong"} bg="#ffffff" />
      </span>
    );
  }
  const color = tone === "ink" ? "border-[#16164f] text-[#16164f]" : tone === "right" ? "border-emerald-600 text-emerald-700" : "border-red-600 text-red-600 line-through";
  return (
    <motion.span
      initial={{ scale: 2.4, opacity: 0, rotate: -20 }}
      animate={{ scale: 1, opacity: 0.92, rotate: -7 }}
      transition={{ type: "spring", stiffness: 420, damping: 18 }}
      className={`inline-block rounded-md border-[3px] border-double bg-white/60 px-2.5 py-1 text-sm font-black uppercase tracking-wider ${color}`}
    >
      {text}
    </motion.span>
  );
}

function StampRow({ q, section, n, value, r, dnd }: RowProps & { q: Extract<Question, { kind: "stamp" }> }) {
  const done = !!r;
  const stamp = section.pool!.find((p) => p.id === value)?.text;
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        {q.prompt && (
          <div className="mb-1 text-[15px]">
            <b>{n}.</b> {q.prompt}
          </div>
        )}
        <div className="flex items-stretch gap-3 pl-4">
          {!q.prompt && <b className="-ml-4 self-center text-[15px]">{n}.</b>}
          <div className="min-w-0 flex-1">
            <EvidenceCard ev={q.evidence} />
          </div>
          <div className="flex w-48 shrink-0 flex-col items-center justify-center gap-0.5">
            <DropSlot
              sec={section.id}
              qid={q.id}
              value={value}
              dnd={dnd}
              className={({ over, waiting }) =>
                `flex h-14 w-full items-center justify-center rounded-lg transition-colors ${
                  stamp ? "" : `border-2 border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-slate-300 bg-slate-50"}`
                }`
              }
            >
              {stamp ? (
                <Stamp key={`${value}-${done}`} text={stamp} tone={!done ? "ink" : r!.correct ? "right" : "wrong"} />
              ) : (
                <span className="text-xs text-slate-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to stamp" : "drop a stamp here"}</span>
              )}
            </DropSlot>
            {done && !r!.correct && (
              <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-sm font-bold text-emerald-600">
                → {r!.expected}
              </motion.span>
            )}
          </div>
        </div>
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- sort into bins */

/** an area a card can be dropped on (or tapped, with a card picked up) */
function DropZone({
  sec,
  dnd,
  onPut,
  className,
  children,
}: {
  sec: string;
  dnd: Dnd;
  onPut: (id: string) => void;
  className: (s: { over: boolean; waiting: boolean }) => string;
  children: React.ReactNode;
}) {
  const [over, setOver] = useState(false);
  const waiting = !dnd.locked && dnd.armed?.sec === sec;
  return (
    <div
      onDragOver={(e) => {
        if (dnd.locked) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const c = readCarry(e);
        if (!dnd.locked && c?.sec === sec) onPut(c.id);
      }}
      onClick={() => {
        if (!dnd.locked && dnd.armed?.sec === sec) {
          onPut(dnd.armed.id);
          dnd.arm(null);
        }
      }}
      className={className({ over, waiting })}
    >
      {children}
    </div>
  );
}

function SortCard({ q, sec, r, dnd }: { q: Extract<Question, { kind: "sort" }>; sec: string; r?: QuestionResult; dnd: Dnd }) {
  const armed = dnd.armed?.sec === sec && dnd.armed.id === q.id;
  const done = !!r;
  return (
    <span
      role="button"
      tabIndex={dnd.locked ? -1 : 0}
      draggable={!dnd.locked}
      onDragStart={(e) => {
        e.dataTransfer.setData(DND_TYPE, JSON.stringify({ sec, id: q.id }));
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={(e) => {
        if (dnd.locked) return;
        e.stopPropagation();
        dnd.arm(armed ? null : { sec, id: q.id });
      }}
      className={`inline-flex select-none items-center gap-1.5 rounded-md border-2 bg-white px-2.5 py-1 text-sm font-bold shadow-sm transition-transform ${
        done
          ? r!.correct
            ? "border-emerald-500 text-emerald-700"
            : "border-red-500 text-red-600"
          : `border-[#16164f]/30 text-[#16164f] ${dnd.locked ? "" : "cursor-grab hover:-translate-y-0.5 active:cursor-grabbing"}`
      } ${armed ? "-translate-y-1 ring-2 ring-blue-500 ring-offset-1" : ""}`}
    >
      {r && <MiniMark r={r} explain={q.explain} />}
      <span>
        <span className={done && !r!.correct ? "line-through" : ""}>{q.text}</span>
        {done && !r!.correct && <span className="block text-[11px] font-semibold text-emerald-600">→ {r!.expected}</span>}
      </span>
    </span>
  );
}

const BIN_TONES = [
  { border: "border-indigo-300", head: "bg-indigo-600" },
  { border: "border-teal-300", head: "bg-teal-600" },
  { border: "border-amber-300", head: "bg-amber-600" },
  { border: "border-rose-300", head: "bg-rose-600" },
];

function SortBoard({
  section,
  answers,
  setAnswer,
  resultOf,
  dnd,
  seed,
}: {
  section: Section;
  answers: Answers;
  setAnswer: (id: string, v: string) => void;
  resultOf: (qid: string) => QuestionResult | undefined;
  dnd: Dnd;
  seed: string;
}) {
  const sec = `sort:${section.id}`;
  const cards = useMemo(
    () =>
      seededOrder(section.questions.length, `${seed}:${section.id}`)
        .map((i) => section.questions[i])
        .filter((q): q is Extract<Question, { kind: "sort" }> => q.kind === "sort"),
    [section, seed],
  );
  const card = (q: Extract<Question, { kind: "sort" }>) => <SortCard key={q.id} q={q} sec={sec} r={resultOf(q.id)} dnd={dnd} />;
  const loose = cards.filter((q) => !answers[q.id]);
  return (
    <div className="mt-2 space-y-2">
      {!(dnd.locked && !loose.length) && (
      <DropZone
        sec={sec}
        dnd={dnd}
        onPut={(id) => setAnswer(id, "")}
        className={({ over }) =>
          `flex min-h-[42px] flex-wrap items-center justify-center gap-2 rounded-md border-2 border-dashed px-3 py-1.5 ${over ? "border-blue-500 bg-blue-50" : "border-[#16164f]/40"}`
        }
      >
        {loose.length ? (
          loose.map(card)
        ) : (
          <span className="text-xs text-slate-400">All cards sorted — drag a card back here to undo.</span>
        )}
      </DropZone>
      )}
      {!dnd.locked && <div className="text-center text-[11px] text-slate-400">Drag each card into a bin — or tap a card, then tap a bin.</div>}
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${section.bins!.length}, minmax(0, 1fr))` }}>
        {section.bins!.map((b, i) => (
          <DropZone
            key={b.id}
            sec={sec}
            dnd={dnd}
            onPut={(id) => setAnswer(id, b.id)}
            className={({ over, waiting }) =>
              `overflow-hidden rounded-lg border-2 transition-colors ${over ? "border-blue-500 bg-blue-50" : waiting ? "cursor-pointer border-blue-300 bg-blue-50/40" : BIN_TONES[i % 4].border}`
            }
          >
            <div className={`px-2 py-1 text-center text-sm font-black text-white ${BIN_TONES[i % 4].head}`}>{b.label}</div>
            <div className="flex min-h-[78px] flex-wrap content-start justify-center gap-1.5 p-2">{cards.filter((q) => answers[q.id] === b.id).map(card)}</div>
          </DropZone>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- whose key? */

const KEY_TONE = {
  Alice: { public: "border-rose-400 bg-white text-rose-700", private: "border-rose-600 bg-rose-600 text-white" },
  Bob: { public: "border-sky-400 bg-white text-sky-700", private: "border-sky-700 bg-sky-700 text-white" },
} as const;

function KeyRow({ q, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "key" }> }) {
  const done = !!r;
  return (
    <div className="flex items-start gap-3 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        <div className="mt-1.5 grid grid-cols-4 gap-3 pl-4">
          {KEYS.map((k) => {
            const picked = value === k.id;
            const isAnswer = k.id === q.answer;
            const color = !done ? NAVY : picked ? (isAnswer ? "#059669" : "#dc2626") : "#059669";
            return (
              <Press
                key={k.id}
                type="button"
                disabled={locked}
                onClick={() => set(picked ? "" : k.id)}
                className={`relative flex items-center justify-center gap-1 rounded-full border-2 px-2 py-0.5 text-xs font-bold ${KEY_TONE[k.owner][k.type]} ${
                  locked ? "cursor-default" : "transition-transform hover:-translate-y-0.5"
                } ${done && picked && !isAnswer ? "line-through" : ""} ${done && !picked && !isAnswer ? "opacity-40" : ""}`}
              >
                {k.type === "private" ? <Lock className="h-3 w-3" /> : <KeyRound className="h-3 w-3" />}
                {k.label.replace(" key", "")}
                {(picked || (done && isAnswer)) && <PenCircle key={done ? "marked" : "pen"} color={color} dashed={done && isAnswer && !picked} />}
              </Press>
            );
          })}
        </div>
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- odd one out */

/** a pen cross over the card */
function CrossOut({ color }: { color: string }) {
  const print = usePrint();
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 40" preserveAspectRatio="none">
      {["M 8 6 L 92 34", "M 92 6 L 8 34"].map((d, i) =>
        print ? (
          <path key={d} d={d} stroke={color} strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" fill="none" />
        ) : (
          <motion.path
            key={d}
            d={d}
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            fill="none"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.22, delay: i * 0.18 }}
          />
        ),
      )}
    </svg>
  );
}

function OddRow({ q, n, value, set, r, locked, seed }: RowProps & { q: Extract<Question, { kind: "odd" }> }) {
  const order = useMemo(() => seededOrder(q.options.length, `${seed}:${q.id}`), [q, seed]);
  const done = !!r;
  return (
    <div className="py-2">
      {q.prompt && <div className="mb-1 pl-8 text-xs font-bold uppercase tracking-wide text-slate-500">{q.prompt}</div>}
    <div className="flex items-center gap-3">
      <div className="w-5 shrink-0 text-[15px] font-bold">{n}.</div>
      <div className="grid flex-1 grid-cols-4 gap-2.5">
        {order.map((i) => {
          const o = q.options[i];
          const picked = value === o.id;
          const isAnswer = o.id === q.answer;
          return (
            <Press
              key={o.id}
              type="button"
              disabled={locked}
              onClick={() => set(picked ? "" : o.id)}
              className={`relative rounded-lg border-2 bg-white px-2 py-2 text-center text-sm font-bold transition-colors ${
                done
                  ? isAnswer
                    ? "border-emerald-500 text-emerald-700"
                    : picked
                    ? "border-red-400 text-red-600"
                    : "border-slate-200 text-slate-500"
                  : picked
                  ? "border-[#16164f] text-slate-400"
                  : `border-slate-300 text-[#16164f] ${locked ? "" : "hover:border-blue-500 hover:bg-blue-50"}`
              }`}
            >
              {o.text}
              {picked && <CrossOut key={done ? "marked" : "pen"} color={!done ? "#1d4ed8" : isAnswer ? "#059669" : "#dc2626"} />}
              {done && isAnswer && !picked && <PenCircle color="#059669" dashed />}
            </Press>
          );
        })}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
    </div>
  );
}

/* ---------------------------------------------------------------- put in order */

function OrderRow({ q, n, value, set, r, locked, seed }: RowProps & { q: Extract<Question, { kind: "order" }> }) {
  const print = usePrint();
  const ids = q.steps.map((s) => s.id);
  const current = value ? value.split(",") : startOrder(ids, `${seed}:${q.id}`);
  const done = !!r;
  const [from, setFrom] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const move = (a: number, b: number) => {
    if (locked || a === b || b < 0 || b >= current.length) return;
    const next = [...current];
    const [x] = next.splice(a, 1);
    next.splice(b, 0, x);
    set(next.join(","));
  };
  const text = (id: string) => q.steps.find((s) => s.id === id)?.text ?? id;
  return (
    <div className="flex items-start gap-3 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        {q.ends && <div className="mt-1.5 pl-4 text-[11px] font-bold uppercase tracking-wide text-rose-600">▲ {q.ends[0]}</div>}
        <ol className="mt-1.5 space-y-1.5 pl-4">
          {current.map((id, i) => {
            const ok = done ? ids[i] === id : undefined;
            const tone = done ? (ok ? "#10b981" : "#ef4444") : NAVY;
            return (
              <motion.li key={id} layout={!print} transition={{ type: "spring", stiffness: 500, damping: 35 }}>
                <div
                  draggable={!locked}
                  onDragStart={(e) => {
                    setFrom(i);
                    e.dataTransfer.setData(DND_TYPE, JSON.stringify({ sec: `order:${q.id}`, id }));
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    if (locked || from === null) return;
                    e.preventDefault();
                    setOverIdx(i);
                  }}
                  onDragLeave={() => setOverIdx(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (from !== null) move(from, i);
                    setFrom(null);
                    setOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setFrom(null);
                    setOverIdx(null);
                  }}
                  className={`flex items-center gap-2 rounded-lg border-2 bg-white px-2 py-1 text-sm ${
                    done ? (ok ? "border-emerald-500" : "border-red-400") : overIdx === i ? "border-blue-500 bg-blue-50" : "border-slate-200"
                  } ${locked ? "" : "cursor-grab active:cursor-grabbing"}`}
                >
                  {print ? (
                    <SvgLabel text={String(i + 1)} w={24} h={24} rx={12} bw={0} bg={tone} fg="#fff" size={12} />
                  ) : (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white" style={{ background: tone }}>
                      {i + 1}
                    </span>
                  )}
                  <span className={`flex-1 font-medium ${value || done ? "" : "text-slate-600"}`}>{text(id)}</span>
                  {done && !ok && <span className="text-xs font-bold text-emerald-600">→ step {ids.indexOf(id) + 1}</span>}
                  {!locked && (
                    <span className="flex shrink-0">
                      <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Move up">
                        <ChevronUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(i, i + 1)}
                        disabled={i === current.length - 1}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                        aria-label="Move down"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                    </span>
                  )}
                </div>
              </motion.li>
            );
          })}
        </ol>
        {q.ends && <div className="mt-1.5 pl-4 text-[11px] font-bold uppercase tracking-wide text-sky-700">▼ {q.ends[1]}</div>}
        {!locked && !value && (
          <button type="button" onClick={() => set(current.join(","))} className="ml-4 mt-1.5 text-xs font-semibold text-blue-700 hover:underline">
            ✓ This order is my answer
          </button>
        )}
      </div>
      <MarkBox r={r} explain={q.explain} max={q.steps.length} />
    </div>
  );
}

/* ---------------------------------------------------------------- spot the evidence */

function SpotBlock({ q, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "spot" }> }) {
  const done = !!r;
  const lineCls = (id: string) => {
    const picked = value === id;
    const isAnswer = q.answer.includes(id);
    // borders, not outlines: html2canvas doesn't draw outlines in the PDF
    if (done) {
      if (isAnswer) return picked ? "border-emerald-500 bg-emerald-100" : "border-dashed border-emerald-500";
      return picked ? "border-red-500 bg-red-100 line-through" : "border-transparent opacity-60";
    }
    return picked ? "border-yellow-400 bg-yellow-200" : locked ? "border-transparent" : "border-transparent hover:bg-blue-50";
  };
  const isTable = q.frame === "table";
  const cols = isTable ? "grid-cols-[96px_1fr]" : "grid-cols-[100px_1fr]";
  return (
    <div className="py-1.5">
      <div className="mb-1.5 flex items-start gap-2">
        <div className="min-w-0 flex-1 text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        <MarkBox r={r} explain={q.explain} />
      </div>
      <div className="overflow-hidden rounded-lg border-2 border-slate-300 bg-white text-xs">
        <div className={`flex items-center gap-1.5 px-3 py-1 font-bold text-white ${isTable ? "bg-slate-700" : "bg-[#16164f]"}`}>
          {isTable ? <Database className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          {isTable ? q.title : `Certificate · ${q.title}`}
        </div>
        {isTable && q.columns && (
          <div className={`grid ${cols} gap-2 border-b bg-slate-50 px-3 py-1 font-semibold text-slate-500`}>
            <span>{q.columns[0]}</span>
            <span>{q.columns[1]}</span>
          </div>
        )}
        <div className="space-y-0.5 p-1">
          {q.lines.map((l) => (
            <Press
              key={l.id}
              type="button"
              disabled={locked}
              onClick={() => set(value === l.id ? "" : l.id)}
              className={`grid w-full ${cols} gap-2 rounded border-2 px-2 py-0.5 text-left transition-colors ${locked ? "cursor-default" : "cursor-pointer"} ${lineCls(l.id)}`}
            >
              <span className={isTable ? "font-semibold text-slate-700" : "text-slate-400"}>{l.label}</span>
              <span className="truncate font-mono font-semibold text-slate-700">{l.value}</span>
            </Press>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- label the diagram */

const NODE_ICON = { root: Landmark, intermediate: Building2, leaf: Globe, laptop: Laptop, switch: Network, server: Server, eye: Eye, brain: Brain, route: Route } as const;

function LabelNode({ q, section, value, r, dnd }: RowProps & { q: Extract<Question, { kind: "label" }> }) {
  const done = !!r;
  const word = section.pool!.find((p) => p.id === value)?.text;
  const Icon = NODE_ICON[q.icon ?? "leaf"];
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1" />
      <div className="flex w-[380px] items-center gap-3 rounded-xl border-2 border-[#16164f] bg-slate-50 px-3 py-1.5 shadow-sm">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16164f] text-white">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <DropSlot
            sec={section.id}
            qid={q.id}
            value={value}
            dnd={dnd}
            className={({ over, waiting }) =>
              `flex h-8 w-full items-center justify-center rounded-md border-2 text-sm font-bold transition-colors ${
                done
                  ? r!.correct
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-red-500 bg-red-50 text-red-600 line-through"
                  : value
                  ? `border-[#16164f]/30 bg-white ${PEN}`
                  : `border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-slate-300 bg-white"}`
              }`
            }
          >
            {word ?? <span className="text-xs font-normal text-slate-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to place" : "drop a name here"}</span>}
          </DropSlot>
          <div className="mt-0.5 text-[11px] leading-tight text-slate-500">{q.caption}</div>
        </div>
      </div>
      <div className="flex flex-1 items-center gap-2">
        {done && !r!.correct && (
          <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="text-sm font-bold text-emerald-600">
            → {r!.expected}
          </motion.span>
        )}
        <div className="flex-1" />
        <MarkBox r={r} explain={q.explain} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- tick table */

/** a round tick cell */
function TickCell({ state, onClick, locked }: { state: "empty" | "ticked" | "right" | "missed" | "wrong" | "faded"; onClick: () => void; locked: boolean }) {
  const print = usePrint();
  const look = {
    empty: { bg: "#fff", border: "#cbd5e1", fg: "#fff", mark: "", dashed: false },
    ticked: { bg: "#1d4ed8", border: "#1d4ed8", fg: "#fff", mark: "✓", dashed: false },
    right: { bg: "#10b981", border: "#10b981", fg: "#fff", mark: "✓", dashed: false },
    missed: { bg: "#fff", border: "#10b981", fg: "#10b981", mark: "✓", dashed: true },
    wrong: { bg: "#ef4444", border: "#ef4444", fg: "#fff", mark: "✗", dashed: false },
    faded: { bg: "#fff", border: "#e2e8f0", fg: "#fff", mark: "", dashed: false },
  }[state];
  if (print) return <SvgLabel text={look.mark} w={26} h={26} rx={13} bg={look.bg} border={look.border} fg={look.fg} size={13} dashed={look.dashed} />;
  return (
    <motion.button
      type="button"
      disabled={locked}
      onClick={onClick}
      animate={state === "wrong" ? { x: [0, -3, 3, -2, 2, 0] } : state === "ticked" ? { scale: [1.3, 1] } : {}}
      transition={{ duration: 0.3 }}
      className={`flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 text-sm font-black ${locked ? "cursor-default" : "hover:border-blue-500"}`}
      style={{ background: look.bg, borderColor: look.border, color: look.fg, borderStyle: look.dashed ? "dashed" : "solid" }}
    >
      {look.mark}
    </motion.button>
  );
}

function GridTable({
  section,
  answers,
  setAnswer,
  resultOf,
  locked,
}: {
  section: Section;
  answers: Answers;
  setAnswer: (id: string, v: string) => void;
  resultOf: (qid: string) => QuestionResult | undefined;
  locked: boolean;
}) {
  const cols = section.columns!;
  // long row texts (sentences) get a wider first column so rows don't wrap into tall blocks
  const long = section.questions.some((q) => q.kind === "grid" && q.text.length > 18);
  const template = `minmax(0,${long ? 2.4 : 1.3}fr) repeat(${cols.length}, minmax(0,1fr)) 92px`;
  return (
    <div className="mt-2 overflow-hidden rounded-lg border-2 border-slate-200">
      <div className="grid items-end bg-slate-50 text-[11px] font-bold leading-tight text-[#16164f]" style={{ gridTemplateColumns: template }}>
        <div className="px-3 py-1.5">{section.rowHeading ?? ""}</div>
        {cols.map((c) => (
          <div key={c.id} className="px-1 py-1.5 text-center">
            {c.label}
          </div>
        ))}
        <div />
      </div>
      {section.questions.map((q, i) => {
        if (q.kind !== "grid") return null;
        const v = answers[q.id] ?? "";
        const r = resultOf(q.id);
        return (
          <div key={q.id} className="grid items-center border-t border-slate-100 py-1" style={{ gridTemplateColumns: template }}>
            <div className="px-3 text-[15px]">
              <b>{i + 1}.</b> {q.text}
            </div>
            {cols.map((c) => {
              const picked = v === c.id;
              const isAnswer = c.id === q.answer;
              const state = !r ? (picked ? "ticked" : "empty") : isAnswer ? (picked ? "right" : "missed") : picked ? "wrong" : "faded";
              return (
                <div key={c.id} className="flex justify-center">
                  <TickCell state={state} locked={locked} onClick={() => setAnswer(q.id, picked ? "" : c.id)} />
                </div>
              );
            })}
            <div className="flex justify-end pr-2">
              <MarkBox r={r} explain={q.explain} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- verdict (court) */

const RULING_TONE = {
  green: { on: "border-emerald-600 bg-emerald-600 text-white", off: "border-emerald-400 text-emerald-700" },
  red: { on: "border-rose-600 bg-rose-600 text-white", off: "border-rose-400 text-rose-700" },
  blue: { on: "border-sky-600 bg-sky-600 text-white", off: "border-sky-400 text-sky-700" },
  violet: { on: "border-violet-600 bg-violet-600 text-white", off: "border-violet-400 text-violet-700" },
  amber: { on: "border-amber-500 bg-amber-500 text-white", off: "border-amber-400 text-amber-700" },
  orange: { on: "border-orange-600 bg-orange-600 text-white", off: "border-orange-400 text-orange-700" },
  slate: { on: "border-slate-600 bg-slate-600 text-white", off: "border-slate-400 text-slate-700" },
  teal: { on: "border-teal-600 bg-teal-600 text-white", off: "border-teal-400 text-teal-700" },
} as const;

/** the same tones as plain colours (SVG, gradients, inline styles) */
const TONE_HEX: Record<keyof typeof RULING_TONE, string> = {
  green: "#16a34a",
  red: "#dc2626",
  blue: "#2563eb",
  violet: "#7c3aed",
  amber: "#d97706",
  orange: "#ea580c",
  slate: "#475569",
  teal: "#0d9488",
};

function VerdictRow({ q, section, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "verdict" }> }) {
  const done = !!r;
  const ruling = section.choices?.find((c) => c.id === value);
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className="flex min-h-[46px] min-w-0 flex-1 items-center gap-3 rounded-lg border-2 border-amber-200 bg-amber-50/60 px-3 py-1.5">
        <div className="min-w-0 flex-1 text-[15px]">
          <b>{n}.</b> {q.text}
        </div>
        {/* with many rulings the buttons already show the pick — no room for a stamp too */}
        {ruling && section.choices!.length <= 2 && <Stamp key={`${value}-${done}`} text={ruling.label} tone={!done ? "ink" : r!.correct ? "right" : "wrong"} />}
      </div>
      <div className="flex shrink-0 gap-1.5">
        {section.choices!.map((c) => {
          const picked = value === c.id;
          const isAnswer = c.id === q.answer;
          const cls = !done
            ? picked
              ? RULING_TONE[c.tone].on
              : `bg-white ${RULING_TONE[c.tone].off} ${locked ? "" : "hover:-translate-y-0.5"}`
            : picked
            ? isAnswer
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-red-500 bg-red-500 text-white"
            : isAnswer
            ? "border-dashed border-emerald-500 bg-white text-emerald-600"
            : "border-slate-200 bg-white text-slate-300";
          return (
            <Press
              key={c.id}
              type="button"
              disabled={locked}
              onClick={() => set(picked ? "" : c.id)}
              className={`flex items-center gap-1 rounded-md border-2 px-2.5 py-1 text-xs font-black uppercase tracking-wide transition-transform ${cls}`}
            >
              <Gavel className="h-3.5 w-3.5" /> {c.label}
            </Press>
          );
        })}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- dial */

/** how far (in % from each end) the knob must go to lock an answer */
const LOCK_ZONE = 14;

/**
 * "Slide to lock": the answer only counts once the knob is pushed all the way into
 * one end's lock zone. Let go anywhere else and it springs back to the middle.
 */
function DialRow({ q, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "dial" }> }) {
  const done = !!r;
  const side = dialSide(value);
  const [drag, setDrag] = useState<number | null>(null); // live position while dragging
  const rest = side === "left" ? 0 : side === "right" ? 100 : 50;
  const pos = drag ?? rest;
  const zone = pos <= LOCK_ZONE ? "left" : pos >= 100 - LOCK_ZONE ? "right" : "";
  const commit = () => {
    if (drag === null) return;
    set(drag <= LOCK_ZONE ? "0" : drag >= 100 - LOCK_ZONE ? "100" : ""); // not far enough → back to the middle
    setDrag(null);
  };
  const pick = (s: "left" | "right") => !locked && set(side === s ? "" : s === "left" ? "0" : "100");
  const tone = (s: "left" | "right") => (s === "left" ? { hex: "#4f46e5", soft: "#eef2ff" } : { hex: "#0d9488", soft: "#f0fdfa" });
  const knob = done ? (r!.correct ? "#10b981" : "#ef4444") : side ? tone(side).hex : zone ? tone(zone).hex : "#94a3b8";
  const label = (s: "left" | "right") => {
    const chosen = side === s;
    const right = done && q.answer === s;
    const c = done ? (chosen ? (r!.correct ? "#059669" : "#dc2626") : right ? "#059669" : "#94a3b8") : chosen ? tone(s).hex : "#64748b";
    return (
      <Press
        type="button"
        disabled={locked}
        onClick={() => pick(s)}
        className={`flex items-center gap-1 rounded-md border-2 px-2 py-0.5 text-xs font-bold transition-colors ${s === "right" ? "flex-row-reverse text-right" : ""} ${locked ? "cursor-default" : "hover:bg-slate-50"}`}
        style={{
          color: c,
          borderColor: chosen || (done && right) ? c : "transparent",
          borderStyle: done && right && !chosen ? "dashed" : "solid",
          background: chosen && !done ? tone(s).soft : "transparent",
        }}
      >
        {chosen && <Lock className="h-3 w-3 shrink-0" />}
        {q[s]}
      </Press>
    );
  };
  return (
    <div className="py-2">
      <div className="mb-1 flex items-start gap-2">
        <div className="min-w-0 flex-1 text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        <MarkBox r={r} explain={q.explain} />
      </div>
      <div className="pl-5 pr-14">
        <div className="relative h-10">
          <div className="absolute inset-x-0 rounded-full" style={{ top: 15, height: 10, background: "linear-gradient(90deg,#4f46e5,#e2e8f0 50%,#0d9488)" }} />
          {/* the lock zones at both ends */}
          {(["left", "right"] as const).map((s) => (
            <div
              key={s}
              className="absolute flex items-center justify-center rounded-lg border-2 border-dashed transition-colors"
              style={{
                top: 2,
                height: 36,
                width: `${LOCK_ZONE + 4}%`,
                [s]: "-2%",
                borderColor: side === s || zone === s ? tone(s).hex : "#cbd5e1",
                background: zone === s && drag !== null ? `${tone(s).hex}22` : "transparent",
              }}
            />
          ))}
          <div className="absolute w-0.5 bg-slate-400" style={{ left: "50%", top: 10, height: 20 }} />
          <motion.div
            className="pointer-events-none absolute flex items-center justify-center rounded-full border-4 bg-white shadow-md"
            style={{ top: 4, width: 32, height: 32, marginLeft: -16, borderColor: knob }}
            initial={false}
            animate={{ left: `${pos}%`, ...(done && !r!.correct ? { x: [0, -4, 4, -2, 2, 0] } : {}) }}
            transition={drag !== null ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 26 }}
          >
            {side ? (
              <Lock className="h-4 w-4" style={{ color: knob }} />
            ) : q.knob === "fingerprint" ? (
              <Fingerprint className="h-4 w-4" style={{ color: knob }} />
            ) : (
              <MoveHorizontal className="h-4 w-4" style={{ color: knob }} />
            )}
          </motion.div>
          {!locked && (
            <input
              type="range"
              min={0}
              max={100}
              value={pos}
              onChange={(e) => setDrag(Number(e.target.value))}
              onPointerUp={commit}
              onTouchEnd={commit}
              onBlur={commit}
              onKeyDown={(e) => {
                // keyboard: one press locks that end (step-by-step moves would just spring back)
                if (e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "Home") {
                  e.preventDefault();
                  set("0");
                } else if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "End") {
                  e.preventDefault();
                  set("100");
                }
              }}
              className="absolute inset-0 h-full w-full cursor-grab opacity-0 active:cursor-grabbing"
              aria-label={q.prompt}
            />
          )}
        </div>
        <div className="mt-1 flex items-start justify-between gap-6">
          {label("left")}
          {label("right")}
        </div>
        {!done && !side && !locked && (
          <div className="mt-0.5 text-center text-[11px] text-slate-400">
            {drag !== null && !zone ? "keep going — all the way into a lock zone" : "slide the knob ALL the way to one end to lock your answer"}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- decode */

function DecodeRow({ q, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "decode" }> }) {
  const done = !!r;
  const vals = value ? value.split(",") : q.parts.map(() => "");
  const ids = q.choices.map((c) => c.id);
  const cycle = (i: number) => {
    if (locked) return;
    const next = [...vals];
    next[i] = ids[(ids.indexOf(vals[i]) + 1) % ids.length];
    set(next.join(","));
  };
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        <div className="mt-2 flex items-start justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2.5">
          {q.parts.map((p, i) => {
            const c = q.choices.find((x) => x.id === vals[i]);
            const ok = done ? vals[i] === p.answer : undefined;
            return (
              <React.Fragment key={p.text}>
                {i > 0 && <span className="pt-0.5 font-mono text-lg text-slate-500">,</span>}
                <div className="flex flex-col items-center gap-1.5">
                  <span className="font-mono text-[15px] font-bold text-amber-300">{p.text}</span>
                  <Press
                    type="button"
                    disabled={locked}
                    onClick={() => cycle(i)}
                    className={`min-w-[108px] rounded-full border-2 px-2 py-0.5 text-center text-xs font-bold transition-colors ${
                      done
                        ? ok
                          ? "border-emerald-400 bg-emerald-500 text-white"
                          : "border-red-400 bg-red-500 text-white line-through"
                        : c
                        ? "border-sky-300 bg-sky-500 text-white"
                        : `border-dashed border-slate-500 text-slate-400 ${locked ? "" : "hover:border-sky-300 hover:text-sky-200"}`
                    }`}
                  >
                    {c?.label ?? "tap to decode"}
                  </Press>
                  {done && !ok && <span className="text-[11px] font-bold text-emerald-400">→ {q.choices.find((x) => x.id === p.answer)?.label}</span>}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
      <MarkBox r={r} explain={q.explain} max={q.parts.length} />
    </div>
  );
}

/* ---------------------------------------------------------------- tick exactly N */

function MultiRow({ q, n, value, set, r, locked, seed }: RowProps & { q: Extract<Question, { kind: "multi" }> }) {
  const done = !!r;
  const order = useMemo(() => seededOrder(q.options.length, `${seed}:${q.id}`), [q, seed]);
  const ticked = value ? value.split(",").filter(Boolean) : [];
  const need = q.answers.length;
  const toggle = (id: string) => {
    if (locked) return;
    const has = ticked.includes(id);
    if (!has && ticked.length >= need) return; // exactly `need` ticks
    set((has ? ticked.filter((x) => x !== id) : [...ticked, id]).join(","));
  };
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-[15px]">
          <b>{n}.</b> {q.prompt}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 pl-4">
          {order.map((i) => {
            const o = q.options[i];
            const on = ticked.includes(o.id);
            const right = q.answers.includes(o.id);
            const state = !done ? (on ? "ticked" : "empty") : right ? (on ? "right" : "missed") : on ? "wrong" : "faded";
            const full = !on && ticked.length >= need && !done;
            return (
              <Press
                key={o.id}
                type="button"
                disabled={locked}
                onClick={() => toggle(o.id)}
                className={`flex items-center gap-2 rounded-lg border-2 bg-white px-2.5 py-1.5 text-left text-sm transition-colors ${
                  state === "ticked"
                    ? "border-blue-600 bg-blue-50"
                    : state === "right"
                    ? "border-emerald-500 bg-emerald-50"
                    : state === "missed"
                    ? "border-dashed border-emerald-500"
                    : state === "wrong"
                    ? "border-red-400 bg-red-50 line-through"
                    : state === "faded"
                    ? "border-slate-100 text-slate-400"
                    : `border-slate-200 ${full ? "opacity-50" : locked ? "" : "hover:border-blue-400"}`
                }`}
              >
                <TickBox state={state} />
                <span className="font-medium">{o.text}</span>
              </Press>
            );
          })}
        </div>
        {!locked && (
          <div className="mt-1 pl-4 text-[11px] text-slate-400">
            Ticked {ticked.length} of {need}
            {ticked.length >= need ? " — untick one to change your choice" : ""}
          </div>
        )}
      </div>
      <MarkBox r={r} explain={q.explain} max={need} />
    </div>
  );
}

/** a square tick box */
function TickBox({ state }: { state: string }) {
  const print = usePrint();
  const look =
    state === "ticked"
      ? { bg: "#1d4ed8", border: "#1d4ed8", fg: "#fff", mark: "✓", dashed: false }
      : state === "right"
      ? { bg: "#10b981", border: "#10b981", fg: "#fff", mark: "✓", dashed: false }
      : state === "missed"
      ? { bg: "#fff", border: "#10b981", fg: "#10b981", mark: "✓", dashed: true }
      : state === "wrong"
      ? { bg: "#ef4444", border: "#ef4444", fg: "#fff", mark: "✗", dashed: false }
      : { bg: "#fff", border: "#cbd5e1", fg: "#fff", mark: "", dashed: false };
  if (print) return <SvgLabel text={look.mark} w={20} h={20} rx={4} bg={look.bg} border={look.border} fg={look.fg} size={12} dashed={look.dashed} />;
  return (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 text-xs font-black"
      style={{ background: look.bg, borderColor: look.border, color: look.fg, borderStyle: look.dashed ? "dashed" : "solid" }}
    >
      {look.mark}
    </span>
  );
}

/* ---------------------------------------------------------------- mystery */

function MysteryRow({ q, value, set, r, locked, seed }: RowProps & { q: Extract<Question, { kind: "mystery" }> }) {
  const done = !!r;
  const { opt, seen } = parseMystery(value);
  const order = useMemo(() => seededOrder(q.options.length, `${seed}:${q.id}`), [q, seed]);
  const worth = Math.max(1, q.clues.length + 1 - seen);
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="space-y-1.5">
          {q.clues.map((c, i) => {
            const open = i < seen;
            if (open || done)
              return (
                <motion.div
                  key={i}
                  initial={i === 0 ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-center gap-2 rounded-lg border-2 px-2.5 py-1.5 text-sm ${open ? "border-violet-300 bg-violet-50" : "border-dashed border-slate-200 text-slate-400"}`}
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white ${open ? "bg-violet-600" : "bg-slate-300"}`}>{i + 1}</span>
                  <span className="flex-1">{c}</span>
                  {done && !open && <span className="text-[10px] font-semibold uppercase">not needed</span>}
                </motion.div>
              );
            if (i === seen)
              return (
                <Press
                  key={i}
                  type="button"
                  disabled={locked}
                  onClick={() => set(`${opt}@${seen + 1}`)}
                  className="flex w-full items-center gap-2 rounded-lg border-2 border-dashed border-violet-300 px-2.5 py-1.5 text-left text-sm font-semibold text-violet-700 hover:bg-violet-50"
                >
                  <Lock className="h-4 w-4" /> Reveal clue {i + 1}
                  <span className="ml-auto text-xs font-normal text-slate-400">the answer is then worth {worth - 1} mark{worth - 1 === 1 ? "" : "s"}</span>
                </Press>
              );
            return (
              <div key={i} className="flex items-center gap-2 rounded-lg border-2 border-dashed border-slate-200 px-2.5 py-1.5 text-sm text-slate-300">
                <Lock className="h-4 w-4" /> Clue {i + 1}
              </div>
            );
          })}
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <span className="flex items-center gap-1 text-sm font-bold text-[#16164f]">
            <Search className="h-4 w-4" /> Who am I?
          </span>
          <div className="grid flex-1 grid-cols-4 gap-3">
            {order.map((i) => {
              const o = q.options[i];
              const picked = opt === o.id;
              const isAnswer = o.id === q.answer;
              const color = !done ? NAVY : picked ? (isAnswer ? "#059669" : "#dc2626") : "#059669";
              return (
                <Press
                  key={o.id}
                  type="button"
                  disabled={locked}
                  onClick={() => set(`${picked ? "" : o.id}@${seen}`)}
                  className={`relative rounded-2xl border-2 px-2 py-0.5 text-center text-sm font-bold leading-tight ${
                    done
                      ? isAnswer
                        ? "border-emerald-500 text-emerald-700"
                        : picked
                        ? "border-red-400 text-red-600 line-through"
                        : "border-slate-200 text-slate-400"
                      : picked
                      ? "border-[#16164f] bg-[#16164f] text-white"
                      : `border-[#16164f]/40 text-[#16164f] ${locked ? "" : "hover:bg-blue-50"}`
                  }`}
                >
                  {o.text}
                  {(picked || (done && isAnswer)) && <PenCircle key={done ? "marked" : "pen"} color={color} dashed={done && isAnswer && !picked} />}
                </Press>
              );
            })}
          </div>
        </div>
        {!done && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" /> A right answer now is worth{" "}
            <b className="text-[#16164f]">
              {worth} mark{worth === 1 ? "" : "s"}
            </b>
          </div>
        )}
      </div>
      <MarkBox r={r} explain={q.explain} max={q.clues.length} />
    </div>
  );
}

/* ---------------------------------------------------------------- spot the error */

function WrongWordRow({ q, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "wrongword" }> }) {
  const done = !!r;
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className="min-w-0 flex-1 text-[15px] leading-8">
        <b>{n}.</b>{" "}
        {q.parts.map((p, i) => {
          if (typeof p === "string") return <span key={i}>{p}</span>;
          const picked = value === p.id;
          const isWrong = p.id === q.answer;
          const cls = !done
            ? picked
              ? "border-red-400 bg-red-50 text-red-600 line-through decoration-2"
              : `border-slate-300 bg-slate-50 text-[#16164f] ${locked ? "" : "hover:border-blue-500 hover:bg-blue-50"}`
            : isWrong
            ? picked
              ? "border-emerald-500 bg-emerald-50 text-emerald-700 line-through decoration-2"
              : "border-dashed border-emerald-500 text-emerald-700 line-through decoration-2"
            : picked
            ? "border-red-500 bg-red-100 text-red-600"
            : "border-slate-200 text-slate-500";
          return (
            <Press
              key={p.id}
              type="button"
              disabled={locked}
              onClick={() => set(picked ? "" : p.id)}
              className={`mx-0.5 inline-block rounded-md border-2 px-1.5 font-semibold leading-6 transition-colors ${cls}`}
            >
              {p.word}
            </Press>
          );
        })}
        {done && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-xs font-semibold leading-5 text-emerald-700">
            ✎ Fix: “{(q.parts.find((p) => typeof p !== "string" && p.id === q.answer) as { word: string }).word}” is wrong — {q.fix}
          </motion.div>
        )}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- complete the diagram */

function FlowNode({ text }: { text: string }) {
  return <span className="whitespace-nowrap rounded-md border-2 border-[#16164f]/25 bg-slate-50 px-2 py-0.5 text-xs font-bold text-[#16164f]">{text}</span>;
}

function FlowCard({ q, section, n, value, r, dnd }: RowProps & { q: Extract<Question, { kind: "flow" }> }) {
  const done = !!r;
  const word = section.pool!.find((p) => p.id === value)?.text;
  return (
    <div className="flex items-center gap-3 rounded-lg border-2 border-slate-200 bg-white px-3 py-2">
      <span className="w-5 shrink-0 text-sm font-bold">{n}.</span>
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="flex flex-col items-end gap-0.5">
          {q.from.map((t) => (
            <FlowNode key={t} text={t} />
          ))}
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
        <DropSlot
          sec={section.id}
          qid={q.id}
          value={value}
          dnd={dnd}
          className={({ over, waiting }) =>
            `flex h-9 min-w-[8.5rem] items-center justify-center rounded-md border-2 px-2 text-xs font-black transition-colors ${
              done
                ? r!.correct
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : "border-red-500 bg-red-50 text-red-600 line-through"
                : value
                ? "border-orange-400 bg-white text-[#16164f]"
                : `border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-orange-400 bg-orange-50"}`
            }`
          }
        >
          {word ?? <span className="font-normal text-orange-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to place" : "drop here"}</span>}
        </DropSlot>
        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
        <div className="flex flex-col items-start gap-0.5">
          {q.to.map((t) => (
            <FlowNode key={t} text={t} />
          ))}
        </div>
      </div>
      <div className="min-w-0 flex-1 text-xs leading-snug text-slate-500">
        {q.caption}
        {done && !r!.correct && <div className="font-bold text-emerald-600">→ {r!.expected}</div>}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- connect with lines */

function ConnectBoard({
  section,
  answers,
  setAnswer,
  resultOf,
  locked,
}: {
  section: Section;
  answers: Answers;
  setAnswer: (id: string, v: string) => void;
  resultOf: (qid: string) => QuestionResult | undefined;
  locked: boolean;
}) {
  const print = usePrint();
  const box = useRef<HTMLDivElement>(null);
  const termDots = useRef<Record<string, HTMLSpanElement | null>>({});
  const defDots = useRef<Record<string, HTMLSpanElement | null>>({});
  const [armed, setArmed] = useState<string | null>(null);
  const [lines, setLines] = useState<{ key: string; d: string; color: string; dashed: boolean }[]>([]);
  const terms = section.questions.filter((q): q is Extract<Question, { kind: "connect" }> => q.kind === "connect");
  const pool = section.pool!;
  const resultsKey = terms.map((q) => `${answers[q.id] ?? ""}:${resultOf(q.id)?.correct ?? "-"}`).join("|");

  // dot centre in the board's own (unscaled) coordinates — offsets ignore the zoom transform
  const centre = (el: HTMLElement | null | undefined) => {
    if (!el || !box.current) return null;
    let x = el.offsetWidth / 2;
    let y = el.offsetHeight / 2;
    let node: HTMLElement | null = el;
    while (node && node !== box.current) {
      x += node.offsetLeft;
      y += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    return node ? { x, y } : null;
  };

  useLayoutEffect(() => {
    const draw = () => {
      const out: { key: string; d: string; color: string; dashed: boolean }[] = [];
      const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => `M ${a.x} ${a.y} C ${a.x + 45} ${a.y}, ${b.x - 45} ${b.y}, ${b.x} ${b.y}`;
      for (const q of terms) {
        const v = answers[q.id];
        const r = resultOf(q.id);
        const a = centre(termDots.current[q.id]);
        if (!a) continue;
        if (v) {
          const b = centre(defDots.current[v]);
          if (b) out.push({ key: `${q.id}-${v}`, d: curve(a, b), color: !r ? "#1d4ed8" : r.correct ? "#10b981" : "#ef4444", dashed: false });
        }
        if (r && !r.correct) {
          const b = centre(defDots.current[q.answer]);
          if (b) out.push({ key: `${q.id}-fix`, d: curve(a, b), color: "#10b981", dashed: true });
        }
      }
      setLines(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsKey]);

  const pickDef = (defId: string) => {
    if (locked || !armed) return;
    if (answers[armed] === defId) setAnswer(armed, "");
    else {
      for (const q of terms) if (q.id !== armed && answers[q.id] === defId) setAnswer(q.id, ""); // one line per description
      setAnswer(armed, defId);
    }
    setArmed(null);
  };

  return (
    <div className="mt-2">
      <div ref={box} className="relative grid grid-cols-[minmax(0,0.95fr)_70px_minmax(0,1.7fr)] items-start">
        <div className="space-y-2">
          {terms.map((q, i) => {
            const r = resultOf(q.id);
            const on = armed === q.id;
            return (
              <div key={q.id} className="flex items-center gap-2">
                <MarkBox r={r} explain={q.explain} />
                <Press
                  type="button"
                  disabled={locked}
                  onClick={() => setArmed(on ? null : q.id)}
                  className={`flex min-h-[38px] flex-1 items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-1 text-left text-sm font-bold transition-colors ${
                    r
                      ? r.correct
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-red-400 bg-red-50 text-red-600"
                      : on
                      ? "border-blue-600 bg-blue-600 text-white"
                      : answers[q.id]
                      ? "border-blue-300 bg-blue-50 text-[#16164f]"
                      : `border-slate-300 bg-white text-[#16164f] ${locked ? "" : "hover:border-blue-400"}`
                  }`}
                >
                  <span>
                    {i + 1}. {q.term}
                  </span>
                  <span
                    ref={(el) => {
                      termDots.current[q.id] = el;
                    }}
                    className={`h-3 w-3 shrink-0 rounded-full border-2 ${on ? "border-white bg-white" : "border-current bg-white"}`}
                  />
                </Press>
              </div>
            );
          })}
        </div>
        <div />
        <div className="space-y-2">
          {pool.map((p, i) => {
            const usedBy = terms.find((q) => answers[q.id] === p.id);
            return (
              <Press
                key={p.id}
                type="button"
                disabled={locked}
                onClick={() => pickDef(p.id)}
                className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg border-2 px-2 py-1 text-left text-[13px] leading-snug transition-colors ${
                  armed && !locked ? "cursor-pointer border-blue-300 bg-blue-50/50 hover:border-blue-500" : usedBy ? "border-blue-200 bg-white" : "border-slate-200 bg-white"
                }`}
              >
                <span
                  ref={(el) => {
                    defDots.current[p.id] = el;
                  }}
                  className="h-3 w-3 shrink-0 rounded-full border-2 border-[#16164f] bg-white"
                />
                <b className="text-[#16164f]">{LETTERS[i]}</b>
                <span>{p.text}</span>
              </Press>
            );
          })}
        </div>
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {lines.map((l) =>
            print ? (
              <path key={l.key} d={l.d} fill="none" stroke={l.color} strokeWidth={2.5} strokeDasharray={l.dashed ? "5 4" : undefined} strokeLinecap="round" />
            ) : (
              <motion.path
                key={l.key}
                d={l.d}
                fill="none"
                stroke={l.color}
                strokeWidth={2.5}
                strokeDasharray={l.dashed ? "5 4" : undefined}
                strokeLinecap="round"
                initial={{ pathLength: l.dashed ? 1 : 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.35 }}
              />
            ),
          )}
        </svg>
      </div>
      {!locked && (
        <div className="mt-1.5 text-center text-[11px] text-slate-400">
          {armed ? "Now click its match on the right." : "Click an item on the left, then its match on the right. Click an item again to change its line."}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- flip cards */

function FlipCard({ q, section, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "flip" }> }) {
  const print = usePrint();
  const done = !!r;
  const sides = section.choices!;
  const side = sides.find((s) => s.id === value);
  const hex = side ? TONE_HEX[side.tone] : "#94a3b8";
  const cycle = () => {
    if (locked) return;
    const i = sides.findIndex((s) => s.id === value);
    set(sides[(i + 1) % sides.length].id);
  };
  const card = (
    <div
      className="flex h-full min-h-[88px] flex-col overflow-hidden rounded-xl border-2 bg-white shadow-sm"
      style={{ borderColor: done ? (r!.correct ? "#10b981" : "#ef4444") : side ? hex : "#cbd5e1" }}
    >
      <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-white" style={{ background: hex }}>
        <span>{side ? side.label : "Tap to flip"}</span>
        <span className="opacity-70">{n}</span>
      </div>
      <div
        className={`flex flex-1 items-center px-3 py-2 leading-snug text-slate-800 ${q.text.includes("\n") ? "whitespace-pre-line font-mono text-[11px] font-semibold" : "text-sm font-semibold"}`}
      >
        {q.text}
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-1">
      <Press type="button" disabled={locked} onClick={cycle} className={`block h-full w-full text-left ${locked ? "cursor-default" : "cursor-pointer"}`} style={{ perspective: 800 }}>
        {print ? (
          card
        ) : (
          <motion.div key={value || "none"} initial={{ rotateY: value ? -90 : 0 }} animate={{ rotateY: 0 }} transition={{ duration: 0.28 }} whileHover={locked ? undefined : { y: -2 }} className="h-full">
            {card}
          </motion.div>
        )}
      </Press>
      <div className="flex items-center justify-end gap-2">
        {done && !r!.correct && <span className="text-[11px] font-bold text-emerald-600">→ {r!.expected}</span>}
        <MarkBox r={r} explain={q.explain} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- swipe deck */

function SwipeDeck({
  section,
  answers,
  setAnswer,
  resultOf,
  locked,
  seed,
}: {
  section: Section;
  answers: Answers;
  setAnswer: (id: string, v: string) => void;
  resultOf: (qid: string) => QuestionResult | undefined;
  locked: boolean;
  seed: string;
}) {
  const [left, right] = section.choices!;
  const cards = useMemo(
    () =>
      seededOrder(section.questions.length, `${seed}:${section.id}`)
        .map((i) => section.questions[i])
        .filter((q): q is Extract<Question, { kind: "swipe" }> => q.kind === "swipe"),
    [section, seed],
  );
  const pending = cards.filter((q) => !answers[q.id]);
  const top = pending[0];
  const [dir, setDir] = useState(1);
  const decide = (qid: string, side: string) => {
    if (locked) return;
    setDir(side === left.id ? -1 : 1);
    setAnswer(qid, side);
  };

  const pile = (c: typeof left) => (
    <div className="overflow-hidden rounded-xl border-2" style={{ borderColor: TONE_HEX[c.tone] }}>
      <div className="flex items-center justify-between px-2.5 py-1 text-sm font-black text-white" style={{ background: TONE_HEX[c.tone] }}>
        <span>{c.label}</span>
        <span className="text-xs opacity-80">{cards.filter((q) => answers[q.id] === c.id).length}</span>
      </div>
      <div className="min-h-[118px] space-y-1.5 p-2">
        {cards
          .filter((q) => answers[q.id] === c.id)
          .map((q) => {
            const r = resultOf(q.id);
            return (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, x: c.id === left.id ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => !locked && setAnswer(q.id, "")}
                title={locked ? undefined : "Click to put it back in the deck"}
                className={`flex items-center gap-1.5 rounded-md border-2 bg-white px-2 py-1 text-xs font-semibold ${
                  r ? (r.correct ? "border-emerald-500 text-emerald-700" : "border-red-400 text-red-600") : `border-slate-200 text-slate-700 ${locked ? "" : "cursor-pointer hover:border-blue-400"}`
                }`}
              >
                {r && <MiniMark r={r} explain={q.explain} />}
                <span className="min-w-0 flex-1">
                  <span className={r && !r.correct ? "line-through" : ""}>{q.text}</span>
                  {r && !r.correct && <span className="block text-[10px] font-bold text-emerald-600">→ {r.expected}</span>}
                </span>
              </motion.div>
            );
          })}
      </div>
    </div>
  );

  return (
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_200px_minmax(0,1fr)] items-start gap-3">
      {pile(left)}
      <div className="flex flex-col items-center">
        <div className="relative h-[112px] w-full">
          {pending.slice(1, 3).map((q, i) => (
            <div key={q.id} className="absolute inset-0 rounded-xl border-2 border-slate-200 bg-slate-50" style={{ transform: `translateY(${(i + 1) * 5}px) scale(${1 - (i + 1) * 0.04})`, zIndex: -i }} />
          ))}
          <AnimatePresence custom={dir}>
            {top && !locked && (
              <motion.div
                key={top.id}
                custom={dir}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.7}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -70) decide(top.id, left.id);
                  else if (info.offset.x > 70) decide(top.id, right.id);
                }}
                initial={{ scale: 0.92, opacity: 0, y: 6 }}
                animate={{ scale: 1, opacity: 1, y: 0, x: 0, rotate: 0 }}
                exit={{ x: dir * 240, rotate: dir * 16, opacity: 0, transition: { duration: 0.28 } }}
                whileDrag={{ scale: 1.04 }}
                className="absolute inset-0 z-10 flex cursor-grab items-center justify-center rounded-xl border-2 border-[#16164f] bg-white p-3 text-center text-sm font-bold leading-snug text-[#16164f] shadow-lg active:cursor-grabbing"
              >
                {top.text}
              </motion.div>
            )}
          </AnimatePresence>
          {(!top || locked) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 text-xs font-semibold text-slate-400">
              <Layers className="mb-1 h-5 w-5" />
              {top ? `${pending.length} card${pending.length > 1 ? "s" : ""} not sorted` : "All cards sorted"}
            </div>
          )}
        </div>
        {top && !locked && (
          <>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => decide(top.id, left.id)}
                className={`flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-black ${RULING_TONE[left.tone].off} bg-white hover:-translate-x-0.5`}
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {left.label}
              </button>
              <button
                type="button"
                onClick={() => decide(top.id, right.id)}
                className={`flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-black ${RULING_TONE[right.tone].off} bg-white hover:translate-x-0.5`}
              >
                {right.label} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-1 text-center text-[11px] text-slate-400">
              {pending.length} left — drag the card left or right. Click a sorted card to undo.
            </div>
          </>
        )}
      </div>
      {pile(right)}
    </div>
  );
}

/* ---------------------------------------------------------------- scale */

function ScaleRow({ q, section, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "scale" }> }) {
  const done = !!r;
  const stops = section.choices!;
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className="min-w-0 flex-1 text-[15px]">
        <b>{n}.</b> {q.text}
      </div>
      <div className="w-[300px] shrink-0 px-9">
        <div className="relative h-[48px]">
          <div
            className="absolute inset-x-0 rounded-full"
            style={{ top: 11, height: 6, background: `linear-gradient(90deg, ${stops.map((s) => TONE_HEX[s.tone]).join(", ")})`, opacity: 0.35 }}
          />
          <div className="absolute inset-x-0 top-0 flex justify-between">
            {stops.map((s) => {
              const picked = value === s.id;
              const isAnswer = s.id === q.answer;
              const hex = TONE_HEX[s.tone];
              const ring = done ? (isAnswer ? "#10b981" : picked ? "#ef4444" : "#e2e8f0") : picked ? hex : "#cbd5e1";
              const fill = done ? (picked ? (isAnswer ? "#10b981" : "#ef4444") : "#fff") : picked ? hex : "#fff";
              return (
                <Press key={s.id} type="button" disabled={locked} onClick={() => set(picked ? "" : s.id)} className="relative flex w-0 flex-col items-center">
                  <motion.span
                    animate={picked && !done ? { scale: [1.35, 1] } : done && picked && !isAnswer ? { x: [0, -3, 3, -2, 2, 0] } : {}}
                    transition={{ duration: 0.3 }}
                    className={`block h-7 w-7 shrink-0 rounded-full border-[3px] ${locked ? "" : "cursor-pointer hover:scale-110"}`}
                    style={{ borderColor: ring, background: fill, borderStyle: done && isAnswer && !picked ? "dashed" : "solid" }}
                  />
                  <span className="mt-1 whitespace-nowrap text-xs font-bold" style={{ color: picked || (done && isAnswer) ? (done ? (isAnswer ? "#059669" : "#dc2626") : hex) : "#94a3b8" }}>
                    {s.label}
                  </span>
                </Press>
              );
            })}
          </div>
        </div>
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- gauge */

function GaugeCard({ q, section, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "gauge" }> }) {
  const print = usePrint();
  const done = !!r;
  const zones = section.choices!;
  const N = zones.length;
  const cx = 70;
  const cy = 68;
  const R = 52;
  const at = (deg: number, rad = R) => [cx + rad * Math.cos((deg * Math.PI) / 180), cy - rad * Math.sin((deg * Math.PI) / 180)];
  const idx = zones.findIndex((z) => z.id === value);
  const angle = idx >= 0 ? 180 - ((idx + 0.5) * 180) / N : 90;
  const [nx, ny] = at(angle, R - 16);
  // grey until a zone is picked, so the needle never hints at an answer
  const needleColor = done ? (r!.correct ? "#10b981" : "#ef4444") : idx >= 0 ? "#16164f" : "#cbd5e1";
  const chosen = zones[idx];
  return (
    <div className="flex flex-col items-center rounded-xl border-2 border-slate-200 bg-white px-2 pb-2 pt-1.5">
      <div className="text-xs font-bold text-slate-500">
        CVSS <span className="text-xl font-black text-[#16164f]">{q.text}</span>
      </div>
      <svg width={140} height={78} viewBox="0 0 140 78" className="block">
        {zones.map((z, i) => {
          const [x1, y1] = at(180 - (i * 180) / N - 1.5);
          const [x2, y2] = at(180 - ((i + 1) * 180) / N + 1.5);
          return (
            <path
              key={z.id}
              d={`M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`}
              fill="none"
              stroke={TONE_HEX[z.tone]}
              strokeWidth={16}
              opacity={idx < 0 || idx === i ? 1 : 0.3}
              onClick={() => !locked && set(value === z.id ? "" : z.id)}
              style={{ cursor: locked ? "default" : "pointer" }}
            />
          );
        })}
        {print ? (
          <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={needleColor} strokeWidth={3.5} strokeLinecap="round" />
        ) : (
          <motion.line x1={cx} y1={cy} initial={false} animate={{ x2: nx, y2: ny }} transition={{ type: "spring", stiffness: 160, damping: 12 }} stroke={needleColor} strokeWidth={3.5} strokeLinecap="round" />
        )}
        <circle cx={cx} cy={cy} r={6} fill={needleColor} />
      </svg>
      <div className="grid w-full grid-cols-2 gap-1">
        {zones.map((z) => (
          <Press
            key={z.id}
            type="button"
            disabled={locked}
            onClick={() => set(value === z.id ? "" : z.id)}
            className="rounded px-1 py-0.5 text-center text-[11px] font-bold"
            style={{ color: TONE_HEX[z.tone], background: value === z.id ? `${TONE_HEX[z.tone]}22` : "transparent", outline: "none" }}
          >
            {z.label}
          </Press>
        ))}
      </div>
      <div className="mt-1 flex items-center gap-1.5">
        {done && !r!.correct ? <span className="text-xs font-bold text-emerald-600">→ {r!.expected}</span> : <span className="text-xs font-semibold text-slate-400">{chosen ? "" : locked ? "" : "click a zone"}</span>}
        <MarkBox r={r} explain={q.explain} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- site map */

/** the drawing behind the "pin" questions: a fenced site with a car park, an office and a server room */
function SiteDrawing() {
  return (
    <svg viewBox="0 0 700 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <rect width="700" height="300" fill="#e8f5e4" />
      {/* road */}
      <rect y="262" width="700" height="38" fill="#94a3b8" />
      <line x1="0" y1="281" x2="700" y2="281" stroke="#fff" strokeWidth="2" strokeDasharray="14 10" />
      {/* driveway to the gate */}
      <rect x="330" y="168" width="60" height="94" fill="#cbd5e1" />
      {/* fence with a gate gap */}
      <path d="M 320 250 L 14 250 L 14 10 L 686 10 L 686 250 L 400 250" fill="none" stroke="#475569" strokeWidth="3" strokeDasharray="3 5" />
      <line x1="320" y1="244" x2="320" y2="256" stroke="#475569" strokeWidth="4" />
      <line x1="400" y1="244" x2="400" y2="256" stroke="#475569" strokeWidth="4" />
      {/* car park */}
      <rect x="32" y="34" width="168" height="196" fill="#e2e8f0" stroke="#94a3b8" />
      {[70, 106, 142, 178].map((y) => (
        <line key={y} x1="32" y1={y} x2="96" y2={y} stroke="#fff" strokeWidth="2" />
      ))}
      {[70, 106, 142, 178].map((y) => (
        <line key={`r${y}`} x1="136" y1={y} x2="200" y2={y} stroke="#fff" strokeWidth="2" />
      ))}
      <text x="116" y="222" textAnchor="middle" fontSize="12" fontWeight="700" fill="#64748b">
        CAR PARK
      </text>
      {/* office */}
      <rect x="240" y="30" width="320" height="138" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
      <text x="330" y="112" textAnchor="middle" fontSize="14" fontWeight="800" fill="#334155">
        HEAD OFFICE
      </text>
      {/* server room */}
      <rect x="452" y="34" width="104" height="66" fill="#1e293b" />
      {[46, 58, 70, 82].map((y) => (
        <line key={y} x1="466" y1={y} x2="500" y2={y} stroke="#22d3ee" strokeWidth="3" />
      ))}
      <text x="530" y="72" textAnchor="middle" fontSize="10" fontWeight="800" fill="#e2e8f0">
        SERVER
      </text>
      <text x="530" y="84" textAnchor="middle" fontSize="10" fontWeight="800" fill="#e2e8f0">
        ROOM
      </text>
      {/* entrance */}
      <rect x="344" y="160" width="32" height="10" fill="#0ea5e9" />
      {/* trees */}
      {[
        [620, 60],
        [640, 130],
        [600, 200],
        [230, 210],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="16" fill="#86efac" stroke="#22c55e" />
      ))}
    </svg>
  );
}

/** the BIA timeline: last backup → disaster → systems back → work back → the survival limit */
function BiaDrawing() {
  const y = 170;
  const mark = (x: number, color: string, label: string, sub?: string, dashed?: boolean) => (
    <g key={label}>
      <line x1={x} y1={y - 18} x2={x} y2={y + 18} stroke={color} strokeWidth={3} strokeDasharray={dashed ? "5 4" : undefined} />
      <text x={x} y={y + 36} textAnchor="middle" fontSize={11} fontWeight={800} fill={color}>
        {label}
      </text>
      {sub && (
        <text x={x} y={y + 50} textAnchor="middle" fontSize={10} fill="#64748b">
          {sub}
        </text>
      )}
    </g>
  );
  const span = (x1: number, x2: number, yy: number, color: string) => (
    <path d={`M ${x1} ${yy + 10} L ${x1} ${yy} L ${x2} ${yy} L ${x2} ${yy + 10}`} fill="none" stroke={color} strokeWidth={2.5} />
  );
  return (
    <svg viewBox="0 0 700 250" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <rect width="700" height="250" fill="#f8fafc" />
      {/* time axis */}
      <line x1="40" y1={y} x2="672" y2={y} stroke="#334155" strokeWidth={3} />
      <path d={`M 672 ${y - 7} L 686 ${y} L 672 ${y + 7} Z`} fill="#334155" />
      <text x="682" y={y + 22} textAnchor="end" fontSize={10} fill="#64748b">
        time →
      </text>
      {/* the spans the student labels */}
      {span(110, 300, 118, "#6366f1")}
      {span(300, 470, 118, "#0ea5e9")}
      {span(470, 610, 118, "#14b8a6")}
      {span(300, 625, 52, "#dc2626")}
      {/* points on the timeline */}
      {mark(110, "#6366f1", "Last backup")}
      {mark(470, "#0ea5e9", "Systems back")}
      {mark(610, "#14b8a6", "Work back", "to normal")}
      {mark(625, "#dc2626", "", undefined, true)}
      <text x={632} y={42} textAnchor="start" fontSize={9} fontWeight={700} fill="#dc2626">
        LIMIT
      </text>
      {/* the disaster */}
      <circle cx={300} cy={y} r={16} fill="#dc2626" />
      <path d={`M 303 ${y - 11} L 293 ${y + 2} L 300 ${y + 2} L 297 ${y + 11} L 307 ${y - 2} L 300 ${y - 2} Z`} fill="#fff" />
      <text x={300} y={y + 36} textAnchor="middle" fontSize={11} fontWeight={900} fill="#dc2626">
        DISASTER
      </text>
    </svg>
  );
}

function PinBoard({
  section,
  answers,
  resultOf,
  dnd,
}: {
  section: Section;
  answers: Answers;
  resultOf: (qid: string) => QuestionResult | undefined;
  dnd: Dnd;
}) {
  const pins = section.questions.filter((q): q is Extract<Question, { kind: "pin" }> => q.kind === "pin");
  const word = (id: string) => section.pool!.find((p) => p.id === id)?.text;
  return (
    <div className="mt-2">
      <div className={`relative overflow-hidden rounded-lg border-2 border-slate-300 ${section.map === "bia" ? "h-[250px]" : "h-[300px]"}`}>
        {section.map === "bia" ? <BiaDrawing /> : <SiteDrawing />}
        {pins.map((q, i) => {
          const v = answers[q.id] ?? "";
          const r = resultOf(q.id);
          return (
            <div key={q.id} className="absolute flex items-center gap-1" style={{ left: `${q.x}%`, top: `${q.y}%`, transform: "translate(-50%, -50%)" }}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f7861e] text-xs font-black text-white shadow ring-2 ring-white">{i + 1}</span>
              <DropSlot
                sec={section.id}
                qid={q.id}
                value={v}
                dnd={dnd}
                className={({ over, waiting }) =>
                  `flex h-7 ${section.map === "bia" ? "min-w-[4.5rem]" : "min-w-[7.5rem]"} items-center justify-center rounded-md border-2 px-1.5 text-[11px] font-black shadow-sm transition-colors ${
                    r
                      ? r.correct
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-red-500 bg-red-50 text-red-600 line-through"
                      : v
                      ? "border-[#16164f] bg-white text-[#16164f]"
                      : `border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-[#f7861e] bg-white/90"}`
                  }`
                }
              >
                {word(v) ?? <span className="font-normal text-slate-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to place" : "drop here"}</span>}
              </DropSlot>
            </div>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-1 gap-1">
        {pins.map((q, i) => {
          const r = resultOf(q.id);
          return (
            <div key={q.id} className="flex items-center gap-2 text-sm">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f7861e] text-[11px] font-black text-white">{i + 1}</span>
              <span className="flex-1">{q.caption}</span>
              {r && !r.correct && <span className="text-xs font-bold text-emerald-600">→ {r.expected}</span>}
              <MarkBox r={r} explain={q.explain} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- control panel (toggles) */

/** an ON / OFF switch; "" = not set yet (knob in the middle) */
function Switch({ value, onClick, locked, ring }: { value: string; onClick: () => void; locked: boolean; ring?: string }) {
  const print = usePrint();
  const x = value === "on" ? 22 : value === "off" ? 2 : 12;
  const bg = value === "on" ? "#10b981" : value === "off" ? "#475569" : "#334155";
  // an unset switch has a grey knob, so it never looks like ON
  const knobBg = value ? "#ffffff" : "#94a3b8";
  const knob = <span className="absolute top-[2px] block h-5 w-5 rounded-full shadow" style={{ left: x, background: knobBg }} />;
  return (
    <Press
      type="button"
      disabled={locked}
      onClick={onClick}
      aria-label={value ? `Switch is ${value}` : "Switch not set"}
      className={`relative block h-6 w-11 shrink-0 rounded-full border-2 ${locked ? "cursor-default" : "cursor-pointer"}`}
      style={{ background: bg, borderColor: ring ?? (value ? bg : "#64748b"), borderStyle: value ? "solid" : "dashed" }}
    >
      {print ? (
        knob
      ) : (
        <motion.span
          className="absolute top-[2px] block h-5 w-5 rounded-full shadow"
          style={{ background: knobBg }}
          initial={false}
          animate={{ left: x }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      )}
    </Press>
  );
}

function ToggleBoard({
  section,
  answers,
  setAnswer,
  resultOf,
  locked,
}: {
  section: Section;
  answers: Answers;
  setAnswer: (id: string, v: string) => void;
  resultOf: (qid: string) => QuestionResult | undefined;
  locked: boolean;
}) {
  const rows = section.questions.filter((q): q is Extract<Question, { kind: "toggle" }> => q.kind === "toggle");
  return (
    <div className="mt-2 overflow-hidden rounded-xl border-2 border-slate-700 bg-slate-900 text-slate-100 shadow-md">
      <div className="flex items-center gap-2 border-b border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold">
        <Settings className="h-3.5 w-3.5 text-slate-400" /> {section.device ?? "Settings"}
        <span className="ml-auto flex gap-1">
          {["#ef4444", "#f59e0b", "#22c55e"].map((c) => (
            <span key={c} className="block h-2.5 w-2.5 rounded-full" style={{ background: c }} />
          ))}
        </span>
      </div>
      {rows.map((q, i) => {
        const v = answers[q.id] ?? "";
        const r = resultOf(q.id);
        const next = v === "on" ? "off" : "on";
        return (
          <div key={q.id} className="flex items-center gap-3 border-t border-slate-800 px-3 py-1.5 first:border-t-0">
            <span className="w-5 text-sm font-bold text-slate-500">{i + 1}.</span>
            <span className="flex-1 text-sm font-semibold">{q.text}</span>
            {r && !r.correct && <span className="text-[11px] font-bold text-emerald-400">should be {q.answer.toUpperCase()}</span>}
            <span className={`w-8 text-right text-[11px] font-black ${v === "on" ? "text-emerald-400" : v === "off" ? "text-slate-400" : "text-slate-600"}`}>{v ? v.toUpperCase() : "—"}</span>
            <Switch value={v} locked={locked} onClick={() => setAnswer(q.id, next)} ring={r ? (r.correct ? "#34d399" : "#f87171") : undefined} />
            <MarkBox r={r} explain={q.explain} />
          </div>
        );
      })}
      {!locked && <div className="border-t border-slate-800 px-3 py-1 text-center text-[11px] text-slate-500">Click a switch to turn it ON or OFF. Every switch must be set.</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- upgrade the protocol */

function UpgradeRow({ q, section, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "upgrade" }> }) {
  const print = usePrint();
  const done = !!r;
  const fixed = !!value && (!done || r!.correct);
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className="w-5 shrink-0 text-[15px] font-bold">{n}.</span>
      <span
        className={`flex w-28 shrink-0 items-center gap-1.5 rounded-md border-2 px-2 py-1 text-sm font-black ${
          fixed ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-red-400 bg-red-50 text-red-600"
        }`}
      >
        {print ? (
          fixed ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />
        ) : (
          <motion.span key={fixed ? "locked" : "open"} initial={{ rotate: fixed ? -40 : 0, scale: fixed ? 1.5 : 1 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 14 }}>
            {fixed ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          </motion.span>
        )}
        {q.text}
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
      <div className="flex flex-1 flex-wrap gap-1.5">
        {section.choices!.map((c) => {
          const picked = value === c.id;
          const isAnswer = c.id === q.answer;
          const cls = !done
            ? picked
              ? "border-emerald-600 bg-emerald-600 text-white"
              : `border-slate-300 bg-white text-slate-600 ${locked ? "" : "hover:border-emerald-500 hover:text-emerald-700"}`
            : picked
            ? isAnswer
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-red-500 bg-red-500 text-white line-through"
            : isAnswer
            ? "border-dashed border-emerald-500 bg-white text-emerald-600"
            : "border-slate-200 bg-white text-slate-300";
          return (
            <Press key={c.id} type="button" disabled={locked} onClick={() => set(picked ? "" : c.id)} className={`rounded-full border-2 px-2.5 py-0.5 text-xs font-black transition-colors ${cls}`}>
              {c.label}
            </Press>
          );
        })}
      </div>
      <MarkBox r={r} explain={q.explain} />
    </div>
  );
}

/* ---------------------------------------------------------------- lifecycle wheel */

/** a word slot used by the wheel and the matrix */
function PoolSlot({ section, q, value, r, dnd, wide }: { section: Section; q: Question; value: string; r?: QuestionResult; dnd: Dnd; wide?: boolean }) {
  const word = section.pool!.find((p) => p.id === value)?.text;
  return (
    <DropSlot
      sec={section.id}
      qid={q.id}
      value={value}
      dnd={dnd}
      className={({ over, waiting }) =>
        `flex h-8 ${wide ? "w-full" : "w-[124px]"} items-center justify-center rounded-md border-2 bg-white px-1.5 text-center text-[12px] font-black leading-tight shadow-sm transition-colors ${
          r
            ? r.correct
              ? "border-emerald-500 bg-emerald-50 text-emerald-700"
              : "border-red-500 bg-red-50 text-red-600 line-through"
            : value
            ? "border-[#16164f] text-[#16164f]"
            : `border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-[#f7861e]"}`
        }`
      }
    >
      {word ?? <span className="font-normal text-slate-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to place" : "drop here"}</span>}
    </DropSlot>
  );
}

function CycleWheel({ section, answers, resultOf, dnd }: { section: Section; answers: Answers; resultOf: (qid: string) => QuestionResult | undefined; dnd: Dnd }) {
  const steps = section.questions.filter((q): q is Extract<Question, { kind: "cycle" }> => q.kind === "cycle");
  const W = 706;
  const H = 372;
  const cx = W / 2;
  const cy = H / 2;
  const rx = 250;
  const ry = 142;
  const angle = (i: number) => -90 + (i * 360) / steps.length;
  const pt = (deg: number) => ({ x: cx + rx * Math.cos((deg * Math.PI) / 180), y: cy + ry * Math.sin((deg * Math.PI) / 180) });
  return (
    <div className="relative mt-2" style={{ height: H }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#c7d2fe" strokeWidth={10} />
        {/* arrows between the boxes, pointing clockwise */}
        {steps.map((_, i) => {
          const mid = angle(i) + 180 / steps.length;
          const p = pt(mid);
          const rad = (mid * Math.PI) / 180;
          const dir = (Math.atan2(ry * Math.cos(rad), -rx * Math.sin(rad)) * 180) / Math.PI;
          return <path key={i} d="M -7 -7 L 6 0 L -7 7 Z" fill="#6366f1" transform={`translate(${p.x} ${p.y}) rotate(${dir})`} />;
        })}
        <circle cx={cx} cy={cy} r={58} fill="#16164f" />
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff">
          {(section.hub ?? "Lifecycle").split(" ")[0]}
        </text>
        <text x={cx} y={cy + 13} textAnchor="middle" fontSize={13} fontWeight={800} fill="#f7861e">
          {(section.hub ?? "").split(" ").slice(1).join(" ")}
        </text>
      </svg>
      {steps.map((q, i) => {
        const p = pt(angle(i));
        const r = resultOf(q.id);
        return (
          <div key={q.id} className="absolute flex items-center gap-1" style={{ left: p.x, top: p.y, transform: "translate(-50%, -50%)" }}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white ring-2 ring-white">{i + 1}</span>
            <PoolSlot section={section} q={q} value={answers[q.id] ?? ""} r={r} dnd={dnd} />
            {r && (
              <span className="flex flex-col items-start">
                <MarkBox r={r} explain={q.explain} />
              </span>
            )}
          </div>
        );
      })}
      {steps.some((q) => resultOf(q.id) && !resultOf(q.id)!.correct) && (
        <div className="absolute bottom-0 left-0 right-0 text-center text-[11px] font-bold text-emerald-700">
          Correct order: {steps.map((q) => section.pool!.find((p) => p.id === q.answer)?.text).join(" → ")}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- matrix */

function MatrixBoard({ section, answers, resultOf, dnd }: { section: Section; answers: Answers; resultOf: (qid: string) => QuestionResult | undefined; dnd: Dnd }) {
  const { rows, cols } = section.matrix!;
  const cells = section.questions.filter((q): q is Extract<Question, { kind: "cell" }> => q.kind === "cell");
  const tint = ["#ecfdf5", "#fff7ed", "#fef2f2", "#f8fafc"];
  return (
    <div className="mx-auto mt-2 grid max-w-[560px] gap-1.5" style={{ gridTemplateColumns: `120px repeat(${cols.length}, minmax(0,1fr))` }}>
      <div />
      {cols.map((c) => (
        <div key={c} className="rounded-md bg-[#16164f] py-1 text-center text-xs font-black uppercase tracking-wide text-white">
          {c}
        </div>
      ))}
      {rows.map((rowLabel, ri) => (
        <React.Fragment key={rowLabel}>
          <div className="flex items-center justify-center rounded-md bg-[#16164f] px-2 text-center text-xs font-black uppercase tracking-wide text-white">{rowLabel}</div>
          {cols.map((_, ci) => {
            const q = cells.find((x) => x.row === ri && x.col === ci);
            if (!q) return <div key={ci} />;
            const r = resultOf(q.id);
            return (
              <div key={ci} className="flex flex-col items-center gap-1.5 rounded-lg border-2 border-slate-200 p-2.5" style={{ background: tint[(ri * cols.length + ci) % tint.length] }}>
                <PoolSlot section={section} q={q} value={answers[q.id] ?? ""} r={r} dnd={dnd} wide />
                <div className="flex items-center gap-1.5">
                  {r && !r.correct && <span className="text-[11px] font-bold text-emerald-600">→ {r.expected}</span>}
                  <MarkBox r={r} explain={q.explain} />
                </div>
              </div>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- case files */

function CaseFile({ q, section, n, value, r, dnd }: RowProps & { q: Extract<Question, { kind: "case" }> }) {
  const suspect = section.pool!.find((p) => p.id === value);
  const Icon = suspect ? SUSPECT_ICON[suspect.icon ?? "bug"] : null;
  return (
    <div className="relative rounded-lg border-2 border-amber-300 bg-amber-50 px-3 pb-2.5 pt-4">
      <span className="absolute -top-2.5 left-3 rounded-t-md border-2 border-b-0 border-amber-300 bg-amber-100 px-2 text-[10px] font-black uppercase tracking-widest text-amber-800">Case #{n}</span>
      <div className="absolute right-2 top-1.5">
        <MarkBox r={r} explain={q.explain} />
      </div>
      <div className="pr-14 text-sm font-black text-[#16164f]">{q.title}</div>
      <ul className="mt-1 space-y-0.5">
        {q.clues.map((c) => (
          <li key={c} className="flex items-start gap-1.5 text-xs leading-snug text-slate-700">
            <Search className="mt-0.5 h-3 w-3 shrink-0 text-amber-700" />
            {c}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">Answer:</span>
        <DropSlot
          sec={section.id}
          qid={q.id}
          value={value}
          dnd={dnd}
          className={({ over, waiting }) =>
            `flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border-2 text-xs font-black transition-colors ${
              r
                ? r.correct
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : "border-red-500 bg-red-50 text-red-600 line-through"
                : value
                ? "border-[#16164f] bg-white text-[#16164f]"
                : `border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-amber-400 bg-white/70"}`
            }`
          }
        >
          {suspect && Icon ? (
            <>
              <Icon className="h-3.5 w-3.5" /> {suspect.text}
            </>
          ) : (
            <span className="font-normal text-slate-400">{dnd.locked ? "" : dnd.armed?.sec === section.id ? "tap to place" : "drop a card here"}</span>
          )}
        </DropSlot>
      </div>
      {r && !r.correct && <div className="mt-1 text-right text-[11px] font-bold text-emerald-600">→ {r.expected}</div>}
      {r?.correct && (
        <span className="pointer-events-none absolute right-14 top-0 origin-right scale-[0.7]">
          <Stamp text="Case closed" tone="right" />
        </span>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- attack chain */

function ChainBoard({ section, answers, resultOf, dnd }: { section: Section; answers: Answers; resultOf: (qid: string) => QuestionResult | undefined; dnd: Dnd }) {
  const steps = section.questions.filter((q): q is Extract<Question, { kind: "chain" }> => q.kind === "chain");
  const wrong = steps.some((q) => resultOf(q.id) && !resultOf(q.id)!.correct);
  return (
    <div className="mt-2">
      <div className="flex">
        {steps.map((q, i) => {
          const v = answers[q.id] ?? "";
          const r = resultOf(q.id);
          const word = section.pool!.find((p) => p.id === v)?.text;
          const first = i === 0;
          const fill = r ? (r.correct ? "#d1fae5" : "#fee2e2") : ["#e0e7ff", "#ede9fe", "#fae8ff", "#fce7f3", "#ffe4e6"][i % 5];
          const stroke = r ? (r.correct ? "#10b981" : "#ef4444") : "#818cf8";
          return (
            <div key={q.id} className="flex flex-1 flex-col items-center" style={{ marginLeft: first ? 0 : -10 }}>
              <div className="relative h-[84px] w-full">
                <svg viewBox="0 0 150 84" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                  <path d={first ? "M 2 2 L 128 2 L 148 42 L 128 82 L 2 82 Z" : "M 2 2 L 128 2 L 148 42 L 128 82 L 2 82 L 22 42 Z"} fill={fill} stroke={stroke} strokeWidth={2.5} />
                </svg>
                <span className="absolute left-3 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-black text-white" style={{ left: first ? 8 : 22 }}>
                  {i + 1}
                </span>
                <div className="absolute inset-y-0 flex items-center" style={{ left: first ? 10 : 24, right: 22 }}>
                  <DropSlot
                    sec={section.id}
                    qid={q.id}
                    value={v}
                    dnd={dnd}
                    className={({ over, waiting }) =>
                      `mt-3 flex min-h-[38px] w-full items-center justify-center rounded-md border-2 bg-white px-1 text-center text-[11px] font-black leading-tight transition-colors ${
                        r
                          ? r.correct
                            ? "border-emerald-500 text-emerald-700"
                            : "border-red-500 text-red-600 line-through"
                          : v
                          ? "border-[#16164f] text-[#16164f]"
                          : `border-dashed ${over ? "border-blue-500 bg-blue-100" : waiting ? "animate-pulse border-blue-400 bg-blue-50" : "border-indigo-300"}`
                      }`
                    }
                  >
                    {word ?? <span className="font-normal text-slate-400">{dnd.locked ? "" : "drop"}</span>}
                  </DropSlot>
                </div>
              </div>
              <div className="mt-1">
                <MarkBox r={r} explain={q.explain} />
              </div>
            </div>
          );
        })}
      </div>
      {wrong && (
        <div className="mt-1 text-center text-[11px] font-bold text-emerald-700">
          Correct chain: {steps.map((q) => section.pool!.find((p) => p.id === q.answer)?.text).join(" → ")}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- read the payload */

function CodeRow({ q, section, n, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "code" }> }) {
  const done = !!r;
  return (
    <div className="py-1.5">
      <div className="flex items-start gap-2">
        <span className="w-5 shrink-0 pt-1.5 text-[15px] font-bold">{n}.</span>
        <div className="min-w-0 flex-1 rounded-md bg-slate-900 px-3 py-1.5 font-mono text-[13px] leading-snug text-emerald-300 shadow-inner">
          <span className="select-none text-slate-500">$ </span>
          <span className="break-all">{q.code}</span>
        </div>
        <MarkBox r={r} explain={q.explain} />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5 pl-7">
        {section.choices!.map((c) => {
          const picked = value === c.id;
          const isAnswer = c.id === q.answer;
          const cls = !done
            ? picked
              ? RULING_TONE[c.tone].on
              : `bg-white ${RULING_TONE[c.tone].off} ${locked ? "" : "hover:-translate-y-0.5"}`
            : picked
            ? isAnswer
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-red-500 bg-red-500 text-white line-through"
            : isAnswer
            ? "border-dashed border-emerald-500 bg-white text-emerald-600"
            : "border-slate-200 bg-white text-slate-300";
          return (
            <Press key={c.id} type="button" disabled={locked} onClick={() => set(picked ? "" : c.id)} className={`rounded-full border-2 px-2.5 py-0.5 text-[11px] font-black transition-transform ${cls}`}>
              {c.label}
            </Press>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- risk heat map */

/** heat colour by severity (0 = lowest … 4 = highest) */
const HEAT = ["#bbf7d0", "#d9f99d", "#fde68a", "#fdba74", "#fca5a5"];

function HeatBoard({
  section,
  answers,
  setAnswer,
  resultOf,
  locked,
}: {
  section: Section;
  answers: Answers;
  setAnswer: (id: string, v: string) => void;
  resultOf: (qid: string) => QuestionResult | undefined;
  locked: boolean;
}) {
  const { rows, cols } = section.heat!;
  const risks = section.questions.filter((q): q is Extract<Question, { kind: "heat" }> => q.kind === "heat");
  const [armed, setArmed] = useState<string | null>(null);
  const place = (r: number, c: number) => {
    if (locked || !armed) return;
    setAnswer(armed, `${r},${c}`);
    const next = risks.find((q) => q.id !== armed && !answers[q.id]);
    setArmed(next ? next.id : null); // move on to the next unplaced risk
  };
  const token = (n: number, tone: "ink" | "right" | "wrong" | "ghost", key: string) => (
    <span
      key={key}
      className="flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-black shadow-sm"
      style={
        tone === "ink"
          ? { background: "#16164f", borderColor: "#16164f", color: "#fff" }
          : tone === "right"
          ? { background: "#10b981", borderColor: "#10b981", color: "#fff" }
          : tone === "wrong"
          ? { background: "#ef4444", borderColor: "#ef4444", color: "#fff" }
          : { background: "#fff", borderColor: "#10b981", color: "#059669", borderStyle: "dashed" }
      }
    >
      {n}
    </span>
  );
  return (
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_320px] gap-4">
      {/* risk cards */}
      <div className="space-y-1.5">
        {risks.map((q, i) => {
          const r = resultOf(q.id);
          const on = armed === q.id;
          return (
            <div key={q.id} className="flex items-start gap-2">
              <Press
                type="button"
                disabled={locked}
                onClick={() => setArmed(on ? null : q.id)}
                className={`flex flex-1 items-start gap-2 rounded-lg border-2 px-2 py-1.5 text-left text-[12px] leading-snug transition-colors ${
                  r ? (r.correct ? "border-emerald-500 bg-emerald-50" : "border-red-400 bg-red-50") : on ? "border-blue-600 bg-blue-50" : answers[q.id] ? "border-slate-300 bg-white" : "border-dashed border-slate-300 bg-white"
                } ${locked ? "cursor-default" : "cursor-pointer"}`}
              >
                <span className="mt-0.5 shrink-0">{token(i + 1, r ? (r.correct ? "right" : "wrong") : "ink", "t")}</span>
                <span>
                  {q.text}
                  {r && !r.correct && <span className="block text-[11px] font-bold text-emerald-600">→ {r.expected}</span>}
                </span>
              </Press>
              <MarkBox r={r} explain={q.explain} />
            </div>
          );
        })}
        {!locked && <div className="text-[11px] text-slate-400">{armed ? `Now click the cell for risk ${risks.findIndex((q) => q.id === armed) + 1}.` : "Click a risk card, then click its cell on the map."}</div>}
      </div>
      {/* the map */}
      <div className="flex">
        <div className="flex w-5 items-center justify-center">
          <span className="whitespace-nowrap text-[10px] font-black uppercase tracking-widest text-slate-500" style={{ transform: "rotate(-90deg)" }}>
            Likelihood
          </span>
        </div>
        <div className="flex-1">
          <div className="grid gap-1" style={{ gridTemplateColumns: `56px repeat(${cols.length}, minmax(0,1fr))` }}>
            {rows.map((rowLabel, ri) => (
              <React.Fragment key={rowLabel}>
                <div className="flex items-center justify-end pr-1 text-[11px] font-bold text-slate-600">{rowLabel}</div>
                {cols.map((_, ci) => {
                  const severity = rows.length - 1 - ri + ci;
                  const here = risks.map((q, i) => ({ q, i })).filter(({ q }) => answers[q.id] === `${ri},${ci}`);
                  const should = risks.map((q, i) => ({ q, i })).filter(({ q }) => resultOf(q.id) && !resultOf(q.id)!.correct && q.answer === `${ri},${ci}`);
                  return (
                    <Press
                      key={ci}
                      type="button"
                      disabled={locked}
                      onClick={() => place(ri, ci)}
                      className={`flex h-[62px] flex-wrap content-center items-center justify-center gap-1 rounded-md border-2 p-1 ${armed && !locked ? "cursor-pointer border-blue-400" : "border-white"}`}
                      style={{ background: HEAT[Math.min(severity, HEAT.length - 1)] }}
                    >
                      {here.map(({ q, i }) => {
                        const r = resultOf(q.id);
                        return token(i + 1, r ? (r.correct ? "right" : "wrong") : "ink", q.id);
                      })}
                      {should.map(({ q, i }) => token(i + 1, "ghost", `${q.id}-should`))}
                    </Press>
                  );
                })}
              </React.Fragment>
            ))}
            <div />
            {cols.map((c) => (
              <div key={c} className="text-center text-[11px] font-bold text-slate-600">
                {c}
              </div>
            ))}
          </div>
          <div className="mt-0.5 pl-14 text-center text-[10px] font-black uppercase tracking-widest text-slate-500">Impact</div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- clean desk hunt */

/** an office desk: monitor with a sticky note, papers, a USB stick, a badge, a mug and a plant */
function DeskDrawing() {
  return (
    <svg viewBox="0 0 700 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <rect width="700" height="300" fill="#e0f2fe" />
      <rect y="0" width="700" height="150" fill="#f1f5f9" />
      {/* window */}
      <rect x="470" y="18" width="150" height="90" fill="#bae6fd" stroke="#94a3b8" strokeWidth="3" />
      <line x1="545" y1="18" x2="545" y2="108" stroke="#94a3b8" strokeWidth="3" />
      {/* desk */}
      <rect x="0" y="150" width="700" height="150" fill="#d6a76c" />
      <rect x="0" y="150" width="700" height="10" fill="#b7864d" />
      {/* monitor */}
      <rect x="140" y="30" width="240" height="140" rx="8" fill="#1e293b" />
      <rect x="152" y="42" width="216" height="112" rx="3" fill="#0f172a" />
      <rect x="240" y="170" width="40" height="22" fill="#334155" />
      <rect x="205" y="190" width="110" height="10" rx="4" fill="#334155" />
      {/* lock screen */}
      <rect x="244" y="80" width="32" height="26" rx="4" fill="#38bdf8" />
      <path d="M 250 80 L 250 72 A 10 10 0 0 1 270 72 L 270 80" fill="none" stroke="#38bdf8" strokeWidth="4" />
      <text x="260" y="128" textAnchor="middle" fontSize="12" fontWeight="700" fill="#94a3b8">
        Locked
      </text>
      {/* sticky note with a password */}
      <rect x="128" y="50" width="62" height="56" fill="#fde047" transform="rotate(-6 159 78)" />
      <text x="158" y="74" textAnchor="middle" fontSize="10" fontWeight="700" fill="#713f12" transform="rotate(-6 159 78)">
        pw:
      </text>
      <text x="158" y="90" textAnchor="middle" fontSize="10" fontWeight="700" fill="#713f12" transform="rotate(-6 159 78)">
        Summer26!
      </text>
      {/* keyboard */}
      <rect x="180" y="222" width="170" height="38" rx="5" fill="#e2e8f0" stroke="#94a3b8" />
      {/* confidential papers */}
      <rect x="400" y="196" width="110" height="78" fill="#fff" stroke="#cbd5e1" transform="rotate(4 455 235)" />
      <rect x="392" y="190" width="110" height="78" fill="#fff" stroke="#cbd5e1" transform="rotate(-3 447 229)" />
      <text x="447" y="218" textAnchor="middle" fontSize="11" fontWeight="900" fill="#dc2626" transform="rotate(-3 447 229)">
        CONFIDENTIAL
      </text>
      {[232, 242, 252].map((yy) => (
        <line key={yy} x1="404" y1={yy} x2="490" y2={yy} stroke="#cbd5e1" strokeWidth="3" transform="rotate(-3 447 229)" />
      ))}
      {/* laptop with a USB stick */}
      <rect x="540" y="176" width="130" height="70" rx="4" fill="#475569" />
      <rect x="530" y="244" width="150" height="10" rx="3" fill="#334155" />
      <rect x="590" y="156" width="26" height="14" rx="2" fill="#f97316" />
      <rect x="596" y="168" width="14" height="10" fill="#94a3b8" />
      {/* badge */}
      <rect x="262" y="262" width="48" height="30" rx="4" fill="#fff" stroke="#16164f" strokeWidth="2" />
      <circle cx="275" cy="277" r="7" fill="#94a3b8" />
      <line x1="286" y1="272" x2="304" y2="272" stroke="#16164f" strokeWidth="2" />
      <line x1="286" y1="281" x2="300" y2="281" stroke="#94a3b8" strokeWidth="2" />
      <path d="M 262 270 Q 230 240 250 215" fill="none" stroke="#2563eb" strokeWidth="3" />
      {/* mug */}
      <rect x="60" y="190" width="44" height="50" rx="6" fill="#fff" stroke="#94a3b8" strokeWidth="2" />
      <path d="M 104 200 Q 122 214 104 228" fill="none" stroke="#94a3b8" strokeWidth="4" />
      {/* plant */}
      <rect x="636" y="108" width="40" height="42" fill="#b45309" />
      <circle cx="656" cy="88" r="26" fill="#4ade80" />
      <circle cx="640" cy="72" r="16" fill="#22c55e" />
      <circle cx="672" cy="70" r="15" fill="#22c55e" />
    </svg>
  );
}

function HuntRow({ q, value, set, r, locked }: RowProps & { q: Extract<Question, { kind: "hunt" }> }) {
  const flagged = value ? value.split(",").filter(Boolean) : [];
  const done = !!r;
  const toggle = (id: string) => {
    if (locked) return;
    set((flagged.includes(id) ? flagged.filter((x) => x !== id) : [...flagged, id]).join(","));
  };
  return (
    <div className="py-1.5">
      <div className="mb-1.5 flex items-start gap-2">
        <div className="min-w-0 flex-1 text-[15px]">{q.prompt}</div>
        <MarkBox r={r} explain={q.explain} max={q.spots.length} />
      </div>
      <div className="relative h-[262px] overflow-hidden rounded-lg border-2 border-slate-300">
        <DeskDrawing />
        {q.spots.map((s) => {
          const on = flagged.includes(s.id);
          const verdict = !done ? null : on === s.bad ? "right" : "wrong";
          return (
            <Press
              key={s.id}
              type="button"
              disabled={locked}
              onClick={() => toggle(s.id)}
              title={done ? s.label : undefined}
              className={`absolute flex items-center justify-center rounded-full border-[3px] font-black shadow-md ${locked ? "cursor-default" : "cursor-pointer hover:scale-110"} ${
                on ? "h-9 w-9 text-base" : "h-7 w-7 text-xs"
              }`}
              style={{
                left: `${s.x}%`,
                top: `${s.y}%`,
                transform: "translate(-50%, -50%)",
                background: verdict === "right" ? "#10b981" : verdict === "wrong" ? "#ef4444" : on ? "#dc2626" : "rgba(255,255,255,0.85)",
                borderColor: verdict ? "#fff" : on ? "#fff" : "#f59e0b",
                borderStyle: !on && !done ? "dashed" : "solid",
                color: verdict || on ? "#fff" : "#b45309",
              }}
            >
              {done ? (verdict === "right" ? "✓" : "✗") : on ? "⚑" : "?"}
            </Press>
          );
        })}
      </div>
      {!done && !locked && (
        <div className="mt-1 text-center text-[11px] text-slate-400">Click a ? to flag a violation ({flagged.length} flagged). Click again to un-flag.</div>
      )}
      {done && (
        <div className="mt-1.5 grid grid-cols-3 gap-x-3 gap-y-0.5 text-[11px] leading-snug">
          {q.spots.map((s) => {
            const on = flagged.includes(s.id);
            const ok = on === s.bad;
            return (
              <div key={s.id} className={`flex items-start gap-1 ${ok ? "text-emerald-700" : "text-red-600"}`}>
                <span className="font-black">{ok ? "✓" : "✗"}</span>
                <span>
                  <b>{s.label}</b> — {s.bad ? "violation" : "fine"}
                  {!ok && <span className="text-slate-500"> ({on ? "you flagged it" : "you missed it"})</span>}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- A4 sheets */

/** the printable area of a sheet; if the content is ever too tall it is shrunk to fit */
function FitBox({ children }: { children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(1);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    // offsetHeight ignores the transform, so this never feeds back on itself
    const measure = () => setS(Math.min(1, AVAIL_H / Math.max(1, el.offsetHeight)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="absolute overflow-hidden" style={{ left: PAD_X, top: PAD_TOP, width: AVAIL_W, height: AVAIL_H }}>
      <div ref={inner} style={s < 1 ? { width: AVAIL_W, transform: `scale(${s})`, transformOrigin: "top center" } : { width: AVAIL_W }}>
        {children}
      </div>
    </div>
  );
}

function Sheet({ n, of, print, children }: { n: number; of: number; print: boolean; children: React.ReactNode }) {
  return (
    <div data-sheet className={`relative shrink-0 overflow-hidden bg-white text-slate-900 ${print ? "" : "shadow-xl"}`} style={{ width: SHEET_W, height: SHEET_H }}>
      <FitBox>{children}</FitBox>
      <div className="absolute bottom-5 flex justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-400" style={{ left: PAD_X, right: PAD_X }}>
        <span>Al-Salam Training Centre | CompTIA Security+ SY0-701 | Individual work, auto-marked</span>
        <span>
          Page {n} of {of}
        </span>
      </div>
    </div>
  );
}

const verdictFor = (pct: number) =>
  pct >= 90 ? "Excellent work!" : pct >= 75 ? "Great work!" : pct >= 50 ? "Good effort — learn from the marked answers." : "Review the marked answers and the lesson again.";

export const fmtDate = (ts?: number) =>
  ts ? new Date(ts).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export type PaperProps = {
  def: ActivityDefinition;
  answers: Answers;
  grade: Grade | null;
  /** how many questions have been marked so far (top to bottom) */
  revealed: number;
  locked: boolean;
  /** per-student shuffle seed: `${uid}:${activityId}` */
  seed: string;
  dnd?: Dnd;
  setAnswer?: (id: string, v: string) => void;
  layout?: "row" | "column";
  /** PDF: static rendering with the name box */
  print?: { name: string; batch?: string; submittedAt?: number };
  /** shown at the end of the last sheet (the submit button) */
  endSlot?: React.ReactNode;
  /** the model answer (admin): banner instead of a result, an explanation on every answer */
  model?: boolean;
};

export function ActivityPaper({ def, answers, grade, revealed, locked, seed, dnd = NO_DND, setAnswer = () => {}, layout = "column", print, endSlot, model }: PaperProps) {
  const total = maxScore(def);
  const count = questionCount(def);
  const order = def.sections.flatMap((s) => s.questions.map((q) => q.id));
  const indexOf = Object.fromEntries(order.map((id, i) => [id, i]));
  const allMarked = !!grade && revealed >= order.length;
  const pct = grade ? Math.round((grade.score / grade.max) * 100) : 0;
  const pages = sheetsOf(def);
  const title = def.title.replace(/^Individual Activity:\s*/, "");

  const renderSection = (s: Section) => {
    const lastIdx = indexOf[s.questions[s.questions.length - 1].id];
    const sec = grade && revealed > lastIdx ? grade.bySection[s.id] : undefined;
    const used = new Set(s.questions.map((q) => answers[q.id]).filter(Boolean));
    const placed: Record<string, string> = {};
    for (const q of s.questions) if (answers[q.id]) placed[answers[q.id]] = q.id;
    const kind = s.questions[0]?.kind;
    const marks = s.questions.reduce((m, q) => m + marksOf(q), 0);
    const resultOf = (qid: string) => (grade && revealed > indexOf[qid] ? grade.results[qid] : undefined);
    const rows = s.questions.map((q, i) => {
      const props: RowProps = {
        q,
        section: s,
        n: i + 1,
        value: answers[q.id] ?? "",
        set: (v) => setAnswer(q.id, v),
        r: resultOf(q.id),
        locked,
        seed,
        usedPool: used,
        dnd,
      };
      switch (q.kind) {
        case "mcq":
          return <McqRow key={q.id} {...props} q={q} />;
        case "tf":
          return <TfRow key={q.id} {...props} q={q} />;
        case "match":
          return <MatchRow key={q.id} {...props} q={q} />;
        case "blank":
          return <BlankRow key={q.id} {...props} q={q} />;
        case "stamp":
          return <StampRow key={q.id} {...props} q={q} />;
        case "key":
          return <KeyRow key={q.id} {...props} q={q} />;
        case "odd":
          return <OddRow key={q.id} {...props} q={q} />;
        case "order":
          return <OrderRow key={q.id} {...props} q={q} />;
        case "spot":
          return <SpotBlock key={q.id} {...props} q={q} />;
        case "label":
          return (
            <React.Fragment key={q.id}>
              {i > 0 && (
                <div className="flex flex-col items-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <ArrowDown className="h-4 w-4" />
                  {q.link ?? "signs"}
                </div>
              )}
              <LabelNode {...props} q={q} />
            </React.Fragment>
          );
        case "verdict":
          return <VerdictRow key={q.id} {...props} q={q} />;
        case "dial":
          return <DialRow key={q.id} {...props} q={q} />;
        case "decode":
          return <DecodeRow key={q.id} {...props} q={q} />;
        case "multi":
          return <MultiRow key={q.id} {...props} q={q} />;
        case "mystery":
          return <MysteryRow key={q.id} {...props} q={q} />;
        case "wrongword":
          return <WrongWordRow key={q.id} {...props} q={q} />;
        case "flow":
          return <FlowCard key={q.id} {...props} q={q} />;
        case "flip":
          return <FlipCard key={q.id} {...props} q={q} />;
        case "scale":
          return <ScaleRow key={q.id} {...props} q={q} />;
        case "gauge":
          return <GaugeCard key={q.id} {...props} q={q} />;
        case "upgrade":
          return <UpgradeRow key={q.id} {...props} q={q} />;
        case "case":
          return <CaseFile key={q.id} {...props} q={q} />;
        case "hunt":
          return <HuntRow key={q.id} {...props} q={q} />;
        case "heat":
          return null; // drawn by HeatBoard
        case "code":
          return <CodeRow key={q.id} {...props} q={q} />;
        case "dd":
          return null; // drawn by PbqScene
        case "toggle":
        case "cycle":
        case "cell":
        case "chain":
          return null; // drawn by ToggleBoard / CycleWheel / MatrixBoard / ChainBoard
        case "sort":
        case "grid":
        case "connect":
        case "swipe":
        case "pin":
          return null; // drawn by SortBoard / GridTable / ConnectBoard / SwipeDeck / PinBoard
      }
    });
    return (
      <section key={s.id} className="mt-4">
        <div className="flex items-center justify-between rounded-md bg-[#16164f] px-3 py-1 text-white">
          <div className="text-[15px]">
            <b>{s.title}</b> <span className="text-sm text-slate-300">{s.hint}</span>
          </div>
          {sec ? (
            print ? (
              <SvgLabel
                text={`${sec.score} / ${sec.max}`}
                w={52}
                h={22}
                bw={0}
                bg={sec.score === sec.max ? "#10b981" : sec.score === 0 ? "#ef4444" : "#f7861e"}
                fg="#fff"
                size={13}
              />
            ) : (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: [0, 1.25, 1] }}
                className={`rounded px-2 text-sm font-black ${sec.score === sec.max ? "bg-emerald-500" : sec.score === 0 ? "bg-red-500" : "bg-[#f7861e]"}`}
              >
                {sec.score} / {sec.max}
              </motion.span>
            )
          ) : (
            <span className="text-sm font-bold text-[#f7861e]">{marks} marks</span>
          )}
        </div>

        {s.intro && <p className="mt-1.5 text-[12.5px] leading-snug text-slate-700">{s.intro}</p>}

        {s.table && (
          <table className="mt-2 w-full border-collapse overflow-hidden rounded-md text-xs">
            <thead>
              <tr className="bg-slate-100 text-left text-[#16164f]">
                {s.table.head.map((h) => (
                  <th key={h} className="border border-slate-200 px-2 py-1 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.table.rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((c, ci) => (
                    <td
                      key={ci}
                      className={`border border-slate-200 px-2 py-1 ${c === "Allow" ? "font-bold text-emerald-700" : c === "Deny" ? "font-bold text-rose-700" : "text-slate-700"}`}
                    >
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {(kind === "blank" || kind === "stamp" || kind === "label" || kind === "flow" || kind === "pin" || kind === "cycle" || kind === "cell" || kind === "chain") && s.pool && (
          <TokenTray section={s} placed={placed} dnd={dnd} stamps={kind === "stamp"} />
        )}
        {kind === "case" && s.pool && <LineupTray section={s} placed={placed} dnd={dnd} />}

        {kind === "key" && (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <KeyRound className="h-3.5 w-3.5" /> public key — anyone may have it
            </span>
            <span className="flex items-center gap-1">
              <Lock className="h-3.5 w-3.5" /> private key — only its owner has it
            </span>
            <span>
              <b className="text-rose-600">Alice</b> · <b className="text-sky-700">Bob</b>
            </span>
          </div>
        )}

        {kind === "dd" && s.scene ? (
          <PbqScene
            section={s}
            answers={answers}
            print={!!print}
            slot={(qid, o = {}) => {
              const q = s.questions.find((x) => x.id === qid);
              if (!q || q.kind !== "dd") return null;
              return <DdBox q={q} section={s} value={answers[qid] ?? ""} set={(v) => setAnswer(qid, v)} r={resultOf(qid)} locked={locked} o={o} />;
            }}
          />
        ) : kind === "sort" && s.bins ? (
          <SortBoard section={s} answers={answers} setAnswer={setAnswer} resultOf={resultOf} dnd={dnd} seed={seed} />
        ) : kind === "grid" && s.columns ? (
          <GridTable section={s} answers={answers} setAnswer={setAnswer} resultOf={resultOf} locked={locked} />
        ) : kind === "connect" && s.pool ? (
          <ConnectBoard section={s} answers={answers} setAnswer={setAnswer} resultOf={resultOf} locked={locked} />
        ) : kind === "flow" ? (
          <div className="mt-2 space-y-2">{rows}</div>
        ) : kind === "heat" && s.heat ? (
          <HeatBoard section={s} answers={answers} setAnswer={setAnswer} resultOf={resultOf} locked={locked} />
        ) : kind === "case" ? (
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4">{rows}</div>
        ) : kind === "chain" && s.pool ? (
          <ChainBoard section={s} answers={answers} resultOf={resultOf} dnd={dnd} />
        ) : kind === "cycle" && s.pool ? (
          <CycleWheel section={s} answers={answers} resultOf={resultOf} dnd={dnd} />
        ) : kind === "cell" && s.pool && s.matrix ? (
          <MatrixBoard section={s} answers={answers} resultOf={resultOf} dnd={dnd} />
        ) : kind === "toggle" ? (
          <ToggleBoard section={s} answers={answers} setAnswer={setAnswer} resultOf={resultOf} locked={locked} />
        ) : kind === "swipe" && s.choices ? (
          <SwipeDeck section={s} answers={answers} setAnswer={setAnswer} resultOf={resultOf} locked={locked} seed={seed} />
        ) : kind === "pin" && s.pool ? (
          <PinBoard section={s} answers={answers} resultOf={resultOf} dnd={dnd} />
        ) : kind === "flip" ? (
          <div className={`mt-2 grid gap-3 ${s.questions.some((q) => q.kind === "flip" && q.text.length > 45 && !q.text.includes("\n")) ? "grid-cols-2" : "grid-cols-3"}`}>{rows}</div>
        ) : kind === "gauge" ? (
          <div className="mt-2 grid grid-cols-4 gap-3">{rows}</div>
        ) : kind === "spot" ? (
          <div className="mt-1 grid grid-cols-2 gap-4">{rows}</div>
        ) : kind === "label" ? (
          <div className="mt-2">{rows}</div>
        ) : kind === "match" && s.pool ? (
          // matching: terms on the left, the definitions on the right
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-x-6">
            <div>{rows}</div>
            <div className="mt-1 space-y-1 self-center text-sm">
              {s.pool.map((p, i) => (
                <div key={p.id} className={used.has(p.id) && !grade ? "text-slate-400" : ""}>
                  <b className="text-[#16164f]">{LETTERS[i]}</b> {p.text}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-0.5 divide-y divide-slate-100">{rows}</div>
        )}
      </section>
    );
  };

  return (
    <PrintCtx.Provider value={!!print}>
      <ModelCtx.Provider value={!!model}>
      <TooltipProvider delayDuration={0}>
        <div className={`flex ${layout === "row" ? "flex-row" : "flex-col"}`} style={{ gap: SHEET_GAP }}>
          {pages.map((page, pi) => {
            const first = pi === 0;
            const last = pi === pages.length - 1;
            return (
              <Sheet key={page} n={pi + 1} of={pages.length} print={!!print}>
                {first ? (
                  <>
                    {/* header */}
                    <div className="flex items-start gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/images/logo.png" alt="Al-Salam Training Center" className="h-14 w-14 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <h1 className="text-2xl font-extrabold leading-tight text-[#16164f]">{def.title}</h1>
                        <div className="mt-0.5 text-sm text-slate-500">
                          CompTIA Security+ SY0-701 | {activityLabel(def)} | {def.durationMin} minutes | {def.mode}
                        </div>
                      </div>
                      <div className="shrink-0 rounded-lg border-2 border-[#16164f] px-3 py-1 text-center">
                        <div className="text-[10px] font-bold text-[#16164f]">Score</div>
                        <div className="text-xl font-black leading-tight text-[#16164f]">
                          {allMarked ? (
                            <span className={pct >= 50 ? "text-emerald-600" : "text-red-600"}>
                              <CountUp to={grade.score} />
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                          <span className="text-base"> / {total}</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1 rounded bg-[#f7861e]" />

                    {/* name box — only on a student's downloaded paper */}
                    {print && !model && (
                      <div className="mt-3 grid grid-cols-[1.6fr_1fr_1fr] gap-2">
                        <div className="rounded-lg border-2 border-[#16164f] px-3 py-1">
                          <div className="text-[10px] font-bold uppercase text-[#16164f]">Student name</div>
                          <div className={`truncate font-semibold ${PEN}`} dir="auto">
                            {print.name || "—"}
                          </div>
                        </div>
                        <div className="rounded-lg border-2 border-[#16164f]/40 px-3 py-1">
                          <div className="text-[10px] font-bold uppercase text-[#16164f]">Batch</div>
                          <div className="truncate font-semibold text-slate-700" dir="auto">
                            {print.batch || "—"}
                          </div>
                        </div>
                        <div className="rounded-lg border-2 border-[#16164f]/40 px-3 py-1">
                          <div className="text-[10px] font-bold uppercase text-[#16164f]">Submitted</div>
                          <div className="truncate text-sm font-semibold text-slate-700">{fmtDate(print.submittedAt)}</div>
                        </div>
                      </div>
                    )}

                    {/* instruction / result */}
                    <AnimatePresence mode="wait" initial={false}>
                      {model ? (
                        <div className="mt-3 flex items-center gap-3 rounded-lg border-2 border-sky-400 bg-sky-50 px-4 py-1.5">
                          <span className="rounded-md bg-sky-600 px-2.5 py-0.5 text-sm font-black uppercase tracking-wider text-white">Model answer</span>
                          <div className="text-sm text-slate-600">
                            The correct answer to every question{print ? "." : <> — tap the{" "}
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-600 font-serif text-[10px] font-bold italic text-white">i</span>{" "}
                            next to a mark to see why.</>}
                          </div>
                        </div>
                      ) : !allMarked ? (
                        <motion.div key="hint" exit={{ opacity: 0 }} className="mt-3 rounded-md border-l-4 border-[#f7861e] bg-slate-100 px-3 py-1.5 text-sm">
                          <b>How it works:</b> answer all {count} questions, then press <b>Submit</b> — you have <b>one attempt</b>. After marking, tap the{" "}
                          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-black text-white">!</span> next to a
                          wrong answer to see why.
                        </motion.div>
                      ) : (
                        <motion.div
                          key="result"
                          initial={{ opacity: 0, y: -8, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          className={`mt-3 flex items-center gap-3 rounded-lg border-2 px-4 py-1.5 ${pct >= 50 ? "border-emerald-400 bg-emerald-50" : "border-red-300 bg-red-50"}`}
                        >
                          <Trophy className={`h-6 w-6 shrink-0 ${pct >= 75 ? "text-amber-500" : pct >= 50 ? "text-emerald-600" : "text-slate-400"}`} />
                          <div className="text-lg font-black text-[#16164f]">
                            {grade.score} / {grade.max} · {pct}%
                          </div>
                          <div className="text-sm text-slate-600">{verdictFor(pct)}</div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  // continuation sheet
                  <div className="flex items-center justify-between border-b-4 border-[#f7861e] pb-1.5">
                    <div className="text-sm font-bold text-[#16164f]">
                      {title} <span className="font-normal text-slate-400">— continued</span>
                    </div>
                    <div className="text-xs text-slate-400">{activityLabel(def)}</div>
                  </div>
                )}

                {def.sections.filter((s) => (s.page ?? 1) === page).map(renderSection)}

                {last && endSlot}
              </Sheet>
            );
          })}
        </div>
      </TooltipProvider>
      </ModelCtx.Provider>
    </PrintCtx.Provider>
  );
}
