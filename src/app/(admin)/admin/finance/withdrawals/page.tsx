"use client";
import * as React from "react";
import Link from "next/link";
import { type ColumnDef } from "@tanstack/react-table";
import { Check, Eye, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data-table";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { DeleteDialog } from "@/components/alert-dialog";
import {
  DetailCallout,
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
import { humanizeOperation, shortReference } from "@/lib/admin-operations";
import { useAdminWithdrawals } from "@/hooks/use-admin-finance";
import type { AdminWithdrawal as Withdrawal, AdminWithdrawalDetail as Detail } from "@/lib/admin-finance-client";

const date = (v?: string | null) => v ? new Intl.DateTimeFormat("en-UG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(v)) : "—";
const money = (v: string | number, c: string | null) => new Intl.NumberFormat("en-UG", { style: "currency", currency: c || "UGX", maximumFractionDigits: 2 }).format(Number(v));

function timeline(item: Detail) {
  const events = [{ label: "Requested", at: item.createdAt }];
  if (item.rejectedAt) return [...events, { label: "Rejected", at: item.rejectedAt }];
  if (item.cancelledAt) return [...events, { label: "Cancelled", at: item.cancelledAt }];
  return [...events, { label: "Approved", at: item.approvedAt }, { label: "Ready for payout", at: item.readyAt }, { label: "Processed", at: item.processedAt }];
}

export default function WithdrawalsPage() {
  const { rows, loading, error, refresh: load, detail, decide } = useAdminWithdrawals();
  const [confirm, setConfirm] = React.useState<{ item: Detail; action: "approve" | "reject" } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const { open: openDetail } = detail;
  const review = React.useCallback((item: Withdrawal) => void openDetail(item.id), [openDetail]);
  const mutate = async () => {
    if (!confirm) return;
    setSaving(true);
    try {
      await decide(confirm.item.id, confirm.action);
      toast.success(confirm.action === "approve" ? "Withdrawal approved for payout." : "Withdrawal rejected.");
      setConfirm(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Withdrawal could not be updated.");
    } finally {
      setSaving(false);
    }
  };
  const columns = React.useMemo<ColumnDef<Withdrawal>[]>(() => [
    { accessorKey: "id", header: "Request", cell: ({ row }) => <button className="font-mono text-xs text-muted-foreground hover:text-foreground" title={row.original.id} onClick={() => review(row.original)}>{shortReference(row.original.id)}</button> },
    { accessorKey: "vendor", header: "Vendor", cell: ({ row }) => <button className="max-w-[190px] truncate text-left font-medium hover:text-primary" onClick={() => review(row.original)}>{row.original.vendor.storeName}</button> },
    { accessorKey: "amount", header: "Amount", cell: ({ row }) => <span className="whitespace-nowrap font-semibold">{money(row.original.amount, row.original.currency)}</span> },
    { accessorKey: "maskedDestination", header: "Destination", cell: ({ row }) => <span className="block max-w-[180px] truncate" title={row.original.maskedDestination || ""}>{row.original.maskedDestination || "—"}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "createdAt", header: "Requested", cell: ({ row }) => date(row.original.createdAt) },
    { accessorKey: "updatedAt", header: "Updated", cell: ({ row }) => date(row.original.updatedAt) },
    { id: "action", header: "", cell: ({ row }) => <DataTableRowActions actions={[{ id: "review", label: "Review withdrawal", icon: Eye, onSelect: () => review(row.original) }]} /> },
  ], [review]);
  const selected = detail.data;

  return <>
    <div className="space-y-6 p-4 md:p-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Withdrawals</h1><p className="mt-1 text-sm text-muted-foreground">Review vendor withdrawal requests and payout status.</p></div>
      {error ? <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700">{error}<Button variant="outline" size="sm" className="ml-3" onClick={() => void load()}>Try again</Button></div> : <DataTable columns={columns} data={rows} getRowId={r => r.id} isLoading={loading} />}
    </div>
    <DetailSheet open={detail.isOpen} onOpenChange={open => !open && detail.close()}>
      <DetailSheetHeader
        eyebrow="Withdrawal request"
        title={selected?.vendor.storeName ?? "Loading request…"}
        description={detail.id ? <span className="font-mono text-xs">{detail.id}</span> : undefined}
        badges={selected && <StatusBadge status={selected.status} />}
      />
      <DetailSheetBody>
        {detail.error ? <DetailSheetError message={detail.error} onRetry={() => void detail.retry()} /> : !selected ? <DetailSheetSkeleton /> : <>
          <DetailHero
            label="Authoritative amount"
            value={money(selected.amount, selected.currency)}
            meta={<>To {selected.maskedDestination || "an unspecified destination"}{selected.destinationType && <> · {humanizeOperation(selected.destinationType)}</>}</>}
          />
          {selected.status === "REQUESTED"
            ? <DetailCallout tone="info" title="Awaiting your decision">Approval reserves this request for payout. Disbursement readiness is evaluated by the server after approval.</DetailCallout>
            : selected.readiness.eligible
              ? <DetailCallout tone="success" title="Eligible for payout">This request meets the server-controlled payout readiness checks.</DetailCallout>
              : selected.readiness.reasons.length > 0 && <DetailCallout tone="warning" title="Not ready for payout"><ul className="list-disc space-y-0.5 pl-4">{selected.readiness.reasons.map(reason => <li key={reason}>{humanizeOperation(reason)}</li>)}</ul></DetailCallout>}
          <DetailSection title="Vendor" action={<Link href="/admin/vendors" className="font-medium text-primary hover:underline">Open vendors</Link>}>
            <DetailList>
              <DetailItem label="Store">{selected.vendor.storeName}</DetailItem>
              <DetailItem label="Store status"><StatusBadge status={selected.vendor.status} /></DetailItem>
              <DetailItem label="Owner">{selected.vendor.owner.name}</DetailItem>
              <DetailItem label="Email" copyValue={selected.vendor.owner.email}>{selected.vendor.owner.email}</DetailItem>
            </DetailList>
          </DetailSection>
          <DetailSection title="Timeline">
            <DetailTimeline events={timeline(selected)} format={date} />
          </DetailSection>
          <DetailSection title="Ledger">
            <DetailList>
              <DetailItem label="Active reservations">{String(selected.allocationSummary.activeCount)}</DetailItem>
              <DetailItem label="Request ID" mono copyValue={selected.id}>{shortReference(selected.id)}</DetailItem>
            </DetailList>
          </DetailSection>
          <DetailCallout tone="neutral">Provider disbursements are disabled. Approval means approved for payout; it does not send funds or mark this withdrawal completed.</DetailCallout>
        </>}
      </DetailSheetBody>
      <DetailSheetFooter>
        {selected?.status === "REQUESTED" ? <>
          <Button variant="outline" onClick={() => setConfirm({ item: selected, action: "reject" })}><X />Reject</Button>
          <Button onClick={() => setConfirm({ item: selected, action: "approve" })}><Check />Approve withdrawal</Button>
        </> : <Button variant="outline" onClick={detail.close}>Close</Button>}
      </DetailSheetFooter>
    </DetailSheet>
    <DeleteDialog open={!!confirm} onOpenChange={open => !open && setConfirm(null)} title={confirm?.action === "approve" ? "Approve this withdrawal?" : "Reject this withdrawal?"} description={confirm?.action === "approve" ? `Approve ${money(confirm.item.amount, confirm.item.currency)} for ${confirm.item.vendor.storeName}? Provider disbursement remains disabled.` : "The existing service will release the reservation and record the Admin action."} itemType="action" variant="warning" isDeleting={saving} onConfirm={mutate} />
  </>;
}
