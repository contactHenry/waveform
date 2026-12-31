"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * Figma "Dialog": radius 16, shadow-lg. With `footer`, the dialog is sectioned like the
 * New clip / Export screens: a header and footer split from the body by hairlines.
 */
export function DialogContent({ className, children, title, description, footer, bodyClassName, hideClose, ...props }: React.ComponentProps<typeof DialogPrimitive.Content> & { title: string; description?: React.ReactNode; footer?: React.ReactNode; bodyClassName?: string; hideClose?: boolean }) {
  const sectioned = footer !== undefined;
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] data-[state=open]:animate-in" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-popover shadow-lg",
          sectioned ? "grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0" : "gap-5 p-6",
          className
        )}
        {...props}
      >
        <div className={cn("grid gap-1 pr-8", sectioned && "border-b px-6 pb-4 pt-6 pr-14")}>
          <DialogPrimitive.Title className="text-xl font-semibold tracking-[-0.01em]">{title}</DialogPrimitive.Title>
          {description ? <DialogPrimitive.Description className="text-sm text-muted-foreground">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
        </div>
        {sectioned ? (
          <>
            <div className={cn("grid content-start gap-5 overflow-y-auto px-6 py-5", bodyClassName)}>{children}</div>
            <div className="flex flex-wrap items-center gap-3 border-t px-6 py-4">{footer}</div>
          </>
        ) : children}
        {!hideClose && (
          <DialogPrimitive.Close className="absolute right-5 top-5 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Close">
            <X size={16} />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
