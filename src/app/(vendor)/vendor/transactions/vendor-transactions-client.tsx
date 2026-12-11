"use client";

import * as React from "react";
import Link from "next/link";
import { type ColumnDef } from "@tanstack/react-table";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Eye,
  RotateCcw,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useVendorTransactionDetail } from "@/hooks/use-vendor-transaction-detail";
import { DashboardMetricCard } from "@/components/dashboard-metric-card";
import { DataTable } from "@/components/data-table";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { DataTableStatusFilter } from "@/components/data-table-status-filter";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Button } from "@/components/ui/button";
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
} from "@/components/detail-sheet";
import type {
  VendorTransactionFilter,
  VendorTransactionRow,
} from "@/services/vendor-transactions";
import { paymentProviderLabel } from "@/lib/payment-provider-label";

const filters: VendorTransactionFilter[] = [
  "ALL",
  "PENDING",
  "SUCCESSFUL",
  "FAILED",
  "REVERSED",
  "NEEDS_REVIEW",
];
const label = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
const money = (amount: string, currency: string) =>
  new Intl.NumberFormat("en-UG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));
const date = (value: string | Date | null) =>
  value
    ? new Intl.DateTimeFormat("en-UG", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "—";
type Result = {
  rows: VendorTransactionRow[];
  counts: {
    successful: number;
    pending: number;
    reversed: number;
    needsReview: number;
  };
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

function Status({ transaction }: { transaction: VendorTransactionRow }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge status={transaction.status} />
      {transaction.paymentHealth && transaction.paymentHealth !== "HEALTHY" && (
        <span className="text-[11px] text-muted-foreground">
          {label(transaction.paymentHealth)}
        </span>
      )}
    </div>
  );
}

export default function VendorTransactionsClient({
  initialData,
  initialFilter,
  initialSearch,
}: {
  initialData: Result;
  initialFilter: VendorTransactionFilter;
  initialSearch: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const detail = useVendorTransactionDetail();
  const { open: openDetail } = detail;
  const updateQuery = React.useCallback(
    (next: Record<string, string | null>) => {
      const query = new URLSearchParams(params.toString());
      Object.entries(next).forEach(([key, value]) =>
        value ? query.set(key, value) : query.delete(key),
      );
      router.replace(`${pathname}?${query}`);
    },
    [params, pathname, router],
  );
  const view = React.useCallback(
    (row: VendorTransactionRow) => void openDetail(row.id),
    [openDetail],
  );
  const columns = React.useMemo<ColumnDef<VendorTransactionRow>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Transaction",
        cell: ({ row }) => (
          <div className="min-w-24">
            <p className="font-mono text-xs font-semibold text-primary">
              {row.original.id.slice(0, 8)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {label(row.original.provider)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "orderNumber",
        header: "Order",
        cell: ({ row }) => (
          <div className="min-w-0 max-w-44">
            <p className="truncate font-medium">{row.original.orderNumber}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {row.original.subOrderNumber}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-medium tabular-nums">
            {money(row.original.amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <Status transaction={row.original} />,
      },
      {
        accessorKey: "updatedAt",
        header: () => <span className="hidden lg:inline">Activity</span>,
        cell: ({ row }) => (
          <div className="hidden min-w-28 text-[11px] lg:block">
            <p>Updated {date(row.original.updatedAt)}</p>
            {row.original.reconciliationAttempts > 0 && (
              <p className="mt-1 text-muted-foreground">
                {row.original.reconciliationAttempts} check
                {row.original.reconciliationAttempts === 1 ? "" : "s"}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "action",
        header: "View",
        cell: ({ row }) => <DataTableRowActions actions={[{ id: "view", label: `View transaction ${row.original.id.slice(0, 8)}`, icon: Eye, onSelect: () => void view(row.original) }]} />,
      },
    ],
    [view],
  );
  const hasFilters = initialSearch || initialFilter !== "ALL";
  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
        <p className="text-sm text-muted-foreground">
          Track customer payment activity for your orders, including pending,
          successful, failed, and reversed payments.
        </p>
      </header>
      <section
        aria-label="Transaction metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardMetricCard
          label="Successful"
          value={initialData.counts.successful}
          description="Provider-confirmed payments"
          icon={CheckCircle2}
          tone="success"
        />
        <DashboardMetricCard
          label="Pending"
          value={initialData.counts.pending}
          description="Awaiting confirmation"
          icon={Clock3}
          tone="warning"
        />
        <DashboardMetricCard
          label="Reversed"
          value={initialData.counts.reversed}
          description="Require order review"
          icon={RotateCcw}
          tone="danger"
        />
        <DashboardMetricCard
          label="Needs review"
          value={initialData.counts.needsReview}
          description="Payment exceptions"
          icon={AlertTriangle}
          tone="danger"
        />
      </section>
      <DataTableStatusFilter
        value={initialFilter}
        onValueChange={(filter) => updateQuery({ filter: filter === "ALL" ? null : filter, page: "1" })}
        options={filters.map((filter) => ({ value: filter, label: filter === "ALL" ? "All statuses" : label(filter) }))}
      />
      <DataTable
        columns={columns}
        data={initialData.rows}
        getRowId={(row) => row.id}
        features={{
          pagination: false,
          search: true,
          columnVisibility: false,
          sorting: false,
          filtering: false,
          rowSelection: false,
          footer: false,
        }}
        search={{
          value: initialSearch,
          onValueChange: (search) =>
            updateQuery({ search: search || null, page: "1" }),
          placeholder: "Search transactions...",
          ariaLabel: "Search transactions",
        }}
        emptyStateContent={
          <p className="py-5 text-sm text-muted-foreground">
            {hasFilters
              ? "No transactions match your search and filters."
              : "No payment transactions yet. Customer payment activity for your orders will appear here."}
          </p>
        }
      />
      <PaginationControls
        pageIndex={Math.max(0, initialData.pagination.page - 1)}
        pageSize={initialData.pagination.pageSize}
        pageCount={initialData.pagination.totalPages}
        total={initialData.pagination.total}
        pageSizeOptions={[10, 25, 50, 100]}
        onPageChange={(index) => updateQuery({ page: String(index + 1) })}
        onPageSizeChange={(pageSize) =>
          updateQuery({ pageSize: String(pageSize), page: "1" })
        }
      />
      <VendorTransactionDetailsSheet detail={detail} />
    </div>
  );
}

const FULFILLMENT_STARTED = ["PROCESSING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"];

function VendorTransactionDetailsSheet({
  detail,
}: {
  detail: ReturnType<typeof useVendorTransactionDetail>;
}) {
  const transaction = detail.data;
  const pendingWarning = transaction?.status === "PENDING" &&
    ["CONFIRMATION_DELAYED", "STUCK"].includes(transaction.paymentHealth ?? "");
  return (
    <DetailSheet open={detail.isOpen} onOpenChange={(open) => !open && detail.close()}>
      <DetailSheetHeader
        eyebrow="Transaction"
        title={transaction ? `Order ${transaction.orderNumber}` : "Loading transaction…"}
        description={detail.id ? <span className="font-mono text-xs">{detail.id}</span> : undefined}
        badges={transaction && (
          <>
            <StatusBadge status={transaction.status} />
            {transaction.paymentHealth && transaction.paymentHealth !== "HEALTHY" && (
              <StatusBadge status={transaction.paymentHealth} />
            )}
          </>
        )}
      />
      <DetailSheetBody>
        {detail.error ? (
          <DetailSheetError message={detail.error} onRetry={() => void detail.retry()} />
        ) : !transaction ? (
          <DetailSheetSkeleton />
        ) : (
          <>
            <DetailHero
              label="Amount"
              value={money(transaction.amount, transaction.currency)}
              meta={<>Via {paymentProviderLabel(transaction.provider)} · Seller order {transaction.subOrderNumber}</>}
            />
            {transaction.status === "REVERSED" && (
              <DetailCallout tone="danger" title="Payment reversed — review required">
                {FULFILLMENT_STARTED.includes(transaction.fulfillmentStatus)
                  ? "This payment was reversed after fulfillment began. Review the order before taking further action."
                  : "Do not fulfil this order until the payment is resolved."}
              </DetailCallout>
            )}
            {pendingWarning && (
              <DetailCallout tone="warning" title="Confirmation is taking longer than expected">
                Do not assume payment is complete.
              </DetailCallout>
            )}
            <DetailSection title="Payment">
              <DetailList>
                <DetailItem label="Order">{transaction.orderNumber}</DetailItem>
                <DetailItem label="Seller order">{transaction.subOrderNumber}</DetailItem>
                <DetailItem label="Provider">{paymentProviderLabel(transaction.provider)}</DetailItem>
                <DetailItem label="Provider reference" mono>{transaction.maskedProviderReference}</DetailItem>
                <DetailItem label="Fulfillment"><StatusBadge status={transaction.fulfillmentStatus} /></DetailItem>
              </DetailList>
            </DetailSection>
            <DetailSection title="Confirmation checks" description="Mezora checks with the provider until the payment reaches a final state.">
              <DetailList>
                <DetailItem label="Last checked">{date(transaction.lastReconciliationAt)}</DetailItem>
                <DetailItem label="Next check">{date(transaction.nextReconcileAt)}</DetailItem>
                <DetailItem label="Attempts">{String(transaction.reconciliationAttempts)}</DetailItem>
              </DetailList>
            </DetailSection>
            <DetailFootnote>
              This is a read-only payment activity view. Payment status and provider checks are managed by Mezora.
            </DetailFootnote>
          </>
        )}
      </DetailSheetBody>
      <DetailSheetFooter>
        <Button variant="outline" onClick={detail.close}>Close</Button>
        {transaction && (
          <Button asChild>
            <Link href={`/vendor/orders?search=${encodeURIComponent(transaction.subOrderNumber)}`}>
              View order
            </Link>
          </Button>
        )}
      </DetailSheetFooter>
    </DetailSheet>
  );
}
