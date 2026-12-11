"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reviewsClient, vendorReviewsClient, type ReviewKind, type VendorReviewList } from "@/lib/reviews-client";

export function useVendorReviews() {
  const [data, setData] = useState<VendorReviewList>({ productReviews: [], shopReviews: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Share one in-flight request across strict-mode effect replays and
  // overlapping refreshes, as the finance hook does.
  const requestRef = useRef<Promise<void> | null>(null);

  const load = useCallback(async () => {
    if (requestRef.current) return requestRef.current;
    const request = (async () => {
      setLoading(true);
      setError(null);
      try { setData(await vendorReviewsClient.list()); }
      catch { setError("We couldn’t load your reviews. Please try again."); }
      finally { setLoading(false); }
    })();
    requestRef.current = request;
    try { await request; } finally { requestRef.current = null; }
  }, []);

  useEffect(() => { queueMicrotask(() => { void load(); }); }, [load]);

  const reply = useCallback((kind: ReviewKind, reviewId: string, body: string) => vendorReviewsClient.reply(kind, reviewId, body), []);
  const report = useCallback((kind: ReviewKind, reviewId: string, reason: string) => reviewsClient.report(kind, reviewId, reason), []);

  return { data, loading, error, load, reply, report };
}
