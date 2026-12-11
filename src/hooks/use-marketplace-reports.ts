"use client";

import { useCallback, useEffect, useState } from "react";
import { useAsyncResource } from "@/hooks/use-async-resource";
import {
  adminMarketplaceReportsClient,
  marketplaceReportsClient,
  type AdminReportMetrics,
  type AdminReportOption,
  type ReportTargetType,
} from "@/lib/marketplace-reports-client";

export function useMyMarketplaceReports() {
  const load = useCallback((signal: AbortSignal) => marketplaceReportsClient.listMine(signal), []);
  return useAsyncResource(load, "Unable to load your reports.");
}

export function useMyMarketplaceReport(reportId: string) {
  const load = useCallback((signal: AbortSignal) => marketplaceReportsClient.getMine(reportId, signal), [reportId]);
  return useAsyncResource(load, "Unable to load report.");
}

export function useSubmitMarketplaceReport(targetType: ReportTargetType, targetId: string) {
  return useCallback(
    (reason: string, description: string) =>
      marketplaceReportsClient.submit({ targetType, targetId, reason, description }),
    [targetType, targetId],
  );
}

const emptyMetrics: AdminReportMetrics = { open: 0, unassigned: 0, critical: 0, resolvedToday: 0 };

/** `query` is the serialized queue filter the page composes. */
export function useAdminMarketplaceReportQueue(query: string) {
  const load = useCallback(
    (signal: AbortSignal) => adminMarketplaceReportsClient.listQueue(new URLSearchParams(query), signal),
    [query],
  );
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load marketplace reports.");
  return { reports: data?.items ?? [], metrics: data?.metrics ?? emptyMetrics, loading, error, refresh };
}

export function useAdminMarketplaceReport(reportId: string) {
  const load = useCallback((signal: AbortSignal) => adminMarketplaceReportsClient.get(reportId, signal), [reportId]);
  const { data: report, loading, error, refresh } = useAsyncResource(load, "Unable to load this report.");
  const [admins, setAdmins] = useState<AdminReportOption[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    // The assignee list is optional: the case remains usable without it.
    adminMarketplaceReportsClient.listAssignableAdmins(controller.signal).then(setAdmins).catch(() => undefined);
    return () => controller.abort();
  }, []);

  const update = useCallback(async (body: Record<string, unknown>) => {
    await adminMarketplaceReportsClient.update(reportId, body);
    await refresh();
  }, [refresh, reportId]);

  return { report, admins, loading, error, refresh, update };
}
