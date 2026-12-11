"use client";

import * as React from "react";
import Link from "next/link";
import { type ColumnDef } from "@tanstack/react-table";
import { ArrowUpRight, CheckCircle2, Clock3, Landmark, Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DetailCallout, DetailHero, DetailSheet, DetailSheetBody, DetailSheetFooter, DetailSheetHeader } from "@/components/detail-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardMetricCard } from "@/components/dashboard-metric-card";
import { DataTable } from "@/components/data-table";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { useVendorFinance } from "@/hooks/use-vendor-finance";
import type { VendorFinanceSummary, VendorWithdrawal } from "@/lib/vendor-finance-client";

function formatUgx(value: string) {
  const [whole, fraction] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `UGX ${grouped}${fraction && fraction !== "00" ? `.${fraction}` : ""}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" });
}

export default function VendorFinancePage() {
  const { summary, withdrawals, loading, error, refresh, requestWithdrawal } = useVendorFinance();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const columns = React.useMemo<ColumnDef<VendorWithdrawal>[]>(() => [
    { accessorKey: "createdAt", header: "Requested", cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.createdAt)}</span> },
    { accessorKey: "amount", header: "Amount", cell: ({ row }) => <span className="whitespace-nowrap font-semibold">{formatUgx(String(row.original.amount))}</span> },
    { accessorKey: "maskedDestination", header: "Payout method", cell: ({ row }) => <span className="block max-w-48 truncate" title={row.original.maskedDestination || ""}>{row.original.maskedDestination || "Destination unavailable"}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "updatedAt", header: "Updated", cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(row.original.updatedAt)}</span> },
  ], []);

  const canOpenWithdrawal = Boolean(summary?.hasAvailableBalance && summary.destinations.length > 0);

  return <div className="w-full space-y-8 animate-in fade-in duration-300">
    <header className="flex flex-col gap-4 border-b border-border/40 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-2xl font-semibold tracking-tight text-foreground">Earnings & withdrawals</h1><p className="mt-1 text-sm text-muted-foreground">View your available earnings and manage withdrawal requests.</p></div>
      <Button onClick={() => setSheetOpen(true)} disabled={!canOpenWithdrawal || loading} className="h-10 rounded-xl text-sm font-medium"><ArrowUpRight className="size-4" aria-hidden="true" />Request withdrawal</Button>
    </header>

    {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-rose-700 dark:text-rose-400"><span>{error}</span><Button variant="outline" size="sm" onClick={() => void refresh()}>Try again</Button></div>}

    <section aria-labelledby="balance-overview-heading" className="space-y-4"><div><h2 id="balance-overview-heading" className="text-lg font-semibold tracking-tight text-foreground">Balance overview</h2><p className="mt-1 text-sm text-muted-foreground">Balances are calculated using Mezora’s current payout rules.</p></div>{loading || !summary ? <BalanceSkeleton /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <FinanceCard label="Available" value={formatUgx(summary.balances.available)} description="Eligible for a withdrawal request." icon={Wallet} primary />
      <FinanceCard label="Pending" value={formatUgx(summary.balances.pending)} description="Earnings not yet available for withdrawal." icon={Clock3} />
      <FinanceCard label="Reserved" value={formatUgx(summary.balances.reserved)} description="Held for active withdrawal requests." icon={Landmark} />
      <FinanceCard label="Paid out" value={formatUgx(summary.balances.paidOut)} description="Completed withdrawal amounts." icon={CheckCircle2} />
    </div>}</section>

    {summary && !summary.disbursementsEnabled && <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300">Withdrawal requests are reviewed and processed according to the current payout workflow. They are not sent automatically.</p>}
    {summary && summary.destinations.length === 0 && <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">A payout destination is required before you can request a withdrawal. <Link className="font-medium text-primary hover:underline" href="/vendor/settings?tab=payouts">Add payout details in Store settings.</Link></p>}
    {summary && !summary.hasAvailableBalance && <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">You do not currently have earnings available to withdraw. Pending earnings will appear here when they become available.</p>}

    <section aria-labelledby="withdrawal-history-heading" className="space-y-4"><div><h2 id="withdrawal-history-heading" className="text-lg font-semibold tracking-tight text-foreground">Withdrawal requests</h2><p className="mt-1 text-sm text-muted-foreground">Your most recent requests, newest first.</p></div><DataTable columns={columns} data={withdrawals} getRowId={(withdrawal) => withdrawal.id} isLoading={loading} defaultPageSize={10} features={{ pagination: true, search: false, sorting: false, filtering: false, columnVisibility: true, rowSelection: false, toolbar: true, footer: true }} emptyStateContent={<span>No withdrawals yet. Withdrawal requests will appear here once created.</span>} /></section>

    <section aria-labelledby="balance-help-heading" className="rounded-xl border border-border bg-card p-5"><h2 id="balance-help-heading" className="text-base font-semibold text-foreground">Understanding your balances</h2><dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2"><div><dt className="font-medium text-foreground">Available</dt><dd className="mt-1 text-muted-foreground">Money currently eligible for a withdrawal request.</dd></div><div><dt className="font-medium text-foreground">Pending</dt><dd className="mt-1 text-muted-foreground">Earnings recorded but not yet released for withdrawal.</dd></div><div><dt className="font-medium text-foreground">Reserved</dt><dd className="mt-1 text-muted-foreground">Money held for active withdrawal requests.</dd></div><div><dt className="font-medium text-foreground">Paid out</dt><dd className="mt-1 text-muted-foreground">Amounts from completed withdrawals.</dd></div></dl></section>

    {summary && <WithdrawalSheet open={sheetOpen} onOpenChange={setSheetOpen} summary={summary} onRequested={refresh} requestWithdrawal={requestWithdrawal} />}
  </div>;
}

function FinanceCard({ label, value, description, icon: Icon, primary = false }: { label: string; value: string; description: string; icon: typeof Wallet; primary?: boolean }) { return <DashboardMetricCard label={label} value={value} description={description} icon={Icon} tone={primary ? "default" : "info"} />; }

function BalanceSkeleton() { return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-32 rounded-xl" />)}</div>; }

function WithdrawalSheet({ open, onOpenChange, summary, onRequested, requestWithdrawal }: { open: boolean; onOpenChange: (open: boolean) => void; summary: VendorFinanceSummary; onRequested: () => Promise<void>; requestWithdrawal: (input: { amount: string; currency: string; destinationId: string; withdrawalRequestId: string }) => Promise<unknown> }) {
  const [amount, setAmount] = React.useState("");
  const [destinationId, setDestinationId] = React.useState<string>(summary.destinations[0]?.id || "");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const destination = summary.destinations.find((item) => item.id === destinationId);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) { setAmount(""); setError(null); }
    onOpenChange(nextOpen);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!destination) { setError("Choose an available payout destination."); return; }
    setSubmitting(true); setError(null);
    try {
      await requestWithdrawal({ amount, currency: summary.currency, destinationId, withdrawalRequestId: crypto.randomUUID().replaceAll("-", "") });
      await onRequested();
      onOpenChange(false);
    } catch {
      setError("We couldn’t request this withdrawal. Check the amount and your payout details, then try again.");
    } finally { setSubmitting(false); }
  };

  const requested = Number(amount);
  const overBalance = amount !== "" && requested > Number(summary.balances.available);
  return <DetailSheet size="md" open={open} onOpenChange={handleOpenChange}>
    <DetailSheetHeader title="Request withdrawal" description="Requests are reviewed through the current payout workflow before any money is sent." />
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DetailSheetBody>
        <DetailHero label="Available to withdraw" value={formatUgx(summary.balances.available)} />
        <div className="space-y-2">
          <Label htmlFor="withdrawal-amount">Amount (UGX)</Label>
          <Input id="withdrawal-amount" inputMode="decimal" type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" required disabled={submitting} aria-invalid={overBalance || undefined} aria-describedby="withdrawal-amount-hint" />
          <p id="withdrawal-amount-hint" className={overBalance ? "text-xs text-rose-600 dark:text-rose-400" : "text-xs text-muted-foreground"}>
            {overBalance ? "This is more than your available balance." : "Whole shillings only."}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="withdrawal-destination">Payout destination</Label>
          <Select value={destinationId} onValueChange={setDestinationId} disabled={submitting}>
            <SelectTrigger id="withdrawal-destination" className="w-full"><SelectValue placeholder="Choose a destination" /></SelectTrigger>
            <SelectContent>{summary.destinations.map((item) => <SelectItem key={item.id} value={item.id}>{item.label} · {item.maskedDestination}</SelectItem>)}</SelectContent>
          </Select>
          {summary.destinations.length === 0 && <p className="text-xs text-muted-foreground">Add a payout account in settings before requesting a withdrawal.</p>}
        </div>
        {error && <DetailCallout tone="danger">{error}</DetailCallout>}
      </DetailSheetBody>
      <DetailSheetFooter>
        <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>Cancel</Button>
        <Button type="submit" disabled={submitting || overBalance || !destination}>{submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}{submitting ? "Requesting…" : "Request withdrawal"}</Button>
      </DetailSheetFooter>
    </form>
  </DetailSheet>;
}
