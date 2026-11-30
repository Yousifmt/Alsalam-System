import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

type IconType = ComponentType<{ className?: string }>;

/** Navy icon tile used by page and section headers. */
export function IconTile({ icon: Icon, className }: { icon: IconType; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[hsl(230_50%_28%)] to-[hsl(230_55%_16%)] text-accent shadow-lg shadow-[hsl(230_50%_25%/0.25)] ring-1 ring-white/10",
        className,
      )}
    >
      <span aria-hidden className="absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      <Icon className="h-6 w-6" />
    </span>
  );
}

/** The title block at the top of a dashboard page. */
export function PageHeader({
  icon,
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  icon?: IconType;
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 border-b border-border/60 pb-6 md:flex-row md:items-end md:justify-between", className)}>
      <div className="flex items-center gap-4">
        {icon && <IconTile icon={icon} />}
        <div className="min-w-0">
          {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>}
          <h1 className="font-headline text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A smaller heading for a section inside a page. */
export function SectionTitle({ icon: Icon, title, hint, className }: { icon?: IconType; title: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-3", className)}>
      <h2 className="flex items-center gap-2.5 font-headline text-xl font-bold tracking-tight">
        {Icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent ring-1 ring-accent/20">
            <Icon className="h-4 w-4" />
          </span>
        )}
        {title}
      </h2>
      {hint && <div className="text-sm text-muted-foreground">{hint}</div>}
    </div>
  );
}
