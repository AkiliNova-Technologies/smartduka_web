import { apiRequest } from "@/lib/api-request";

export type SubscriptionPlan = {
  code: string; name: string; description: string | null; monthlyPrice: number; yearlyPrice: number; currency: string; staffSeats: number; features: unknown;
};
export type BillingInterval = "MONTHLY" | "YEARLY";
export type SubscriptionHistoryItem = {
  id: string; plan: { code: string; name: string }; status: string; currentPeriodStart: string | null; currentPeriodEnd: string | null;
  billingInterval: BillingInterval; amount: string; payment: { status: string; reference: string | null } | null;
};
export type VendorSubscriptionOverview = {
  entitlement: {
    status: string; daysRemaining: number; trialStartedAt: string | null; trialEndsAt: string | null;
    activeSubscription: { plan: SubscriptionPlan; currentPeriodEnd: string | null } | null;
  };
  plans: SubscriptionPlan[];
  history: SubscriptionHistoryItem[];
};

export const vendorSubscriptionClient = {
  read: (signal?: AbortSignal) =>
    apiRequest<VendorSubscriptionOverview>("/api/v1/vendor/subscription", { signal, fallbackError: "Unable to load subscription packages." }),
  schedulePlanChange: (input: { planCode: string; billingInterval: BillingInterval; idempotencyKey: string }) =>
    apiRequest<{ id: string }>("/api/v1/vendor/subscription/plan-change", { method: "POST", json: input, fallbackError: "Unable to schedule the subscription change." }),
  createPurchase: (input: { planCode: string; billingInterval: BillingInterval; idempotencyKey: string; lifecycleIntentId?: string }) =>
    apiRequest<{ id: string }>("/api/v1/vendor/subscription", { method: "POST", json: input, fallbackError: "Unable to create purchase." }),
};
