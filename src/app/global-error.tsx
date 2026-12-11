"use client";

import "./globals.css";
import { useSyncExternalStore } from "react";
import { RouteError } from "@/components/global/route-error";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Replaces the root layout when it fails, so it renders its own document and
 * cannot rely on the app's providers: the appearance provider's `dark` class
 * lived on the replaced `<html>`. Dark tokens are class-based, so this page
 * applies the OS colour scheme itself.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const dark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
  return (
    <html lang="en" className={`h-full font-sans antialiased${dark ? " dark" : ""}`} style={{ colorScheme: dark ? "dark" : "light" }}>
      <body className="min-h-full bg-background text-foreground">
        <title>Something went wrong</title>
        <RouteError error={error} retry={retry} homeHref="/" homeLabel="Back to marketplace" title="Mezora couldn't load" />
      </body>
    </html>
  );
}
