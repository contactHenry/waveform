import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border bg-card text-card-foreground shadow-xs", className)} {...props} />;
}

export function CardHeader({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-4 px-6 pb-4 pt-5", className)}>
      <div className="grid flex-1 gap-1">
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Separator({ className, vertical }: { className?: string; vertical?: boolean }) {
  return <div role="separator" className={cn("shrink-0 bg-border", vertical ? "h-full w-px" : "h-px w-full", className)} />;
}

/** Badge — Figma "Badge": radius 6, 2/8 padding, Medium 12. */
const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      secondary: "bg-secondary text-secondary-foreground",
      outline: "border bg-background text-foreground",
      muted: "bg-muted text-muted-foreground",
      brand: "bg-brand-muted text-brand-hover",
      success: "bg-success-muted text-success",
      warning: "bg-warning-muted text-warning",
      destructive: "bg-destructive text-destructive-foreground",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, dot, children, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants> & { dot?: boolean }) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex h-5 items-center rounded-xs border bg-muted px-1.5 font-mono text-[11px] font-medium text-muted-foreground", className)}>{children}</kbd>;
}

/** Status Badge — Figma: h22, radius 6, white fill, 1px border, coloured 6px dot. */
export type Status = "draft" | "processing" | "rendering" | "ready" | "failed";
const STATUS: Record<Status, { label: string; dot: string }> = {
  draft: { label: "Draft", dot: "bg-subtle-foreground" },
  processing: { label: "Processing", dot: "bg-warning" },
  rendering: { label: "Rendering", dot: "bg-brand" },
  ready: { label: "Ready", dot: "bg-success" },
  failed: { label: "Failed", dot: "bg-destructive" },
};
export function StatusBadge({ status, label, className }: { status: Status; label?: string; className?: string }) {
  const s = STATUS[status] ?? STATUS.draft;
  return (
    <span className={cn("inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-md border bg-background px-2 text-xs font-medium", status === "failed" ? "text-destructive" : "text-foreground", className)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} />{label ?? s.label}
    </span>
  );
}

/** Filter Chip — Figma: h32, radius 8, 0/12 padding, Medium 14, shadow-xs; selected is solid primary. */
export function FilterChip({ selected, className, size = "md", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border font-medium shadow-xs transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-[13px]" : "h-8 px-3 text-sm",
        selected ? "border-primary bg-primary text-primary-foreground" : "bg-background text-foreground hover:bg-accent",
        className
      )}
      {...props}
    />
  );
}

/** A single-choice row of filter chips (positions, ratios). */
export function ChipGroup<T extends string>({ value, onChange, options, className, size, mono, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; disabled?: boolean }[]; className?: string; size?: "sm" | "md"; mono?: boolean; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((o) => (
        <FilterChip key={o.value} role="radio" aria-checked={value === o.value} aria-pressed={undefined} selected={value === o.value} disabled={o.disabled} size={size} className={cn(mono && "font-mono text-xs")} onClick={() => onChange(o.value)}>
          {o.label}
        </FilterChip>
      ))}
    </div>
  );
}

/** Section eyebrow — Figma "Mono S": DM Mono 11/14, +4% tracking, uppercase, muted. */
export function Eyebrow({ children, className, as: As = "h3" }: { children: React.ReactNode; className?: string; as?: "h3" | "h2" | "span" | "p" }) {
  return <As className={cn("font-mono text-[11px] uppercase leading-[14px] tracking-[0.04em] text-muted-foreground", className)}>{children}</As>;
}

/** Segmented control: a quiet pill group for 2–4 options. */
export function Segmented<T extends string>({ value, onChange, options, className, mono }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string; mono?: boolean }) {
  return (
    <div role="radiogroup" className={cn("inline-flex rounded-md bg-muted p-[3px]", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-[5px] px-3 py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground",
            mono && "font-mono text-xs",
            value === o.value && "bg-background text-foreground shadow-xs"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Checkbox — 16px, radius 4, solid primary when checked. */
export function Checkbox({ checked, onCheckedChange, className, id, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "type"> & { checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <span className={cn("relative inline-grid size-4 shrink-0 place-items-center", className)}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} className="peer size-4 cursor-pointer appearance-none rounded-xs border border-input bg-background shadow-xs outline-none transition-colors checked:border-primary checked:bg-primary focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50" {...props} />
      <svg viewBox="0 0 16 16" className="pointer-events-none absolute size-3 text-primary-foreground opacity-0 peer-checked:opacity-100" aria-hidden><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}

/** Progress bar — 6px, rounded-full, brand fill. */
export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-brand transition-[width] duration-200" style={{ width: `${v * 100}%` }} />
    </div>
  );
}

/** A labelled switch row: title, optional hint, switch on the right. */
export function SwitchRow({ title, hint, children, className, disabled }: { title: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; className?: string; disabled?: boolean }) {
  return (
    <label className={cn("flex items-center justify-between gap-4", disabled && "cursor-not-allowed", className)}>
      <span className="grid gap-0.5">
        <span className={cn("text-sm font-medium", disabled && "text-muted-foreground")}>{title}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
