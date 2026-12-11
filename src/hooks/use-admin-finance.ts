"use client";

import { useCallback } from "react";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { useDetailLoader } from "@/hooks/use-detail-loader";
import {
  adminFinanceClient,
  adminPaymentOperationsClient,
  adminPlatformRevenueClient,
  type PlatformRevenuePage,
  type AdminPaymentOperations,
  type CustomerIssue,
  type CustomerIssueKind,
  type ReconciliationFinding,
  type RiskFlag,
  type WithdrawalDecision,
} from "@/lib/admin-finance-client";

export function useAdminPaymentAttempts() {
  const load = useCallback((signal: AbortSignal) => adminFinanceClient.listPaymentAttempts(signal), []);
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load payment attempts.");
  const detail = useDetailLoader(adminFinanceClient.getPaymentAttempt, "Unable to load payment details.");
  return { rows: data ?? [], loading, error, refresh, detail };
}

export function useAdminWithdrawals() {
  const load = useCallback((signal: AbortSignal) => adminFinanceClient.listWithdrawals(signal), []);
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load withdrawal requests.");
  const detail = useDetailLoader(adminFinanceClient.getWithdrawal, "Unable to load withdrawal details.");
  const { close } = detail;
  /** Decides the withdrawal, closes its detail, and reloads the list. */
  const decide = useCallback(async (withdrawalId: string, action: WithdrawalDecision) => {
    await adminFinanceClient.decideWithdrawal(withdrawalId, action);
    close();
    await refresh();
  }, [close, refresh]);
  return { rows: data ?? [], loading, error, refresh, detail, decide };
}

export function useAdminFinancialExceptions() {
  const load = useCallback(async (signal: AbortSignal) => {
    const [findings, flags] = await Promise.all([
      adminFinanceClient.listReconciliationFindings(signal),
      adminFinanceClient.listRiskFlags(signal),
    ]);
    return { findings, flags };
  }, []);
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load financial exceptions.");

  /** `repair` runs the server's deterministic repair; other actions record a status with a note. */
  const transition = useCallback(async (
    item: ReconciliationFinding | RiskFlag,
    kind: "finding" | "flag",
    action: string,
    note: string,
  ) => {
    if (action === "repair") await adminFinanceClient.repairFinding(item.id);
    else {
      if (!note.trim()) throw new Error("A resolution reason is required.");
      if (kind === "finding") await adminFinanceClient.updateFinding(item.id, { status: action, reason: note });
      else await adminFinanceClient.updateRiskFlag(item.id, { status: action, resolution: note });
    }
    await refresh();
  }, [refresh]);

  return { findings: data?.findings ?? [], flags: data?.flags ?? [], loading, error, refresh, transition };
}

const issueKinds: CustomerIssueKind[] = ["returns", "refunds", "disputes"];

export function useAdminCustomerIssues() {
  const load = useCallback(async (signal: AbortSignal) => {
    const lists = await Promise.all(issueKinds.map((kind) => adminFinanceClient.listIssues(kind, signal)));
    return Object.fromEntries(issueKinds.map((kind, index) => [kind, lists[index]])) as Record<CustomerIssueKind, CustomerIssue[]>;
  }, []);
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load customer issues.");
  const update = useCallback(async (kind: CustomerIssueKind, issueId: string, action: string, reason: string) => {
    await adminFinanceClient.updateIssue(kind, issueId, action, reason);
    await refresh();
  }, [refresh]);
  return { records: data ?? { returns: [], refunds: [], disputes: [] }, loading, error, refresh, update };
}

export function usePaymentRecheck() {
  return useCallback(async (paymentIntentId: string) => {
    const result = await adminFinanceClient.recheckPaymentIntent(paymentIntentId);
    if (result?.outcome === "RETRY_SCHEDULED") throw new Error("Unable to confirm payment status.");
    return result;
  }, []);
}

const emptyCounts = { pending: 0, delayed: 0, stuck: 0, reversed: 0, needsReview: 0 };

/** `query` is the serialized filter/search/page query the page composes. */
export function useAdminPaymentOperations(query: string, fallbackPage: { page: number; pageSize: number }) {
  const load = useCallback(
    (signal: AbortSignal) => adminPaymentOperationsClient.list(new URLSearchParams(query), signal),
    [query],
  );
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load payment operations.");
  // Normalize defensively: an older server can omit sections of the response.
  const normalized: AdminPaymentOperations = {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    counts: data?.counts && typeof data.counts === "object" ? data.counts : emptyCounts,
    pagination: data?.pagination && typeof data.pagination === "object"
      ? data.pagination
      : { ...fallbackPage, total: 0, totalPages: 0 },
  };
  return { data: normalized, loading, error, refresh };
}

const emptyRevenue: PlatformRevenuePage = {
  rows: [],
  counts: { cashRevenue: 0, pending: 0, promotionRevenue: 0, needsReview: 0 },
  pagination: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
};

/** Keeps the last good page visible while a refetch or retry is in flight. */
export function useAdminPlatformRevenue(query: string) {
  const load = useCallback(
    (signal: AbortSignal) => adminPlatformRevenueClient.list(new URLSearchParams(query), signal),
    [query],
  );
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load platform revenue.");
  return { data: data ?? emptyRevenue, loading, error, refresh };
}
