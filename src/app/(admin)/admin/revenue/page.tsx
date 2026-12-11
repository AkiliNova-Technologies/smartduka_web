"use client";
import * as React from "react";
import { type ColumnDef } from "@tanstack/react-table";
import {
  CircleAlert,
  CircleDollarSign,
  Clock3,
  Eye,
  Megaphone,
} from "lucide-react";
import { AdminMetricCard } from "@/components/admin/admin-metric-card";
import { DataTable } from "@/components/data-table";
import { DataTableStatusFilter } from "@/components/data-table-status-filter";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { Button } from "@/components/ui/button";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { StatusBadge } from "@/components/marketplace/status-badge";
import {
  DetailCallout,
  DetailHero,
  DetailItem,
  DetailList,
  DetailSection,
  DetailSheet,
  DetailSheetBody,
  DetailSheetFooter,
  DetailSheetHeader,
} from "@/components/detail-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAdminPlatformRevenue } from "@/hooks/use-admin-finance";
import type { PlatformRevenueRow as Row } from "@/lib/admin-finance-client";
import { paymentProviderLabel } from "@/lib/payment-provider-label";

const statuses = [
  ["ALL", "All"],
  ["PENDING", "Pending"],
  ["PAID", "Paid"],
  ["FAILED", "Failed"],
  ["REVERSED", "Reversed"],
  ["NEEDS_REVIEW", "Needs review"],
] as const;
const types = [
  ["ALL", "All services"],
  ["PRODUCT_PROMOTION", "Product promotion"],
  ["SHOP_PROMOTION", "Shop promotion"],
  ["SUBSCRIPTION", "Subscription"],
] as const;
const money = (v: string | number) =>
  `UGX ${Number(v).toLocaleString("en-UG")}`;
const label = (v: string) =>
  v
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (x) => x.toUpperCase());
const date = (v: string | null | undefined) =>
  v
    ? new Intl.DateTimeFormat("en-UG", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(v))
    : "—";
const paymentLabel = (r: Row) =>
  !r.payment
    ? r.status === "AWAITING_PAYMENT"
      ? "Awaiting payment"
      : label(r.status)
    : ({
        PENDING: "Confirming",
        SUCCESSFUL: "Paid",
        FAILED: "Failed",
        REVERSED: "Reversed",
      }[r.payment.status] ?? label(r.payment.status));

export default function RevenuePage() {
  const [status, setStatus] = React.useState("ALL"),
    [type, setType] = React.useState("ALL"),
    [search, setSearch] = React.useState(""),
    [page, setPage] = React.useState(1),
    [pageSize, setPageSize] = React.useState(25),
    [selected, setSelected] = React.useState<Row | null>(null);
  const query = React.useMemo(() => {
    const q = new URLSearchParams({
      filter: status,
      type,
      page: String(page),
      pageSize: String(pageSize),
    });
    if (search) q.set("search", search);
    return q.toString();
  }, [status, type, page, pageSize, search]);
  const { data, loading, error, refresh } = useAdminPlatformRevenue(query);
  const cols = React.useMemo<ColumnDef<Row>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Revenue order",
        cell: ({ row }) => (
          <div className="min-w-24">
            <p className="font-mono text-xs font-semibold text-primary">
              {row.original.id.slice(0, 8)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {date(row.original.createdAt)}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "vendor",
        header: "Vendor",
        cell: ({ row }) => (
          <p className="max-w-36 truncate font-medium">{row.original.vendor}</p>
        ),
      },
      {
        accessorKey: "type",
        header: "Service",
        cell: ({ row }) => (
          <p className="min-w-28">{label(row.original.type)}</p>
        ),
      },
      {
        accessorKey: "serviceValue",
        header: "Value",
        cell: ({ row }) => (
          <div>
            <p>{money(row.original.serviceValue)}</p>
            {Number(row.original.creditApplied) > 0 && (
              <p className="text-[11px] text-muted-foreground">
                {money(row.original.creditApplied)} credit
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "cashAmount",
        header: "Cash",
        cell: ({ row }) => <span>{money(row.original.cashAmount)}</span>,
      },
      {
        id: "payment",
        header: () => <span className="hidden lg:inline">Payment</span>,
        cell: ({ row }) => (
          <span className="hidden lg:inline">{paymentLabel(row.original)}</span>
        ),
      },
      {
        accessorKey: "updatedAt",
        header: () => <span className="hidden xl:inline">Activity</span>,
        cell: ({ row }) => (
          <span className="hidden xl:inline whitespace-nowrap">
            {date(row.original.updatedAt)}
          </span>
        ),
      },
      {
        id: "action",
        header: "Action",
        cell: ({ row }) => <DataTableRowActions actions={[{ id: "view", label: "View revenue record", icon: Eye, onSelect: () => setSelected(row.original) }]} />,
      },
    ],
    [],
  );
  const reset = (change: () => void) => {
    change();
    setPage(1);
  };
  return (
    <div className="min-w-0 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          Platform Revenue
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track Mezora subscription and promotion revenue, platform payments,
          and items requiring review.
        </p>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminMetricCard
          label="Cash revenue"
          value={money(data.counts.cashRevenue)}
          helper="Cash collected only"
          icon={CircleDollarSign}
        />
        <AdminMetricCard
          label="Pending payments"
          value={data.counts.pending}
          icon={Clock3}
          tone="warning"
        />
        <AdminMetricCard
          label="Promotion revenue"
          value={money(data.counts.promotionRevenue)}
          helper="Cash collected from promotions"
          icon={Megaphone}
        />
        <AdminMetricCard
          label="Needs review"
          value={data.counts.needsReview}
          icon={CircleAlert}
          tone="danger"
        />
      </section>
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700 dark:text-rose-300">
          <p>{error}</p>
          <Button variant="outline" size="sm" disabled={loading} onClick={() => void refresh()}>Try again</Button>
        </div>
      )}
      <DataTable
        columns={cols}
        data={data.rows}
        getRowId={(r) => r.id}
        isLoading={loading}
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
          value: search,
          onValueChange: (value) => reset(() => setSearch(value)),
          placeholder: "Search revenue orders",
          ariaLabel: "Search revenue orders",
        }}
        toolbarContent={
          <div className="flex flex-wrap items-center gap-2">
            <DataTableStatusFilter value={status} onValueChange={(value) => reset(() => setStatus(value))} options={statuses.map(([value, label]) => ({ value, label }))} />
            <Select
              value={type}
              onValueChange={(value) => reset(() => setType(value))}>
              <SelectTrigger className="h-9 w-44 rounded-xl text-xs">
                <SelectValue placeholder="All services" />
              </SelectTrigger>
              <SelectContent className="p-1">
                {types.map(([value, text]) => (
                  <SelectItem key={value} value={value} className="text-xs">
                    {text}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(status !== "ALL" || type !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => {
                  reset(() => {
                    setStatus("ALL");
                    setType("ALL");
                  });
                }}>
                Reset
              </Button>
            )}
          </div>
        }
        emptyStateContent={
          <span>No revenue orders match your search and filters.</span>
        }
      />
      <PaginationControls
        pageIndex={Math.max(0, data.pagination.page - 1)}
        pageSize={data.pagination.pageSize}
        pageCount={data.pagination.totalPages}
        total={data.pagination.total}
        pageSizeOptions={[10, 25, 50, 100]}
        onPageChange={(index) => setPage(index + 1)}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />
      <RevenueDetailsSheet
        row={selected}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </div>
  );
}
function RevenueDetailsSheet({
  row,
  onOpenChange,
}: {
  row: Row | null;
  onOpenChange: (open: boolean) => void;
}) {
  const warning = !row
    ? null
    : row.payment?.status === "REVERSED"
      ? "Payment reversed"
      : row.status === "REVIEW_REQUIRED"
        ? "This revenue order requires review."
        : null;
  const resource = !row
    ? "—"
    : row.type === "PRODUCT_PROMOTION"
      ? `Product promotion${row.campaign?.productName ? `: ${row.campaign.productName}` : ""}`
      : row.type === "SHOP_PROMOTION"
        ? "Shop promotion campaign"
        : "Subscription";
  const credit = row ? Number(row.creditApplied) : 0;
  return (
    <DetailSheet open={!!row} onOpenChange={onOpenChange}>
      <DetailSheetHeader
        eyebrow="Revenue order"
        title={row ? `${label(row.type)} · ${row.vendor}` : ""}
        description={row ? <span className="font-mono text-xs">{row.id}</span> : undefined}
        badges={row && <StatusBadge status={row.payment?.status ?? row.status} label={paymentLabel(row)} />}
      />
      {row && (
        <DetailSheetBody>
          <DetailHero
            label="Cash collected"
            value={money(row.cashAmount)}
            meta={credit > 0 ? <>{money(row.serviceValue)} service value, less {money(row.creditApplied)} promotional credit</> : <>Service value {money(row.serviceValue)}</>}
          />
          {warning && <DetailCallout tone={row.payment?.status === "REVERSED" ? "danger" : "warning"}>{warning}</DetailCallout>}
          <DetailSection title="Order">
            <DetailList>
              <DetailItem label="Vendor">{row.vendor}</DetailItem>
              <DetailItem label="Service">{label(row.type)}</DetailItem>
              <DetailItem label="Related resource">{resource}</DetailItem>
              {row.campaign && <DetailItem label="Campaign status"><StatusBadge status={row.campaign.status} /></DetailItem>}
            </DetailList>
          </DetailSection>
          <DetailSection title="Commercial breakdown">
            <DetailList>
              <DetailItem label="Service value">{money(row.serviceValue)}</DetailItem>
              <DetailItem label="Promotional credit applied">{credit > 0 ? `− ${money(row.creditApplied)}` : money(0)}</DetailItem>
              <DetailItem label={<span className="font-medium text-foreground">Cash collected</span>}>{money(row.cashAmount)}</DetailItem>
            </DetailList>
          </DetailSection>
          <DetailSection title="Payment">
            <DetailList>
              <DetailItem label="Provider">{row.payment ? paymentProviderLabel(row.payment.provider) : null}</DetailItem>
              <DetailItem label="Status">{paymentLabel(row)}</DetailItem>
              <DetailItem label="Masked provider reference" mono copyValue={row.payment?.reference}>{row.payment?.reference}</DetailItem>
              <DetailItem label="Last checked">{date(row.payment?.lastChecked)}</DetailItem>
              <DetailItem label="Created">{date(row.createdAt)}</DetailItem>
              <DetailItem label="Updated">{date(row.updatedAt)}</DetailItem>
            </DetailList>
          </DetailSection>
        </DetailSheetBody>
      )}
      <DetailSheetFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
      </DetailSheetFooter>
    </DetailSheet>
  );
}
