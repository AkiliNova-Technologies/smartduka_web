import { afterEach, describe, expect, it, vi } from "vitest";
import { vendorOrdersClient } from "@/lib/vendor-orders-client";
import { reviewsClient } from "@/lib/reviews-client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("vendor order status errors", () => {
  it("says the move is invalid only when the server rejects it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ error: { code: "INVALID", message: "x" } }, 422)));
    await expect(vendorOrdersClient.updateStatus("s1", "SHIPPED")).rejects.toThrow("This order can no longer be moved to that status.");
  });

  it("asks for a refresh on a conflict", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ error: { code: "CONFLICT", message: "x" } }, 409)));
    await expect(vendorOrdersClient.updateStatus("s1", "SHIPPED")).rejects.toThrow("The order changed. Refresh and try again.");
  });

  it("keeps auth and server errors' own message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ error: { code: "UNAUTHORIZED", message: "Please sign in again." } }, 401)));
    await expect(vendorOrdersClient.updateStatus("s1", "SHIPPED")).rejects.toThrow("Please sign in again.");
  });

  it("reports a network failure as a connection problem, not a status problem", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(vendorOrdersClient.updateStatus("s1", "SHIPPED")).rejects.toThrow(/offline/);
  });
});

describe("review eligibility freshness", () => {
  it("shares one in-flight request, but a fresh request after a save does not reuse it", async () => {
    let resolveFirst!: (value: Response) => void;
    const fetch = vi.fn()
      .mockReturnValueOnce(new Promise<Response>((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(json({ data: { purchases: [{ id: "p1", variantName: null, existing: { id: "r1", rating: 5, comment: null } }] } }));
    vi.stubGlobal("fetch", fetch);

    const initial = reviewsClient.eligibility("product", "prod-1");
    const shared = reviewsClient.eligibility("product", "prod-1");
    expect(shared).toBe(initial);
    expect(fetch).toHaveBeenCalledTimes(1);

    const fresh = await reviewsClient.eligibility("product", "prod-1", { fresh: true });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fresh.purchases[0].existing?.id).toBe("r1");

    resolveFirst(json({ data: { purchases: [{ id: "p1", variantName: null, existing: null }] } }));
    await initial;
  });
});
