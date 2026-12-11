import Link from "next/link";
import { PageContainer } from "@/components/marketplace/page-container";

export default function NotFound() {
  return (
    <PageContainer className="flex flex-1 items-center py-16">
      <div className="w-full rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">We couldn&apos;t find that page</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          The link may be out of date, or the product or shop may no longer be available.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Back to marketplace</Link>
          <Link href="/products" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold">Browse products</Link>
        </div>
      </div>
    </PageContainer>
  );
}
