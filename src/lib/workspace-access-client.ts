import { noWorkspaces, type WorkspaceAccess } from "@/lib/auth/workspace-access-state";

export const workspaceAccessClient = {
  /**
   * Which dashboards the current session may open. A refused request means
   * "none"; a network failure rejects so the caller can keep its own fallback.
   */
  async read(signal?: AbortSignal): Promise<WorkspaceAccess> {
    const response = await fetch("/api/auth", { signal, cache: "no-store" });
    if (!response.ok) return noWorkspaces;
    const body = (await response.json()) as { data?: Partial<WorkspaceAccess> };
    return { canAccessVendor: body.data?.canAccessVendor === true, canAccessAdmin: body.data?.canAccessAdmin === true };
  },
};
