import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { AuthShell } from "@/components/auth/auth-shell";

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with the email and password the center gave you."
      footer={
        <div className="space-y-2">
          <p>Need an account or forgot your password? Ask your teacher.</p>
          <p>
            <Link href="/admin-signup" className="font-semibold text-accent hover:underline">
              Create admin account
            </Link>
          </p>
        </div>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
