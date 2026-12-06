import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { AdminSignupForm } from "@/components/auth/admin-signup-form";

/** Staff only: create an admin account with the admin code. Students never sign up. */
export default function AdminSignupPage() {
  return (
    <AuthShell
      title="Create admin account"
      subtitle="For center staff only. You need the admin code."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/" className="font-semibold text-accent hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <AdminSignupForm />
    </AuthShell>
  );
}
