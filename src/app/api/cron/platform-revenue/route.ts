import { isCronSecretAuthorized } from "@/lib/auth/cron-secret";
import { PlatformPaymentReconciliationService } from "@/services/platform-payment-reconciliation";
import { PromotionCampaignScheduler } from "@/services/promotion-campaign-scheduler";
import { revalidateTag } from "next/cache";
import { cacheTags } from "@/lib/cache-policy";
import { SubscriptionScheduler } from "@/services/subscription-scheduler";
import { StorePublicationService } from "@/services/store-publications";
import { AnnouncementService } from "@/services/announcements";
import { MarketingNotificationService } from "@/services/marketing-notifications";
import { PushDeliveryOutboxService } from "@/services/push-delivery-outbox";

const noStore = { "Cache-Control": "no-store" };

/**
 * Vercel Cron calls GET; an external scheduler may call POST. Both run the same
 * worker behind the shared secret.
 */
export async function GET(request: Request) {
  return runWorker(request);
}

export async function POST(request: Request) {
  return runWorker(request);
}

async function runWorker(request: Request) {
  // Authorize only the shared worker secret. Authorizing by session email let
  // any self-registered account with the worker's address run these jobs, while
  // the proxy rejected the real secret-only caller.
  if (!isCronSecretAuthorized(request))
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Unauthorized." } },
      { status: 401, headers: noStore },
    );
  try {
    // Order is significant: settle payments before activating campaigns and
    // subscriptions, then publish before fanning out push delivery.
    const data = {
      payments: await PlatformPaymentReconciliationService.scheduleDue(),
      campaigns: await PromotionCampaignScheduler.run(),
      subscriptions: await SubscriptionScheduler.run(),
      announcements: await AnnouncementService.advanceLifecycle(),
      storePublications: await StorePublicationService.advanceLifecycle(),
      marketingNotifications: await MarketingNotificationService.advanceLifecycle(),
      push: await PushDeliveryOutboxService.run(),
    };
    return Response.json({ data }, { headers: noStore });
  } catch (error) {
    console.error("platform_revenue_worker_failed", {
      errorType: error instanceof Error ? error.constructor.name : "UnknownError",
    });
    return Response.json(
      { error: { code: "WORKER_FAILED", message: "Platform revenue worker failed." } },
      { status: 500, headers: noStore },
    );
  } finally {
    // Earlier jobs may have changed campaigns or publications even when a later
    // job fails, so storefront caches are refreshed either way.
    revalidateTag(cacheTags.marketplace.promotions, "max");
    revalidateTag(cacheTags.marketplace.discovery, "max");
  }
}
