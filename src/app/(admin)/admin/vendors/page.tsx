"use client";

import * as React from "react";
import Link from "next/link";
import {
  Eye,
  MoreVertical,
  Ban,
  CheckCircle2,
  XCircle,
  Clock,
  Mail,
  Phone,
  Loader2,
  FileText,
  Download,
  RotateCcw,
  ShieldX,
  ExternalLink,
} from "lucide-react";
import { MediaImage } from "@/components/marketplace/media-image";
import { SHOP_LOGO_FALLBACK } from "@/lib/media";
import { type ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DataTable } from "@/components/data-table";
import {
  DetailCallout,
  DetailItem,
  DetailList,
  DetailSection,
  DetailSheet,
  DetailSheetBody,
  DetailSheetFooter,
  DetailSheetHeader,
} from "@/components/detail-sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdmin } from "@/hooks/use-admin";
import { moderateShopAction } from "@/actions/admin";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminMetricCard } from "@/components/admin/admin-metric-card";
import type { VendorApplicationRow } from "@/types/marketplace";
import type {
  ShopModerationAction,
  ShopModerationState,
} from "@/lib/shop-moderation-state";
import { useAdminVendorVerificationDetails } from "@/hooks/use-admin-vendor-verification-details";
import { ShopVerificationStatusBadge } from "@/components/marketplace/shop-verification-status-badge";
import { StatusBadge } from "@/components/marketplace/status-badge";
import { DataTableStatusFilter } from "@/components/data-table-status-filter";
import { ShopModerationDialog } from "@/components/admin/shop-moderation-dialog";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  NATIONAL_ID: "National ID",
  PASSPORT: "Passport",
  BUSINESS_REGISTRATION: "Business Registration",
  TAX_CERTIFICATE: "Tax Certificate",
  TRADING_LICENSE: "Trading License",
  OTHER: "Other Document",
};

function VendorsSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="space-y-1">
        <Skeleton className="h-7 w-48 rounded-md" />
        <Skeleton className="h-3 w-72 rounded-md" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}

export default function AdminVendorsPage() {
  const {
    vendors: applications,
    vendorsLoading: loading,
    refreshVendors,
  } = useAdmin();

  const [statusFilter, setStatusFilter] = React.useState<
    ShopModerationState | "ALL"
  >("ALL");
  const [selectedApp, setSelectedApp] =
    React.useState<VendorApplicationRow | null>(null);
  const [actionLoading, setActionLoading] = React.useState<string | null>(null);
  const [moderationRequest, setModerationRequest] = React.useState<{ shop: VendorApplicationRow; action: ShopModerationAction } | null>(null);
  const verification = useAdminVendorVerificationDetails(
    selectedApp?.id ?? null,
  );

  const openDetails = React.useCallback((application: VendorApplicationRow) => {
    setSelectedApp(application);
    const url = new URL(window.location.href);
    url.searchParams.set("applicationId", application.id);
    window.history.replaceState(null, "", url);
  }, []);
  const closeDetails = React.useCallback(() => {
    setSelectedApp(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("applicationId");
    window.history.replaceState(null, "", url);
  }, []);

  React.useEffect(() => {
    if (selectedApp || applications.length === 0) return;
    const applicationId = new URL(window.location.href).searchParams.get(
      "applicationId",
    );
    const application = applications.find((item) => item.id === applicationId);
    if (!application) return;
    const task = window.setTimeout(() => setSelectedApp(application), 0);
    return () => window.clearTimeout(task);
  }, [applications, selectedApp]);

  const filteredApplications = React.useMemo(() => {
    let result = applications;
    if (statusFilter !== "ALL")
      result = result.filter((a) => a.status === statusFilter);
    return result;
  }, [applications, statusFilter]);

  const totalPending = applications.filter(
    (a) => a.status === "PENDING",
  ).length;
  const totalApproved = applications.filter(
    (a) => a.status === "APPROVED",
  ).length;
  const totalRejected = applications.filter(
    (a) => a.status === "REJECTED",
  ).length;

  const handleModerate = React.useCallback(
    async (id: string, action: ShopModerationAction) => {
      setActionLoading(id);
      try {
        const result = await moderateShopAction(id, action);
        if (result.success) {
          toast.success(
            {
              APPROVE: "Store approved.",
              REJECT: "Application rejected.",
              SUSPEND: "Store suspended.",
              RESTORE: "Store restored.",
              BAN: "Store banned.",
            }[action],
          );
          closeDetails();
          refreshVendors();
        } else {
          toast.error(result.error || "Failed to update application");
        }
      } catch {
        toast.error("Failed to update application");
      } finally {
        setActionLoading(null);
      }
    },
    [closeDetails, refreshVendors],
  );
  const openModeration = React.useCallback((shop: VendorApplicationRow, action: ShopModerationAction) => setModerationRequest({ shop, action }), []);
  const moderationSucceeded = React.useCallback((action: ShopModerationAction) => {
    toast.success({ REJECT: "Application rejected.", SUSPEND: "Store suspended.", RESTORE: "Store restored.", BAN: "Store banned.", APPROVE: "Store approved." }[action]);
    closeDetails();
    refreshVendors();
  }, [closeDetails, refreshVendors]);

  const columns = React.useMemo<ColumnDef<VendorApplicationRow, unknown>[]>(
    () => [
      {
        accessorKey: "storeName",
        header: "Store",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <div className="relative size-10 rounded-lg bg-muted border border-border/40 overflow-hidden shrink-0">
              <MediaImage
                src={row.original.logoUrl}
                fallback={SHOP_LOGO_FALLBACK}
                alt={row.original.storeName}
                fill
                sizes="40px"
                className="object-cover"
                fallbackClassName="object-cover"
              />
            </div>
            <div className="space-y-0.5 min-w-0">
              <p
                className="line-clamp-2 text-sm font-semibold text-foreground"
                title={row.original.storeName}>
                {row.original.storeName}
              </p>
              <p
                className="truncate text-[10px] text-muted-foreground"
                title={row.original.storeSlug}>
                {row.original.storeSlug}
              </p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "userName",
        header: "Owner",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-foreground">
              {row.original.userName}
            </p>
            <p
              className="truncate text-[10px] text-muted-foreground"
              title={row.original.userEmail}>
              {row.original.userEmail}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "documentCount",
        header: "Docs",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-muted-foreground">
            {row.original.documentCount} file
            {row.original.documentCount !== 1 ? "s" : ""}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "createdAt",
        header: "Applied",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.createdAt).toLocaleDateString("en-UG", {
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
        cell: ({ row }) => {
          const isPending = row.original.status === "PENDING";
          const isLoading = actionLoading === row.original.id;
          return (
            <TooltipProvider><div className="flex items-center justify-end gap-1.5">
              <Tooltip><TooltipTrigger asChild><button aria-label="View details" onClick={() => openDetails(row.original)} className="grid size-8 shrink-0 place-items-center rounded-full border border-border/40 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><Eye aria-hidden="true" className="size-3.5" /></button></TooltipTrigger><TooltipContent side="top" sideOffset={6}>View details</TooltipContent></Tooltip>
              <DropdownMenu>
                <Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={isLoading}
                    aria-label="More options"
                    className="size-8 shrink-0 rounded-full border-border/40 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground">
                    {isLoading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <MoreVertical className="size-3.5" />
                    )}
                  </Button>
                </DropdownMenuTrigger></TooltipTrigger><TooltipContent side="top" sideOffset={6}>More options</TooltipContent></Tooltip>
                <DropdownMenuContent
                  align="end"
                  className="w-44 rounded-xl border border-border/60 p-1 text-xs font-medium">
                  {isPending && (
                    <>
                      <DropdownMenuItem
                        onClick={() =>
                          handleModerate(row.original.id, "APPROVE")
                        }
                        disabled={!!actionLoading}
                        className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer text-emerald-600 focus:bg-emerald-500/5">
                        <CheckCircle2 className="size-3.5" />
                        Approve Store
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          openModeration(row.original, "REJECT")
                        }
                        disabled={!!actionLoading}
                        className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer text-rose-600 focus:bg-rose-500/5">
                        <XCircle className="size-3.5" />
                        Reject
                      </DropdownMenuItem>
                    </>
                  )}
                  {row.original.status === "APPROVED" && (
                    <DropdownMenuItem
                      onClick={() => openModeration(row.original, "SUSPEND")}
                      disabled={!!actionLoading}
                      className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer text-amber-600 focus:bg-amber-500/5">
                      <Ban className="size-3.5" />
                      Suspend Store
                    </DropdownMenuItem>
                  )}
                  {row.original.status === "APPROVED" && (
                    <DropdownMenuItem
                      onClick={() => openModeration(row.original, "BAN")}
                      disabled={!!actionLoading}
                      className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer text-rose-700">
                      <ShieldX className="size-3.5" /> Ban Store
                    </DropdownMenuItem>
                  )}
                  {row.original.status === "SUSPENDED" && (
                    <>
                      <DropdownMenuItem
                        onClick={() =>
                          openModeration(row.original, "RESTORE")
                        }
                        disabled={!!actionLoading}
                        className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer text-emerald-600">
                        <RotateCcw className="size-3.5" /> Restore Store
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => openModeration(row.original, "BAN")}
                        disabled={!!actionLoading}
                        className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer text-rose-700">
                        <ShieldX className="size-3.5" /> Ban Store
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator className="bg-border/40 my-1" />
                  <DropdownMenuItem
                    onClick={() => openDetails(row.original)}
                    className="rounded-lg py-2 px-2.5 text-xs flex items-center gap-2 cursor-pointer">
                    <Eye className="size-3.5" />
                    View Details
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div></TooltipProvider>
          );
        },
      },
    ],
    [actionLoading, handleModerate, openDetails, openModeration],
  );

  if (loading && applications.length === 0) return <VendorsSkeleton />;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      <div className="space-y-1 select-none">
        <h2 className="text-xl font-medium tracking-tight text-foreground">
          Vendor Applications
        </h2>
        <p className="text-xs text-muted-foreground">
          Review documents, verify stores, and manage vendor applications.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AdminMetricCard
          label="Pending Review"
          value={loading ? "—" : totalPending}
          icon={Clock}
          tone="warning"
        />
        <AdminMetricCard
          label="Approved Stores"
          value={loading ? "—" : totalApproved}
          icon={CheckCircle2}
        />
        <AdminMetricCard
          label="Rejected"
          value={loading ? "—" : totalRejected}
          icon={XCircle}
          tone="danger"
        />
      </div>

      <DataTableStatusFilter
        value={statusFilter}
        onValueChange={setStatusFilter}
        options={([
          ["ALL", "All statuses"],
          ["PENDING", "Pending"],
          ["APPROVED", "Approved"],
          ["REJECTED", "Rejected"],
          ["SUSPENDED", "Suspended"],
          ["BANNED", "Banned"],
        ] as const).map(([value, label]) => ({ value, label }))}
      />

      <DataTable
        columns={columns}
        data={filteredApplications}
        getRowId={(row) => row.id}
        isLoading={loading}
        features={{ search: true }}
        searchPlaceholder="Search vendors..."
        getSearchText={(vendor) =>
          [vendor.storeName, vendor.storeSlug, vendor.userEmail]
            .filter(Boolean)
            .join(" ")
        }
      />

      {/* Detail Sheet with Documents */}
      <DetailSheet
        size="xl"
        open={!!selectedApp}
        onOpenChange={(open) => !open && closeDetails()}>
        {selectedApp && (
          <>
            <DetailSheetHeader
              eyebrow="Store"
              title={selectedApp.storeName}
              description={<span className="font-mono text-xs">{selectedApp.id}</span>}
              badges={
                <>
                  <StatusBadge status={selectedApp.status} />
                  {verification.data && <ShopVerificationStatusBadge status={verification.data.verificationStatus} />}
                </>
              }
            />
            <DetailSheetBody>
              {selectedApp.moderationReason && (
                <DetailCallout tone="warning" title="Moderation reason">
                  <span className="whitespace-pre-wrap">{selectedApp.moderationReason}</span>
                </DetailCallout>
              )}
              <DetailSection title="Owner">
                <DetailList>
                  <DetailItem label="Name">{selectedApp.userName}</DetailItem>
                  <DetailItem label={<span className="inline-flex items-center gap-2"><Mail className="size-3.5" />Email</span>} copyValue={selectedApp.userEmail}>{selectedApp.userEmail}</DetailItem>
                  <DetailItem label={<span className="inline-flex items-center gap-2"><Phone className="size-3.5" />Business phone</span>} copyValue={selectedApp.businessPhone || null}>{selectedApp.businessPhone}</DetailItem>
                </DetailList>
              </DetailSection>
              <DetailSection title="Business">
                <DetailList>
                  <DetailItem label="Type">{selectedApp.businessType}</DetailItem>
                  <DetailItem label="Store URL" mono>/{selectedApp.storeSlug}</DetailItem>
                  <DetailItem label="Location" stacked>
                    {selectedApp.streetAddress}, {selectedApp.city}
                    {selectedApp.district ? `, ${selectedApp.district}` : ""}
                  </DetailItem>
                  <DetailItem label="Physical store">{selectedApp.hasPhysicalStore ? "Yes" : "No"}</DetailItem>
                </DetailList>
              </DetailSection>

              <DetailSection
                title="Documents & verification"
                action={verification.data?.applications[0] && (
                  <Link
                    href={`/admin/verifications/${verification.data.applications[0].id}`}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    Open latest application <ExternalLink className="size-3" />
                  </Link>
                )}>
                {verification.error && (
                  <DetailCallout tone="danger">{verification.error}</DetailCallout>
                )}
                {verification.loading ? (
                  <div className="space-y-2" aria-busy="true" aria-label="Loading documents">
                    {Array.from({ length: 2 }).map((_, index) => (
                      <div key={index} className="flex items-center gap-3 rounded-xl border p-3">
                        <Skeleton className="size-9 shrink-0 rounded-lg" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3 w-2/3" />
                          <Skeleton className="h-2.5 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : verification.data?.documents.length ? (
                  <ul className="divide-y rounded-xl border">
                    {verification.data.documents.map((doc) => (
                      <li key={`${doc.source}-${doc.id}`} className="flex items-center gap-3 px-4 py-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                          <FileText className="size-4 text-muted-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium" title={doc.name}>{doc.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {DOCUMENT_TYPE_LABELS[doc.type] || doc.type} · {doc.source === "profile" ? "Shop document" : "Onboarding"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {doc.status.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase())} · Uploaded{" "}
                            {new Date(doc.uploadedAt).toLocaleString("en-UG", { dateStyle: "medium", timeStyle: "short" })}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button asChild variant="ghost" size="icon-sm" aria-label={`Preview ${doc.name}`}>
                            <a href={doc.viewUrl} target="_blank" rel="noopener noreferrer"><Eye className="size-3.5" /></a>
                          </Button>
                          <Button asChild variant="ghost" size="icon-sm" aria-label={`Download ${doc.name}`}>
                            <a href={doc.downloadUrl}><Download className="size-3.5" /></a>
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : !verification.error ? (
                  <p className="rounded-xl border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
                    No documents uploaded yet.
                  </p>
                ) : null}
              </DetailSection>

              {!!verification.data?.applications.length && (
                <DetailSection title="Application history">
                  <ul className="divide-y rounded-xl border">
                    {verification.data.applications.map((application) => (
                      <li key={application.id}>
                        <Link
                          href={`/admin/verifications/${application.id}`}
                          className="block px-4 py-3 transition-colors hover:bg-muted/40">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs">{application.publicId}</span>
                            <ShopVerificationStatusBadge status={application.status} />
                          </div>
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            Submitted {new Date(application.submittedAt).toLocaleString("en-UG", { dateStyle: "medium", timeStyle: "short" })}
                            {" "}· {application.documentCount} document{application.documentCount === 1 ? "" : "s"}
                          </p>
                          {application.decidedAt && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Decided {new Date(application.decidedAt).toLocaleString("en-UG", { dateStyle: "medium", timeStyle: "short" })}
                              {application.decisionBy ? ` by ${application.decisionBy}` : ""}
                            </p>
                          )}
                          {application.rejectionReason && (
                            <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{application.rejectionReason}</p>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </DetailSection>
              )}
            </DetailSheetBody>
            <DetailSheetFooter>
              {selectedApp.status === "PENDING" ? (
                <>
                  <Button
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => openModeration(selectedApp, "REJECT")}
                    disabled={actionLoading === selectedApp.id}>
                    <XCircle className="size-3.5" /> Reject application
                  </Button>
                  <Button
                    onClick={() => handleModerate(selectedApp.id, "APPROVE")}
                    disabled={actionLoading === selectedApp.id}>
                    {actionLoading === selectedApp.id ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                    Approve store
                  </Button>
                </>
              ) : selectedApp.status === "APPROVED" ? (
                <>
                  <Button
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => openModeration(selectedApp, "BAN")}
                    disabled={actionLoading === selectedApp.id}>
                    <ShieldX className="size-3.5" /> Ban store
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => openModeration(selectedApp, "SUSPEND")}
                    disabled={actionLoading === selectedApp.id}>
                    <Ban className="size-3.5" /> Suspend store
                  </Button>
                </>
              ) : selectedApp.status === "SUSPENDED" ? (
                <>
                  <Button
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => openModeration(selectedApp, "BAN")}
                    disabled={actionLoading === selectedApp.id}>
                    <ShieldX className="size-3.5" /> Ban store
                  </Button>
                  <Button
                    onClick={() => openModeration(selectedApp, "RESTORE")}
                    disabled={actionLoading === selectedApp.id}>
                    <RotateCcw className="size-3.5" /> Restore store
                  </Button>
                </>
              ) : (
                <Button variant="outline" onClick={closeDetails}>Close</Button>
              )}
            </DetailSheetFooter>
          </>
        )}
      </DetailSheet>
      <ShopModerationDialog shop={moderationRequest?.shop ?? null} action={moderationRequest?.action ?? null} open={!!moderationRequest} onOpenChange={(open) => !open && setModerationRequest(null)} onSuccess={moderationSucceeded}/>
    </div>
  );
}
