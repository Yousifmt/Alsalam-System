"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { app, db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Loader2 } from "lucide-react";

const auth = getAuth(app);

// Admin accounts are NOT created here: anything in this file is visible in the
// browser. To make an admin, set users/{uid}.role = "admin" in the Firebase
// Console (the security rules stop students from doing it themselves).

// Student code (case-insensitive). You can also set NEXT_PUBLIC_STUDENT_CODE to override.
const STUDENT_CODE =
  (process.env.NEXT_PUBLIC_STUDENT_CODE as string | undefined) ?? "sy0-701";

const normalize = (s: string) => s.trim().toLowerCase();

export function SignupForm() {
  const router = useRouter();
  const { toast } = useToast();

  // form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");

  // ui state
  const [showPassword, setShowPassword] = useState(false);
  const [showRepeatPassword, setShowRepeatPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password !== repeatPassword) {
      setError("Passwords do not match.");
      return;
    }

    // ---- Access-code check BEFORE creating the user ----
    if (normalize(studentCode) !== normalize(STUDENT_CODE)) {
      setError("Invalid student access code.");
      return;
    }

    setLoading(true);
    try {
      // Create the Firebase Auth user
      const userCred = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCred.user;

      // Save the profile — always a student (admins are promoted in the Firebase Console).
      await setDoc(
        doc(db, "users", user.uid),
        {
          uid: user.uid,
          email: user.email,
          name,
          role: "student",
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );

      toast({
        title: "Account Created!",
        description: "Welcome to Al-Salam Training Center.",
      });
      router.push("/dashboard");
    } catch (err: any) {
      const code = err?.code ?? "";
      if (code === "auth/email-already-in-use") {
        setError("This email address is already in use. Please use a different email or log in.");
      } else if (code === "auth/weak-password") {
        setError("Password is too weak. Please use a longer password.");
      } else if (code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError("Failed to sign up. Please try again.");
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="student-code">Student Access Code</Label>
        <Input
          id="student-code"
          type="password"
          placeholder=" (case-insensitive)"
          required
          value={studentCode}
          onChange={(e) => setStudentCode(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="name">Full Name</Label>
        <Input
          id="name"
          type="text"
          placeholder="John Doe"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="m@example.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="repeat-password">Repeat Password</Label>
        <div className="relative">
          <Input
            id="repeat-password"
            type={showRepeatPassword ? "text" : "password"}
            required
            value={repeatPassword}
            onChange={(e) => setRepeatPassword(e.target.value)}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowRepeatPassword(!showRepeatPassword)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground"
            aria-label={showRepeatPassword ? "Hide repeated password" : "Show repeated password"}
          >
            {showRepeatPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}

      <Button
        type="submit"
        className="w-full bg-accent text-accent-foreground hover:bg-accent/90"
        disabled={loading}
      >
        {loading ? <Loader2 className="animate-spin" /> : "Create Account"}
      </Button>
    </form>
  );
}
