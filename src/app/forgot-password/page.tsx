import { redirect } from "next/navigation";

/** Passwords are reset by the center, not by email. */
export default function ForgotPasswordPage() {
  redirect("/");
}
