"use client";

import * as React from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import {
  DetailCallout,
  DetailHero,
  DetailItem,
  DetailLineItems,
  DetailList,
  DetailSection,
  DetailSheet,
  DetailSheetBody,
  DetailSheetFooter,
  DetailSheetHeader,
} from "@/components/detail-sheet";
import { DataTableStatusFilter } from "@/components/data-table-status-filter";
import { DataTableRowActions } from "@/components/data-table-row-actions";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { useAdmin } from "@/hooks/use-admin";
import { OrderRow } from "@/types/marketplace";
import { paymentProviderLabel } from "@/lib/payment-provider-label";

const statuses = [
  "ALL",
  "PENDING",
  "PROCESSING",
  "READY_FOR_PICKUP",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;
const label = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const money = (value: number) => `UGX ${value.toLocaleString("en-UG")}`;

export default function AdminOrdersPage() {
  const { orders, ordersLoading } = useAdmin();
  const [tab, setTab] = React.useState<(typeof statuses)[number]>("ALL");
  const [selected, setSelected] = React.useState<OrderRow | null>(null);
  const counts = React.useMemo(
    () =>
      Object.fromEntries(
        statuses.map((status) => [
          status,
          status === "ALL"
            ? orders.length
            : orders.filter((order) => order.subOrderStatus === status).length,
        ]),
      ),
    [orders],
  );
  const filtered = React.useMemo(
    () =>
      orders.filter((order) => tab === "ALL" || order.subOrderStatus === tab),
    [orders, tab],
  );
  const columns = React.useMemo<ColumnDef<OrderRow, unknown>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Order",
        cell: ({ row }) => (
          <button
            onClick={() => setSelected(row.original)}
            className="max-w-28 truncate font-mono text-xs font-medium text-primary hover:underline"
            title={row.original.orderNumber}>
            {row.original.orderNumber}
          </button>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <span
            className="block max-w-36 truncate text-xs font-medium"
            title={row.original.customerName}>
            {row.original.customerName}
          </span>
        ),
      },
      {
        accessorKey: "storeName",
        header: "Vendor",
        cell: ({ row }) => (
          <span
            className="block max-w-36 truncate text-xs font-medium"
            title={row.original.storeName}>
            {row.original.storeName}
          </span>
        ),
      },
      {
        accessorKey: "totalAmount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="text-xs font-medium tabular-nums">
            {money(row.original.totalAmount)}
          </span>
        ),
      },
      {
        accessorKey: "paymentStatus",
        header: "Payment",
        cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
      },
      {
        accessorKey: "subOrderStatus",
        header: "Vendor fulfillment",
        cell: ({ row }) => <StatusBadge status={row.original.subOrderStatus} />,
      },
      {
        accessorKey: "date",
        header: "Placed",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {new Date(row.original.date).toLocaleDateString("en-UG", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => (
          <DataTableRowActions
            actions={[
              {
                id: "view",
                label: `View ${row.original.orderNumber}`,
                icon: Eye,
                onSelect: () => setSelected(row.original),
              },
            ]}
          />
        ),
      },
    ],
    [],
  );
  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-xl font-medium tracking-tight">Orders</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Payment and vendor fulfillment are shown separately for each order
          segment.
        </p>
      </div>
      <DataTableStatusFilter
        value={tab}
        onValueChange={setTab}
        options={statuses.map((status) => ({
          value: status,
          label: status === "ALL" ? "All statuses" : label(status),
          count: counts[status],
        }))}
      />
      <DataTable
        columns={columns}
        data={filtered}
        getRowId={(row) => row.id}
        isLoading={ordersLoading && !orders.length}
        features={{ search: true }}
        searchPlaceholder="Search orders..."
        getSearchText={(order) =>
          [
            order.orderNumber,
            order.customerName,
            order.customerEmail,
            order.storeName,
          ]
            .filter(Boolean)
            .join(" ")
        }
      />
      <DetailSheet
        size="xl"
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}>
        {selected && (
          <>
            <DetailSheetHeader
              eyebrow={`Order · ${selected.storeName}`}
              title={selected.orderNumber}
              description={`Placed ${new Date(selected.date).toLocaleDateString("en-UG", { dateStyle: "medium" })}`}
              badges={
                <>
                  <StatusBadge status={selected.subOrderStatus} />
                  <StatusBadge status={selected.paymentStatus} label={`Payment: ${label(selected.paymentStatus.toLowerCase())}`} />
                </>
              }
            />
            <DetailSheetBody>
              <DetailHero
                label="Order total"
                value={money(selected.totalAmount)}
                meta={<>{selected.items.length ? `${selected.items.length} ${selected.items.length === 1 ? "item" : "items"}` : "No line items recorded"} · Shipping {money(selected.totalShipping)}</>}
              />
              {Object.values(selected.issues).some((items) => items.length) && (
                <DetailCallout tone="warning" title="This order has related issues">
                  <ul className="space-y-0.5">
                    {selected.issues.returns.map((status, index) => <li key={`return-${index}`}>Return {label(status.toLowerCase()).toLowerCase()}</li>)}
                    {selected.issues.refunds.map((status, index) => <li key={`refund-${index}`}>Refund {label(status.toLowerCase()).toLowerCase()}</li>)}
                    {selected.issues.disputes.map((status, index) => <li key={`dispute-${index}`}>Dispute: {label(status.toLowerCase())}</li>)}
                    {selected.issues.riskFlags.map((status, index) => <li key={`risk-${index}`}>Risk flag: {label(status.toLowerCase())}</li>)}
                    {selected.issues.financialExceptions.map((type, index) => <li key={`exception-${index}`}>Financial exception: {label(type.toLowerCase())}</li>)}
                  </ul>
                  <div className="mt-2 flex gap-3">
                    <Link href="/admin/issues" className="font-medium underline-offset-2 hover:underline">Customer issues</Link>
                    <Link href="/admin/financial-exceptions" className="font-medium underline-offset-2 hover:underline">Financial exceptions</Link>
                  </div>
                </DetailCallout>
              )}
              <DetailSection title="Items" description="Unit and line amounts are stored at purchase time.">
                <DetailLineItems
                  items={selected.items.map((item) => ({
                    key: item.id,
                    name: item.name,
                    meta: <>{item.variant && <>{item.variant} · </>}{item.quantity} × {money(item.unitPrice)}</>,
                    amount: money(item.lineTotal),
                  }))}
                  summary={[
                    { label: "Subtotal", amount: money(selected.subTotal) },
                    { label: "Shipping", amount: money(selected.totalShipping) },
                    { label: "Total", amount: money(selected.totalAmount), emphasis: true },
                  ]}
                />
              </DetailSection>
              <DetailSection title="Customer">
                <DetailList>
                  <DetailItem label="Name">{selected.customerName}</DetailItem>
                  <DetailItem label="Email" copyValue={selected.customerEmail || null}>{selected.customerEmail}</DetailItem>
                  <DetailItem label="Phone" copyValue={selected.customerPhone || null}>{selected.customerPhone}</DetailItem>
                  <DetailItem label="Delivery location" stacked>{selected.deliveryLocation}</DetailItem>
                  {selected.notes && <DetailItem label="Customer note" stacked>{selected.notes}</DetailItem>}
                </DetailList>
              </DetailSection>
              {selected.paymentAttempt && (
                <DetailSection
                  title="Payment"
                  action={<Link href="/admin/finance/payments" className="font-medium text-primary hover:underline">Investigate</Link>}>
                  <DetailList>
                    <DetailItem label="Gateway">{paymentProviderLabel(selected.paymentGateway)}</DetailItem>
                    <DetailItem label="Attempt"><StatusBadge status={selected.paymentAttempt.status} /></DetailItem>
                    <DetailItem label="Provider status">
                      {selected.paymentAttempt.providerStatus ? label(selected.paymentAttempt.providerStatus.toLowerCase()) : "Not reported"}
                    </DetailItem>
                    <DetailItem label="Verified">
                      {selected.paymentAttempt.verifiedAt
                        ? new Date(selected.paymentAttempt.verifiedAt).toLocaleString("en-UG", { dateStyle: "medium", timeStyle: "short" })
                        : "Not verified"}
                    </DetailItem>
                  </DetailList>
                </DetailSection>
              )}
              <DetailSection title="Reference">
                <DetailList>
                  <DetailItem label="Fulfillment ID" mono copyValue={selected.id}>{selected.id}</DetailItem>
                </DetailList>
              </DetailSection>
            </DetailSheetBody>
            <DetailSheetFooter>
              <Button variant="outline" onClick={() => setSelected(null)}>Close</Button>
            </DetailSheetFooter>
          </>
        )}
      </DetailSheet>
    </div>
  );
}
