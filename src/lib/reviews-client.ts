import { apiRequest } from "@/lib/api-request";
import { uploadImageToSupabase } from "@/lib/supabase/upload-image";

export type ReviewKind = "product" | "shop";

export type ExistingReview = { id: string; rating: number; title?: string | null; comment: string | null; imageUrls?: string[] } | null;
export type ReviewEligibility = { purchases: Array<{ id: string; variantName: string | null; existing: ExistingReview }> };

export type VendorReview = {
  id: string;
  rating: number;
  title?: string | null;
  comment: string | null;
  imageUrls?: string[];
  status: string;
  createdAt: string;
  user: { name: string | null };
  product?: { name: string; images?: { url: string }[] };
  vendorReplies: { body: string; createdAt: string }[];
};
export type VendorReviewList = { productReviews: VendorReview[]; shopReviews: VendorReview[] };

const id = (value: string) => encodeURIComponent(value);

// Several entry points on one page can ask about the same resource at once;
// share a single in-flight request per resource.
const eligibilityRequests = new Map<string, Promise<ReviewEligibility>>();

export const reviewsClient = {
  /**
   * `fresh` skips any shared in-flight request, which may predate a review the
   * customer just saved, and makes this the request later callers share.
   */
  eligibility(kind: ReviewKind, resourceId: string, options: { fresh?: boolean } = {}) {
    const url = `/api/reviews/eligible?kind=${kind}&id=${id(resourceId)}`;
    const existing = eligibilityRequests.get(url);
    if (existing && !options.fresh) return existing;
    const request: Promise<ReviewEligibility> = apiRequest<ReviewEligibility>(url, { fallbackError: "Unable to check review eligibility." })
      .finally(() => {
        if (eligibilityRequests.get(url) === request) eligibilityRequests.delete(url);
      });
    eligibilityRequests.set(url, request);
    return request;
  },
  /** Creates a review for a purchase, or updates the existing one. */
  save: (kind: ReviewKind, existingId: string | null, body: Record<string, unknown>) =>
    apiRequest(existingId ? `/api/reviews/${kind}/${id(existingId)}` : `/api/reviews/${kind}`, {
      method: existingId ? "PATCH" : "POST",
      json: body,
      fallbackError: "Could not save review.",
    }),
  remove: (kind: ReviewKind, reviewId: string) =>
    apiRequest(`/api/reviews/${kind}/${id(reviewId)}`, { method: "DELETE", fallbackError: "Could not delete review." }),
  report: (kind: ReviewKind, reviewId: string, reason: string) =>
    apiRequest(`/api/reviews/${kind}/${id(reviewId)}/report`, { method: "POST", json: { reason }, fallbackError: "Unable to report this review." }),
  async uploadPhoto(file: File) {
    const result = await uploadImageToSupabase({ file, purpose: "review-image" });
    if (!result.success || !result.url) throw new Error(result.error ?? "Photo upload failed.");
    return result.url;
  },
};

export const vendorReviewsClient = {
  list: () => apiRequest<VendorReviewList>("/api/vendor/reviews", { fallbackError: "We couldn’t load your reviews. Please try again." }),
  reply: (kind: ReviewKind, reviewId: string, body: string) =>
    apiRequest(`/api/vendor/reviews/${kind}/${id(reviewId)}/reply`, { method: "PUT", json: { body }, fallbackError: "We couldn’t save your reply." }),
};
