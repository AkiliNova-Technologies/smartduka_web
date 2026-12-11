import { apiRequest } from "@/lib/api-request";

const id = (value: string) => encodeURIComponent(value);

export type ReportTargetType = "PRODUCT" | "SHOP";

export type CustomerReportSummary = {
  id: string; publicId: string; targetTitleSnapshot: string; targetType: string; reason: string; createdAt: string; customerStatus: string;
};
export type CustomerReportDetail = CustomerReportSummary & { description?: string | null };

export type AdminReportSummary = {
  id: string; publicId: string; targetTitleSnapshot: string; targetType: string; reason: string; status: string; severity: string;
  createdAt: string; assignedAdmin: { name: string } | null;
};
export type AdminReportMetrics = { open: number; unassigned: number; critical: number; resolvedToday: number };
export type AdminReportQueue = { items: AdminReportSummary[]; metrics: AdminReportMetrics };

export type AdminReportOption = { id: string; name: string; platformRole: string | null };
export type AdminReportDetail = {
  publicId: string; targetTitleSnapshot: string; targetType: string; reason: string; status: string; productId: string | null; targetSlugSnapshot: string | null;
  reporter: { name: string; email: string } | null; createdAt: string; description: string | null; severity: string;
  assignedAdminId: string | null; assignedAdmin: { name: string } | null; assignedAt: string | null;
  notes: Array<{ id: string; body: string; createdAt: string; admin: { name: string } }>;
  activities: Array<{ id: string; type: string; fromValue: string | null; toValue: string | null; createdAt: string; actor: { name: string } | null }>;
};

export const marketplaceReportsClient = {
  listMine: async (signal?: AbortSignal) =>
    (await apiRequest<{ reports?: CustomerReportSummary[] }>("/api/marketplace-reports", { signal, fallbackError: "Unable to load your reports." })).reports ?? [],
  getMine: async (reportId: string, signal?: AbortSignal) =>
    (await apiRequest<{ report: CustomerReportDetail }>(`/api/marketplace-reports/${id(reportId)}`, { signal, fallbackError: "Unable to load report." })).report,
  submit: (input: { targetType: ReportTargetType; targetId: string; reason: string; description: string }) =>
    apiRequest("/api/marketplace-reports", { method: "POST", json: input, fallbackError: "Unable to submit report." }),
};

export const adminMarketplaceReportsClient = {
  listQueue: (query: URLSearchParams, signal?: AbortSignal) =>
    apiRequest<Partial<AdminReportQueue>>(`/api/admin/marketplace-reports?${query}`, { signal, fallbackError: "Unable to load marketplace reports." }),
  listAssignableAdmins: async (signal?: AbortSignal) =>
    (await apiRequest<{ admins?: AdminReportOption[] }>("/api/admin/marketplace-reports?admins=1", { signal, fallbackError: "Unable to load administrators." })).admins ?? [],
  get: async (reportId: string, signal?: AbortSignal) =>
    (await apiRequest<{ report: AdminReportDetail }>(`/api/admin/marketplace-reports/${id(reportId)}`, { signal, fallbackError: "Unable to load this report." })).report,
  update: (reportId: string, body: Record<string, unknown>) =>
    apiRequest(`/api/admin/marketplace-reports/${id(reportId)}`, { method: "PATCH", json: body, fallbackError: "Update failed." }),
};
