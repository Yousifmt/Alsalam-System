/* =========================================================
 * Lab activity report (PDF) for one student, and a ZIP of
 * every report in a batch. Client-side only.
 *
 * The page is built as HTML (so Arabic names render
 * correctly), rasterised with html2canvas and placed on an
 * A4 page with jsPDF.
 * ========================================================= */

import { LABS, completedCount, isCurrent } from "@/lib/labs";
import type { LabProgress } from "@/lib/labs/types";
import type { LabHistory } from "@/services/lab-service";

export type ReportStudent = { uid: string; name: string; email: string; batch: string };
export type ReportInput = {
  student: ReportStudent;
  progress: Record<string, LabProgress>;
  history: Record<string, LabHistory>;
};

export type LabRow = {
  n: number;
  id: string;
  title: string;
  lesson: string;
  status: "Completed" | "In progress" | "Not started";
  partsDone: number;
  parts: number;
  score: number | null;
  max: number | null;
  hints: number;
  startedAt?: number;
  completedAt?: number;
  lastActivity?: number;
  /** an earlier finished run (kept after a restart) */
  before?: { times: number; last: number; best: number; max: number };
};

const INSTITUTE = "Al-Salam Training Center";
const NAVY = "#16164f";
const ORANGE = "#f7861e";

export const fmtDateTime = (ts?: number) =>
  ts
    ? new Date(ts).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** one row per lab, in lesson order */
export function labRows(input: Pick<ReportInput, "progress" | "history">): LabRow[] {
  return LABS.map((lab, i) => {
    const raw = input.progress[lab.id];
    const p = isCurrent(lab, raw) ? raw : undefined;
    const done = completedCount(lab, p);
    const touched = !!p && (done > 0 || Object.values(p.challenges ?? {}).some((c) => c.tasksDone.length > 0));
    const h = input.history[lab.id];
    // a finished run of an older version of the lab also counts as "completed before"
    const oldDone = raw && !p && raw.completedAt ? { times: 1, last: raw.completedAt, best: raw.score, max: raw.maxScore } : undefined;
    const before = h ? { times: h.times, last: h.lastCompletedAt, best: h.bestScore, max: h.maxScore } : oldDone;
    return {
      n: i + 1,
      id: lab.id,
      title: lab.title,
      lesson: lab.lesson,
      status: p?.completedAt ? "Completed" : touched ? "In progress" : "Not started",
      partsDone: done,
      parts: lab.challenges.length,
      score: touched ? p!.score : null,
      max: touched ? p!.maxScore : null,
      hints: p ? Object.values(p.challenges ?? {}).reduce((s, c) => s + (c.hintsUsed ?? 0) + (c.stepHints?.length ?? 0), 0) : 0,
      startedAt: touched ? p!.startedAt : undefined,
      completedAt: p?.completedAt,
      lastActivity: touched ? p!.updatedAt : undefined,
      before: p?.completedAt && before && before.last <= p.completedAt && before.times <= 1 ? undefined : before,
    };
  });
}

/** short code derived from the student's records — changes if any result changes */
async function verificationCode(input: ReportInput, rows: LabRow[], generatedAt: number) {
  const payload = JSON.stringify({
    uid: input.student.uid,
    rows: rows.map((r) => [r.id, r.status, r.score, r.completedAt ?? 0, r.before?.last ?? 0]),
    generatedAt,
  });
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  const hex = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;
}

/**
 * Status pill drawn as SVG: html2canvas shifts HTML text down inside padded boxes,
 * but an SVG is drawn by the browser itself, so the label stays exactly centred.
 */
function pill(label: string, bg: string, fg: string) {
  const w = Math.round(label.length * 6.6 + 20);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" viewBox="0 0 ${w} 20" style="display:block">
    <rect width="${w}" height="20" rx="10" fill="${bg}"/>
    <text x="${w / 2}" y="10" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Tahoma, Arial, sans-serif" font-size="11" font-weight="700" fill="${fg}">${esc(label)}</text>
  </svg>`;
}

function statusChip(r: LabRow) {
  const main =
    r.status === "Completed"
      ? pill("✓ Completed", "#d1fae5", "#047857")
      : r.status === "In progress"
      ? pill("In progress", "#fef3c7", "#b45309")
      : pill("Not started", "#f1f5f9", "#64748b");
  const before = r.before
    ? `<div style="margin-top:3px;font-size:10px;color:#047857">✓ Completed before${r.before.times > 1 ? ` (${r.before.times}×)` : ""} · ${esc(fmtDateTime(r.before.last))}</div>`
    : "";
  return main + before;
}

function reportHtml(input: ReportInput, rows: LabRow[], code: string, reportId: string, generatedAt: number) {
  const s = input.student;
  const completed = rows.filter((r) => r.status === "Completed" || r.before).length;
  const scored = rows.filter((r) => r.status === "Completed" && r.max);
  const avg = scored.length ? Math.round(scored.reduce((a, r) => a + (r.score! / r.max!) * 100, 0) / scored.length) : null;
  const last = Math.max(0, ...rows.map((r) => r.lastActivity ?? 0), ...rows.map((r) => r.before?.last ?? 0));

  const td = "padding:7px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;";
  const th = "padding:7px 8px;text-align:left;font-size:11px;color:#fff;background:" + NAVY + ";";

  const tableRows = rows
    .map(
      (r, i) => `
      <tr style="background:${i % 2 ? "#f8fafc" : "#fff"}">
        <td style="${td}font-weight:700;color:${NAVY};white-space:nowrap">Lab ${r.n}</td>
        <td style="${td}"><div style="font-weight:600">${esc(r.title)}</div><div style="font-size:10px;color:#64748b">${esc(r.lesson)}</div></td>
        <td style="${td}">${statusChip(r)}</td>
        <td style="${td}text-align:center">${r.partsDone}/${r.parts}</td>
        <td style="${td}text-align:center;font-weight:700">${r.score !== null && r.max ? `${r.score}/${r.max}<div style="font-size:10px;font-weight:400;color:#64748b">${Math.round((r.score / r.max) * 100)}%</div>` : r.before ? `<span style="font-size:10px;color:#047857">best ${Math.round((r.before.best / (r.before.max || 1)) * 100)}%</span>` : "—"}</td>
        <td style="${td}text-align:center">${r.status === "Not started" ? "—" : r.hints}</td>
        <td style="${td}font-size:10px;white-space:nowrap">${esc(fmtDateTime(r.startedAt))}</td>
        <td style="${td}font-size:10px;white-space:nowrap">${esc(fmtDateTime(r.completedAt))}</td>
      </tr>`
    )
    .join("");

  const tile = (label: string, value: string) => `
    <div style="flex:1;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#f8fafc">
      <div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.5px">${label}</div>
      <div style="font-size:20px;font-weight:800;color:${NAVY};margin-top:2px">${value}</div>
    </div>`;

  const info = (label: string, value: string, rtlAware = false) => `
    <div style="display:flex;gap:8px;padding:3px 0;font-size:12px">
      <div style="width:90px;color:#64748b">${label}</div>
      <div style="font-weight:600" ${rtlAware ? 'dir="auto"' : ""}>${value}</div>
    </div>`;

  return `
  <div style="width:794px;min-height:1120px;box-sizing:border-box;padding:40px 44px;background:#fff;color:#0f172a;font-family:'Segoe UI',Tahoma,Arial,sans-serif;display:flex;flex-direction:column">
    <!-- header -->
    <div style="display:flex;align-items:center;gap:16px;padding-bottom:14px;border-bottom:3px solid ${ORANGE}">
      <img src="/images/logo.png" style="width:66px;height:66px" />
      <div style="flex:1">
        <div style="font-size:20px;font-weight:800;color:${NAVY}">${INSTITUTE}</div>
        <div style="font-size:12px;color:#64748b">Cybersecurity Program · Security+ Labs</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:18px;font-weight:800;color:${ORANGE}">Lab Activity Report</div>
        <div style="font-size:10px;color:#64748b">Report ID: ${esc(reportId)}</div>
      </div>
    </div>

    <!-- student -->
    <div style="display:flex;gap:24px;margin-top:18px">
      <div style="flex:1">
        ${info("Student", esc(s.name || "—"), true)}
        ${info("Email", esc(s.email || "—"))}
        ${info("Batch", esc(s.batch || "—"), true)}
      </div>
      <div style="flex:1">
        ${info("Student ID", `<span style="font-family:Consolas,monospace;font-size:11px">${esc(s.uid)}</span>`)}
        ${info("Generated", esc(fmtDateTime(generatedAt)))}
        ${info("Last activity", esc(last ? fmtDateTime(last) : "—"))}
      </div>
    </div>

    <!-- summary -->
    <div style="display:flex;gap:10px;margin-top:16px">
      ${tile("Labs completed", `${completed} / ${rows.length}`)}
      ${tile("Average score", avg !== null ? `${avg}%` : "—")}
      ${tile("In progress", String(rows.filter((r) => r.status === "In progress").length))}
    </div>

    <!-- labs -->
    <div style="margin-top:18px;font-size:13px;font-weight:700;color:${NAVY}">Lab activity</div>
    <table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:11px">
      <thead><tr>
        <th style="${th}border-top-left-radius:6px">Lab</th><th style="${th}">Title</th><th style="${th}">Status</th>
        <th style="${th}text-align:center">Parts</th><th style="${th}text-align:center">Score</th><th style="${th}text-align:center">Hints</th>
        <th style="${th}">Started</th><th style="${th}border-top-right-radius:6px">Completed</th>
      </tr></thead>
      <tbody>${tableRows}</tbody>
    </table>
    <div style="margin-top:6px;font-size:9.5px;color:#64748b">
      Score: each part is worth 100 points (steps 50, minus 10 per hint, minimum 10; question 50 / 25 / 10 by attempt).
      “Completed before” = the student finished the lab earlier and restarted it.
    </div>

    <div style="flex:1"></div>

    <!-- verification -->
    <div style="margin-top:22px;border:1px dashed ${NAVY};border-radius:10px;padding:12px 14px;display:flex;gap:16px;align-items:center">
      <div style="flex:1;font-size:11px;line-height:1.55">
        <div style="font-weight:700;color:${NAVY};font-size:12px;margin-bottom:2px">Verification</div>
        This report was generated automatically by the ${INSTITUTE} learning system from the student's saved lab records.
        Completion dates and times are recorded by the system when the student finishes each lab.
      </div>
      <div style="text-align:center;padding-left:14px;border-left:1px solid #e2e8f0">
        <div style="font-size:9px;color:#64748b;text-transform:uppercase;letter-spacing:.5px">Verification code</div>
        <div style="font-family:Consolas,monospace;font-size:14px;font-weight:800;color:${NAVY};margin-top:2px">${code}</div>
      </div>
    </div>

    <div style="margin-top:18px;text-align:center;font-size:9px;color:#94a3b8">${INSTITUTE} · Generated ${esc(fmtDateTime(generatedAt))}</div>
  </div>`;
}

/** Build one student's report as a PDF blob. */
export async function reportPdf(input: ReportInput): Promise<Blob> {
  const [{ jsPDF }, html2canvas] = await Promise.all([import("jspdf"), import("html2canvas").then((m) => m.default)]);
  const generatedAt = Date.now();
  const rows = labRows(input);
  const code = await verificationCode(input, rows, generatedAt);
  const reportId = `LAB-${input.student.uid.slice(0, 6).toUpperCase()}-${new Date(generatedAt).toISOString().slice(0, 10).replace(/-/g, "")}`;

  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1";
  host.innerHTML = reportHtml(input, rows, code, reportId, generatedAt);
  document.body.appendChild(host);
  try {
    // wait for the logo
    await Promise.all(
      Array.from(host.querySelectorAll("img")).map((img) =>
        img.complete ? Promise.resolve() : new Promise<void>((res) => ((img.onload = () => res()), (img.onerror = () => res())))
      )
    );
    const page = host.firstElementChild as HTMLElement;
    const canvas = await html2canvas(page, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });

    const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const pageHpx = Math.floor((canvas.width * ph) / pw); // canvas pixels per PDF page

    // a leftover of a few pixels must not become an extra blank page
    for (let y = 0, first = true; y < canvas.height - 24; y += pageHpx, first = false) {
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = Math.min(pageHpx, canvas.height - y);
      slice.getContext("2d")!.drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
      if (!first) pdf.addPage();
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pw, (slice.height * pw) / canvas.width);
    }
    pdf.setProperties({ title: `Lab Activity Report — ${input.student.name}`, subject: `Verification code ${code}`, creator: INSTITUTE });
    return pdf.output("blob");
  } finally {
    host.remove();
  }
}

const safeName = (s: string) => (s || "student").replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_").slice(0, 60);

export const reportFileName = (s: ReportStudent) => `Lab-Report_${safeName(s.name || s.email)}.pdf`;

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Every student's report in one ZIP. */
export async function batchReportsZip(inputs: ReportInput[], onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const used = new Set<string>();
  for (let i = 0; i < inputs.length; i++) {
    let name = reportFileName(inputs[i].student);
    if (used.has(name)) name = name.replace(/\.pdf$/, `_${inputs[i].student.uid.slice(0, 5)}.pdf`);
    used.add(name);
    zip.file(name, await reportPdf(inputs[i]));
    onProgress?.(i + 1, inputs.length);
  }
  return zip.generateAsync({ type: "blob" });
}

export const batchZipName = (batch: string) => `Lab-Reports_${safeName(batch)}_${new Date().toISOString().slice(0, 10)}.zip`;
