"use client";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Check, X } from "@/components/icons";
import { cn } from "@/lib/utils";

const STEPS = ["Upload", "Pick moment", "Style", "Export"];

/** Figma D07 top bar: logo, 4-step stepper, "Save & exit". */
export function FlowHeader({ step, exitHref = "/home" }: { step: 1 | 2 | 3 | 4; exitHref?: string }) {
  return (
    <header className="flex h-16 items-center gap-4 border-b px-5 md:px-6">
      <Link href="/home" aria-label="WaveForm home"><Logo size={28} /></Link>
      <ol className="mx-auto hidden items-center gap-3 md:flex" aria-label="Progress">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step, on = n === step;
          return (
            <li key={label} className="flex items-center gap-3" aria-current={on ? "step" : undefined}>
              {i > 0 && <span className="h-px w-8 bg-border" aria-hidden />}
              <span className={cn("grid size-[22px] place-items-center rounded-full text-[11px] font-medium", done ? "bg-success text-white" : on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                {done ? <Check size={12} weight="bold" /> : n}
              </span>
              <span className={cn("text-sm", on ? "font-medium text-foreground" : "text-muted-foreground")}>{label}</span>
            </li>
          );
        })}
      </ol>
      <span className="ml-auto text-xs text-muted-foreground md:hidden">Step {step} of 4</span>
      <Link href={exitHref} className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent md:ml-0"><X size={14} />Save & exit</Link>
    </header>
  );
}
