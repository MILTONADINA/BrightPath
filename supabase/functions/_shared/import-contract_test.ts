// Regression test: the bulk-import edge functions previously read body.data /
// body.type, but the only real caller (the portal import wizard) posts
// { entityType, rows, idempotencyKey, mapping, isDryRun }. The mismatch made
// every import/validation 400 ("Missing required fields") — the whole
// students/staff wizard was dead. normalizeImportEnvelope bridges the two
// shapes; resolvePersonName/resolveDisplayName bridge the portal's single
// `full_name` to the students(first_name,last_name) / profiles(full_name)
// columns. A green portal suite hid this because its mock keyed off the portal
// shape and never exercised the real { data, type } contract.
//
// Run: deno test supabase/functions/_shared/import-contract_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  normalizeImportEnvelope,
  resolveDisplayName,
  resolvePersonName,
} from "./import-contract.ts";

Deno.test("normalizeImportEnvelope reads the portal envelope", () => {
  const result = normalizeImportEnvelope({
    entityType: "students",
    rows: [{ full_name: "Ada Lovelace", admission_number: "STU1" }],
    idempotencyKey: "hash-123",
    isDryRun: true,
    mapping: { full_name: "Name" },
  });
  assertEquals(result.type, "students");
  assertEquals(result.data.length, 1);
  assertEquals(result.options.dry_run, true);
  assertEquals(result.idempotencyKey, "hash-123");
});

Deno.test("normalizeImportEnvelope falls back to the legacy { type, data }", () => {
  const result = normalizeImportEnvelope({
    type: "staff",
    data: [{ full_name: "Grace Hopper", role: "teacher" }],
    options: { dry_run: false },
  });
  assertEquals(result.type, "staff");
  assertEquals(result.data.length, 1);
  assertEquals(result.options.dry_run, false);
  assertEquals(result.idempotencyKey, null);
});

Deno.test("normalizeImportEnvelope yields empty/undefined for a missing body", () => {
  const result = normalizeImportEnvelope({});
  assertEquals(result.type, undefined);
  assertEquals(result.data, []);
  assertEquals(result.options.dry_run, false);
});

Deno.test("normalizeImportEnvelope rejects an unknown runtime import type", () => {
  const portalTypo = normalizeImportEnvelope({
    entityType: "studnets",
    rows: [{ full_name: "Typo User" }],
  });
  const legacyUnknown = normalizeImportEnvelope({
    type: "payroll",
    data: [{ employee_number: "E-1" }],
  });

  assertEquals(portalTypo.type, undefined);
  assertEquals(legacyUnknown.type, undefined);
});

Deno.test("normalizeImportEnvelope rejects string-valued and conflicting dry-run flags", () => {
  assertEquals(
    normalizeImportEnvelope({
      entityType: "students",
      rows: [{}],
      isDryRun: "false",
    }).contractError,
    "isDryRun must be a boolean",
  );
  assertEquals(
    normalizeImportEnvelope({
      type: "students",
      data: [{}],
      options: { dry_run: "true" },
    }).contractError,
    "dry_run must be a boolean",
  );
  assertEquals(
    normalizeImportEnvelope({
      type: "students",
      data: [{}],
      isDryRun: false,
      options: { dry_run: true },
    }).contractError,
    "dry_run and isDryRun must agree",
  );
});

Deno.test("resolvePersonName splits a full_name into first/last", () => {
  assertEquals(resolvePersonName({ full_name: "Ada Lovelace" }), {
    firstName: "Ada",
    lastName: "Lovelace",
  });
  assertEquals(resolvePersonName({ full_name: "Chinua  Achebe  Jr" }), {
    firstName: "Chinua",
    lastName: "Achebe Jr",
  });
});

Deno.test("resolvePersonName handles a mononym (empty lastName)", () => {
  assertEquals(resolvePersonName({ full_name: "Madonna" }), {
    firstName: "Madonna",
    lastName: "",
  });
});

Deno.test("resolvePersonName honours explicit first_name/last_name", () => {
  assertEquals(
    resolvePersonName({ first_name: "Ada", last_name: "Lovelace" }),
    { firstName: "Ada", lastName: "Lovelace" },
  );
});

Deno.test("resolvePersonName returns null firstName when no name supplied", () => {
  assertEquals(resolvePersonName({ admission_number: "STU1" }), {
    firstName: null,
    lastName: "",
  });
});

Deno.test("resolveDisplayName prefers full_name then first/last", () => {
  assertEquals(
    resolveDisplayName({ full_name: "Grace Hopper" }),
    "Grace Hopper",
  );
  assertEquals(
    resolveDisplayName({ first_name: "Grace", last_name: "Hopper" }),
    "Grace Hopper",
  );
  assertEquals(resolveDisplayName({ email: "x@y.z" }), null);
});
