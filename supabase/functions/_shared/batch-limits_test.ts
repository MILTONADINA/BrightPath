import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  batchTooLargeMessage,
  bulkImportRowLimit,
  MAX_BULK_ACCOUNTS,
  MAX_IMPORT_ROWS,
} from "./batch-limits.ts";

Deno.test("account creation is capped lower than plain row import", () => {
  // Each account is several sequential network round-trips (Auth Admin
  // createUser + profile insert + invitation email), so the wall-clock budget
  // that fits 500 rows does not fit 500 accounts. If these ever equalise, the
  // reason for the split has been lost.
  assertEquals(MAX_BULK_ACCOUNTS < MAX_IMPORT_ROWS, true);
});

Deno.test("preflight and execution share the account-producing import cap", () => {
  assertEquals(bulkImportRowLimit("students"), MAX_IMPORT_ROWS);
  assertEquals(bulkImportRowLimit("staff"), MAX_BULK_ACCOUNTS);
  assertEquals(bulkImportRowLimit("parents"), MAX_BULK_ACCOUNTS);
});

Deno.test("both import handlers consume the shared type-specific limit", async () => {
  for (const name of ["bulk-import-validate", "bulk-import-execute"]) {
    const source = await Deno.readTextFile(
      new URL(`../${name}/index.ts`, import.meta.url),
    );
    assertEquals(source.includes("bulkImportRowLimit(type)"), true, name);
  }
});

Deno.test("import cap matches the backend @ArrayMaxSize(500)", () => {
  // A roster the online REST importer accepts must not be rejected by the edge
  // one — divergence here shows up as "the same file works on the website but
  // fails in the app".
  assertEquals(MAX_IMPORT_ROWS, 500);
});

Deno.test("account cap matches the documented max page size", () => {
  assertEquals(MAX_BULK_ACCOUNTS, 100);
});

Deno.test("the 400 message states the limit and how to proceed", () => {
  const msg = batchTooLargeMessage(MAX_BULK_ACCOUNTS, "account");
  assertEquals(msg.includes("100"), true);
  assertEquals(msg.includes("account"), true);
  // An admin who hits this needs to know what to DO, not just that it failed.
  assertEquals(msg.includes("split"), true);
});
