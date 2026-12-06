"use client";

/* =========================================================
 * A student's marked activity paper as a PDF: the same A4
 * sheets the student saw, drawn off-screen in print mode
 * (with the name box), one sheet per PDF page.
 * ========================================================= */

import React from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, MotionGlobalConfig } from "framer-motion";

import { ActivityPaper } from "@/components/activities/activity-paper";
import { activityLabel } from "@/lib/activities";
import { gradeActivity, modelAnswers } from "@/lib/activities/grading";
import type { ActivityDefinition, ActivityProgress } from "@/lib/activities/types";

export type PaperStudent = { uid: string; name: string; email: string; batch: string };
export type PaperInput = { student: PaperStudent; progress: ActivityProgress };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const safeName = (s: string) => (s || "student").replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_").slice(0, 60);

/** "L4" / "L1-2", or a short name for an extra activity */
const fileTag = (def: ActivityDefinition) => (def.lessons.length ? `L${def.lessons.join("-")}` : safeName(def.title));

export const paperFileName = (def: ActivityDefinition, s: PaperStudent) =>
  `Activity_${fileTag(def)}_${safeName(s.name || s.email)}.pdf`;
export const papersZipName = (def: ActivityDefinition, batch: string) =>
  `Activity_${fileTag(def)}_${safeName(batch)}_${new Date().toISOString().slice(0, 10)}.zip`;

export const modelAnswerFileName = (def: ActivityDefinition) => `Activity_${fileTag(def)}_Model-Answer.pdf`;

/** Draw a paper off-screen: one canvas per A4 sheet. */
async function renderSheets(paper: React.ReactElement): Promise<HTMLCanvasElement[]> {
  const html2canvas = (await import("html2canvas")).default;
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;z-index:-1;background:#fff";
  document.body.appendChild(host);
  const root = createRoot(host);
  const skipBefore = MotionGlobalConfig.skipAnimations;
  MotionGlobalConfig.skipAnimations = true; // every mark at its final state, right away
  try {
    // initial={false}: every motion element starts in its final state at once. Waiting for the
    // animations instead would fail when the tab is in the background (no animation frames).
    root.render(<AnimatePresence initial={false}>{paper}</AnimatePresence>);
    await wait(150);
    await Promise.all(
      Array.from(host.querySelectorAll("img")).map((img) =>
        img.complete ? Promise.resolve() : new Promise<void>((res) => ((img.onload = () => res()), (img.onerror = () => res()))),
      ),
    );
    await wait(150);

    const canvases: HTMLCanvasElement[] = [];
    for (const sheet of Array.from(host.querySelectorAll<HTMLElement>("[data-sheet]"))) {
      canvases.push(
        await html2canvas(sheet, {
          scale: 2,
          backgroundColor: "#ffffff",
          useCORS: true,
          logging: false,
          // text position: see the html2canvas rule in globals.css
        }),
      );
    }
    return canvases;
  } finally {
    MotionGlobalConfig.skipAnimations = skipBefore;
    root.unmount();
    host.remove();
  }
}

/** A student's marked paper: one canvas per A4 sheet. */
export function paperSheets(def: ActivityDefinition, { student, progress }: PaperInput): Promise<HTMLCanvasElement[]> {
  const answers = progress.answers ?? {};
  return renderSheets(
    <ActivityPaper
      def={def}
      answers={answers}
      grade={gradeActivity(def, answers)}
      revealed={Number.MAX_SAFE_INTEGER}
      locked
      seed={`${student.uid}:${def.id}`} // the same option order the student saw
      print={{ name: student.name || student.email, batch: student.batch, submittedAt: progress.submittedAt }}
    />,
  );
}

async function toPdf(canvases: HTMLCanvasElement[], title: string, subject: string): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  canvases.forEach((canvas, i) => {
    if (i) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pw, ph);
  });
  pdf.setProperties({ title, subject, creator: "Al-Salam Training Center" });
  return pdf.output("blob");
}

/** Build one student's marked paper as a PDF blob. */
export async function activityPaperPdf(def: ActivityDefinition, input: PaperInput): Promise<Blob> {
  return toPdf(
    await paperSheets(def, input),
    `${def.title} — ${input.student.name || input.student.email}`,
    `${activityLabel(def)} · ${input.progress.score}/${input.progress.maxScore}`,
  );
}

/** The model answer (answer key) as a PDF blob. */
export async function modelAnswerPdf(def: ActivityDefinition): Promise<Blob> {
  const answers = modelAnswers(def);
  const canvases = await renderSheets(
    <ActivityPaper
      def={def}
      answers={answers}
      grade={gradeActivity(def, answers)}
      revealed={Number.MAX_SAFE_INTEGER}
      locked
      seed={`model:${def.id}`}
      print={{ name: "Model answer" }}
      model
    />,
  );
  return toPdf(canvases, `${def.title} — Model answer`, `${activityLabel(def)} · answer key`);
}

/** Every submitted paper of a batch in one ZIP. */
export async function activityPapersZip(def: ActivityDefinition, inputs: PaperInput[], onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const used = new Set<string>();
  for (let i = 0; i < inputs.length; i++) {
    let name = paperFileName(def, inputs[i].student);
    if (used.has(name)) name = name.replace(/\.pdf$/, `_${inputs[i].student.uid.slice(0, 5)}.pdf`);
    used.add(name);
    zip.file(name, await activityPaperPdf(def, inputs[i]));
    onProgress?.(i + 1, inputs.length);
  }
  return zip.generateAsync({ type: "blob" });
}
