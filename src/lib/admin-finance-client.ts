import { apiRequest } from "@/lib/api-request";
import type { AdminPaymentRow, PaymentCounts } from "@/components/admin/payment-table";

const id = (value: string) => encodeURIComponent(value);

export type AdminPaymentAttempt = {
  id: string; orderId: string; gateway: string; amount: string | number; currency: string; status: string; providerStatus: string | null;
  createdAt: string; initiatedAt?: string | null; verifiedAt?: string | null; completedAt?: string | null; reversedAt?: string | null;
  order: { orderNumber: string; paymentStatus: string; status: string; customer: { name: string | null; email: string | null } };
};
export type AdminPaymentAttemptDetail = AdminPaymentAttempt & {
  merchantReference: string; providerTrackingId: string | null; confirmationCode: string | null; paymentMethod: string | null; lastVerifiedAt: string | null;
};

export type AdminWithdrawal = {
  id: string; amount: string | number; currency: string | null; status: string; maskedDestination: string | null; destinationType: string | null;
  createdAt: string; updatedAt: string; approvedAt?: string | null; rejectedAt?: string | null; cancelledAt?: string | null; readyAt?: string | null; processedAt?: string | null;
  vendor: { id: string; storeName: string; status: string; owner: { name: string | null; email: string | null } };
};
export type AdminWithdrawalDetail = AdminWithdrawal & {
  allocationSummary: { count: number; activeCount: number };
  readiness: { eligible: boolean; reasons: string[] };
};
export type WithdrawalDecision = "approve" | "reject";

export type ReconciliationFinding = { id: string; type: string; domain: string; severity: string; status: string; entityType: string; entityId: string; detectedAt: string; metadata?: unknown };
export type RiskFlag = { id: string; scope: string; category: string; severity: string; status: string; reason: string; createdAt: string; vendorId?: string; orderId?: string; subOrderId?: string; payoutId?: string };

export type CustomerIssueKind = "returns" | "refunds" | "disputes";
export type CustomerIssue = {
  id: string; status: string; subOrderId: string; createdAt: string; reason: string; amount?: string | number; currency?: string;
  customerId?: string; vendorId?: string; orderId?: string; openedAt?: string; items?: Array<{ quantity: number }>;
};

export type PaymentRecheckResult = { outcome?: string };

export const adminFinanceClient = {
  listPaymentAttempts: (signal?: AbortSignal) =>
    apiRequest<AdminPaymentAttempt[]>("/api/admin/finance/payments", { signal, fallbackError: "Unable to load payment attempts." }),
  getPaymentAttempt: (attemptId: string, signal?: AbortSignal) =>
    apiRequest<AdminPaymentAttemptDetail>(`/api/admin/finance/payments/${id(attemptId)}`, { signal, fallbackError: "Unable to load payment details." }),

  listWithdrawals: (signal?: AbortSignal) =>
    apiRequest<AdminWithdrawal[]>("/api/admin/finance/withdrawals", { signal, fallbackError: "Unable to load withdrawal requests." }),
  getWithdrawal: (withdrawalId: string, signal?: AbortSignal) =>
    apiRequest<AdminWithdrawalDetail>(`/api/admin/finance/withdrawals/${id(withdrawalId)}`, { signal, fallbackError: "Unable to load withdrawal details." }),
  decideWithdrawal: (withdrawalId: string, action: WithdrawalDecision) =>
    apiRequest(`/api/admin/finance/withdrawals/${id(withdrawalId)}`, { method: "PATCH", json: { action }, fallbackError: "Withdrawal could not be updated." }),

  listReconciliationFindings: (signal?: AbortSignal) =>
    apiRequest<ReconciliationFinding[]>("/api/admin/reconciliation/findings", { signal, fallbackError: "Unable to load reconciliation findings." }),
  listRiskFlags: (signal?: AbortSignal) =>
    apiRequest<RiskFlag[]>("/api/admin/risk-flags", { signal, fallbackError: "Unable to load risk flags." }),
  updateFinding: (findingId: string, input: { status: string; reason: string }) =>
    apiRequest(`/api/admin/reconciliation/findings/${id(findingId)}`, { method: "PATCH", json: input, fallbackError: "Action could not be completed." }),
  repairFinding: (findingId: string) =>
    apiRequest(`/api/admin/reconciliation/findings/${id(findingId)}/repair`, { method: "POST", fallbackError: "Action could not be completed." }),
  updateRiskFlag: (flagId: string, input: { status: string; resolution: string }) =>
    apiRequest(`/api/admin/risk-flags/${id(flagId)}`, { method: "PATCH", json: input, fallbackError: "Action could not be completed." }),

  listIssues: (kind: CustomerIssueKind, signal?: AbortSignal) =>
    apiRequest<CustomerIssue[]>(`/api/admin/${kind}`, { signal, fallbackError: "Unable to load customer issues." }),
  updateIssue: (kind: CustomerIssueKind, issueId: string, action: string, reason: string) =>
    apiRequest(`/api/admin/${kind}/${id(issueId)}`, {
      method: "PATCH",
      json: kind === "disputes" ? { status: action, resolution: reason } : { action, reason },
      fallbackError: "Action could not be completed.",
    }),

  recheckPaymentIntent: (paymentIntentId: string) =>
    apiRequest<PaymentRecheckResult>(`/api/admin/payment-intents/${id(paymentIntentId)}/reconcile`, { method: "POST", fallbackError: "Unable to confirm payment status." }),
};

export type AdminPaymentOperations = {
  rows: AdminPaymentRow[];
  counts: PaymentCounts;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export const adminPaymentOperationsClient = {
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    apiRequest<Partial<AdminPaymentOperations>>(`/api/admin/payments?${query}`, { signal, fallbackError: "Unable to load payment operations." }),
};

type PlatformRevenuePayment = {
  status: string;
  provider: string;
  reference: string | null;
  lastChecked?: string | null;
} | null;
export type PlatformRevenueRow = {
  id: string;
  vendor: string;
  type: string;
  status: string;
  serviceValue: string;
  creditApplied: string;
  cashAmount: string;
  createdAt: string;
  updatedAt: string;
  campaign: { id: string; productName: string | null; status: string } | null;
  payment: PlatformRevenuePayment;
};
export type PlatformRevenuePage = {
  rows: PlatformRevenueRow[];
  counts: {
    cashRevenue: number;
    pending: number;
    promotionRevenue: number;
    needsReview: number;
  };
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export const adminPlatformRevenueClient = {
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    apiRequest<PlatformRevenuePage>(`/api/admin/revenue?${query}`, { signal, fallbackError: "Unable to load platform revenue." }),
};
