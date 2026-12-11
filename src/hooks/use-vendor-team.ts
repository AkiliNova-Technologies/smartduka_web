"use client";

import { useCallback, useState } from "react";
import { useAsyncResource } from "@/hooks/use-async-resource";
import { vendorTeamClient, type VendorTeamMutation } from "@/lib/vendor-team-client";

export function useVendorTeam() {
  const load = useCallback((signal: AbortSignal) => vendorTeamClient.read(signal), []);
  const { data, loading, error, refresh } = useAsyncResource(load, "Unable to load shop team.");
  const [saving, setSaving] = useState(false);

  /** Applies one team change and reloads; resolves to an error message or null. */
  const mutate = useCallback(async (input: VendorTeamMutation) => {
    setSaving(true);
    try {
      await vendorTeamClient.mutate(input);
      await refresh();
      return null;
    } catch (cause) {
      return cause instanceof Error ? cause.message : "Unable to update shop team.";
    } finally {
      setSaving(false);
    }
  }, [refresh]);

  return { members: data?.members ?? [], staff: data?.staff ?? null, loading, loadError: error, refresh, saving, mutate };
}
