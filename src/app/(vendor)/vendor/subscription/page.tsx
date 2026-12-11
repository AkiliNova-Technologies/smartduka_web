"use client";
import * as React from "react";
import { Check, CircleDollarSign, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DetailCallout,
  DetailHero,
  DetailSheet,
  DetailSheetBody,
  DetailSheetFooter,
  DetailSheetHeader,
} from "@/components/detail-sheet";
import { DataTable } from "@/components/data-table";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { ResourceUsageGrid } from "@/components/vendor/resource-usage";
import { useVendorEntitlement } from "@/hooks/use-vendor-entitlement";
import { useVendorSubscription } from "@/hooks/use-vendor-subscription";
import type { SubscriptionHistoryItem, SubscriptionPlan } from "@/lib/vendor-subscription-client";
import { type ColumnDef, type Row } from "@tanstack/react-table";
type Plan = SubscriptionPlan;
type Item = SubscriptionHistoryItem;
type PlanComparison = {
  id: string;
  feature: string;
  values: Record<string, string>;
};
const names: Record<string, string> = {
  PRODUCT_MANAGEMENT: "Product management",
  ORDER_MANAGEMENT: "Order management",
  INVENTORY_MANAGEMENT: "Inventory tracking",
  MARKETING: "Marketing tools",
  BASIC_ANALYTICS: "Basic shop insights",
  ADVANCED_ANALYTICS: "Advanced shop insights",
  REPORT_EXPORT: "Export reports",
  STAFF_SEATS: "Team access",
};
const list = (p: Plan) =>
    Array.isArray(p.features)
      ? p.features.filter((x): x is string => typeof x === "string")
      : [],
  label = (x: string) => names[x] ?? "Included plan feature",
  money = (x: string) => `UGX ${Number(x).toLocaleString("en-UG")}`,
  date = (x: string | null) =>
    x
      ? new Intl.DateTimeFormat("en-UG", { dateStyle: "medium" }).format(
          new Date(x),
        )
      : "—";
export default function SubscriptionPage() {
  const authoritative = useVendorEntitlement();
  const { data, ready, failure, load, busy, purchase } = useVendorSubscription();
  const [selected, setSelected] = React.useState<Plan | null>(null),
    [phone, setPhone] = React.useState(""),
    [notice, setNotice] = React.useState(""),
    [billingInterval, setBillingInterval] = React.useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const pay = async () => {
    if (!selected || !phone.trim())
      return setNotice("Enter the MTN mobile-money number to continue.");
    try {
      await purchase({
        plan: selected,
        billingInterval,
        payerPhone: phone.trim(),
        hasActiveSubscription: Boolean(data?.entitlement.activeSubscription),
      });
      setSelected(null);
      setNotice(
        "Payment request sent. Your plan activates only after MTN confirms payment.",
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Unable to start payment.");
    }
  };
  const columns = React.useMemo<ColumnDef<Item>[]>(
    () => [
      {
        accessorKey: "plan",
        header: "Plan",
        cell: ({ row }) => row.original.plan.name,
      },
      {
        id: "period",
        header: "Billing period",
        cell: ({ row }) => (
          <span>
            {date(row.original.currentPeriodStart)} →{" "}
            {date(row.original.currentPeriodEnd)}
          </span>
        ),
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => money(row.original.amount),
      },
      {
        accessorKey: "status",
        header: "Subscription",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "payment",
        header: "Payment",
        cell: ({ row }) => <StatusBadge status={row.original.payment?.status ?? "AWAITING_PAYMENT"} />,
      },
    ],
    [],
  );
  const comparisonRows = React.useMemo<PlanComparison[]>(
    () => {
      const plans = data?.plans ?? [];
      const values = (starter: string, growth: string, premium: string, enterprise: string) => Object.fromEntries(plans.map(plan => [plan.code, plan.code === "STARTER" ? starter : plan.code === "GROWTH" ? growth : plan.code === "PREMIUM" ? premium : enterprise]));
      return [
        { id: "products", feature: "Active products", values: values("100", "1,000", "Fair-use unlimited", "Fair-use unlimited") },
        { id: "branches", feature: "Branches", values: values("1", "5", "20", "20") },
        { id: "team-members", feature: "Team members including owner", values: values("2", "5", "10", "25") },
        { id: "analytics", feature: "Analytics entitlement", values: values("Basic", "Advanced", "Advanced + Premium insights", "Advanced + Premium insights") },
        { id: "inventory", feature: "Inventory entitlement", values: values("Standard", "Standard", "Advanced", "Advanced") },
        { id: "exports", feature: "CSV exports", values: values("—", "Included", "Included", "Included") },
      ];
    },
    [data?.plans],
  );
  const comparisonColumns = React.useMemo<ColumnDef<PlanComparison>[]>(
    () => [
      { accessorKey: "feature", header: "Feature" },
      ...(data?.plans ?? []).map((plan) => ({
        id: plan.code,
        header: plan.name,
        cell: ({ row }: { row: Row<PlanComparison> }) =>
          row.original.values[plan.code],
      })),
    ],
    [data?.plans],
  );
  const active = data?.entitlement.activeSubscription;
  const activeRecord = data?.history.find((item) => item.status === "ACTIVE" || item.status === "CANCELLED");
  const activeInterval = activeRecord?.billingInterval ?? "MONTHLY";
  const snapshot = authoritative.entitlement;
  const stateLabel = snapshot ? ({ TRIAL_ACTIVE: "Trial active", TRIAL_EXPIRED: "Trial expired", SUBSCRIPTION_ACTIVE: "Active", SUBSCRIPTION_GRACE: "Grace period", SUBSCRIPTION_EXPIRED: "Expired", CANCELLED_BUT_ACTIVE: "Cancelled · active until period end", LEGACY_TRANSITION: "Legacy transition", NO_ENTITLEMENT: "Subscription required" } as const)[snapshot.state] : "Loading access";
  const currentPlan = snapshot?.plan?.code ? data?.plans.find(plan => plan.code === snapshot.plan?.code) : null;
  // The shop's plan may not be on sale any more (retired or superseded), so
  // the card falls back to the shop's own subscription record for its name
  // and the amount it pays, instead of showing the raw plan code with no price.
  const ownRecord = activeRecord && activeRecord.plan.code === snapshot?.plan?.code ? activeRecord : null;
  const currentPlanName = currentPlan?.name ?? ownRecord?.plan.name ?? null;
  const currentPrice = currentPlan
    ? (activeInterval === "YEARLY" ? currentPlan.yearlyPrice : currentPlan.monthlyPrice)
    : ownRecord ? Number(ownRecord.amount) : null;
  return (
    <div className="min-w-0 space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Shop subscription</p>
        <h1 className="mt-1 text-2xl font-semibold">
          Choose a plan for your shop
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Compare tools and team access as your business grows.
        </p>
      </header>
      {failure ? (
        <section className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5">
          <h2 className="font-semibold">Packages could not be loaded</h2>
          <p className="mt-1 text-sm text-muted-foreground">{failure}</p>
          <Button
            className="mt-4 rounded-full"
            variant="outline"
            onClick={() => void load()}>
            Try again
          </Button>
        </section>
      ) : !data ? (
        <section className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
          Loading subscription packages…
        </section>
      ) : (
        <>
          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap justify-between gap-3">
              <div className="flex gap-3">
                <div className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
                  <ShieldCheck className="size-5" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Your shop access
                  </p>
                  <h2 className="text-lg font-semibold">
                    {currentPlanName ?? snapshot?.plan?.code ?? (snapshot?.state === "TRIAL_ACTIVE" ? "Free trial · 30-day introductory trial" : "Subscription required")}
                  </h2>
                  {currentPrice != null && Number.isFinite(currentPrice) && <p className="text-sm text-muted-foreground">{money(String(currentPrice))} / {activeInterval === "YEARLY" ? "year" : "month"}</p>}
                </div>
              </div>
              <Badge variant={snapshot?.state === "SUBSCRIPTION_ACTIVE" || snapshot?.state === "TRIAL_ACTIVE" ? "default" : "secondary"}>{stateLabel}</Badge>
            </div>
            {authoritative.error && <p className="mt-4 text-sm text-destructive">{authoritative.error}</p>}
            {snapshot?.state === "TRIAL_ACTIVE" && <p className="mt-4 text-sm text-muted-foreground">Trial ends {date(snapshot.effectiveUntil)} · {authoritative.data?.daysRemaining ?? 0} days remaining. The stored expiry date remains authoritative.</p>}
            {snapshot?.state === "TRIAL_EXPIRED" && <p className="mt-4 text-sm text-muted-foreground">Your introductory trial expired {date(snapshot.effectiveUntil)}. Existing data remains available.</p>}
            {snapshot?.source.includes("SUBSCRIPTION") && <p className="mt-4 text-sm text-muted-foreground">Paid period ends {date(snapshot.effectiveUntil)}{snapshot.state === "SUBSCRIPTION_GRACE" ? ` · grace ends ${date(snapshot.graceEndsAt)}` : ""}.</p>}
            {authoritative.data?.subscriptionPaymentState && <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">Payment confirmation is {authoritative.data.subscriptionPaymentState === "NEEDS_REVIEW" ? "under review" : "pending"}. It does not grant plan access.</p>}
          </section>
          {snapshot && <section className="space-y-3"><div><h2 className="text-xl font-semibold">Resource usage</h2><p className="mt-1 text-sm text-muted-foreground">Authoritative usage for this shop.</p></div><ResourceUsageGrid entitlement={snapshot} /></section>}
          {snapshot && <section className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-semibold">Available capabilities</h2><div className="mt-3 flex flex-wrap gap-2">{Object.entries(snapshot.capabilityModes).filter(([, mode]) => Boolean(mode)).map(([capability, mode]) => <Badge key={capability} variant="secondary">{label(capability)} · {mode === "PREVIEW" ? "Preview" : "Available"}</Badge>)}</div><p className="mt-3 text-xs text-muted-foreground">Capabilities describe plan access. Features still under development are not presented as working tools.</p></section>}
          <section>
            <div className="rounded-2xl border bg-card p-5 shadow-sm">
              <Badge variant="secondary">Introductory offer</Badge>
              <h2 className="mt-3 text-xl font-semibold">30-day free trial</h2>
              <p className="mt-1 text-sm text-muted-foreground">Explore vendor tools with one account. This is not a recurring free plan.</p>
            </div>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
              <div><h2 className="text-xl font-semibold">Available plans</h2><p className="mt-1 text-sm text-muted-foreground">Choose the tools that fit how you run your shop.</p></div>
              <Tabs value={billingInterval} onValueChange={(value) => setBillingInterval(value as "MONTHLY" | "YEARLY")}>
                <TabsList aria-label="Subscription billing interval"><TabsTrigger value="MONTHLY">Monthly</TabsTrigger><TabsTrigger value="YEARLY">Yearly</TabsTrigger></TabsList>
              </Tabs>
            </div>
            {!ready && (
              <p className="mt-4 rounded-xl border bg-muted/60 p-3 text-sm text-muted-foreground">
                Subscription payments are temporarily unavailable. You can still
                compare plans.
              </p>
            )}
            {data.plans.length === 0 ? (
              <p className="mt-4 rounded-2xl border bg-card p-5 text-sm">
                Subscription plans need setup. An administrator must run{" "}
                <code>npm run seed:subscription-plans</code>.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {data.plans.map((plan) => {
                  const current = active?.plan.code === plan.code && activeInterval === billingInterval;
                  return (
                    <article
                      key={plan.code}
                      className={`flex flex-col rounded-2xl border bg-card p-5 shadow-sm ${plan.code === "GROWTH" ? "border-primary/40" : ""}`}>
                      <div className="flex justify-between">
                        <div className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                          <CircleDollarSign className="size-4" />
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {plan.code}
                        </span>
                      </div>
                      <h3 className="mt-5 text-xl font-semibold">
                        {plan.name}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {plan.description}
                      </p>
                      <p className="mt-5 text-3xl font-semibold">
                        {money(String(billingInterval === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice))}{" "}
                        <span className="text-sm font-normal text-muted-foreground">
                          / {billingInterval === "YEARLY" ? "year" : "month"}
                        </span>
                      </p>
                      {billingInterval === "YEARLY" && <p className="mt-1 text-sm font-medium text-primary">Save {money(String(plan.monthlyPrice * 12 - plan.yearlyPrice))} annually</p>}
                      <p className="mt-5 flex items-center gap-2 rounded-xl bg-muted/70 p-3 text-sm">
                        <Users className="size-4 text-primary" />
                        Up to {plan.staffSeats} team members including owner
                      </p>
                      <ul className="mt-5 space-y-2 text-sm">
                        {list(plan)
                          .slice(0, 5)
                          .map((x) => (
                            <li key={x} className="flex gap-2">
                              <Check className="size-4 text-primary" />
                              {label(x)}
                            </li>
                          ))}
                      </ul>
                      <Button
                        className="mt-7 w-full rounded-full"
                        disabled={current || !ready}
                        onClick={() => setSelected(plan)}>
                        {current
                          ? `Current ${billingInterval === "YEARLY" ? "yearly" : "monthly"} plan`
                          : ready
                            ? `Choose ${plan.name}`
                            : "Payments unavailable"}
                      </Button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          {data.plans.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Compare plan features</h2>
              <DataTable
                className="mt-4"
                columns={comparisonColumns}
                data={comparisonRows}
                getRowId={(row) => row.id}
                features={{
                  pagination: false,
                  search: false,
                  columnVisibility: false,
                  sorting: false,
                  filtering: false,
                  rowSelection: false,
                  footer: false,
                }}
              />
            </section>
          )}
          <section>
            <h2 className="text-xl font-semibold">
              Subscription & payment history
            </h2>
            <div className="mt-4">
              <DataTable
                columns={columns}
                data={data.history}
                getRowId={(r) => r.id}
                features={{
                  pagination: false,
                  search: false,
                  columnVisibility: false,
                  sorting: false,
                  filtering: false,
                  rowSelection: false,
                  footer: false,
                }}
                emptyStateContent={<span>No subscription purchases yet.</span>}
              />
            </div>
          </section>
        </>
      )}
      <DetailSheet
        side="bottom"
        size="md"
        // A bottom sheet on phones; a side panel from the small breakpoint up.
        className="max-h-[90dvh] rounded-t-2xl sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:rounded-none sm:border-t-0 sm:border-l"
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open && !busy) setSelected(null);
        }}>
        <DetailSheetHeader
          eyebrow="Subscription"
          title="Confirm your plan"
          description="We’ll send an MTN mobile-money prompt to the number below."
        />
        {selected && (
          <DetailSheetBody>
            <DetailHero
              label={selected.name}
              value={money(String(billingInterval === "YEARLY" ? selected.yearlyPrice : selected.monthlyPrice))}
              meta={`${billingInterval === "YEARLY" ? "Yearly" : "Monthly"} billing`}
            />
            <div className="space-y-2">
              <Label htmlFor="subscription-phone">MTN mobile-money number</Label>
              <Input
                id="subscription-phone"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={busy}
                aria-describedby="subscription-phone-hint"
              />
              <p id="subscription-phone-hint" className="text-xs text-muted-foreground">
                Approve the prompt on this phone to complete payment.
              </p>
            </div>
            <DetailCallout tone="info">Access activates only after the payment is confirmed.</DetailCallout>
          </DetailSheetBody>
        )}
        <DetailSheetFooter>
          <Button variant="outline" disabled={busy} onClick={() => setSelected(null)}>Cancel</Button>
          <Button disabled={busy} onClick={() => void pay()}>
            {busy
              ? "Sending payment request…"
              : `Request payment${selected ? ` of ${money(String(billingInterval === "YEARLY" ? selected.yearlyPrice : selected.monthlyPrice))}` : ""}`}
          </Button>
        </DetailSheetFooter>
      </DetailSheet>
      {notice && (
        <p
          className="rounded-xl bg-muted p-3 text-sm text-muted-foreground"
          role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
