"use client";

import { useCallback, useState } from "react";
import { vendorTransactionsClient } from "@/lib/vendor-transactions-client";
import type { VendorTransactionRow } from "@/services/vendor-transactions";

/** On-demand detail for the transaction sheet; failures are reported, not thrown. */
export function useVendorTransactionDetail() {
  const [selected, setSelected] = useState<VendorTransactionRow | null>(null);
  const [loading, setLoading] = useState(false);
  const open = useCallback(async (transactionId: string) => {
    setLoading(true);
    try {
      setSelected(await vendorTransactionsClient.get(transactionId));
      return null;
    } catch (cause) {
      return cause instanceof Error ? cause.message : "Unable to load transaction details.";
    } finally {
      setLoading(false);
    }
  }, []);
  return { selected, setSelected, loading, open };
}
