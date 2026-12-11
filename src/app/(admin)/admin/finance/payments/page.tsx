"use client";
import * as React from "react";
import Link from "next/link";
import { type ColumnDef } from "@tanstack/react-table";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data-table";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { StatusBadge } from "@/components/marketplace/status-badge";
import {
  DetailCallout,
  DetailFootnote,
  DetailHero,
  DetailItem,
  DetailList,
  DetailSection,
  DetailSheet,
  DetailSheetBody,
  DetailSheetError,
  DetailSheetFooter,
  DetailSheetHeader,
  DetailSheetSkeleton,
  DetailTimeline,
} from "@/components/detail-sheet";
import { humanizeOperation } from "@/lib/admin-operations";
import { useAdminPaymentAttempts } from "@/hooks/use-admin-finance";
import type { AdminPaymentAttempt as Attempt } from "@/lib/admin-finance-client";
import { paymentProviderLabel } from "@/lib/payment-provider-label";

const date = (v?: string | null) => v ? new Intl.DateTimeFormat("en-UG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(v)) : "—";
const money = (v: string | number, c: string) => new Intl.NumberFormat("en-UG", { style: "currency", currency: c, maximumFractionDigits: 2 }).format(Number(v));

export default function PaymentsPage() {
  const { rows, loading, error, refresh: load, detail } = useAdminPaymentAttempts();
  const { open: openDetail } = detail;
  const review = React.useCallback((item: Attempt) => void openDetail(item.id), [openDetail]);
  const columns = React.useMemo<ColumnDef<Attempt>[]>(() => [
    { accessorKey: "order", header: "Order", cell: ({ row }) => <button className="font-medium hover:text-primary" onClick={() => review(row.original)}>{row.original.order.orderNumber}</button> },
    { accessorKey: "customer", header: "Customer", cell: ({ row }) => <span className="block max-w-[180px] truncate" title={row.original.order.customer.email || ""}>{row.original.order.customer.name || row.original.order.customer.email || "—"}</span> },
    { accessorKey: "amount", header: "Amount", cell: ({ row }) => <span className="whitespace-nowrap font-semibold">{money(row.original.amount, row.original.currency)}</span> },
    { accessorKey: "gateway", header: "Gateway", cell: ({ row }) => paymentProviderLabel(row.original.gateway) },
    { accessorKey: "status", header: "Attempt status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "providerStatus", header: "Provider status", cell: ({ row }) => row.original.providerStatus ? <StatusBadge status={row.original.providerStatus} /> : "—" },
    { accessorKey: "createdAt", header: "Created", cell: ({ row }) => date(row.original.createdAt) },
    { id: "action", header: "", cell: ({ row }) => <DataTableRowActions actions={[{ id: "investigate", label: "Investigate payment", icon: Eye, onSelect: () => review(row.original) }]} /> },
  ], [review]);
  const selected = detail.data;

  return <>
    <div className="space-y-6 p-4 md:p-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Payment investigation</h1><p className="mt-1 text-sm text-muted-foreground">Review payment attempts and provider verification state.</p></div>
      {error ? <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700">{error}<Button variant="outline" size="sm" className="ml-3" onClick={() => void load()}>Try again</Button></div> : <DataTable columns={columns} data={rows} getRowId={r => r.id} isLoading={loading} />}
    </div>
    <DetailSheet open={detail.isOpen} onOpenChange={open => !open && detail.close()}>
      <DetailSheetHeader
        eyebrow="Payment attempt"
        title={selected ? `Order ${selected.order.orderNumber}` : "Loading attempt…"}
        description={detail.id ? <span className="font-mono text-xs">{detail.id}</span> : undefined}
        badges={selected && <>
          <StatusBadge status={selected.status} />
          {selected.providerStatus && <StatusBadge status={selected.providerStatus} label={`Provider: ${humanizeOperation(selected.providerStatus)}`} />}
        </>}
      />
      <DetailSheetBody>
        {detail.error ? <DetailSheetError message={detail.error} onRetry={() => void detail.retry()} /> : !selected ? <DetailSheetSkeleton /> : <>
          <DetailHero label="Authoritative amount" value={money(selected.amount, selected.currency)} meta={<>Via {paymentProviderLabel(selected.gateway)}{selected.paymentMethod && <> · {selected.paymentMethod}</>}</>} />
          {selected.status === "SUBMISSION_UNKNOWN" && <DetailCallout tone="warning" title="Submission uncertain">Mezora could not confirm whether the provider accepted the payment request.</DetailCallout>}
          {selected.status === "REVERSED" && <DetailCallout tone="danger" title="Payment reversed">Fulfillment and settlement require operational review under the existing server workflow.</DetailCallout>}
          <DetailSection title="Order" action={<Link href="/admin/orders" className="font-medium text-primary hover:underline">Open orders</Link>}>
            <DetailList>
              <DetailItem label="Order">{selected.order.orderNumber}</DetailItem>
              <DetailItem label="Order status"><StatusBadge status={selected.order.status} /></DetailItem>
              <DetailItem label="Payment status"><StatusBadge status={selected.order.paymentStatus} /></DetailItem>
              <DetailItem label="Customer">{selected.order.customer.name}</DetailItem>
              <DetailItem label="Email" copyValue={selected.order.customer.email}>{selected.order.customer.email}</DetailItem>
            </DetailList>
          </DetailSection>
          <DetailSection title="Provider references">
            <DetailList>
              <DetailItem label="Merchant reference" mono copyValue={selected.merchantReference}>{selected.merchantReference}</DetailItem>
              <DetailItem label="Tracking ID" mono copyValue={selected.providerTrackingId}>{selected.providerTrackingId}</DetailItem>
              <DetailItem label="Confirmation code" mono copyValue={selected.confirmationCode}>{selected.confirmationCode}</DetailItem>
            </DetailList>
          </DetailSection>
          <DetailSection title="Timeline">
            <DetailTimeline format={date} events={[
              { label: "Created", at: selected.createdAt },
              { label: "Initiated", at: selected.initiatedAt },
              { label: "Verified", at: selected.verifiedAt || selected.lastVerifiedAt },
              { label: selected.reversedAt ? "Reversed" : "Completed", at: selected.reversedAt || selected.completedAt },
            ]} />
          </DetailSection>
          <DetailFootnote>This is a read-only investigation view. No manual payment-status overrides or provider-changing actions are available.</DetailFootnote>
        </>}
      </DetailSheetBody>
      <DetailSheetFooter>
        <Button variant="outline" onClick={detail.close}>Close</Button>
      </DetailSheetFooter>
    </DetailSheet>
  </>;
}
