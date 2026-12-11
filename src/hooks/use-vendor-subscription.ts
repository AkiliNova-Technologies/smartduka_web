"use client";

import { useCallback, useState } from "react";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { platformPaymentsClient } from "@/lib/platform-payments-client";
import {
  vendorSubscriptionClient,
  type BillingInterval,
  type SubscriptionPlan,
} from "@/lib/vendor-subscription-client";

export function useVendorSubscription() {
  const load = useCallback(async (signal: AbortSignal) => {
    const [overview, readiness] = await Promise.all([
      vendorSubscriptionClient.read(signal),
      // Readiness only decides whether paying is offered; a failure means "not ready".
      platformPaymentsClient.readiness(signal).catch(() => null),
    ]);
    return { overview, paymentsReady: Boolean(readiness?.ready) };
  }, []);
  const { data, error, refresh } = useAsyncResource(load, "Unable to load subscription packages.");
  const [busy, setBusy] = useState(false);

  /**
   * Starts a plan purchase. An existing subscriber first schedules the change,
   * then the purchase and MTN request are created. Access is granted only by
   * server reconciliation after MTN confirms payment, never here.
   */
  const purchase = useCallback(async (input: {
    plan: SubscriptionPlan;
    billingInterval: BillingInterval;
    payerPhone: string;
    hasActiveSubscription: boolean;
  }) => {
    setBusy(true);
    try {
      const lifecycleIntentId = input.hasActiveSubscription
        ? (await vendorSubscriptionClient.schedulePlanChange({
            planCode: input.plan.code,
            billingInterval: input.billingInterval,
            idempotencyKey: crypto.randomUUID(),
          })).id
        : undefined;
      const order = await vendorSubscriptionClient.createPurchase({
        planCode: input.plan.code,
        billingInterval: input.billingInterval,
        idempotencyKey: crypto.randomUUID(),
        lifecycleIntentId,
      });
      await platformPaymentsClient.initiate({
        revenueOrderId: order.id,
        payerPhone: input.payerPhone,
        idempotencyKey: crypto.randomUUID(),
      });
    } finally {
      // Whatever happened, show the server's current state.
      await refresh();
      setBusy(false);
    }
  }, [refresh]);

  return {
    data: data?.overview ?? null,
    ready: data?.paymentsReady ?? false,
    failure: error ?? "",
    load: refresh,
    busy,
    purchase,
  };
}
