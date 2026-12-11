import { apiRequest } from "@/lib/api-request";
import type { UserOrder, UserSettings, WishlistItem } from "@/providers/UserDataProvider";

export type PlaceOrderInput = {
  items: { productId: string; variantId?: string | null; quantity: number }[];
  shippingAddress?: string;
  shippingPhone: string;
  deliveryDistrict?: string;
  fulfillmentSelections?: { vendorId: string; method: "DELIVERY" | "PICKUP"; branchId?: string; pickupContact?: string }[];
  paymentGateway: "MTN_MOMO" | "AIRTEL_MONEY";
  checkoutRequestId: string;
  notes?: string;
};

/** Account-scoped customer data used by `UserDataProvider`. */
export const userDataClient = {
  getSettings: () => apiRequest<UserSettings>("/api/settings", { fallbackError: "Unable to load settings." }),
  updateSettings: (updates: Partial<UserSettings>) =>
    apiRequest<UserSettings>("/api/settings", { method: "PATCH", json: updates, fallbackError: "Failed to save settings." }),

  listWishlist: async () => (await apiRequest<{ items?: WishlistItem[] }>("/api/wishlist", { fallbackError: "Unable to load wishlist." })).items ?? [],
  addToWishlist: (productId: string) =>
    apiRequest("/api/wishlist", { method: "POST", json: { productId }, fallbackError: "Failed to update wishlist" }),
  removeFromWishlist: (productId: string) =>
    apiRequest("/api/wishlist", { method: "DELETE", json: { productId }, fallbackError: "Failed to update wishlist" }),

  listOrders: async (signal?: AbortSignal) =>
    (await apiRequest<{ orders?: UserOrder[] }>("/api/orders", { signal, fallbackError: "Unable to load orders." })).orders ?? [],
  /** Returns the created order id when the server reports one. */
  placeOrder: async (input: PlaceOrderInput) => {
    const body = await apiRequest<{ order?: { id?: unknown } }>("/api/orders", { method: "POST", json: input, fallbackError: "Failed to place order" });
    return typeof body?.order?.id === "string" ? body.order.id : undefined;
  },
};
