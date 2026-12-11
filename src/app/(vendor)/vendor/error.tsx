"use client";

import { RouteError } from "@/components/global/route-error";

export default function VendorError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} homeHref="/vendor" homeLabel="Back to overview" />;
}
