import { describe, expect, it } from "vitest";
import { isSecretAuthenticatedCronPassThrough } from "@/proxy";

describe("push delivery cron proxy boundary", () => {
  it("passes only the registered secret-authenticated workers with a bearer credential", () => {
    // Vercel Cron calls with GET, so the platform-revenue worker accepts GET
    // as well as POST from an external scheduler.
    for (const [method, pathname] of [
      ["GET", "/api/cron/push-delivery"],
      ["GET", "/api/cron/platform-revenue"],
      ["POST", "/api/cron/platform-revenue"],
    ])
      expect(
        isSecretAuthenticatedCronPassThrough(method, pathname, "Bearer configured-cron-secret"),
      ).toBe(true);

    for (const [method, pathname, authorization] of [
      ["POST", "/api/cron/push-delivery", "Bearer configured-cron-secret"],
      ["GET", "/api/cron/push-delivery/history", "Bearer configured-cron-secret"],
      ["GET", "/api/cron/platform-revenue/history", "Bearer configured-cron-secret"],
      ["GET", "/api/cron/push-delivery", "Basic configured-cron-secret"],
      ["GET", "/api/cron/push-delivery", "Bearer"],
    ]) {
      expect(
        isSecretAuthenticatedCronPassThrough(
          method,
          pathname,
          authorization,
        ),
      ).toBe(false);
    }
  });
});
