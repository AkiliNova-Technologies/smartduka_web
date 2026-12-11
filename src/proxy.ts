import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { MarketplaceJWTPayload, verifyToken } from "@/lib/auth/jwt";
import { authorizedRedirectPath } from "@/lib/auth/redirect-destination";

const AUTH_ROUTES = ["/login", "/register", "/forgot-password"];
const ADMIN_PREFIX = "/admin";
const VENDOR_PREFIX = "/vendor";
const CHECKOUT_PREFIX = "/checkout";

// Routes under this prefix authenticate the session themselves (applicant and
// vendor context guards), so the proxy lets them through to their own checks.
const BODY_AUTH_API_PREFIXES = ["/api/vendors"];

const STATIC_FILE_PATTERN = /\.(?:js|mjs|css|map|json|txt|xml|html|md|webmanifest|ico|png|jpe?g|gif|webp|avif|svg|woff2?|ttf)$/i;

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/**
 * Public files and metadata routes skip session handling. A dot elsewhere in a
 * path (for example an id or slug segment) is not a reason to skip it, and an
 * API path or a protected area never is, whatever its extension.
 */
export function isStaticAssetPath(pathname: string): boolean {
  if (["/api", ADMIN_PREFIX, VENDOR_PREFIX, CHECKOUT_PREFIX].some((prefix) => isUnder(pathname, prefix)))
    return false;
  return STATIC_FILE_PATTERN.test(pathname);
}

// Legacy API routes that are fully public — no auth required.
// Keep these routes while their clients are still supported.
const LEGACY_PUBLIC_API_PREFIXES = [
  "/api/categories",
  "/api/products",
  "/api/vendors/public",
];
const PUBLIC_WEBHOOK_PATH = "/api/webhooks/pesapal";
const SECRET_AUTHENTICATED_CRON_ROUTES = new Set([
  "GET /api/cron/push-delivery",
  "GET /api/cron/payment-reconciliation",
  "GET /api/cron/platform-revenue",
  "POST /api/cron/platform-revenue",
  "POST /api/cron/test-data-storage-cleanup",
]);
const NATIVE_BEARER_ROUTES = new Set([
  "GET /api/v1/me",
  "GET /api/v1/preferences/appearance",
  "PATCH /api/v1/preferences/appearance",
  "GET /api/v1/vendor/context",
  "GET /api/v1/vendor/analytics",
  "GET /api/v1/vendor/dashboard",
  "GET /api/v1/wishlist",
  "POST /api/v1/wishlist",
  "GET /api/v1/addresses",
  "POST /api/v1/addresses",
  "POST /api/v1/checkout",
  "POST /api/v1/checkout/preview",
  "GET /api/v1/recommendations",
  "GET /api/v1/recently-viewed",
  "POST /api/v1/recently-viewed",
  "GET /api/v1/orders",
  "GET /api/v1/notifications",
  "POST /api/v1/notifications/read-all",
  "GET /api/v1/devices",
  "POST /api/v1/devices",
]);

function normalizePathname(pathname: string): string {
  return pathname === "/" ? pathname : pathname.replace(/\/+$/, "");
}

function hasPathPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isLegacyPublicApiRequest(method: string, pathname: string): boolean {
  return method === "GET" && LEGACY_PUBLIC_API_PREFIXES.some((prefix) => hasPathPrefix(pathname, prefix));
}

/**
 * Returns true only for guest-readable marketplace catalogue endpoints.
 * Visibility filtering remains the responsibility of each route/service.
 */
export function isPublicMarketplaceRead(method: string, pathname: string): boolean {
  if (method !== "GET") return false;

  const normalizedPathname = normalizePathname(pathname);
  return (
    hasPathPrefix(normalizedPathname, "/api/v1/products") ||
    hasPathPrefix(normalizedPathname, "/api/v1/shops") ||
    normalizedPathname === "/api/v1/categories" ||
    normalizedPathname === "/api/v1/search" ||
    normalizedPathname === "/api/v1/marketplace/home" ||
    /^\/api\/marketing\/(HOMEPAGE|PRODUCTS|SHOPS)$/.test(normalizedPathname)
  );
}

function isPublicApiRequest(method: string, pathname: string): boolean {
  const normalizedPathname = normalizePathname(pathname);
  return (
    normalizedPathname === PUBLIC_WEBHOOK_PATH ||
    isLegacyPublicApiRequest(method, normalizedPathname) ||
    isPublicMarketplaceRead(method, normalizedPathname)
  );
}

/**
 * Allows an explicitly audited native API request to reach its route-level
 * authentication guard. This only recognizes the transport scheme; the route
 * remains responsible for verifying the token and authorizing the account.
 */
export function isNativeBearerPassThrough(
  method: string,
  pathname: string,
  authorization: string | null,
): boolean {
  const normalizedPathname = normalizePathname(pathname);
  const normalizedMethod = method.toUpperCase();
  const wishlistDelete =
    normalizedMethod === "DELETE" &&
    /^\/api\/v1\/wishlist\/[^/]+$/.test(normalizedPathname);
  const addressItem =
    ["PATCH", "DELETE"].includes(normalizedMethod) &&
    /^\/api\/v1\/addresses\/[^/]+$/.test(normalizedPathname);
  const addressDefault =
    normalizedMethod === "POST" &&
    /^\/api\/v1\/addresses\/[^/]+\/default$/.test(normalizedPathname);
  const orderDetail =
    normalizedMethod === "GET" &&
    /^\/api\/v1\/orders\/[^/]+$/.test(normalizedPathname);
  const orderPayment =
    normalizedMethod === "POST" &&
    /^\/api\/v1\/orders\/[^/]+\/payments$/.test(normalizedPathname);
  const orderPaymentStatus =
    normalizedMethod === "GET" &&
    /^\/api\/v1\/orders\/[^/]+\/payment-status$/.test(normalizedPathname);
  const notificationItem =
    normalizedMethod === "DELETE" &&
    normalizedPathname !== "/api/v1/notifications/read-all" &&
    /^\/api\/v1\/notifications\/[^/]+$/.test(normalizedPathname);
  const notificationReadState =
    normalizedMethod === "PATCH" &&
    /^\/api\/v1\/notifications\/[^/]+\/(read|unread)$/.test(normalizedPathname);
  const deviceDelete =
    normalizedMethod === "DELETE" &&
    /^\/api\/v1\/devices\/[^/]+$/.test(normalizedPathname);
  if (
    !wishlistDelete &&
    !addressItem &&
    !addressDefault &&
    !orderDetail &&
    !orderPayment &&
    !orderPaymentStatus &&
    !notificationItem &&
    !notificationReadState &&
    !deviceDelete &&
    !NATIVE_BEARER_ROUTES.has(`${normalizedMethod} ${normalizedPathname}`)
  ) {
    return false;
  }
  return /^Bearer\s+\S+$/i.test(authorization ?? "");
}

/**
 * Lets a narrowly scoped worker endpoint reach its own CRON_SECRET guard.
 * Presence of a bearer value is not authentication; the route compares it
 * with the configured secret before performing any work.
 */
export function isSecretAuthenticatedCronPassThrough(
  method: string,
  pathname: string,
  authorization: string | null,
): boolean {
  const key = `${method.toUpperCase()} ${normalizePathname(pathname)}`;
  return (
    SECRET_AUTHENTICATED_CRON_ROUTES.has(key) &&
    /^Bearer\s+\S+$/i.test(authorization ?? "")
  );
}

function getSanitizedRequestHeaders(request: NextRequest): Headers {
  const headers = new Headers(request.headers);
  headers.delete("x-marketplace-user-id");
  headers.delete("x-marketplace-email");
  headers.delete("x-marketplace-platform-role");
  headers.delete("x-marketplace-vendor-role");
  headers.delete("x-marketplace-vendor-id");
  return headers;
}

export async function proxy(request: NextRequest) {
  const pathname = normalizePathname(request.nextUrl.pathname);
  const origin = request.nextUrl.origin;

  // 1. Bypass asset streams, compiler frames, and auth endpoints early
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    isStaticAssetPath(pathname)
  ) {
    return NextResponse.next({ request: { headers: getSanitizedRequestHeaders(request) } });
  }

  // 1.5 Body-based auth routes — pass through, route handles its own validation
  if (BODY_AUTH_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next({ request: { headers: getSanitizedRequestHeaders(request) } });
  }

  // 1.6 Fully public API routes
  if (isPublicApiRequest(request.method, pathname)) {
    return NextResponse.next({ request: { headers: getSanitizedRequestHeaders(request) } });
  }

  // Native Firebase tokens are verified by the explicitly audited route's
  // existing server-side authentication guard. Header presence is not treated
  // as authentication here.
  if (
    isNativeBearerPassThrough(
      request.method,
      pathname,
      request.headers.get("authorization"),
    )
  ) {
    return NextResponse.next({ request: { headers: getSanitizedRequestHeaders(request) } });
  }

  if (
    isSecretAuthenticatedCronPassThrough(
      request.method,
      pathname,
      request.headers.get("authorization"),
    )
  ) {
    return NextResponse.next({ request: { headers: getSanitizedRequestHeaders(request) } });
  }

  // 2. Fetch the marketplace access token cookie
  const tokenCookie =
    request.cookies.get("marketplace_access_token") ||
    request.cookies.get("session");
  const token = tokenCookie?.value;

  // 3. Define routing scopes
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  const isPublicMarketplaceRoute =
    pathname === "/" ||
    ["/about", "/contact", "/products", "/cart", "/shop", "/shops"].some(
      (route) => pathname.startsWith(route),
    );

  // 4. Decode session tokens at the edge
  let session: MarketplaceJWTPayload | null = null;
  if (token) {
    session = await verifyToken(token);
  }

  // 5. Handle Redirection for authenticated users on auth routes
  if (isAuthRoute) {
    if (session) {
      const destination = authorizedRedirectPath(
        request.nextUrl.searchParams.get("callbackUrl"),
        session,
      );
      return NextResponse.redirect(new URL(destination ?? "/", origin));
    }
    return NextResponse.next({ request: { headers: getSanitizedRequestHeaders(request) } });
  }

  // 6. Define protected spaces
  const isProtectedArea =
    pathname.startsWith(ADMIN_PREFIX) ||
    pathname.startsWith(VENDOR_PREFIX) ||
    pathname.startsWith(CHECKOUT_PREFIX) ||
    (pathname.startsWith("/api") &&
      !pathname.startsWith("/api/public") &&
      !isPublicApiRequest(request.method, pathname) &&
      !BODY_AUTH_API_PREFIXES.some((prefix) => pathname.startsWith(prefix)));

  // 7. Enforce Authentication Guardrails
  if (isProtectedArea && !session && !isPublicMarketplaceRoute) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Authentication session context expired or missing." },
        { status: 401 },
      );
    }

    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  // 8. Enforce Sub-System URL Access Isolation & Role Guardrails
  if (session) {
    // FIXED: session.role → session.platformRole
    if (
      pathname.startsWith(ADMIN_PREFIX) &&
      session.platformRole !== "ADMIN" &&
      session.platformRole !== "SUPER_ADMIN"
    ) {
      return handleUnauthorizedRedirect(request, origin);
    }

    if (
      pathname.startsWith(VENDOR_PREFIX) &&
      session.platformRole !== "VENDOR"
    ) {
      return handleUnauthorizedRedirect(request, origin);
    }
  }

  // Never forward browser-supplied marketplace identity headers. Server code
  // derives browser identity from the verified session cookie instead.
  const modifiedHeaders = getSanitizedRequestHeaders(request);

  return NextResponse.next({
    request: { headers: modifiedHeaders },
  });
}

function handleUnauthorizedRedirect(
  request: NextRequest,
  origin: string,
) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Access Forbidden: Security context mismatch." },
      { status: 403 },
    );
  }
  // An authorization failure must not become implicit privileged navigation.
  return NextResponse.redirect(new URL("/", origin));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
