import { timingSafeEqual } from "node:crypto";

/**
 * Verifies a scheduled-worker request against CRON_SECRET in constant time.
 * Worker routes must use this instead of inferring privilege from a session
 * identity: an account email is user-controlled and is never a credential.
 */
export function isCronSecretAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
