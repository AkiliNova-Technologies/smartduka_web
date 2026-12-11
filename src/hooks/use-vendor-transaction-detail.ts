"use client";

import { useDetailLoader } from "@/hooks/use-detail-loader";
import { vendorTransactionsClient } from "@/lib/vendor-transactions-client";

/** On-demand detail for the transaction sheet; only the latest pick is shown. */
export function useVendorTransactionDetail() {
  return useDetailLoader(vendorTransactionsClient.get, "Unable to load transaction details.");
}
