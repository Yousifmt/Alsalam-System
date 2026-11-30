import "server-only";

/**
 * Server-side check that a request comes from an ACTIVE ADMIN.
 *
 * The browser sends its Firebase ID token. We read the caller's own profile
 * (users/{uid}) through the Firestore REST API *with that token*:
 *  - Google rejects a forged / expired token (401), so the uid is genuine.
 *  - The security rules only let a user read their own profile.
 * No service-account key is needed.
 */

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

export class AuthError extends Error {
  constructor(message: string, public status = 401) {
    super(message);
  }
}

function decodePayload(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  } catch {
    return null;
  }
}

export async function requireAdmin(idToken: string | null | undefined): Promise<{ uid: string }> {
  if (!PROJECT_ID) throw new AuthError("Server is not configured.", 500);
  if (!idToken) throw new AuthError("Not signed in.");

  // cheap sanity checks before calling Google (the real check is the REST call below)
  const p = decodePayload(idToken);
  const uid = typeof p?.sub === "string" ? p.sub : "";
  if (
    !uid ||
    p?.aud !== PROJECT_ID ||
    p?.iss !== `https://securetoken.google.com/${PROJECT_ID}` ||
    typeof p?.exp !== "number" ||
    p.exp * 1000 < Date.now()
  ) {
    throw new AuthError("Invalid or expired session.");
  }

  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" }
  );
  if (res.status === 401) throw new AuthError("Invalid or expired session.");
  if (!res.ok) throw new AuthError("Not allowed.", 403);

  const doc = (await res.json()) as { fields?: Record<string, { stringValue?: string; booleanValue?: boolean }> };
  const role = doc.fields?.role?.stringValue;
  const disabled = doc.fields?.disabled?.booleanValue === true;
  if (role !== "admin" || disabled) throw new AuthError("Admins only.", 403);

  return { uid };
}

/** Reads "Authorization: Bearer <token>" from a request. */
export function bearer(req: Request): string | null {
  const h = req.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}
