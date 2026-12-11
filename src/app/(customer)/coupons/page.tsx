import Link from "next/link";
import { PageContainer } from "@/components/marketplace/page-container";
import { PageHeader } from "@/components/marketplace/page-header";

// Checkout does not yet apply discount codes, so this page must not list codes
// a customer could copy but never redeem.
export default function CouponsPage() {
  return (
    <PageContainer className="py-6 sm:py-8">
      <div className="space-y-7">
        <PageHeader
          title="Coupons"
          description="Discount codes will appear here when Mezora shops can offer them at checkout."
        />
        <div className="rounded-xl border border-dashed bg-card px-6 py-10 text-center">
          <h2 className="text-lg font-semibold">Coupons are not available yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Discount codes can&apos;t be used at checkout yet. Reduced prices from Mezora shops are listed under current offers.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/deals" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">View current offers</Link><Link href="/products" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold">Browse products</Link></div>
        </div>
      </div>
    </PageContainer>
  );
}
