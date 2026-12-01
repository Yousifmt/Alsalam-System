import "server-only";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { AuthError, bearer, requireAdmin } from "@/lib/server-auth";
import { AdminConfigError, getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { generateStudentPassword } from "@/lib/student-password";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PER_REQUEST = 200;
const MIN_PASSWORD = 6; // Firebase's minimum

type Row = { name?: unknown; email?: unknown; password?: unknown };
type Result = { name: string; email: string; ok: boolean; password?: string; uid?: string; error?: string };

/** Admin only: create student accounts (login + profile). A password the admin typed is used as is; an empty one is generated. */
export async function POST(req: Request) {
  let adminUid: string;
  try {
    adminUid = (await requireAdmin(bearer(req))).uid;
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 401;
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status });
  }

  let body: { students?: Row[]; classId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const rows = Array.isArray(body.students) ? body.students : [];
  if (rows.length === 0) return NextResponse.json({ ok: false, error: "No students to add." }, { status: 400 });
  if (rows.length > MAX_PER_REQUEST) {
    return NextResponse.json({ ok: false, error: `Add at most ${MAX_PER_REQUEST} students at a time.` }, { status: 400 });
  }

  try {
    const auth = getAdminAuth();
    const db = getAdminDb();

    // the batch (class) the new students join
    let classId: string | null = null;
    let className: string | null = null;
    if (typeof body.classId === "string" && body.classId) {
      const c = await db.collection("classes").doc(body.classId).get();
      if (!c.exists) return NextResponse.json({ ok: false, error: "That batch no longer exists." }, { status: 400 });
      classId = c.id;
      className = (c.data()?.name as string) ?? null;
    }

    const seen = new Set<string>();
    const results: Result[] = [];
    for (const r of rows) {
      const name = String(r.name ?? "").trim().replace(/\s+/g, " ");
      const email = String(r.email ?? "").trim().toLowerCase();
      const fail = (error: string) => results.push({ name, email, ok: false, error });

      if (!name) {
        fail("Missing name.");
        continue;
      }
      if (!EMAIL_RE.test(email)) {
        fail("Invalid email.");
        continue;
      }
      if (seen.has(email)) {
        fail("Listed twice.");
        continue;
      }
      seen.add(email);

      const typed = typeof r.password === "string" ? r.password.trim() : "";
      if (typed && typed.length < MIN_PASSWORD) {
        fail(`Password must be at least ${MIN_PASSWORD} characters.`);
        continue;
      }
      const password = typed || generateStudentPassword();
      let uid: string | null = null;
      try {
        const user = await auth.createUser({ email, password, displayName: name, emailVerified: false, disabled: false });
        uid = user.uid;
        await db.collection("users").doc(uid).set({
          uid,
          email,
          name,
          role: "student",
          classId,
          className,
          createdAt: FieldValue.serverTimestamp(),
          createdBy: adminUid,
        });
        results.push({ name, email, ok: true, password, uid });
      } catch (e) {
        // do not leave a login without a profile behind
        if (uid) await auth.deleteUser(uid).catch(() => {});
        const code = (e as { code?: string }).code ?? "";
        fail(
          code === "auth/email-already-exists"
            ? "This email already has an account."
            : code === "auth/invalid-email"
            ? "Invalid email."
            : code === "auth/invalid-password"
            ? `Password must be at least ${MIN_PASSWORD} characters.`
            : "Could not create this account."
        );
        if (!code.startsWith("auth/")) console.error("create student failed", e);
      }
    }

    return NextResponse.json({ ok: true, results, className });
  } catch (e) {
    if (e instanceof AdminConfigError) return NextResponse.json({ ok: false, error: e.message, setup: true }, { status: 503 });
    console.error("create students failed", e);
    return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
