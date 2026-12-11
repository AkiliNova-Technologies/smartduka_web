import { apiRequest } from "@/lib/api-request";

/** Merchant accounts that receive customer payments directly (not payouts). */
export type VendorPaymentAccount = {
  id: string;
  provider: "MTN_MOMO" | "AIRTEL_MONEY";
  merchantName: string | null;
  maskedMerchantCode: string | null;
  maskedMerchantPhone: string | null;
  status: "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";
  isDefault: boolean;
  verificationNote: string | null;
  createdAt: string;
  verifiedAt: string | null;
};
export type VendorPaymentAccountAction = "set-default" | "resubmit" | "delete";
export type VendorPaymentAccountInput = {
  provider: VendorPaymentAccount["provider"];
  merchantName: string;
  merchantCode: string;
  merchantPhone: string;
};

const PATH = "/api/v1/vendor/payment-accounts";

export const vendorPaymentAccountsClient = {
  list: async (signal?: AbortSignal) =>
    (await apiRequest<{ accounts: VendorPaymentAccount[] }>(PATH, { signal, fallbackError: "Unable to load payment accounts." })).accounts,
  submit: (input: VendorPaymentAccountInput) =>
    apiRequest(PATH, { method: "POST", json: input, fallbackError: "Unable to submit account." }),
  apply: (accountId: string, action: VendorPaymentAccountAction) =>
    action === "delete"
      ? apiRequest(`${PATH}/${encodeURIComponent(accountId)}`, { method: "DELETE", fallbackError: "Unable to update account." })
      : apiRequest(`${PATH}/${encodeURIComponent(accountId)}`, { method: "PATCH", json: { action }, fallbackError: "Unable to update account." }),
};
