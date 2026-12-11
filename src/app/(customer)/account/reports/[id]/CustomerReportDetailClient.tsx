"use client";
import Link from "next/link";
import { PageContainer } from "@/components/marketplace/page-container";
import { ErrorState } from "@/components/marketplace/error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyMarketplaceReport } from "@/hooks/use-marketplace-reports";

export function CustomerReportDetailClient({ reportId: id }: { reportId: string }) {
  const { data: report, loading, error, refresh } = useMyMarketplaceReport(id);
  if (error) return <PageContainer className="max-w-3xl py-8"><ErrorState title="We couldn't load this report" description={error} actions={<><Button variant="outline" disabled={loading} onClick={() => void refresh()}>Try again</Button><Button asChild variant="ghost"><Link href="/account/reports">All reports</Link></Button></>} /></PageContainer>;
  if (!report) return <PageContainer className="max-w-3xl py-8"><div aria-busy="true" aria-label="Loading report" className="space-y-3"><Skeleton className="h-4 w-28" /><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-40" /><Skeleton className="mt-6 h-36 rounded-xl" /></div></PageContainer>;
  return <PageContainer className="max-w-3xl py-8"><p className="font-mono text-xs text-muted-foreground">{report.publicId}</p><h1 className="mt-2 text-2xl font-semibold">{report.targetTitleSnapshot}</h1><p className="mt-2 text-sm text-muted-foreground">Status: {report.customerStatus}</p><dl className="mt-6 space-y-4 rounded-xl border p-5 text-sm"><div><dt className="text-muted-foreground">Reason</dt><dd className="mt-1 font-medium">{report.reason.replace(/_/g, " ")}</dd></div><div><dt className="text-muted-foreground">Your description</dt><dd className="mt-1 whitespace-pre-wrap">{report.description || "No additional details provided."}</dd></div></dl></PageContainer>;
}
