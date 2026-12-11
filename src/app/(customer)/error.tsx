"use client";

import { RouteError } from "@/components/global/route-error";

export default function CustomerError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} homeHref="/" homeLabel="Back to marketplace" />;
}
