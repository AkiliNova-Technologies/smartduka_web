"use client";
import Link from "next/link";
import { PageContainer } from "@/components/marketplace/page-container";
import { ErrorState } from "@/components/marketplace/error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyMarketplaceReports } from "@/hooks/use-marketplace-reports";

export default function CustomerReportsPage() {
  const { data: reports, loading, error, refresh } = useMyMarketplaceReports();
  return <PageContainer className="max-w-4xl py-8"><h1 className="text-2xl font-semibold">My reports</h1><p className="mt-1 text-sm text-muted-foreground">Follow the status of items and shops you have reported.</p><div className="mt-6 space-y-3">{error ? <ErrorState title="We couldn't load your reports" description={error} actions={<Button variant="outline" disabled={loading} onClick={() => void refresh()}>Try again</Button>} /> : reports === null ? <div aria-busy="true" aria-label="Loading reports" className="space-y-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-24 rounded-xl" />)}</div> : reports.length ? reports.map(report => <Link key={report.id} href={`/account/reports/${report.id}`} className="block rounded-xl border bg-card p-4 hover:bg-muted/50"><div className="flex flex-wrap justify-between gap-2"><span className="font-mono text-xs text-muted-foreground">{report.publicId}</span><span className="text-sm font-medium">{report.customerStatus}</span></div><p className="mt-2 font-medium">{report.targetTitleSnapshot}</p><p className="mt-1 text-sm text-muted-foreground">{report.targetType.toLowerCase()} · {report.reason.replace(/_/g, " ")} · {new Date(report.createdAt).toLocaleDateString()}</p></Link>) : <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">You have not submitted any reports.</p>}</div></PageContainer>;
}
