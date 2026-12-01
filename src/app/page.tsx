import { LoginForm } from "@/components/auth/login-form";
import { AuthShell } from "@/components/auth/auth-shell";

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with the email and password the center gave you."
      footer={<>Need an account or forgot your password? Ask your teacher.</>}
    >
      <LoginForm />
    </AuthShell>
  );
}
