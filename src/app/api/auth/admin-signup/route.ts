import "server-only";
import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { AdminConfigError, getAdminAuth, getAdminDb } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6; // Firebase's minimum

/**
 * The admin sign-up code. It is checked here on the server only, so it never reaches the
 * browser. Set ADMIN_SIGNUP_CODE (in .env and on Vercel) to change it.
 */
const ADMIN_CODE = process.env.ADMIN_SIGNUP_CODE || "sy0-701-admin";

const norm = (s: string) => s.trim().toLowerCase();
const digest = (s: string) => createHash("sha256").update(norm(s)).digest();
const codeMatches = (typed: string) => timingSafeEqual(digest(typed), digest(ADMIN_CODE));

/** a few wrong codes from one address: wait a while (slows down guessing) */
const misses = new Map<string, { n: number; until: number }>();
const MAX_MISSES = 5;
const LOCK_MS = 10 * 60 * 1000;

/** Public: create an ADMIN account — only with the admin sign-up code. */
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const m = misses.get(ip);
  if (m && m.n >= MAX_MISSES && m.until > Date.now()) {
    return NextResponse.json({ ok: false, error: "Too many wrong codes. Try again in a few minutes." }, { status: 429 });
  }

  let body: { name?: unknown; email?: unknown; password?: unknown; code?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = typeof body.password === "string" ? body.password.trim() : "";
  const code = typeof body.code === "string" ? body.code : "";

  if (!codeMatches(code)) {
    const cur = misses.get(ip);
    const n = cur && cur.until > Date.now() ? cur.n + 1 : 1;
    misses.set(ip, { n, until: Date.now() + LOCK_MS });
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ ok: false, error: "Invalid admin code." }, { status: 403 });
  }
  misses.delete(ip);

  if (!name) return NextResponse.json({ ok: false, error: "Please enter your name." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
  if (password.length < MIN_PASSWORD) {
    return NextResponse.json({ ok: false, error: `Password must be at least ${MIN_PASSWORD} characters.` }, { status: 400 });
  }

  let uid: string | null = null;
  try {
    const auth = getAdminAuth();
    const db = getAdminDb();
    const user = await auth.createUser({ email, password, displayName: name, emailVerified: false, disabled: false });
    uid = user.uid;
    await db.collection("users").doc(uid).set({
      uid,
      email,
      name,
      role: "admin",
      createdAt: FieldValue.serverTimestamp(),
      createdBy: "admin-signup",
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AdminConfigError) return NextResponse.json({ ok: false, error: e.message }, { status: 503 });
    // do not leave a login without a profile behind
    if (uid) await getAdminAuth().deleteUser(uid).catch(() => {});
    const c = (e as { code?: string }).code ?? "";
    const error =
      c === "auth/email-already-exists"
        ? "This email already has an account. Log in instead."
        : c === "auth/invalid-email"
        ? "Invalid email address."
        : c === "auth/invalid-password"
        ? `Password must be at least ${MIN_PASSWORD} characters.`
        : "Could not create the account. Please try again.";
    if (!c.startsWith("auth/")) console.error("admin sign-up failed", e);
    return NextResponse.json({ ok: false, error }, { status: c.startsWith("auth/") ? 400 : 500 });
  }
}
