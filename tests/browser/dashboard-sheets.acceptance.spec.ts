import { expect, test, type Page } from "@playwright/test";

/*
 * Opens every dashboard detail sheet against the disposable acceptance
 * database and checks the shared layout: the sheet gets the width it asks for
 * on desktop, fits the viewport on phones, keeps its footer actions on screen,
 * scrolls its body rather than the page, and loads without runtime errors.
 */

const enabled = process.env.RUN_CUSTOMER_ORDERS_BROWSER_ACCEPTANCE === "1";
const password = process.env.CUSTOMER_ORDERS_BROWSER_PASSWORD ?? "";
const accounts = {
  admin: "marketing-admin@orders.test",
  vendor: "vendor-1@orders.test",
} as const;

const trigger = /^(View|Review|Investigate)\b/;
const pages: Array<{ account: keyof typeof accounts; path: string }> = [
  { account: "admin", path: "/admin/users" },
  { account: "admin", path: "/admin/vendors" },
  { account: "admin", path: "/admin/products" },
  { account: "admin", path: "/admin/orders" },
  { account: "admin", path: "/admin/finance/payments" },
  { account: "admin", path: "/admin/finance/withdrawals" },
  { account: "admin", path: "/admin/revenue" },
  { account: "admin", path: "/admin/issues" },
  { account: "admin", path: "/admin/financial-exceptions" },
  { account: "vendor", path: "/vendor/orders" },
  { account: "vendor", path: "/vendor/transactions" },
  { account: "vendor", path: "/vendor/reviews" },
  { account: "vendor", path: "/vendor/marketing" },
];

async function login(page: Page, account: keyof typeof accounts, callback: string) {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(callback)}`);
  await page.getByLabel("Email Address").fill(accounts[account]);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 60_000 }).toBe(callback); // A cold dev server can take a while to compile the destination.
}

test.describe("dashboard detail sheets", () => {
  test.skip(!enabled, "Requires disposable PostgreSQL, Firebase Auth Emulator, and local Next.js.");

  for (const account of ["admin", "vendor"] as const) {
    test(`${account} sheets keep the shared layout`, async ({ page }, testInfo) => {
      test.setTimeout(240_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message.split("\n")[0]}`));
      page.on("console", (message) => {
        if (message.type() === "error" && !/favicon|Failed to load resource|Download the React DevTools/.test(message.text()))
          errors.push(`console: ${message.text().split("\n")[0]}`);
      });
      const mobile = testInfo.project.name.startsWith("mobile");
      const own = pages.filter((entry) => entry.account === account);
      await login(page, account, own[0].path);
      const report: string[] = [];

      for (const { path } of own) {
        await page.goto(path);
        const main = page.locator("main").first();
        const opener = main.getByRole("button", { name: trigger }).first();
        // Wait for the table to settle, then skip pages without seeded rows.
        await page.waitForLoadState("networkidle").catch(() => undefined);
        if (!(await opener.count())) { report.push(`${path}: no rows to open`); continue; }
        await opener.click();

        const sheet = page.locator('[data-slot="sheet-content"]');
        await expect(sheet, `${path} sheet opens`).toBeVisible();
        // Measure the settled sheet, not a frame of its slide-in.
        await sheet.evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined))));
        // Detail loaded on demand must leave its loading state.
        await expect(sheet.getByLabel("Loading details"), `${path} finishes loading`).toHaveCount(0, { timeout: 20_000 });
        await expect(sheet.getByRole("alert").filter({ hasText: /Unable to load|couldn/i }), `${path} loads without error`).toHaveCount(0);

        const viewport = page.viewportSize()!;
        const box = (await sheet.boundingBox())!;
        if (mobile) {
          expect(box.x, `${path} fits the phone screen`).toBeGreaterThanOrEqual(-1);
          expect(box.x + box.width, `${path} fits the phone screen`).toBeLessThanOrEqual(viewport.width + 1);
        } else {
          // The primitive used to cap every sheet at 384px.
          expect(box.width, `${path} gets its requested width`).toBeGreaterThan(400);
        }
        const footer = sheet.locator('[data-slot="sheet-footer"]');
        if (await footer.count()) {
          const footerBox = (await footer.boundingBox())!;
          expect(footerBox.y + footerBox.height, `${path} footer stays on screen`).toBeLessThanOrEqual(viewport.height + 1);
        }
        const overflow = await sheet.evaluate((element) => element.scrollWidth - element.clientWidth);
        expect(overflow, `${path} has no sideways overflow`).toBeLessThanOrEqual(1);

        await page.screenshot({ path: testInfo.outputPath(`${path.replaceAll("/", "_")}.png`) });
        report.push(`${path}: ok (${Math.round(box.width)}px)`);
        await page.keyboard.press("Escape");
        await expect(sheet).toHaveCount(0);
      }

      await testInfo.attach("report", { body: report.join("\n"), contentType: "text/plain" });
      console.log(`[${testInfo.project.name}] ${account}\n${report.join("\n")}`);
      expect(errors, "no runtime errors").toEqual([]);
    });
  }
});
