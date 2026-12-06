"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, deleteUser, getAuth, updateProfile } from "firebase/auth";
import { deleteField, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { app, db } from "@/lib/firebase";
import { markActivity } from "@/lib/session";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const stripBidi = (s: string) => s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");

const AUTH_ERRORS: Record<string, string> = {
  "auth/email-already-in-use": "This email already has an account. Log in instead.",
  "auth/invalid-email": "Invalid email address.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/operation-not-allowed": "Email sign-up is turned off in Firebase Authentication (Sign-in method → Email/Password).",
  "auth/admin-restricted-operation": "Account creation is turned off in Firebase Authentication (Settings → User actions → Enable create).",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
};

/**
 * Create an admin account. The admin code is checked by the site's server (it is never in the
 * browser), and again by the Firestore rules when the admin profile is written.
 */
export function AdminSignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const emailClean = stripBidi(email).trim().toLowerCase();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter your name.");
    if (!EMAIL_RE.test(emailClean)) return setError("Please enter a valid email address.");
    if (password.trim().length < 6) return setError("Password must be at least 6 characters.");
    if (!code.trim()) return setError("Please enter the admin code.");

    setLoading(true);
    const auth = getAuth(app);
    try {
      // 1) the code
      const res = await fetch("/api/auth/admin-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; code?: string };
      if (!res.ok || !data.ok || !data.code) {
        setError(data.error ?? "Could not check the admin code. Please try again.");
        return;
      }

      // 2) the login, then 3) the admin profile (the rules accept it only with the right code)
      markActivity();
      const cred = await createUserWithEmailAndPassword(auth, emailClean, password.trim());
      const profileRef = doc(db, "users", cred.user.uid);
      try {
        await setDoc(profileRef, {
          uid: cred.user.uid,
          email: emailClean,
          name: name.trim().replace(/\s+/g, " "),
          role: "admin",
          adminCode: data.code,
          createdAt: serverTimestamp(),
          createdBy: "admin-signup",
        });
      } catch (err) {
        // never leave a login without a profile behind
        await deleteUser(cred.user).catch(() => {});
        throw err;
      }
      // the code is not kept in the profile
      await updateDoc(profileRef, { adminCode: deleteField() }).catch(() => {});
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      const c = (err as { code?: string })?.code ?? "";
      setError(
        AUTH_ERRORS[c] ??
          (c === "permission-denied"
            ? "The database refused the admin profile. Deploy the latest firestore.rules and try again."
            : "Could not create the account. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="admin-name">Full name</Label>
        <Input id="admin-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} disabled={loading} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="admin-email">Email</Label>
        <Input
          id="admin-email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="email"
          dir="ltr"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(stripBidi(e.target.value))}
          disabled={loading}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="admin-password">Password</Label>
        <div className="relative">
          <Input
            id="admin-password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="admin-code">Admin code</Label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="admin-code"
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={loading}
            className="pl-9"
          />
        </div>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}

      <Button type="submit" className="w-full bg-accent text-accent-foreground hover:bg-accent/90" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create admin account"}
      </Button>
    </form>
  );
}
