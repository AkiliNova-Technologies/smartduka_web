import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Enforces the AGENTS.md data boundary: UI and state layers consume hooks and
 * typed clients; only `src/lib/*-client.ts` (and other src/lib transport)
 * owns endpoint paths, fetch calls and response parsing.
 */
const root = process.cwd();
const layers = ["src/app", "src/components", "src/providers", "src/contexts", "src/hooks"];

function sourceFiles(dir: string): string[] {
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return []; }
  return entries.flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return path.endsWith(join("src", "app", "api")) ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = layers.flatMap((layer) => sourceFiles(join(root, layer)));

describe("client data boundary", () => {
  it("scans the UI and state layers", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("keeps endpoint strings out of pages, components, providers and hooks", () => {
    const offenders = files.filter((file) => /["'`]\/api\//.test(readFileSync(file, "utf8")));
    expect(offenders.map((file) => relative(root, file))).toEqual([]);
  });

  it("keeps fetch calls and response parsing out of those layers", () => {
    const offenders = files.filter((file) => /\bfetch\(|\.json\(\)|fetchApi\b/.test(readFileSync(file, "utf8")));
    expect(offenders.map((file) => relative(root, file))).toEqual([]);
  });
});
