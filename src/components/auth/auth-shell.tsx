import type { ReactNode } from "react";
import Image from "next/image";

/** Shared layout for the login, sign-up and password pages: the logo and the form, centred. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[hsl(230_55%_12%)] text-white">
      {/* backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-[hsl(230_60%_35%)] opacity-40 blur-3xl" />
        <div className="absolute -bottom-48 right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-accent opacity-20 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4 h-20 w-20 overflow-hidden rounded-full ring-2 ring-white/20 ring-offset-4 ring-offset-[hsl(230_55%_12%)]">
            <Image src="/images/logo.png" alt="Al-Salam Training Center logo" fill className="object-contain" priority sizes="80px" />
          </div>
          <div className="font-headline text-2xl font-bold text-accent">Al-Salam</div>
          <div className="text-xs font-semibold uppercase tracking-[0.3em] text-white/60">Training Center</div>
        </div>

        <div className="rounded-3xl bg-gradient-to-b from-white/25 to-white/5 p-px shadow-2xl shadow-black/40">
          <div className="rounded-[calc(1.5rem-1px)] bg-card p-6 text-card-foreground sm:p-8">
            <div className="mb-6">
              <h1 className="font-headline text-2xl font-bold tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>

        {footer && <div className="mt-6 text-center text-sm text-white/60">{footer}</div>}
      </div>
    </div>
  );
}
