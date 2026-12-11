"use client";

import * as React from "react";
import { Eye, MapPin, Package, Search, Truck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { PaginationControls } from "@/components/ui/pagination-controls";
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
import { StatusBadge } from "@/components/marketplace/status-badge";
import { useVendor } from "@/hooks/use-vendor";
import { toast } from "sonner";
import { IllustratedEmptyState } from "@/components/marketplace/illustrated-empty-state";
import type { VendorOrdersResult } from "@/services/vendor-orders";

type VendorOrder = VendorOrdersResult["orders"][number];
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

export default function VendorOrdersPage({ initialData }: { initialData: VendorOrdersResult }) {
  const { updateSubOrderStatus } = useVendor();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const tab = statuses.includes(statusParam as (typeof statuses)[number])
    ? (statusParam as (typeof statuses)[number])
    : "ALL";
  const search = searchParams.get("search") || "";
  const [orders, setOrders] = React.useState<VendorOrder[]>(initialData.orders);
  const pagination = initialData.pagination;
  const statusCounts = initialData.statusCounts;
  const [selected, setSelected] = React.useState<VendorOrder | null>(null);
  const [updating, setUpdating] = React.useState<string | null>(null);
  const [pendingDelivery, setPendingDelivery] = React.useState<{
    order: VendorOrder;
    action: { status: string; label: string };
  } | null>(null);
  const updateQuery = React.useCallback(
    (next: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(next).forEach(([key, value]) =>
        value ? params.set(key, value) : params.delete(key),
      );
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const counts = Object.fromEntries(
    statuses.map((status) => [
      status,
      status === "ALL" ? pagination.total : statusCounts[status] || 0,
    ]),
  );

  const transition = async (
    order: VendorOrder,
    action: { status: string; label: string },
  ) => {
    setUpdating(order.id);
    try {
      const confirmed = await updateSubOrderStatus(order.id, action.status);
      toast.success(`Order ${label(confirmed).toLowerCase()}.`);
      setSelected((current) =>
        current?.id === order.id
          ? { ...current, status: confirmed, fulfillmentStatus: action.status === "DELIVERED" ? "COMPLETED" : action.status === "SHIPPED" ? "OUT_FOR_DELIVERY" : action.status, allowedActions: [] }
          : current,
      );
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, status: confirmed, allowedActions: [] } : item));
      setPendingDelivery(null);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update this order.",
      );
    } finally {
      setUpdating(null);
    }
  };

  const requestTransition = (
    order: VendorOrder,
    action: { status: string; label: string },
  ) => {
    if (action.status === "DELIVERED") {
      setPendingDelivery({ order, action });
      return;
    }
    void transition(order, action);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-border/40 pb-5">
        <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Work through fulfilment steps without losing customer context.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <DataTableStatusFilter
          value={tab}
          onValueChange={(value) => updateQuery({ status: value, page: "1" })}
          options={statuses.map((status) => ({
            value: status,
            label: status === "ALL" ? "All statuses" : label(status),
            count: counts[status],
          }))}
        />
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) =>
              updateQuery({ search: event.target.value || null, page: "1" })
            }
            placeholder="Search orders"
            className="h-9 rounded-full pl-9 text-sm"
          />
        </div>
      </div>
      <div className="space-y-4">
        {orders.length ? (
          orders.map((order) => (
            <article
              key={order.id}
              className="flex flex-col justify-between gap-5 rounded-2xl border border-border/60 bg-card p-5 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="max-w-full truncate rounded-lg border border-border/60 bg-muted px-2.5 py-1 font-mono text-xs font-bold text-primary"
                    title={order.subOrderNumber}>
                    {order.subOrderNumber}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString("en-UG", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                  <Status value={order.status} />
                </div>
                <div>
                  <p className="text-sm font-bold">{order.customerName}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    {order.fulfillmentMethod === "DELIVERY" ? <Truck aria-hidden="true" className="size-3.5" /> : <MapPin aria-hidden="true" className="size-3.5" />}
                    <span className="line-clamp-1">{order.fulfillmentMethod === "DELIVERY" ? order.deliveryAddress : order.pickupLocation}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Package className="size-3" />
                    {order.items.length} item
                    {order.items.length === 1 ? "" : "s"} ·{" "}
                    {order.paymentStatus === "COMPLETED"
                      ? "Payment confirmed"
                      : `Payment ${label(order.paymentStatus).toLowerCase()}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border/40 pt-3 lg:border-t-0 lg:pt-0">
                <p className="text-sm font-bold tabular-nums">
                  {money(order.vendorTotal)}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => setSelected(order)}
                  aria-label={`View ${order.subOrderNumber}`}>
                  <Eye className="size-4" />
                  <span className="sr-only sm:not-sr-only sm:ml-1">View</span>
                </Button>
                {order.allowedActions[0] ? (
                  <Button
                    size="sm"
                    disabled={updating === order.id}
                    className="rounded-full dark:text-white px-4"
                    onClick={() => requestTransition(order, order.allowedActions[0])}>
                    {updating === order.id
                      ? "Updating…"
                      : order.allowedActions[0].label}
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {["DELIVERED", "CANCELLED", "REFUNDED"].includes(
                      order.status,
                    )
                      ? "Final status"
                      : "No next action"}
                  </span>
                )}
              </div>
            </article>
          ))
        ) : (
          <IllustratedEmptyState
            illustration="/illustrations/vendor-empty-orders.svg"
            title={
              tab === "ALL" ? "No orders yet" : "No orders match this status"
            }
            description={
              tab === "ALL"
                ? "Customer orders will appear here when your products start selling."
                : "Choose another status to view your order history."
            }
            size="compact"
          />
        )}
      </div>
      <PaginationControls
        pageIndex={pagination.page - 1}
        pageSize={pagination.pageSize}
        pageCount={pagination.totalPages}
        total={pagination.total}
        pageSizeOptions={[10, 20, 50]}
        onPageChange={(pageIndex) =>
          updateQuery({ page: String(pageIndex + 1) })
        }
        onPageSizeChange={(nextPageSize) =>
          updateQuery({ pageSize: String(nextPageSize), page: "1" })
        }
      />
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}>
        {selected && (
          <>
            <DetailSheetHeader
              eyebrow="Order"
              title={selected.subOrderNumber}
              description={`Placed ${new Date(selected.createdAt).toLocaleDateString("en-UG", { dateStyle: "medium" })} · fulfilment details for your shop only`}
              badges={
                <>
                  <StatusBadge status={selected.status} />
                  <StatusBadge
                    status={selected.paymentStatus}
                    label={selected.paymentStatus === "COMPLETED" ? "Payment confirmed" : `Payment ${label(selected.paymentStatus.toLowerCase()).toLowerCase()}`}
                  />
                </>
              }
            />
            <DetailSheetBody>
              <DetailHero
                label="Your total"
                value={money(selected.vendorTotal)}
                meta={<>{selected.fulfillmentMethod === "DELIVERY" ? "Delivery" : "Customer pickup"} · Fulfilment fee {money(selected.fulfillmentFee)}</>}
              />
              {selected.paymentStatus !== "COMPLETED" && !["CANCELLED", "REFUNDED", "DELIVERED"].includes(selected.status) && (
                <DetailCallout tone="warning" title="Payment not confirmed yet">
                  Fulfilment actions unlock once Mezora confirms the payment. Don&apos;t hand over or ship this order before then.
                </DetailCallout>
              )}
              {(selected.issues.returns.length || selected.issues.refunds.length || selected.issues.disputes.length) > 0 && (
                <DetailCallout tone="warning" title="Customer issues on this order">
                  <ul className="space-y-0.5">
                    {selected.issues.returns.map((status, index) => <li key={`return-${index}`}>Return {label(status.toLowerCase()).toLowerCase()}</li>)}
                    {selected.issues.refunds.map((status, index) => <li key={`refund-${index}`}>Refund {label(status.toLowerCase()).toLowerCase()}</li>)}
                    {selected.issues.disputes.map((status, index) => <li key={`dispute-${index}`}>Dispute {label(status.toLowerCase()).toLowerCase()}</li>)}
                  </ul>
                </DetailCallout>
              )}
              <DetailSection title="Items">
                <DetailLineItems
                  items={selected.items.map((item, index) => ({
                    key: `${item.name}-${index}`,
                    name: item.name,
                    meta: <>{item.quantity} × {money(item.price)}</>,
                    amount: money(item.total),
                  }))}
                  summary={[
                    { label: "Fulfilment fee", amount: money(selected.fulfillmentFee) },
                    { label: "Your total", amount: money(selected.vendorTotal), emphasis: true },
                  ]}
                />
              </DetailSection>
              <DetailSection title={selected.fulfillmentMethod === "DELIVERY" ? "Customer & delivery" : "Customer & pickup"}>
                <DetailList>
                  <DetailItem label="Customer">{selected.customerName}</DetailItem>
                  <DetailItem label="Phone" copyValue={selected.customerPhone || null}>{selected.customerPhone}</DetailItem>
                  <DetailItem label="Fulfilment status"><StatusBadge status={selected.fulfillmentStatus} /></DetailItem>
                  {selected.fulfillmentMethod === "DELIVERY" ? (
                    <DetailItem label="Deliver to" stacked>{selected.deliveryAddress}</DetailItem>
                  ) : (
                    <>
                      <DetailItem label="Pickup branch">{selected.branchName ?? "Pickup branch"}</DetailItem>
                      <DetailItem label="Collect from" stacked>{selected.pickupLocation}</DetailItem>
                      {selected.pickupDirections && <DetailItem label="Directions" stacked>{selected.pickupDirections}</DetailItem>}
                      {selected.pickupInstructions && <DetailItem label="Instructions" stacked>{selected.pickupInstructions}</DetailItem>}
                    </>
                  )}
                  {selected.notes && <DetailItem label="Customer note" stacked>{selected.notes}</DetailItem>}
                </DetailList>
              </DetailSection>
            </DetailSheetBody>
            <DetailSheetFooter>
              {selected.allowedActions.length === 0 ? (
                <Button variant="outline" onClick={() => setSelected(null)}>Close</Button>
              ) : (
                selected.allowedActions.map((action, index) => (
                  <Button
                    key={action.status}
                    // The last action is the forward step; any before it are secondary.
                    variant={index === selected.allowedActions.length - 1 ? "default" : "outline"}
                    disabled={updating === selected.id}
                    onClick={() => requestTransition(selected, action)}>
                    {updating === selected.id ? "Updating…" : action.label}
                  </Button>
                ))
              )}
            </DetailSheetFooter>
          </>
        )}
      </DetailSheet>
      <AlertDialog
        open={Boolean(pendingDelivery)}
        onOpenChange={(open) => {
          if (!open && !updating) setPendingDelivery(null);
        }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelivery?.order.fulfillmentMethod === "PICKUP"
                ? "Confirm order collection?"
                : "Mark order as delivered?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelivery?.order.fulfillmentMethod === "PICKUP"
                ? "Confirm that the customer collected"
                : "Confirm that the customer received"}{" "}
              order {pendingDelivery?.order.subOrderNumber}. This updates the
              customer-facing order status.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(updating)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={Boolean(updating)}
              onClick={(event) => {
                event.preventDefault();
                if (pendingDelivery) {
                  void transition(pendingDelivery.order, pendingDelivery.action);
                }
              }}>
              {updating
                ? "Updating…"
                : pendingDelivery?.order.fulfillmentMethod === "PICKUP"
                  ? "Confirm collection"
                  : "Mark delivered"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function Status({ value }: { value: string }) {
  return <StatusBadge status={value} />;
}
