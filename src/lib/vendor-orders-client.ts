import { apiRequest, isApiRequestError } from "@/lib/api-request";
import type { PublicStore, VendorSubOrder } from "@/providers/VendorDataProvider";

export const vendorOrdersClient = {
  list: async () => (await apiRequest<{ orders?: VendorSubOrder[] }>("/api/vendors/orders", { fallbackError: "Unable to load orders." })).orders ?? [],
  /** Resolves to the status the server recorded; conflicts get a refresh hint. */
  async updateStatus(subOrderId: string, status: string) {
    try {
      const body = await apiRequest<{ status?: string }>(`/api/vendors/orders/${encodeURIComponent(subOrderId)}`, { method: "PATCH", json: { status } });
      if (!body?.status) throw new Error("This order can no longer be moved to that status.");
      return body.status;
    } catch (error) {
      throw new Error(
        isApiRequestError(error) && error.status === 409
          ? "The order changed. Refresh and try again."
          : "This order can no longer be moved to that status.",
      );
    }
  },
};

export const publicStoresClient = {
  /** Public shop directory; accepts the legacy `{ stores }` shape too. */
  async list() {
    const body = await apiRequest<PublicStore[] | { stores?: PublicStore[] }>("/api/vendors/public", { cache: "default", fallbackError: "Failed to fetch stores" });
    return Array.isArray(body) ? body : body?.stores ?? [];
  },
};
