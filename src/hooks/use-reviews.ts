"use client";

import { useCallback, useEffect, useState } from "react";
import { reviewsClient, type ReviewEligibility, type ReviewKind } from "@/lib/reviews-client";

/** Purchases the signed-in customer may review; `null` until known. */
export function useReviewEligibility(kind: ReviewKind, resourceId: string, enabled: boolean) {
  const [purchases, setPurchases] = useState<ReviewEligibility["purchases"] | null>(null);
  const reload = useCallback(async () => {
    try { setPurchases((await reviewsClient.eligibility(kind, resourceId)).purchases); }
    // Eligibility only decides whether to offer a review action; on failure, offer none.
    catch { setPurchases([]); }
  }, [kind, resourceId]);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    reviewsClient.eligibility(kind, resourceId)
      .then((result) => { if (!cancelled) setPurchases(result.purchases); })
      .catch(() => { if (!cancelled) setPurchases([]); });
    return () => { cancelled = true; };
  }, [enabled, kind, resourceId]);
  return { purchases, reload };
}

export function useReviewActions(kind: ReviewKind) {
  const save = useCallback(
    (existingId: string | null, body: Record<string, unknown>) => reviewsClient.save(kind, existingId, body),
    [kind],
  );
  const remove = useCallback((reviewId: string) => reviewsClient.remove(kind, reviewId), [kind]);
  const uploadPhotos = useCallback((files: File[]) => Promise.all(files.map((file) => reviewsClient.uploadPhoto(file))), []);
  return { save, remove, uploadPhotos };
}
