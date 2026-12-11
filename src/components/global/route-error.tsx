"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { ErrorState } from "@/components/marketplace/error-state";
import { Button } from "@/components/ui/button";

/** The production-safe reference Next attaches to server-rendered errors. */
function errorReference(error: unknown) {
  if (error instanceof Error && "digest" in error && typeof error.digest === "string")
    return error.digest;
  return null;
}

/**
 * Shared fallback for route-segment error boundaries. It never renders the
 * error message (server messages are redacted in production and client ones
 * may be technical); it offers a retry and a safe way back instead.
 */
export function RouteError({
  error,
  retry,
  homeHref,
  homeLabel,
  title = "This page couldn't be loaded",
}: {
  error: unknown;
  retry: () => void;
  homeHref: string;
  homeLabel: string;
  title?: string;
}) {
  const reference = errorReference(error);

  useEffect(() => {
    console.error("route_segment_error", { reference, error });
  }, [error, reference]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-16">
      <ErrorState
        title={title}
        description={
          reference
            ? `Something went wrong on our side. Try again, or come back later. Reference: ${reference}`
            : "Something went wrong while loading this page. Try again, or come back later."
        }
        actions={
          <>
            <Button onClick={() => retry()}>
              <RotateCcw aria-hidden="true" />
              Try again
            </Button>
            <Button asChild variant="outline">
              <Link href={homeHref}>{homeLabel}</Link>
            </Button>
          </>
        }
      />
    </div>
  );
}
