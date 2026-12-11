/**
 * Shared transport for the typed `*-client.ts` modules. UI code never calls
 * this directly: clients own endpoint paths, hooks own request state.
 *
 * Understands both response envelopes used by the route handlers:
 * - legacy `{ success, data, error: string, code? }` (`src/lib/api-utils.ts`)
 * - V1 `{ data }` / `{ error: { code, message, details? } }` (`src/lib/api/v1/response.ts`)
 */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

type ErrorBody = string | { code?: string; message?: string; details?: Record<string, unknown> };
type Envelope = { success?: boolean; data?: unknown; error?: ErrorBody; code?: string };

export type ApiRequestInit = Omit<RequestInit, "body"> & {
  /** Serialized as JSON with the matching content type. */
  json?: unknown;
  /** Sent as-is, for multipart uploads. */
  body?: BodyInit;
  /** Message used when the response carries none. */
  fallbackError?: string;
};

export async function apiRequest<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const { json, fallbackError = "The request could not be completed.", headers, ...rest } = init;
  const response = await fetch(path, {
    cache: "no-store",
    ...rest,
    headers: {
      Accept: "application/json",
      ...(json === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    ...(json === undefined ? {} : { body: JSON.stringify(json) }),
  });
  const body = (await response.json().catch(() => null)) as Envelope | null;

  if (!response.ok || body?.success === false) {
    const error = body?.error;
    const message = typeof error === "string" ? error : error?.message;
    const code = typeof error === "object" ? error?.code : body?.code;
    const details = typeof error === "object" ? error?.details : undefined;
    throw new ApiRequestError(message || fallbackError, response.status, code, details);
  }

  if (body && typeof body === "object" && "data" in body) return body.data as T;
  return body as T;
}

export const isApiRequestError = (error: unknown): error is ApiRequestError =>
  error instanceof ApiRequestError;

export const isAbortError = (error: unknown) =>
  error instanceof Error && error.name === "AbortError";
