"use client";

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type { TermLine } from "@/lib/labs/types";

export interface LabTerminalHandle {
  insert: (text: string) => void;
}

const COLORS: Record<TermLine["kind"], string> = {
  cmd: "text-slate-100",
  out: "text-slate-300",
  err: "text-red-400",
  ok: "text-emerald-400",
  info: "text-sky-400",
};

export const LabTerminal = forwardRef<
  LabTerminalHandle,
  {
    lines: TermLine[];
    busy: boolean;
    prompt: string;
    /** commands + file names for Tab completion */
    completions: string[];
    onCommand: (cmd: string) => void;
  }
>(function LabTerminal({ lines, busy, prompt, completions, onCommand }, ref) {
  const [value, setValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    insert: (text) => {
      setValue(text);
      setHistIdx(null);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
  }));

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines, busy]);

  useEffect(() => {
    if (!busy) inputRef.current?.focus({ preventScroll: true });
  }, [busy]);

  const submit = () => {
    const cmd = value.trim();
    setValue("");
    setHistIdx(null);
    if (!cmd) return;
    setHistory((h) => (h[h.length - 1] === cmd ? h : [...h, cmd]));
    onCommand(cmd);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!busy) submit();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      const i = histIdx === null ? history.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(i);
      setValue(history[i]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx === null) return;
      const i = histIdx + 1;
      if (i >= history.length) {
        setHistIdx(null);
        setValue("");
      } else {
        setHistIdx(i);
        setValue(history[i]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const m = value.match(/^(.*?)([^\s"']*)$/);
      if (!m) return;
      const [, head, word] = m;
      const matches = completions.filter((c) => c.startsWith(word));
      if (matches.length === 1) setValue(head + matches[0] + " ");
      else if (matches.length > 1) {
        let common = matches[0];
        for (const c of matches) while (!c.startsWith(common)) common = common.slice(0, -1);
        setValue(head + common);
      }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      onCommand("clear");
    }
  };

  return (
    <div
      className="flex h-full min-h-[220px] flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#0d1117] font-mono text-[13px] shadow-inner"
      onClick={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <div className="flex items-center gap-1.5 border-b border-slate-700 bg-slate-900 px-3 py-2">
        <span className="h-3 w-3 rounded-full bg-red-500/80" />
        <span className="h-3 w-3 rounded-full bg-yellow-500/80" />
        <span className="h-3 w-3 rounded-full bg-green-500/80" />
        <span className="ml-2 text-xs text-slate-400">student@al-salam-lab: ~</span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 leading-relaxed">
        {lines.map((l, i) => (
          <div key={i} className={`whitespace-pre-wrap break-all ${COLORS[l.kind]}`}>
            {l.kind === "cmd" ? (
              <>
                <span className="text-emerald-400">{prompt}</span> {l.text}
              </>
            ) : (
              l.text
            )}
          </div>
        ))}

        <div className="flex items-center">
          <span className="shrink-0 text-emerald-400">{prompt}</span>
          {busy ? (
            <Loader2 className="ml-2 h-4 w-4 animate-spin text-slate-400" />
          ) : (
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="ml-2 flex-1 bg-transparent text-slate-100 caret-emerald-400 outline-none"
              aria-label="Terminal input"
            />
          )}
        </div>
      </div>
    </div>
  );
});
