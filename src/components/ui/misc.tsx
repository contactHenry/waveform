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

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      outline: "border bg-background text-foreground",
      muted: "bg-muted text-muted-foreground",
      brand: "bg-brand-muted text-brand",
      success: "bg-success-muted text-success",
      warning: "bg-warning-muted text-warning",
      destructive: "bg-destructive-muted text-destructive",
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

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">{children}</kbd>;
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
