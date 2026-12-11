import { describe, expect, it } from "vitest";
import { isStaticAssetPath } from "@/proxy";

describe("proxy static asset boundary", () => {
  it("skips session handling for public files and metadata routes", () => {
    for (const path of ["/sw.js", "/offline.html", "/manifest.webmanifest", "/favicon.ico", "/icons/icon-192.png", "/brand/mezora-symbol.svg", "/images/hero.webp"])
      expect(isStaticAssetPath(path)).toBe(true);
  });

  it("does not treat a dot inside a protected route as a public file", () => {
    for (const path of ["/admin/users/jane.doe", "/vendor/products/abc.def", "/orders/1.2", "/checkout/v1.0"])
      expect(isStaticAssetPath(path)).toBe(false);
  });

  it("never exempts protected areas, whatever their extension", () => {
    for (const path of ["/admin/users/anything.json", "/admin/report.txt", "/vendor/notes.md", "/checkout/receipt.html", "/admin.json"])
      expect(isStaticAssetPath(path)).toBe(path === "/admin.json");
  });

  it("never exempts API routes, whatever their extension", () => {
    for (const path of ["/api/admin/export.json", "/api/vendor/documents/profile/file.png", "/api/orders.txt"])
      expect(isStaticAssetPath(path)).toBe(false);
  });
});
