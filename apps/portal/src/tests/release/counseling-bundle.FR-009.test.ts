import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { counselorRoutes } from "@/routes/counselor.routes";

/**
 * Feature 10 FR-009 (LB-06-F15): "Until an accepted release profile enables a
 * counseling operation, its routes, navigation, SDK operations and jobs MUST be
 * absent from the production artifact". A runtime route filter leaves the
 * lazy page chunks and the counseling API module in the bundle, so this test
 * BUILDS the counselor route module the way the release build does (mode
 * "production", real Rollup, no env files read) and scans every emitted chunk.
 * A development build of the same entry is the control: it must still carry the
 * screens, so an empty scan cannot pass vacuously.
 */
// String literals of the route table and the API, not identifiers (the entry itself names `counselorRoutes`).
const MARKERS = ["\"counselor\"", "portal/counseling", "/counseling\\b", "Student Welfare"];

interface ChunkReport {
  file: string;
  size: number;
  hits: string[];
}

function bundle(mode: string): ChunkReport[] {
  const run = spawnSync(
    process.execPath,
    [path.resolve(__dirname, "counseling-bundle.build.mjs"), mode, JSON.stringify(MARKERS)],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  expect(run.stderr.slice(-2000)).toBe("");
  expect(run.status).toBe(0);
  return run.stdout
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as ChunkReport);
}

describe("FR-009 counseling routes and SDK operations are absent from the production artifact", () => {
  it("control: a development bundle of the counselor route module carries the screens and API", () => {
    const chunks = bundle("development");
    expect(chunks.length).toBeGreaterThan(1);
    const hits = new Set(chunks.flatMap((c) => c.hits));
    expect([...hits].sort()).toEqual(MARKERS.map((m) => new RegExp(m, "i").source).sort());
    // The product module itself, in test mode: its route table mounts the counselor screens.
    expect(counselorRoutes.map((r) => r.path)).toEqual(
      expect.arrayContaining(["counselor", "portal/counseling"]),
    );
  }, 240_000);

  it("FR-009: the production bundle has no counseling route, page chunk or API operation", () => {
    const chunks = bundle("production");
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.flatMap((c) => c.hits.map((h) => `${c.file}: ${h}`))).toEqual([]);
    expect(chunks.filter((c) => /counsel/i.test(c.file))).toEqual([]);
  }, 240_000);
});
