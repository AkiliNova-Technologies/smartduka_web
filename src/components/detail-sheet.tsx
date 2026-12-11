"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Copy, Info, RotateCcw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/*
 * One layout for every dashboard side sheet: a fixed header, a body that
 * scrolls on its own, and a footer that keeps the primary actions in reach
 * however long the record is. Records read as labelled rows, grouped into
 * titled sections, with the figure that matters most called out on top.
 */

const widths = {
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
} as const;

export function DetailSheet({
  open,
  onOpenChange,
  size = "lg",
  side = "right",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  size?: keyof typeof widths;
  side?: "right" | "bottom";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className={cn("flex w-full flex-col gap-0 overflow-hidden p-0", widths[size], className)}>
        {children}
      </SheetContent>
    </Sheet>
  );
}

export function DetailSheetHeader({
  title,
  description,
  eyebrow,
  media,
  badges,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** A short kind label above the title, such as "Withdrawal". */
  eyebrow?: React.ReactNode;
  /** An avatar or thumbnail shown beside the title. */
  media?: React.ReactNode;
  /** Status badges under the title. */
  badges?: React.ReactNode;
}) {
  return (
    <SheetHeader className="gap-3 border-b px-6 py-5 pr-14 text-left">
      <div className="flex min-w-0 items-start gap-3">
        {media && <div className="shrink-0">{media}</div>}
        <div className="min-w-0 flex-1 space-y-1">
          {eyebrow && <p className="text-xs font-medium text-muted-foreground">{eyebrow}</p>}
          <SheetTitle className="line-clamp-2 text-lg font-semibold leading-tight break-words">{title}</SheetTitle>
          {/* Always rendered so the dialog keeps an accessible description. */}
          <SheetDescription className={cn("break-words", !description && "sr-only")}>
            {description ?? "Record details"}
          </SheetDescription>
        </div>
      </div>
      {badges && <div className="flex flex-wrap items-center gap-2">{badges}</div>}
    </SheetHeader>
  );
}

export function DetailSheetBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6 text-sm", className)}>{children}</div>;
}

/** Actions pinned under the scrolling body; the primary action goes last. */
export function DetailSheetFooter({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <SheetFooter className={cn("mt-0 flex-col-reverse gap-2 border-t bg-popover px-6 py-4 sm:flex-row sm:justify-end", className)}>
      {children}
    </SheetFooter>
  );
}

/** The figure a reviewer looks for first, such as the amount at stake. */
export function DetailHero({
  label,
  value,
  meta,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-muted/40 p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {meta && <div className="mt-2 text-xs text-muted-foreground">{meta}</div>}
    </div>
  );
}

export function DetailSection({
  title,
  description,
  action,
  className,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** A link or small button aligned with the title. */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="shrink-0 text-xs">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** Labelled rows in a bordered card; long values wrap instead of overflowing. */
export function DetailList({ className, children }: { className?: string; children: React.ReactNode }) {
  return <dl className={cn("divide-y rounded-xl border", className)}>{children}</dl>;
}

export function DetailItem({
  label,
  children,
  mono = false,
  copyValue,
  stacked = false,
}: {
  label: React.ReactNode;
  children?: React.ReactNode;
  /** References and identifiers read better in a fixed-width face. */
  mono?: boolean;
  /** Offers a copy button for this exact value. */
  copyValue?: string | null;
  /** Puts the value under the label, for long free text. */
  stacked?: boolean;
}) {
  const empty = children === null || children === undefined || children === "";
  return (
    <div className={cn("gap-x-4 gap-y-1 px-4 py-3", stacked ? "flex flex-col" : "flex items-start justify-between")}>
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "flex min-w-0 items-center gap-1.5 font-medium",
          !stacked && "justify-end text-right",
          mono && "font-mono text-xs",
          empty && "font-normal text-muted-foreground",
        )}>
        <span className={cn("min-w-0", stacked ? "whitespace-pre-wrap break-words" : "break-words")}>
          {empty ? "—" : children}
        </span>
        {copyValue && <CopyButton value={copyValue} label={typeof label === "string" ? label : "Value"} />}
      </dd>
    </div>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Couldn't copy to the clipboard.");
    }
  };
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
      aria-label={`Copy ${label.toLowerCase()}`}
      onClick={() => void copy()}>
      <Copy className="size-3.5" />
    </Button>
  );
}

const calloutTones = {
  info: { icon: Info, className: "border-blue-500/30 bg-blue-500/5 text-blue-900 dark:text-blue-100" },
  warning: { icon: AlertTriangle, className: "border-amber-500/30 bg-amber-500/5 text-amber-900 dark:text-amber-100" },
  danger: { icon: ShieldAlert, className: "border-rose-500/30 bg-rose-500/5 text-rose-900 dark:text-rose-100" },
  success: { icon: CheckCircle2, className: "border-emerald-500/30 bg-emerald-500/5 text-emerald-900 dark:text-emerald-100" },
  neutral: { icon: Info, className: "border-border bg-muted/40 text-muted-foreground" },
} as const;

/** A notice about the record's state, worded for the person acting on it. */
export function DetailCallout({
  tone = "info",
  title,
  children,
}: {
  tone?: keyof typeof calloutTones;
  title?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { icon: Icon, className } = calloutTones[tone];
  return (
    <div role={tone === "danger" || tone === "warning" ? "alert" : undefined} className={cn("flex gap-3 rounded-xl border p-3.5 text-sm", className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && "text-xs opacity-90")}>{children}</div>}
      </div>
    </div>
  );
}

/** Lifecycle dates in order; steps that have not happened stay muted. */
export function DetailTimeline({
  events,
  format,
}: {
  events: Array<{ label: string; at: string | null | undefined }>;
  format: (value: string) => string;
}) {
  return (
    <ol className="space-y-0 rounded-xl border px-4 py-3">
      {events.map((event, index) => (
        <li key={event.label} className="relative flex gap-3 pb-4 last:pb-0">
          {index < events.length - 1 && (
            <span aria-hidden="true" className="absolute top-3 left-[5px] h-full w-px bg-border" />
          )}
          <span
            aria-hidden="true"
            className={cn(
              "relative mt-1 size-[11px] shrink-0 rounded-full border-2",
              event.at ? "border-primary bg-primary" : "border-muted-foreground/40 bg-popover",
            )}
          />
          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
            <p className={cn("font-medium", !event.at && "text-muted-foreground")}>{event.label}</p>
            <p className="shrink-0 text-xs text-muted-foreground tabular-nums">{event.at ? format(event.at) : "Not yet"}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Purchased lines with a running total, as on a receipt. */
export function DetailLineItems({
  items,
  summary,
}: {
  items: Array<{ key: string; name: React.ReactNode; meta?: React.ReactNode; amount: React.ReactNode }>;
  /** Totals rows under the lines, such as shipping and the order total. */
  summary?: Array<{ label: React.ReactNode; amount: React.ReactNode; emphasis?: boolean }>;
}) {
  return (
    <div className="rounded-xl border">
      <ul className="divide-y">
        {items.length === 0 && (
          <li className="px-4 py-3 text-muted-foreground">No line items recorded.</li>
        )}
        {items.map((item) => (
          <li key={item.key} className="flex items-start justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{item.name}</p>
              {item.meta && <p className="mt-0.5 text-xs text-muted-foreground">{item.meta}</p>}
            </div>
            <p className="shrink-0 font-medium tabular-nums">{item.amount}</p>
          </li>
        ))}
      </ul>
      {summary && summary.length > 0 && (
        <dl className="space-y-1.5 border-t bg-muted/30 px-4 py-3">
          {summary.map((row, index) => (
            <div key={index} className={cn("flex justify-between gap-4", row.emphasis ? "font-semibold" : "text-muted-foreground")}>
              <dt>{row.label}</dt>
              <dd className="tabular-nums">{row.amount}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Small print about what the sheet can and cannot do. */
export function DetailFootnote({ children }: { children: React.ReactNode }) {
  return <p className="text-xs leading-5 text-muted-foreground">{children}</p>;
}

export function DetailSheetSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading details">
      <Skeleton className="h-24 rounded-xl" />
      {[4, 3].map((rows, section) => (
        <div key={section} className="space-y-3">
          <Skeleton className="h-3 w-28" />
          <div className="divide-y rounded-xl border">
            {Array.from({ length: rows }).map((_, row) => (
              <div key={row} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-32" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSheetError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center">
      <ShieldAlert className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground" role="alert">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCcw className="size-3.5" /> Try again
        </Button>
      )}
    </div>
  );
}
