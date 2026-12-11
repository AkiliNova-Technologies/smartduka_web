# Application stabilization audit — 2026-12-11

Scope: the whole repository at `79f9a59` (Next.js 16.5.1, React 19.2, Prisma 7 on PostgreSQL, Firebase Auth, Supabase Storage, MTN MoMo). It updates the November audit set in this folder (`MWEZORA-*.md`); where the two disagree, this document reflects the current code.

**Evidence labels.** *Verified* means I read the code or ran the check on 2026-12-11. *Inherited* means a finding from the November audits that I spot-checked against the current code but did not re-run end to end. No browser, database or payment-provider test was run in this pass.

## 1. Application health

**Overall: engineering baseline is good, and the app is not production-ready.** The blockers are external (payment-provider certification) and operational (monitoring, scheduling, backups, distributed rate limiting). They are not code quality.

| Gate | Before | After |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | pass | pass |
| ESLint | 0 errors, 0 warnings | 0 errors, 0 warnings |
| Vitest standard suite | **1 failed**, 1122 passed, 90 skipped | **0 failed**, 1128 passed, 90 skipped |
| Production build (`next build --webpack`) | not run | pass |
| DB / browser suites (`test:*-db`, Playwright) | not run: they need disposable PostgreSQL and Firebase emulators | not run |

### Verified findings

**Stability and security (fixed in this pass)**
1. **The platform-revenue worker was both unreachable and insecure.** `POST /api/cron/platform-revenue` authorized callers by `actor.email === "cron@platform.infrastructure"`.
   - `/api/auth/sync` creates accounts for *unverified* Firebase emails (`auth-sync.ts:84-96`). Anyone who registered that address and signed in could therefore run the subscription, campaign, platform-payment reconciliation and push schedulers.
   - The proxy rejected the legitimate caller, which sends only the secret and no cookie, with a 401. Subscription expiry, campaign activation and platform payment reconciliation therefore had no working scheduled path.
2. **`POST /api/cron/test-data-storage-cleanup` was blocked by the proxy in the same way.** Its secret comparison was also not constant-time.
3. **The standard suite was red.** Commit `fa83173` removed the 5-minute payment-reconciliation cron because the Hobby plan does not allow it. That left *no* scheduled marketplace payment reconciliation, and the test still expected the old schedule.
4. **There were no route error boundaries.** The app had no `error.tsx`, `global-error.tsx` or `not-found.tsx` anywhere. Any render error fell through to the framework default page and lost the app's navigation.

**Fabricated data visible to users (fixed)**

5. `/vendor/reports` showed hard-coded payout statements with commission deductions. That contradicts the zero-commission, direct-to-vendor model. Its "Export" button showed a success toast without exporting anything. The page was unlinked but reachable by URL.
6. `/coupons` listed mock coupon codes from `src/data/mockDatabase.ts`. Checkout has no coupon input, and `order.ts:294` sets the discount to zero, so the codes could never be redeemed.

**Loading and error states (fixed where noted)**

7. **Checkout fulfilment loading (fixed):**
   - Requests were not cancelled, so a stale response could overwrite a newer basket's options.
   - Non-OK responses were silently treated as "no shops".
   - After a failure the customer saw "Fulfilment options are still loading" indefinitely, with no retry.
   - The section had no loading indicator.
   - Branch availability was re-POSTed on every keystroke in the district field.
8. **Vendor marketing (fixed):** the entitlement card showed "Loading entitlement…" forever after a failed request, and the load-error alert had no retry.

**Architecture and technical debt (not changed, on the roadmap)**

9. 21 UI files call `fetch` directly, against the `AGENTS.md` rule that hooks and typed clients own transport. Examples: vendor subscription (5 calls), payment settings (4), admin withdrawals, issues, financial exceptions, reports detail, and checkout. This duplicates error, cancellation and parse handling, which is how defect 7 arose.
10. 33 of 73 route pages are whole-page client components. Several load data in `useEffect` with `eslint-disable react-hooks/set-state-in-effect` (9 suppressions).
11. `resolveAuthenticatedUser` maps `Bearer <CRON_SECRET>` to a synthetic `SUPER_ADMIN` on *every* route (`session.ts:30-38`). This is intentional, but it widens the blast radius if the secret leaks; a scoped worker identity would be safer.
12. The proxy skips authentication for any path containing `.` (`proxy.ts`, step 1). Route handlers re-authorize, so this is defense-in-depth only. The `BODY_AUTH_API_PREFIXES` comment is stale: the `/api/vendors` routes authenticate from the session, not the request body.
13. `src/components/home/PromoGrid.tsx` is unused and is the last importer of `mockDatabase`.

**Backend performance**

14. There are 187 indexes and 48 unique constraints. The per-item loops I found are mostly inside transactions for inventory correctness, which is acceptable.
15. Follower fan-out (`follower-notifications.ts:59-61`) runs a `count` and an `upsert` per follower, an N+1 pattern that scales with audience size.
16. The `pg.Pool` has `max: 20` per instance. On Fluid Compute with many instances this can exhaust Postgres connections unless `DATABASE_URL` points at a pooler. I could not see the environment, so this is unverified.

**Inherited, and re-confirmed as still open in code**
- The rate limiter is per process (`src/lib/rate-limit.ts`).
- There is no global CSP or frame policy (`next.config.ts`).
- There is no health or readiness endpoint, and no sitemap or robots file.
- Uploads trust the client-declared MIME type (`api/storage/upload/route.ts:22`).
- Airtel is a stub that throws "unavailable", and MTN production routing is unimplemented by design.
- There is no tax engine (`order.ts:293`) and no discount engine (`order.ts:294`).
- There are no branch transfers and no branch archival.

### Design language (preserved)
- **Tokens:** shadcn/Tailwind v4 tokens in `globals.css` (`--primary`, `--muted`, `--destructive`, etc.), the Inter/Geist font stack, and light and dark themes.
- **Customer surfaces:** pill CTAs (`min-h-11 rounded-full`), `rounded-xl`/`rounded-2xl` cards, dashed-border "unavailable" panels (the `/collections` pattern), and the rose `ErrorState`.
- **Dashboards:** shadcn `Button` (`rounded-md`), `DashboardMetricCard`, `DataTable` with built-in debounced search and loading, and `Skeleton` placeholders.

Every UI change in this pass reuses these components. No new colours, components or libraries were added.

Inconsistencies noted but not changed: 22 places use bespoke `rounded-[24px]` or arbitrary `shadow-[…]` values that sit outside the token scale, many of them in legacy pages written before the token system.

## 2. Changes implemented

| Area | Files | Change |
| --- | --- | --- |
| Security / ops | `src/lib/auth/cron-secret.ts` (new) | Shared constant-time `CRON_SECRET` check for worker routes. |
| Security / ops | `src/app/api/cron/platform-revenue/route.ts` | Authorizes only by the worker secret, never by account email. Returns sanitized 401/500 JSON instead of an unhandled exception. Job order is unchanged. |
| Security / ops | `src/app/api/cron/test-data-storage-cleanup/route.ts` | Uses the constant-time helper. |
| Security / ops | `src/proxy.ts` | Lets `POST /api/cron/platform-revenue` and `POST /api/cron/test-data-storage-cleanup` through to their own secret guard. A bearer header alone still grants nothing. |
| Scheduling | `vercel.json`, `tests/notification-worker-scheduling.test.ts` | Restores `/api/cron/payment-reconciliation` at a Hobby-compatible daily schedule (`0 5 * * *`). The route stays off unless `SCHEDULED_PAYMENT_RECONCILIATION_ENABLED=true`. The test now asserts daily-only schedules so a sub-daily cron can't break Hobby deploys again. |
| Stability | `src/components/global/route-error.tsx` (new); `src/app/global-error.tsx`, `src/app/not-found.tsx`, `src/app/(customer)/error.tsx`, `src/app/(vendor)/vendor/error.tsx`, `src/app/(admin)/admin/error.tsx` (new) | Route-group error boundaries that keep the group's header and sidebar. They use the existing `ErrorState`, offer **Try again** (`retry()`, the API in this Next version) plus a way home, and show the server error digest as a support reference without exposing messages. Also adds a global fallback and a branded 404. |
| Data integrity | `src/app/(vendor)/vendor/reports/page.tsx` | Fabricated report replaced by a redirect to `/vendor/transactions`, which shows real data. This follows the existing `/vendor/verification` alias pattern. |
| Data integrity | `src/app/(customer)/coupons/page.tsx` | Mock coupons replaced with an honest "not available yet" state that links to real offers. This follows the `/collections` pattern. |
| Loading UX | `src/app/(customer)/checkout/page.tsx` | Fulfilment fetch is now abortable and checks `response.ok`. Adds a skeleton while loading, an error panel with retry, and an accurate validation message. Branch availability re-checks are debounced by 300 ms. |
| Loading UX | `src/app/(vendor)/vendor/marketing/page.tsx` | Entitlement skeleton while loading, a clear unavailable state on failure, and a **Try again** action on the load-error alert. |
| Tests | `tests/platform-revenue-cron-auth.test.ts` (new) | Covers: a session cookie or wrong secret runs nothing; a missing secret rejects every caller; the correct secret runs the jobs in order; failures are sanitized; the proxy lets the scheduler through. |

### Follow-up pass: design-system and architecture conformance

| Area | Change |
| --- | --- |
| Data boundary (`AGENTS.md`) | All 31 UI files and 7 providers or hooks that held endpoint strings, `fetch` calls or response parsing now go through hooks and typed clients. The shared transport is `src/lib/api-request.ts`, which understands both response envelopes and keeps the HTTP status. `src/hooks/use-async-resource.ts` provides abort, a stale-response guard and retry. There are 16 new `*-client.ts` modules and 10 new hooks. `tests/client-data-boundary.test.ts` now fails if an endpoint string, `fetch` call or `.json()` parsing reappears in `src/app`, `src/components`, `src/providers`, `src/contexts` or `src/hooks`. |
| Defects fixed during the move | Admin revenue and admin reports had unhandled promise rejections and no error state. Customer "My reports" showed "no reports" after a failure. The vendor transaction sheet failed silently. The team tab could leave its Save button disabled permanently after a network error. The vendor entitlement banner's response type omitted the `status` field it reads. |
| Dead code removed | `PromoGrid` and `mockDatabase` (no mock data remains), `VendorVerificationUpload`, `DocumentUploadManager`, and `useAdminVendors`, which was unused and would always have shown an empty list. |
| Design tokens | A repeated custom card shadow became the `shadow-soft` theme token (16 uses). Off-scale `rounded-[24px]` became `rounded-2xl`, the established large-container radius (4 uses). Upstream shadcn primitives were left unchanged. |
| Proxy | Authentication is no longer skipped for any path containing a dot. Only non-API paths ending in a public-file extension are exempt (`isStaticAssetPath`, tested). The stale "body auth" comment is corrected. |

**Verification run (after the follow-up):** `tsc` passes, `eslint` passes, `vitest run` gives 1139 passed and 0 failed, and `next build --webpack` passes.

**Verification run (first pass):** `tsc` passes, `eslint` passes, `vitest run` gives 1128 passed and 0 failed, and `next build --webpack` passes. I built to a temporary dist directory and reverted the `tsconfig.json` include that the build added. Not verified: browser rendering of the new error and loading states, and DB-backed suites.

## 3. Feature completion matrix

| Feature / module | Status | Notes |
| --- | --- | --- |
| Auth, session, account switching | Mostly Complete | Server-derived roles, native bearer support. Browser account-switch acceptance is missing. |
| Homepage and discovery, sponsored placements | Mostly Complete | Cached sections with fallbacks. No browser or performance acceptance. |
| Catalogue, search, categories, taxonomy | Mostly Complete | Mobile filtered totals are approximate. |
| Product detail, recommendations, recently viewed | Mostly Complete | — |
| Wishlist | Mostly Complete | — |
| Cart | Partially Complete | Local only. No server cart or cross-device sync. |
| Checkout (multi-vendor, fulfilment, branches) | Mostly Complete | Paid methods are blocked (see Payments). |
| Coupons / discounts | Not Started | The page is now honest. There is no schema, engine or checkout input. |
| Tax | Not Started | `order.ts:293`. |
| Collections | Not Started | Honest placeholder page. |
| Saved delivery addresses | Backend Only | `/api/v1/addresses` for mobile. Web checkout uses free-text addresses. |
| Customer orders, cancellation, returns, refunds, disputes | Mostly Complete | Real provider refunds are unproven. |
| Customer settings, in-app notifications | Mostly Complete | — |
| Marketplace reports ("Report a problem") | Mostly Complete | — |
| Store following and publications (audience) | Mostly Complete | Follower fan-out is N+1. |
| Reviews and replies | Mostly Complete | — |
| Vendor application and onboarding | Mostly Complete | — |
| Shop verification and moderation | Mostly Complete | — |
| Vendor dashboard and insights | Mostly Complete | — |
| Vendor products, variants, inventory | Mostly Complete | — |
| Branches | Partially Complete | No archive or delete. The one-primary-branch invariant is not enforced by the database. |
| Branch transfers | Not Started | — |
| Vendor orders and fulfilment | Mostly Complete | — |
| Vendor transactions, finance, withdrawals, payout accounts | Mostly Complete | Payout-provider qualification is pending. |
| Vendor payout reports and export | Not Started | The old page was fabricated and is now an alias to transactions. |
| Vendor team / RBAC | Partially Complete | Web only. Mobile mutations are missing, and one shop per user. |
| Vendor subscription and trials | Blocked | Platform MTN production qualification. |
| Vendor advertising and promotions | Blocked | Same blocker. |
| Admin workspaces (vendors, users, products, categories, orders, payments, finance, revenue, reports, verifications, notifications, issues, exceptions, test-data cleanup) | Mostly Complete | Audit-log coverage is incomplete. Several admin pages break the fetch rule. |
| Marketplace payments, MTN | Blocked | Sandbox only. Needs direct-to-vendor certification. |
| Marketplace payments, Airtel | Blocked | Stub. No provider contract. |
| Pesapal | Mostly Complete (legacy) | Disabled for new checkout. |
| Web and native push | Blocked | VAPID and FCM configuration, real-device evidence. |
| PWA / offline | Mostly Complete | No install acceptance on devices. |
| Mobile API V1 | Mostly Complete | The Flutter client is outside this repository. |
| Scheduled workers | Partially Complete | Push delivery, payment reconciliation and platform-revenue run daily on Vercel Cron. **Storage cleanup has no scheduler.** |
| Error boundaries / 404 | Complete (code) | Browser check pending. |
| Rate limiting, CSP, upload content validation | Not Started | Per-process limiter only. |
| Observability, health checks, backups | Not Started | — |
| SEO (sitemap, robots, entity OG metadata) | Not Started | Root metadata only. |

## 4. Outstanding work, from least to most effort

Within each effort band, items that unblock other work or fix critical issues come first.

| # | Item | Status | Remaining work | Effort | Depends on | Files | Acceptance criteria |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Browser-check the new error boundaries, 404 and loading states | Complete (code) | Force an error in each group, check light and dark themes, mobile, and the retry path | Very Small | Dev server | `src/app/**/error.tsx`, `not-found.tsx` | Each group keeps its chrome. Retry re-renders. No message leaks in a production build. |
| 2 | Schedule `POST /api/cron/platform-revenue` | Complete (see section 7) | Pick a scheduler. Vercel Cron sends GET, so either add a GET export or use an external POST scheduler (GitHub Actions, or Pro). | Very Small | Plan decision | `cron/platform-revenue/route.ts`, `vercel.json`, `proxy.ts` | Daily run observed in logs. Subscriptions and campaigns expire on time. |
| 3 | Remove dead `PromoGrid` and `mockDatabase` | **Done** | Delete both after confirming no imports | Very Small | — | `components/home/PromoGrid.tsx`, `data/mockDatabase.ts` | Build and tests pass. `grep mockDatabase` returns nothing. |
| 4 | Fix the stale proxy comment and narrow the "contains a dot" bypass to known static extensions | **Done** | Small regex change plus tests | Very Small | — | `src/proxy.ts` | `/admin/x.y` without a session redirects to login. Assets still load. |
| 5 | Health and readiness endpoint | Not Started | `/api/health` with a liveness check and a DB `SELECT 1`, `no-store`, no secrets | Small | — | new route, `proxy.ts` | Returns 200 when the DB is up and 503 when it is down. Added to the deploy smoke check. |
| 6 | `robots.ts` and `sitemap.ts` | Not Started | Static pages, plus products, shops and categories, using `metadataBase` | Small | Canonical domain | `src/app/robots.ts`, `sitemap.ts` | Valid XML. Excludes `/admin`, `/vendor`, `/checkout`. |
| 7 | Scope the `CRON_SECRET` identity | Risk | Stop mapping the secret to `SUPER_ADMIN` globally. Use the explicit worker routes only. | Small | Item 2 | `lib/auth/session.ts`, cron routes | Secret bearer gets 401/403 on admin APIs. Workers still run. |
| 8 | Global security headers: CSP and frame protection | Not Started | Report-only CSP first, then enforce; add `frame-ancestors 'none'` | Medium | Inventory of Firebase, Supabase and analytics origins | `next.config.ts` | No CSP violations across the main flows in report-only mode, then enforced. |
| 9 | Upload content validation | Not Started | Magic-byte sniffing for images and PDF, and reject mismatches | Medium | — | `api/storage/upload/route.ts` | A polyglot or renamed file is rejected. Valid files still upload. |
| 10 | Batch follower fan-out | N+1 | Count recent notifications per follower in one grouped query and use `createMany … skipDuplicates` | Medium | — | `services/follower-notifications.ts` | Same output on the DB suite. Query count does not grow with followers. |
| 11 | Move checkout transport into a hook and typed client | **Done** | `useCheckoutFulfillment` plus `checkout-client.ts`, keeping the behaviour added in this pass | Medium | — | `checkout/page.tsx`, `src/lib`, `src/hooks` | No `fetch` in the page. Tests cover abort, error and retry. |
| 12 | Move the remaining 20 direct-fetch UI files into hooks and clients | **Done** (31 UI files plus 7 providers and hooks) | About 2–4 files per day, admin finance pages first | Large | Item 11 pattern | files listed in finding 9 | `grep fetch(` across `src/app` and `src/components` is empty. |
| 13 | Distributed rate limiting | Not Started | Durable limiter (Upstash Redis or WAF rules) on auth, checkout, upload and report endpoints | Medium | Vendor choice | `lib/rate-limit.ts` | Limits hold across instances. 429 responses include `Retry-After`. |
| 14 | Observability | Not Started | Structured redacted logs, error capture, worker and payment alerts | Large | Platform choice | cross-cutting | Alerts fire on worker failure and payment exceptions. |
| 15 | Backup and restore drill | Not Started | Enable PITR and run an isolated restore | Medium | DB host | `docs/database-recovery-runbook.md` | Recorded RPO and RTO from a successful drill. |
| 16 | Authenticated browser acceptance matrix | Not Started | Guest→user, account switch, checkout, vendor roles, admin RBAC | Large | Disposable DB and Firebase emulator | `tests/browser` | Suite green in CI on a review environment. |
| 17 | Web saved-address book | Backend Only | Hook, client and checkout picker over `/api/v1/addresses` | Large | — | checkout, settings | Create, select and set a default on web, scoped to the account. |
| 18 | Branch archival and single-primary invariant | Partially Complete | Archive workflow plus a partial unique index on the primary branch | Large | Migration | `services/shop-branches.ts`, schema | History preserved. Exactly one active primary branch per shop. |
| 19 | Vendor team mobile mutations | Partially Complete | Owner-only invite, change and remove in V1, with audit | Large | RBAC | `api/v1/vendor/team` | Authorization and idempotency tests pass. |
| 20 | Vendor payout reports and CSV export (real) | Not Started | Aggregate from the ledger and withdrawals, export server-side | Large | — | new service, `/vendor/reports` | Totals reconcile with transactions. The CSV downloads. |
| 21 | Atomic branch transfers | Not Started | Paired movements, idempotent and serializable | Very Large | Item 18 | inventory services, schema | No negative or duplicated stock under concurrency tests. |
| 22 | Coupons and discount engine | Not Started | Schema, eligibility, usage limits, checkout snapshot | Very Large | Product rules | `order.ts`, schema, checkout | Server-authoritative totals. Single-use enforced under concurrency. |
| 23 | Tax policy and engine | Not Started | Legal rules, calculation, snapshots, invoices | Very Large | Uganda tax advice | `order.ts` | Legal sign-off and rounding tests. |
| 24 | Server-side cart | Partially Complete | Cart model, guest merge, isolation | Very Large | Product decision | provider, schema, V1 | Cross-device cart. Logout clears scoped state. |
| 25 | Platform MTN qualification (subscriptions and ads) | Blocked | Merchant approval, then a controlled live run | Extensive | MTN | platform payment services | One live run reconciles exactly once. |
| 26 | Marketplace MTN direct-to-vendor routing | Blocked | Provider contract, routing, certification | Extensive | MTN | `mtn-momo-provider.ts` | Certified settlement to the vendor's merchant account. |
| 27 | Airtel Money | Blocked | Full adapter, or remove it from the launch offering | Extensive | Airtel contract | `airtel-money-provider.ts` | Same evidence bar as MTN, or the method is visibly unavailable. |

## 5. Risks and dependencies

- **External:**
  - MTN Uganda (marketplace direct settlement, and platform collections), Airtel Uganda, Firebase Auth, Supabase Storage (bucket policies not verified), PostgreSQL host (pooling and PITR unknown), VAPID/FCM, Resend (not qualified).
- **Scheduling (decision needed):**
  - On Hobby, crons are daily only. Payment reconciliation now runs daily, which is a safety net rather than a 5-minute recovery loop.
  - Platform-revenue now runs daily at 04:00 UTC through a GET export. Storage cleanup still needs a GET-capable route plus a Vercel cron, or an external POST scheduler.
  - Upgrading to Pro restores sub-daily schedules.
- **Migrations:** items 18, 21, 22, 23 and 24 need schema changes. Everything in this pass is schema-free.
- **Architectural:**
  - The global `CRON_SECRET` superuser mapping.
  - The per-process rate limiter.
  - The connection pool size on Fluid Compute.
  - Client-heavy pages that do their own transport.
- **Decisions only the product owner can make:** Airtel at launch (implement or hide), the coupon and tax rules, a server cart, the scheduler or plan choice, and whether `/collections` and `/coupons` should stay routable while unavailable.

## 6. Recommended order

1. **Right after this pass:** items 1–4 and 7, then choose the scheduler (item 2) so subscription and campaign expiry actually runs.
2. **Production gates that don't need providers:** items 5, 8, 9, 13, 14 and 15, plus the browser matrix (item 16) on a disposable review environment.
3. **Debt that keeps causing defects:** items 11 and 12 (the fetch-to-hooks migration) and item 10. Do these before adding more UI.
4. **Workflow completion:** items 17–20, then 21.
5. **Policy-dependent commerce:** items 22–24, once rules are decided.
6. **Provider qualification:** items 25–27 run in parallel as external timelines allow. Keep paid methods visibly unavailable until each has certified settlement and reconciliation evidence.

## 7. Review follow-up

A code review of this branch found 10 issues. All are fixed:

| Area | Fix |
|---|---|
| Platform-revenue worker | Exports GET (Vercel Cron's method) beside POST, both behind the worker secret. Scheduled daily in `vercel.json` and allowed through the proxy. Storefront caches are now refreshed in `finally`, so a failing later job no longer leaves campaigns stale. |
| Proxy | Paths under `/api`, `/admin`, `/vendor` and `/checkout` never count as static files, whatever their extension. |
| Detail sheets | New `useDetailLoader` hook aborts the previous request and only applies the latest one. Admin withdrawals, admin payment attempts and vendor transactions load details through it. Clicking a second row can no longer show, or act on, the first one. |
| Review eligibility | `reviewsClient.eligibility(…, { fresh: true })` skips a shared in-flight request after a save; the hook sequences reloads. |
| Checkout | Delivery-options status is keyed to the basket and attempt, so a changed basket never shows the previous basket's error. |
| `useAsyncResource` | Rows from a previous query are cleared if a new query fails; a failed retry of the same query keeps its rows. |
| Vendor orders | Only 400/422 read as "can no longer be moved"; 409 asks for a refresh; auth and server errors keep their own message; network failures say so. |
| Global error page | Applies the OS colour scheme itself, since the root layout's `dark` class is gone when this page renders. |
| `apiRequest` | Headers are normalized through `Headers`, so `Headers` instances and tuple arrays are no longer dropped. |

### Sheet primitive and dashboard sheets

- **Primitive bug:** `SheetContent` set its width and inset with `data-[side=…]:` classes. Those outrank a caller's `sm:max-w-*`, so every dashboard sheet was capped at `max-w-sm` (384px) whatever it asked for. Side styles are now plain classes that merge with caller overrides. The `min-w-lg` workarounds this bug prompted are removed.
- **Shared layout:** `src/components/detail-sheet.tsx` provides:
  - a pinned header (eyebrow, title, reference, status badges);
  - a body that scrolls on its own;
  - a pinned footer with the primary action last;
  - a hero figure, titled sections, labelled rows (with copy buttons for references), callouts, a lifecycle timeline, a receipt-style line-item list, and loading and error states with retry.
- **Pages moved onto it:**
  - Admin: withdrawals, payment attempts, payments, customer issues, financial exceptions, revenue, orders, users, vendors and products.
  - Vendor: transactions, orders, reviews, marketing campaign details, the withdrawal request, and subscription checkout.
  - Categories uses the same header, body and footer structure through its `SheetTrigger`.

