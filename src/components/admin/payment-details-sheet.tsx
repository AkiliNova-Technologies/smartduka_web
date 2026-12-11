"use client";

import Link from "next/link";
import type { AdminPaymentRow } from "@/components/admin/payment-table";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { Button } from "@/components/ui/button";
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
import { paymentProviderLabel } from "@/lib/payment-provider-label";
const label = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-UG", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";
const statusTone = (status: string) =>
  status === "SUCCESSFUL"
    ? "success"
    : ["FAILED", "REVERSED"].includes(status)
      ? "danger"
      : "warning";
const healthTone = (health: string) =>
  health === "HEALTHY"
    ? "success"
    : ["STUCK", "NEEDS_REVIEW"].includes(health)
      ? "danger"
      : "warning";

function warning(payment: AdminPaymentRow) {
  if (payment.status === "REVERSED")
    return `Payment was reversed and requires review. Seller fulfillment is ${label(payment.subOrder.status)}.`;
  if (payment.paymentHealth === "STUCK")
    return "Payment confirmation is stuck and may require investigation.";
  if (payment.paymentHealth === "CONFIRMATION_DELAYED")
    return "Payment confirmation is delayed. The provider has not confirmed a terminal result.";
  if (payment.safeErrorSummary)
    return "The latest provider reconciliation needs review. Open the full workspace for the safe diagnostic history.";
  return null;
}

export function PaymentDetailsSheet({
  payment,
  open,
  onOpenChange,
}: {
  payment: AdminPaymentRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!payment) return null;
  const operationalWarning = warning(payment);
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} size="xl">
      <DetailSheetHeader
        eyebrow="Payment"
        title={`Order ${payment.order.orderNumber}`}
        description={<span className="font-mono text-xs">{payment.id}</span>}
        badges={
          <>
            <StatusBadge tone={statusTone(payment.status)}>{label(payment.status)}</StatusBadge>
            {payment.paymentHealth && (
              <StatusBadge tone={healthTone(payment.paymentHealth)}>{label(payment.paymentHealth)}</StatusBadge>
            )}
          </>
        }
      />
      <DetailSheetBody>
        <DetailHero
          label="Amount"
          value={`${payment.currency} ${Number(payment.amount).toLocaleString("en-UG")}`}
          meta={<>Via {paymentProviderLabel(payment.provider)} · {payment.vendor.storeName}</>}
        />
        {operationalWarning && <DetailCallout tone={payment.status === "REVERSED" || payment.paymentHealth === "STUCK" ? "danger" : "warning"}>{operationalWarning}</DetailCallout>}
        <DetailSection title="Order">
          <DetailList>
            <DetailItem label="Order">{payment.order.orderNumber}</DetailItem>
            <DetailItem label="Seller suborder">{payment.subOrder.subOrderNumber}</DetailItem>
            <DetailItem label="Vendor">{payment.vendor.storeName}</DetailItem>
            <DetailItem label="Fulfillment"><StatusBadge status={payment.subOrder.status} /></DetailItem>
          </DetailList>
        </DetailSection>
        <DetailSection title="Provider">
          <DetailList>
            <DetailItem label="Provider">{paymentProviderLabel(payment.provider)}</DetailItem>
            <DetailItem label="Masked reference" mono copyValue={payment.providerReference}>{payment.providerReference}</DetailItem>
            <DetailItem label="Created">{date(payment.createdAt)}</DetailItem>
            <DetailItem label="Updated">{date(payment.updatedAt)}</DetailItem>
          </DetailList>
        </DetailSection>
        <DetailSection title="Reconciliation">
          <DetailList>
            <DetailItem label="Attempts">{String(payment.reconcileAttempts)}</DetailItem>
            <DetailItem label="Last checked">{date(payment.lastReconciledAt)}</DetailItem>
            <DetailItem label="Next check">{date(payment.nextReconcileAt)}</DetailItem>
            <DetailItem label="Latest safe result" stacked>{payment.safeErrorSummary ?? "No provider error recorded"}</DetailItem>
          </DetailList>
        </DetailSection>
      </DetailSheetBody>
      <DetailSheetFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        <Button asChild>
          <Link href={`/admin/payments/${payment.id}`}>Open full payment details</Link>
        </Button>
      </DetailSheetFooter>
    </DetailSheet>
  );
}
