import "server-only";
import { NextResponse } from "next/server";
import { AuthError, bearer, requireAdmin } from "@/lib/server-auth";
import { AdminConfigError, getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { generateStudentPassword } from "@/lib/student-password";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin only, and only for student accounts: reset the password, or change the login email. */
async function guard(req: Request, uid: string) {
  try {
    await requireAdmin(bearer(req));
  } catch (err) {
    const status = err instanceof AuthError ? err.status : 401;
    return { error: NextResponse.json({ ok: false, error: (err as Error).message }, { status }) };
  }
  const snap = await getAdminDb().collection("users").doc(uid).get();
  if (!snap.exists) return { error: NextResponse.json({ ok: false, error: "Student not found." }, { status: 404 }) };
  if (snap.data()?.role === "admin") {
    return { error: NextResponse.json({ ok: false, error: "Admin accounts can't be changed here." }, { status: 403 }) };
  }
  return { snap };
}

const fail = (e: unknown) => {
  if (e instanceof AdminConfigError) return NextResponse.json({ ok: false, error: e.message, setup: true }, { status: 503 });
  console.error("student account action failed", e);
  return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500 });
};

export async function PATCH(req: Request, ctx: { params: Promise<{ uid: string }> }) {
  const { uid } = await ctx.params;
  try {
    const g = await guard(req, uid);
    if (g.error) return g.error;

    let body: { action?: string; email?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
    }

    if (body.action === "reset-password") {
      const password = generateStudentPassword();
      await getAdminAuth().updateUser(uid, { password });
      return NextResponse.json({ ok: true, password });
    }

    if (body.action === "change-email") {
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return NextResponse.json({ ok: false, error: "Enter a valid email." }, { status: 400 });
      try {
        await getAdminAuth().updateUser(uid, { email, emailVerified: false });
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code === "auth/email-already-exists") {
          return NextResponse.json({ ok: false, error: "Another account already uses this email." }, { status: 409 });
        }
        throw e;
      }
      await getAdminDb().collection("users").doc(uid).update({ email });
      return NextResponse.json({ ok: true, email });
    }

    return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400 });
  } catch (e) {
    return fail(e);
  }
}

/** Remove the login and the profile (quiz/activity/lab results under it stay in the database). */
export async function DELETE(req: Request, ctx: { params: Promise<{ uid: string }> }) {
  const { uid } = await ctx.params;
  try {
    const g = await guard(req, uid);
    if (g.error) return g.error;
    await getAdminAuth()
      .deleteUser(uid)
      .catch((e) => {
        if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
      });
    await getAdminDb().collection("users").doc(uid).delete();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
