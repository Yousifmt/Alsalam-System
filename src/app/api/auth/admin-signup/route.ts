import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The admin sign-up code. It lives here in the code (on the server), so it never reaches
 * the browser. The same code is in firestore.rules (users/{uid} create), which makes sure
 * an admin profile can only be written with it. Change both together.
 */
const ADMIN_CODE = "sy0-701-admin";

const norm = (s: string) => s.trim().toLowerCase();
const digest = (s: string) => createHash("sha256").update(norm(s)).digest();
const codeMatches = (typed: string) => timingSafeEqual(digest(typed), digest(ADMIN_CODE));

/** a few wrong codes from one address: wait a while (slows down guessing) */
const misses = new Map<string, { n: number; until: number }>();
const MAX_MISSES = 5;
const LOCK_MS = 10 * 60 * 1000;

/**
 * Public: check the admin sign-up code. On a match it answers with the code in the form the
 * Firestore rules expect; the browser then creates the account and the admin profile.
 */
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const m = misses.get(ip);
  if (m && m.n >= MAX_MISSES && m.until > Date.now()) {
    return NextResponse.json({ ok: false, error: "Too many wrong codes. Try again in a few minutes." }, { status: 429 });
  }

  let body: { code?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const code = typeof body.code === "string" ? body.code : "";

  if (!codeMatches(code)) {
    const cur = misses.get(ip);
    const n = cur && cur.until > Date.now() ? cur.n + 1 : 1;
    misses.set(ip, { n, until: Date.now() + LOCK_MS });
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ ok: false, error: "Invalid admin code." }, { status: 403 });
  }
  misses.delete(ip);
  return NextResponse.json({ ok: true, code: norm(code) });
}
