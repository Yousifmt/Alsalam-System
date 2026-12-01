import { redirect } from "next/navigation";

/** Students don't sign themselves up any more: the center creates every account. */
export default function SignupPage() {
  redirect("/");
}
