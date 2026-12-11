import { apiRequest } from "@/lib/api-request";
import type { VendorTransactionRow } from "@/services/vendor-transactions";

export const vendorTransactionsClient = {
  get: (transactionId: string) =>
    apiRequest<VendorTransactionRow>(`/api/v1/vendor/transactions/${encodeURIComponent(transactionId)}`, {
      fallbackError: "Unable to load transaction details.",
    }),
};
