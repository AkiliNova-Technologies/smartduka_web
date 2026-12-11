import { apiRequest, isApiRequestError } from "@/lib/api-request";
import type { PublicStore, VendorSubOrder } from "@/providers/VendorDataProvider";

export const vendorOrdersClient = {
  list: async () => (await apiRequest<{ orders?: VendorSubOrder[] }>("/api/vendors/orders", { fallbackError: "Unable to load orders." })).orders ?? [],
  /** Resolves to the status the server recorded; conflicts get a refresh hint. */
  async updateStatus(subOrderId: string, status: string) {
    let body: { status?: string } | null;
    try {
      body = await apiRequest<{ status?: string }>(`/api/vendors/orders/${encodeURIComponent(subOrderId)}`, {
        method: "PATCH",
        json: { status },
        fallbackError: "Unable to update this order. Please try again.",
      });
    } catch (error) {
      // Only the server's own rejection of the move means the order can't take
      // that status; network, auth and server errors keep their own message.
      if (isApiRequestError(error) && error.status === 409)
        throw new Error("The order changed. Refresh and try again.");
      if (isApiRequestError(error) && (error.status === 400 || error.status === 422))
        throw new Error("This order can no longer be moved to that status.");
      if (isApiRequestError(error)) throw error;
      throw new Error("You appear to be offline. Check your connection and try again.");
    }
    if (!body?.status) throw new Error("Unable to confirm the order's new status. Refresh to check it.");
    return body.status;
  },
};

export const publicStoresClient = {
  /** Public shop directory; accepts the legacy `{ stores }` shape too. */
  async list() {
    const body = await apiRequest<PublicStore[] | { stores?: PublicStore[] }>("/api/vendors/public", { cache: "default", fallbackError: "Failed to fetch stores" });
    return Array.isArray(body) ? body : body?.stores ?? [];
  },
};
