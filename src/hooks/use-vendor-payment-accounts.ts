"use client";

import { useCallback } from "react";
import { useAsyncResource } from "@/hooks/use-async-resource";
import {
  vendorPaymentAccountsClient,
  type VendorPaymentAccountAction,
  type VendorPaymentAccountInput,
} from "@/lib/vendor-payment-accounts-client";

export function useVendorPaymentAccounts() {
  const load = useCallback((signal: AbortSignal) => vendorPaymentAccountsClient.list(signal), []);
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load payment accounts.");
  const submit = useCallback(async (input: VendorPaymentAccountInput) => {
    await vendorPaymentAccountsClient.submit(input);
    await refresh();
  }, [refresh]);
  const apply = useCallback(async (accountId: string, action: VendorPaymentAccountAction) => {
    await vendorPaymentAccountsClient.apply(accountId, action);
    await refresh();
  }, [refresh]);
  return { accounts: data ?? [], loading, loadError: error, refresh, submit, apply };
}
