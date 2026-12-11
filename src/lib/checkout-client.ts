import { apiRequest } from "@/lib/api-request";

export type FulfillmentMethod = "DELIVERY" | "PICKUP";
export type CheckoutBranchOption = {
  id: string; name: string; isPrimary: boolean; pickupEnabled: boolean; deliveryEnabled: boolean; addressLine: string | null; district: string | null;
  city: string | null; pickupInstructions: string | null; deliveryFee: number | null; deliveryEstimate: string | null;
};
export type CheckoutShopFulfillment = {
  id: string; storeName: string; configurationMode: "BRANCH" | "LEGACY"; fulfillmentMethods: FulfillmentMethod[]; deliveryFee: number; deliveryEstimate: string | null;
  pickupLocation: string | null; pickupDirections: string | null; pickupInstructions: string | null; returnWindowDays: number; returnPolicy: string | null;
  acceptsExchanges: boolean; exchangePolicy: string | null; branches: CheckoutBranchOption[];
};
export type BranchAvailabilityStatus = "AVAILABLE" | "INSUFFICIENT_STOCK" | "UNAVAILABLE" | "INACTIVE";
export type BranchAvailabilityRequest = Array<{
  vendorId: string;
  method: FulfillmentMethod | undefined;
  district: string | undefined;
  items: Array<{ productId: string; variantId: string | null; quantity: number }>;
}>;

const FULFILLMENT_PATH = "/api/checkout/fulfillment";

export const checkoutClient = {
  async fulfillmentOptions(vendorIds: string[], signal?: AbortSignal) {
    const params = new URLSearchParams();
    vendorIds.forEach((vendorId) => params.append("vendorId", vendorId));
    const body = await apiRequest<{ shops?: CheckoutShopFulfillment[] }>(`${FULFILLMENT_PATH}?${params}`, { signal, fallbackError: "Unable to load fulfilment options." });
    return body?.shops ?? [];
  },
  /** Per-branch stock status for the basket, keyed by branch id. */
  async branchAvailability(shops: BranchAvailabilityRequest, signal?: AbortSignal) {
    const body = await apiRequest<{ shops?: Array<{ branches: Array<{ id: string; status: BranchAvailabilityStatus }> }> }>(FULFILLMENT_PATH, {
      method: "POST",
      json: { shops },
      signal,
      fallbackError: "Unable to check branch availability.",
    });
    return Object.fromEntries((body?.shops ?? []).flatMap((shop) => shop.branches.map((branch) => [branch.id, branch.status]))) as Record<string, BranchAvailabilityStatus>;
  },
};
