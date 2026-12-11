import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => ({
  payments: vi.fn(),
  campaigns: vi.fn(),
  subscriptions: vi.fn(),
  announcements: vi.fn(),
  publications: vi.fn(),
  marketing: vi.fn(),
  push: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidateTag: jobs.revalidateTag }));
vi.mock("@/services/platform-payment-reconciliation", () => ({
  PlatformPaymentReconciliationService: { scheduleDue: jobs.payments },
}));
vi.mock("@/services/promotion-campaign-scheduler", () => ({
  PromotionCampaignScheduler: { run: jobs.campaigns },
}));
vi.mock("@/services/subscription-scheduler", () => ({
  SubscriptionScheduler: { run: jobs.subscriptions },
}));
vi.mock("@/services/announcements", () => ({
  AnnouncementService: { advanceLifecycle: jobs.announcements },
}));
vi.mock("@/services/store-publications", () => ({
  StorePublicationService: { advanceLifecycle: jobs.publications },
}));
vi.mock("@/services/marketing-notifications", () => ({
  MarketingNotificationService: { advanceLifecycle: jobs.marketing },
}));
vi.mock("@/services/push-delivery-outbox", () => ({
  PushDeliveryOutboxService: { run: jobs.push },
}));

import { POST } from "@/app/api/cron/platform-revenue/route";
import { isSecretAuthenticatedCronPassThrough } from "@/proxy";

const url = "https://mezora.test/api/cron/platform-revenue";
const allJobs = () => [
  jobs.payments,
  jobs.campaigns,
  jobs.subscriptions,
  jobs.announcements,
  jobs.publications,
  jobs.marketing,
  jobs.push,
];

describe("platform revenue cron authorization", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "platform-worker-secret");
    for (const job of allJobs()) job.mockReset().mockResolvedValue({ ok: true });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("never authorizes by session identity, only by the worker secret", async () => {
    // A browser session cookie for an account using the former worker email
    // must not run any job.
    const cookieOnly = await POST(new Request(url, {
      method: "POST",
      headers: { cookie: "marketplace_access_token=forged-or-real-session" },
    }));
    const wrongSecret = await POST(new Request(url, {
      method: "POST",
      headers: { authorization: "Bearer not-the-secret" },
    }));
    expect(cookieOnly.status).toBe(401);
    expect(wrongSecret.status).toBe(401);
    for (const job of allJobs()) expect(job).not.toHaveBeenCalled();
  });

  it("rejects every caller when no secret is configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await POST(new Request(url, {
      method: "POST",
      headers: { authorization: "Bearer " },
    }));
    expect(response.status).toBe(401);
  });

  it("runs the jobs in order for the configured secret", async () => {
    const order: string[] = [];
    jobs.payments.mockImplementation(async () => order.push("payments"));
    jobs.push.mockImplementation(async () => order.push("push"));
    const response = await POST(new Request(url, {
      method: "POST",
      headers: { authorization: "Bearer platform-worker-secret" },
    }));
    expect(response.status).toBe(200);
    expect(order).toEqual(["payments", "push"]);
    for (const job of allJobs()) expect(job).toHaveBeenCalledTimes(1);
  });

  it("returns a sanitized failure instead of an unhandled exception", async () => {
    jobs.subscriptions.mockRejectedValue(new Error("database connection string leaked"));
    const response = await POST(new Request(url, {
      method: "POST",
      headers: { authorization: "Bearer platform-worker-secret" },
    }));
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("leaked");
  });

  it("lets the secret-only scheduler reach the route through the proxy", () => {
    expect(isSecretAuthenticatedCronPassThrough(
      "POST",
      "/api/cron/platform-revenue",
      "Bearer platform-worker-secret",
    )).toBe(true);
    expect(isSecretAuthenticatedCronPassThrough(
      "POST",
      "/api/cron/platform-revenue",
      null,
    )).toBe(false);
  });
});
