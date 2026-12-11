"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { isAbortError } from "@/lib/api-request";
import {
  checkoutClient,
  type BranchAvailabilityRequest,
  type BranchAvailabilityStatus,
  type CheckoutShopFulfillment,
} from "@/lib/checkout-client";

/**
 * Loads how each shop in the basket can fulfil it. Superseded requests are
 * aborted so an older response never overwrites the current basket's options.
 * `onLoaded` lets the page seed its own selections from fresh options.
 */
export function useCheckoutFulfillmentOptions(
  vendorIdKey: string,
  onLoaded: (shops: CheckoutShopFulfillment[]) => void,
) {
  const [shops, setShops] = useState<CheckoutShopFulfillment[]>([]);
  // The settled status records which basket and attempt it belongs to; until
  // the current one settles, the options are loading. A changed basket never
  // shows the previous basket's error.
  const [settled, setSettled] = useState<{ key: string; attempt: number; status: "ready" | "error" } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const handleLoaded = useEffectEvent(onLoaded);

  useEffect(() => {
    if (!vendorIdKey) return;
    const controller = new AbortController();
    checkoutClient.fulfillmentOptions(vendorIdKey.split(","), controller.signal)
      .then((next) => {
        setShops(next);
        handleLoaded(next);
        setSettled({ key: vendorIdKey, attempt, status: "ready" });
      })
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted) return;
        setShops([]);
        setSettled({ key: vendorIdKey, attempt, status: "error" });
      });
    return () => controller.abort();
  }, [vendorIdKey, attempt]);

  const status: "loading" | "ready" | "error" =
    settled && settled.key === vendorIdKey && settled.attempt === attempt ? settled.status : "loading";
  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  return { shops, status, retry };
}

/**
 * Re-checks branch stock when the basket, methods, district or shops change.
 * The district is typed, so requests wait for a 300 ms pause. A failure clears
 * the statuses, which the page treats as unknown rather than available.
 */
export function useBranchAvailability(
  request: BranchAvailabilityRequest | null,
  shopsKey: string,
  onResolved: (statuses: Record<string, BranchAvailabilityStatus>) => void,
) {
  const [availability, setAvailability] = useState<Record<string, BranchAvailabilityStatus>>({});
  const handleResolved = useEffectEvent(onResolved);
  const requestKey = request ? JSON.stringify({ request, shopsKey }) : "";

  useEffect(() => {
    if (!requestKey) return;
    const { request: shops } = JSON.parse(requestKey) as { request: BranchAvailabilityRequest };
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      checkoutClient.branchAvailability(shops, controller.signal)
        .then((statuses) => {
          setAvailability(statuses);
          handleResolved(statuses);
        })
        .catch((error) => {
          if (!isAbortError(error) && !controller.signal.aborted) setAvailability({});
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey]);

  return availability;
}
