import { apiRequest } from "@/lib/api-request";

/**
 * Vendor-to-platform payments (subscriptions and advertising). These settle
 * to the platform's own ledger, separate from marketplace customer payments.
 */
export type PlatformPaymentReadiness = { provider: string; ready: boolean; readiness: string };
export type PlatformPaymentInitiation = { id: string; status: string };

const PLATFORM_PAYMENTS_PATH = "/api/v1/vendor/platform-payments";

export const platformPaymentsClient = {
  readiness: (signal?: AbortSignal) =>
    apiRequest<PlatformPaymentReadiness>(PLATFORM_PAYMENTS_PATH, { signal, fallbackError: "Unable to check payment availability." }),
  initiate: (input: { revenueOrderId: string; payerPhone: string; idempotencyKey: string }) =>
    apiRequest<PlatformPaymentInitiation>(PLATFORM_PAYMENTS_PATH, { method: "POST", json: input, fallbackError: "Unable to start payment." }),
};
