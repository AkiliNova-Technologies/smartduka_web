import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError, apiRequest } from "@/lib/api-request";

const respond = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

describe("apiRequest transport", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("unwraps legacy and V1 data envelopes", async () => {
    respond(200, { success: true, data: { id: "a" } });
    await expect(apiRequest("/api/legacy")).resolves.toEqual({ id: "a" });
    respond(200, { data: [1, 2] });
    await expect(apiRequest("/api/v1/list")).resolves.toEqual([1, 2]);
    respond(200, { url: "https://cdn/x.png" });
    await expect(apiRequest("/api/storage/upload")).resolves.toEqual({ url: "https://cdn/x.png" });
  });

  it("reports legacy string errors and V1 error objects with status and code", async () => {
    respond(409, { success: false, error: "Already reported.", code: "DUPLICATE" });
    await expect(apiRequest("/api/x")).rejects.toMatchObject({ message: "Already reported.", status: 409, code: "DUPLICATE" });
    respond(404, { error: { code: "NOT_FOUND", message: "Order not found." } });
    await expect(apiRequest("/api/v1/x")).rejects.toMatchObject({ message: "Order not found.", status: 404, code: "NOT_FOUND" });
  });

  it("treats success:false as a failure even with a 200 status", async () => {
    respond(200, { success: false, error: "Rejected." });
    await expect(apiRequest("/api/x")).rejects.toBeInstanceOf(ApiRequestError);
  });

  it("falls back to the caller's message when the body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>502</html>", { status: 502 })));
    await expect(apiRequest("/api/x", { fallbackError: "Unable to load." })).rejects.toMatchObject({ message: "Unable to load.", status: 502 });
  });

  it("serializes JSON bodies, defaults to no-store, and forwards the abort signal", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: null })));
    vi.stubGlobal("fetch", fetch);
    const signal = new AbortController().signal;
    await apiRequest("/api/x", { method: "POST", json: { a: 1 }, signal });
    expect(fetch).toHaveBeenCalledWith("/api/x", expect.objectContaining({
      method: "POST",
      cache: "no-store",
      body: JSON.stringify({ a: 1 }),
      signal,
    }));
    const headers = fetch.mock.calls[0][1].headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("keeps caller headers whatever form they take", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: null })));
    vi.stubGlobal("fetch", fetch);
    await apiRequest("/api/x", { headers: new Headers({ "Idempotency-Key": "k1" }) });
    await apiRequest("/api/x", { headers: [["Idempotency-Key", "k2"]] });
    expect((fetch.mock.calls[0][1].headers as Headers).get("Idempotency-Key")).toBe("k1");
    expect((fetch.mock.calls[1][1].headers as Headers).get("Idempotency-Key")).toBe("k2");
  });
});
