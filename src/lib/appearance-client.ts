import { normalizeAppearance, type AppearancePreferences } from "@/lib/appearance";

const PATH = "/api/v1/preferences/appearance";

/** Maps failures to account-appropriate guidance rather than raw server text. */
async function appearanceError(response: Response): Promise<Error> {
  const body = (await response.json().catch(() => null)) as { error?: { message?: unknown } } | null;
  if (response.status === 401) return new Error("Your session has expired. Sign in again to save appearance preferences.");
  if (response.status === 403) return new Error("Appearance preferences are unavailable for this account.");
  if (response.status >= 500) return new Error("Appearance preferences are temporarily unavailable. Please try again.");
  return new Error(typeof body?.error?.message === "string" ? body.error.message : "Could not save your appearance preferences.");
}

async function readPreferences(response: Response) {
  if (!response.ok) throw await appearanceError(response);
  const body = (await response.json()) as { data?: unknown };
  return normalizeAppearance(body.data);
}

/** Network failures surface as `TypeError`, which callers report as offline. */
export const appearanceClient = {
  get: async (signal?: AbortSignal) => readPreferences(await fetch(PATH, { cache: "no-store", signal })),
  save: async (preferences: AppearancePreferences) =>
    readPreferences(await fetch(PATH, {
      method: "PATCH",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preferences),
    })),
};
