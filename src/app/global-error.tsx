"use client";

import "./globals.css";
import { RouteError } from "@/components/global/route-error";

/**
 * Replaces the root layout when it fails, so it renders its own document and
 * cannot rely on the app's providers. It follows the OS colour scheme.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className="h-full font-sans antialiased">
      <body className="min-h-full bg-background text-foreground">
        <title>Something went wrong</title>
        <RouteError error={error} retry={retry} homeHref="/" homeLabel="Back to marketplace" title="Mezora couldn't load" />
      </body>
    </html>
  );
}
