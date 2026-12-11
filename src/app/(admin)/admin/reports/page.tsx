"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table";
import { StatusBadge } from "@/components/marketplace/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { AdminMetricCard } from "@/components/admin/admin-metric-card";
import { AlertTriangle, CircleDot, Inbox, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminMarketplaceReportQueue } from "@/hooks/use-marketplace-reports";
import type { AdminReportSummary } from "@/lib/marketplace-reports-client";
type Report = AdminReportSummary;
const title = (v: string) =>
  v.replaceAll("_", " ").replace(/\b\w/g, (x) => x.toUpperCase());
export default function AdminMarketplaceReportsPage() {
  const [view, setView] = useState(""),
    [status, setStatus] = useState(""),
    [severity, setSeverity] = useState(""),
    [type, setType] = useState(""),
    [reason, setReason] = useState(""),
    [unassigned, setUnassigned] = useState(false);
  const query = useMemo(() => new URLSearchParams({
    ...(view ? { view } : {}),
    ...(status ? { status } : {}),
    ...(severity ? { severity } : {}),
    ...(type ? { targetType: type } : {}),
    ...(reason ? { reason } : {}),
    ...(unassigned ? { unassigned: "true" } : {}),
  }).toString(), [view, status, severity, type, reason, unassigned]);
  const { reports, metrics, loading, error, refresh } = useAdminMarketplaceReportQueue(query);
  const columns = useMemo<ColumnDef<Report, unknown>[]>(
    () => [
      {
        accessorKey: "publicId",
        header: "Case",
        cell: ({ row }) => (
          <Link
            className="font-mono text-xs text-primary hover:underline"
            href={`/admin/reports/${row.original.id}`}>
            {row.original.publicId}
          </Link>
        ),
      },
      {
        accessorKey: "targetTitleSnapshot",
        header: "Target",
        cell: ({ row }) => (
          <Link
            className="font-medium hover:underline"
            href={`/admin/reports/${row.original.id}`}>
            {row.original.targetTitleSnapshot}
            <span className="block text-xs text-muted-foreground">
              {title(row.original.targetType)} · {title(row.original.reason)}
            </span>
          </Link>
        ),
      },
      {
        accessorKey: "severity",
        header: "Severity",
        cell: ({ row }) => (
          <span className="text-xs font-semibold">
            {title(row.original.severity)}
          </span>
        ),
      },
      {
        accessorKey: "assignedAdmin",
        header: "Assignee",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.assignedAdmin?.name || "Unassigned"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
    ],
    [],
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Marketplace reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Trust and safety case-management queue.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard label="Open" value={metrics.open} icon={CircleDot} />
        <AdminMetricCard
          label="Unassigned"
          value={metrics.unassigned}
          icon={Inbox}
          tone="warning"
        />
        <AdminMetricCard
          label="Critical"
          value={metrics.critical}
          icon={AlertTriangle}
          tone="danger"
        />
        <AdminMetricCard
          label="Resolved today"
          value={metrics.resolvedToday}
          icon={CheckCircle2}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {[
          ["", "All cases"],
          ["mine", "My cases"],
          ["unassigned", "Unassigned"],
          ["critical", "Critical"],
          ["new", "New"],
          ["resolved", "Recently resolved"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => {
              setView(value);
              setUnassigned(false);
            }}
            className={`rounded-full border px-3 py-2 text-xs font-semibold ${view === value ? "bg-primary text-primary-foreground" : "bg-card"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Select value={status || "all"} onValueChange={(value) => setStatus(value === "all" ? "" : value)}>
          <SelectTrigger aria-label="Status" className="h-9 rounded-full text-xs w-full">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent className="p-2">
            <SelectItem value="all">All statuses</SelectItem>
          {[
            "SUBMITTED",
            "UNDER_REVIEW",
            "AWAITING_INFORMATION",
            "ACTION_REQUIRED",
            "RESOLVED",
            "DISMISSED",
          ].map((v) => (
            <SelectItem key={v} value={v}>{title(v)}</SelectItem>
          ))}
          </SelectContent>
        </Select>
        <Select value={severity || "all"} onValueChange={(value) => setSeverity(value === "all" ? "" : value)}>
          <SelectTrigger aria-label="Severity" className="h-9 rounded-full text-xs w-full">
            <SelectValue placeholder="All severities" />
          </SelectTrigger>
          <SelectContent className="p-2">
            <SelectItem value="all">All severities</SelectItem>
          {["UNASSESSED", "LOW", "MEDIUM", "HIGH", "CRITICAL"].map((v) => (
            <SelectItem key={v} value={v}>{title(v)}</SelectItem>
          ))}
          </SelectContent>
        </Select>
        <Select value={type || "all"} onValueChange={(value) => setType(value === "all" ? "" : value)}>
          <SelectTrigger aria-label="Target type" className="h-9 rounded-full text-xs w-full">
            <SelectValue placeholder="All targets" />
          </SelectTrigger>
          <SelectContent className="p-2">
            <SelectItem value="all">All targets</SelectItem>
            <SelectItem value="PRODUCT">Product</SelectItem>
            <SelectItem value="SHOP">Shop</SelectItem>
          </SelectContent>
        </Select>
        <Select value={reason || "all"} onValueChange={(value) => setReason(value === "all" ? "" : value)}>
          <SelectTrigger aria-label="Reason" className="h-9 rounded-full text-xs w-full">
            <SelectValue placeholder="All reasons" />
          </SelectTrigger>
          <SelectContent className="p-2">
            <SelectItem value="all">All reasons</SelectItem>
          {[
            "COUNTERFEIT",
            "MISLEADING_INFORMATION",
            "PROHIBITED_ITEM",
            "INAPPROPRIATE_CONTENT",
            "WRONG_CATEGORY",
            "PRICE_MANIPULATION",
            "INTELLECTUAL_PROPERTY",
            "SCAM_OR_FRAUD",
            "IMPERSONATION",
            "ABUSIVE_BEHAVIOR",
            "SPAM",
            "OTHER",
          ].map((v) => (
            <SelectItem key={v} value={v}>{title(v)}</SelectItem>
          ))}
          </SelectContent>
        </Select>

        <label className="flex h-9 items-center gap-2 rounded-full border px-3 text-xs">
          <Checkbox
            checked={unassigned}
            onCheckedChange={(checked) => setUnassigned(checked === true)}
          />
          Unassigned only
        </label>
      </div>
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-700 dark:text-rose-300">
          <p>{error}</p>
          <Button variant="outline" size="sm" disabled={loading} onClick={() => void refresh()}>Try again</Button>
        </div>
      )}
      <DataTable
        columns={columns}
        data={reports}
        getRowId={(row) => row.id}
        isLoading={loading}
        features={{ search: true }}
        searchPlaceholder="Search reports..."
        getSearchText={(report) => [report.publicId, report.targetTitleSnapshot, report.targetType, report.reason].filter(Boolean).join(" ")}
      />
    </div>
  );
}
