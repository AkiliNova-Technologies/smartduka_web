"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reviewsClient, type ReviewEligibility, type ReviewKind } from "@/lib/reviews-client";

/** Purchases the signed-in customer may review; `null` until known. */
export function useReviewEligibility(kind: ReviewKind, resourceId: string, enabled: boolean) {
  const [purchases, setPurchases] = useState<ReviewEligibility["purchases"] | null>(null);
  // Every request takes a number; only the latest may set state, so an
  // initial load that resolves after a post-save reload cannot undo it.
  const latest = useRef(0);
  const request = useCallback(async (fresh: boolean) => {
    const current = ++latest.current;
    let next: ReviewEligibility["purchases"];
    try { next = (await reviewsClient.eligibility(kind, resourceId, { fresh })).purchases; }
    // Eligibility only decides whether to offer a review action; on failure, offer none.
    catch { next = []; }
    if (current === latest.current) setPurchases(next);
  }, [kind, resourceId]);
  /** After a save or delete: never reuse a request that predates it. */
  const reload = useCallback(() => request(true), [request]);
  useEffect(() => {
    if (!enabled) return;
    void request(false);
    // Unmount or a changed resource invalidates whatever is still in flight.
    return () => { latest.current += 1; };
  }, [enabled, request]);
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
