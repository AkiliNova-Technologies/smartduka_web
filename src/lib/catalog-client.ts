import { apiRequest } from "@/lib/api-request";
import type { CategoryTree, Product } from "@/types/marketplace";

export const catalogClient = {
  /** Public, cacheable category tree. */
  categoryTree: (options: { includeInactive?: boolean } = {}) =>
    apiRequest<CategoryTree[]>(`/api/categories?mode=tree${options.includeInactive ? "&includeInactive=true" : ""}`, {
      cache: options.includeInactive ? "no-store" : "default",
      fallbackError: "Failed to load categories",
    }),
  /** Public marketplace products, cacheable by the browser like before. */
  publicProducts: () => apiRequest<Product[]>("/api/products", { cache: "default", fallbackError: "Failed to load products" }),
  /** The signed-in vendor's own catalogue, always fresh. */
  vendorProducts: () => apiRequest<Product[]>("/api/vendor/products", { fallbackError: "Failed to load products" }),
};
