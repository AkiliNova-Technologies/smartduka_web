import { apiRequest } from "@/lib/api-request";

export type VendorTeamMember = { id: string; name: string; email: string; phone: string | null; status: string; vendorRole: string };
export type VendorStaffSeats = { used: number; limit: number; canAdd: boolean; state: string };
export type VendorTeam = { members: VendorTeamMember[]; staff: VendorStaffSeats | null };

export type VendorTeamMutation =
  | { email: string; role: string }
  | { action: "change-role"; memberId: string; role: string }
  | { action: "remove"; memberId: string };

const TEAM_PATH = "/api/vendor/team";

export const vendorTeamClient = {
  read: (signal?: AbortSignal) => apiRequest<VendorTeam>(TEAM_PATH, { signal, fallbackError: "Unable to load shop team." }),
  mutate: (input: VendorTeamMutation) => apiRequest(TEAM_PATH, { method: "POST", json: input, fallbackError: "Unable to update shop team." }),
};
