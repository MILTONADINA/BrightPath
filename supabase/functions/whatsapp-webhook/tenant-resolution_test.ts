// Regression + preservation battery for inbound WhatsApp tenant resolution.
//
// PRE-FIX BUG: index.ts read the canonical mapping and branched on data only —
//   const primary = await supabase.from("whatsapp_settings")…maybeSingle();
//   if (primary.data?.tenant_id) return primary.data.tenant_id;
// supabase-js resolves with { error } instead of throwing, so a failed or
// duplicate-row canonical lookup fell through to the legacy
// tenants.settings.whatsapp JSONB scan and stored the sender's phone number +
// message body under the WRONG tenant, acking Meta with 200.
//
// Run: deno test --no-lock --no-check --allow-all \
//   supabase/functions/whatsapp-webhook/tenant-resolution_test.ts
import {
  assert,
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  classifyTenantRows,
  fetchAllLegacyTenantRows,
  LEGACY_TENANT_PAGE_SIZE,
  resolveInboundTenant,
  type TenantResolution,
} from "./tenant-resolution.ts";

const PHONE_NUMBER_ID = "PNID-TAGGED-777";
const RIGHTFUL_TENANT = "tenant-RIGHTFUL-tagged";
const LEGACY_TENANT = "tenant-LEGACY-WRONG-tagged";

type Result = { data: unknown; error: unknown };

interface Recorded {
  table: string;
  columns: string;
  filters: Array<[string, unknown]>;
  limit?: number;
  contains?: unknown;
  order?: string;
  range?: [number, number];
}

/** Fake PostgREST builder that records the filters it was handed. */
function clientFor(
  results: Record<string, Result>,
  log: Recorded[],
) {
  return {
    from(table: string) {
      return {
        select(columns: string) {
          const entry: Recorded = { table, columns, filters: [] };
          log.push(entry);
          const result = results[table];
          if (!result) throw new Error(`Unexpected table read: ${table}`);
          // deno-lint-ignore no-explicit-any
          const chain: any = {
            eq(column: string, value: unknown) {
              entry.filters.push([column, value]);
              return chain;
            },
            limit(count: number) {
              entry.limit = count;
              return chain;
            },
            contains(_column: string, value: unknown) {
              entry.contains = value;
              return chain;
            },
            order(column: string) {
              entry.order = column;
              return chain;
            },
            range(from: number, to: number) {
              entry.range = [from, to];
              return chain;
            },
            then: (resolve: (value: Result) => unknown) =>
              Promise.resolve(result).then(resolve),
          };
          return chain;
        },
      };
    },
  };
}

function legacyTenantsRow(tenantId: string, storedId: string) {
  return {
    id: tenantId,
    settings: { whatsapp: { phone_number_id: storedId } },
  };
}

Deno.test("REGRESSION: a canonical lookup error must NOT be answered from legacy tenant JSON", async () => {
  const log: Recorded[] = [];
  const resolution = await resolveInboundTenant(
    clientFor({
      // maybeSingle()/read failure shape: data null, error set.
      whatsapp_settings: {
        data: null,
        error: {
          code: "PGRST116",
          message: "JSON object requested, multiple (or no) rows returned",
        },
      },
      tenants: {
        data: [legacyTenantsRow(LEGACY_TENANT, PHONE_NUMBER_ID)],
        error: null,
      },
    }, log),
    PHONE_NUMBER_ID,
  );

  assertEquals(resolution.disposition, "error");
  // The wrong tenant must not leak out under any key of the resolution.
  assertNotEquals(
    (resolution as { tenantId?: string }).tenantId,
    LEGACY_TENANT,
  );
  assertEquals("tenantId" in resolution, false);
  // Pre-fix this returned LEGACY_TENANT and the message was inserted there.
  assert(
    (resolution as { reason: string }).reason.includes("whatsapp_settings"),
    "the error must name the failed canonical lookup",
  );
  // Non-vacuous: prove the canonical query really was filtered on the number.
  assert(log.length > 0, "expected at least one recorded query");
  assertEquals(log[0].table, "whatsapp_settings");
  assertEquals(log[0].filters, [
    ["phone_number_id", PHONE_NUMBER_ID],
    ["is_active", true],
  ]);
});

Deno.test("REGRESSION: two tenants claiming one phone_number_id is refused, not first-row-wins", async () => {
  const log: Recorded[] = [];
  const resolution = await resolveInboundTenant(
    clientFor({
      whatsapp_settings: {
        data: [
          { tenant_id: RIGHTFUL_TENANT },
          { tenant_id: "tenant-DUPLICATE-tagged" },
        ],
        error: null,
      },
      tenants: { data: [], error: null },
    }, log),
    PHONE_NUMBER_ID,
  );

  assertEquals(resolution.disposition, "error");
  assertEquals("tenantId" in resolution, false);
  // The ambiguity must be detectable: we ask for 2 rows so a duplicate mapping
  // is visible rather than collapsing into an opaque single-row error.
  assertEquals(log[0].limit, 2);
});

Deno.test("REGRESSION: a failed legacy fallback read is an error, never a silent no-match", async () => {
  const resolution = await resolveInboundTenant(
    clientFor({
      whatsapp_settings: { data: [], error: null },
      tenants: {
        data: null,
        error: { code: "08006", message: "connection reset" },
      },
    }, []),
    PHONE_NUMBER_ID,
  );

  assertEquals(resolution.disposition, "error");
  assert(
    (resolution as { reason: string }).reason.includes("legacy"),
    "the error must name the failed legacy lookup",
  );
});

Deno.test("PRESERVATION: exactly one active canonical mapping resolves to that tenant", async () => {
  const log: Recorded[] = [];
  const resolution = await resolveInboundTenant(
    clientFor({
      whatsapp_settings: {
        data: [{ tenant_id: RIGHTFUL_TENANT }],
        error: null,
      },
      // A conflicting legacy record exists; the canonical answer must win.
      tenants: {
        data: [legacyTenantsRow(LEGACY_TENANT, PHONE_NUMBER_ID)],
        error: null,
      },
    }, log),
    PHONE_NUMBER_ID,
  );

  assertEquals(resolution, {
    disposition: "match",
    tenantId: RIGHTFUL_TENANT,
  } as TenantResolution);
  // The legacy table must not even be consulted on a clean canonical match.
  assertEquals(log.map((entry) => entry.table), ["whatsapp_settings"]);
});

Deno.test("PRESERVATION: legacy-only tenants still resolve, across phone formatting variants", async () => {
  const resolution = await resolveInboundTenant(
    clientFor({
      whatsapp_settings: { data: [], error: null },
      tenants: {
        data: [
          legacyTenantsRow("tenant-unrelated-tagged", "PNID-OTHER-000"),
          legacyTenantsRow(LEGACY_TENANT, "+777 (PNID-TAGGED)"),
        ],
        error: null,
      },
    }, []),
    PHONE_NUMBER_ID,
  );

  assertEquals(resolution, {
    disposition: "match",
    tenantId: LEGACY_TENANT,
  } as TenantResolution);
});

Deno.test("PRESERVATION: a genuinely unmapped number is no_match (fail closed), distinct from error", async () => {
  const resolution = await resolveInboundTenant(
    clientFor({
      whatsapp_settings: { data: [], error: null },
      tenants: {
        data: [legacyTenantsRow("tenant-unrelated-tagged", "PNID-OTHER-000")],
        error: null,
      },
    }, []),
    PHONE_NUMBER_ID,
  );

  assertEquals(resolution, { disposition: "no_match" } as TenantResolution);
});

Deno.test("legacy tenant resolution reads past one full PostgREST page", async () => {
  const ranges: Array<[number, number]> = [];
  const first = Array.from(
    { length: LEGACY_TENANT_PAGE_SIZE },
    (_, index) => legacyTenantsRow(`tenant-${index}`, "OTHER"),
  );
  const hiddenOwner = legacyTenantsRow(LEGACY_TENANT, PHONE_NUMBER_ID);

  const rows = await fetchAllLegacyTenantRows((from, to) => {
    ranges.push([from, to]);
    return { data: from === 0 ? first : [hiddenOwner], error: null };
  });

  assertEquals(rows.at(-1), hiddenOwner);
  assertEquals(ranges, [
    [0, LEGACY_TENANT_PAGE_SIZE - 1],
    [LEGACY_TENANT_PAGE_SIZE, LEGACY_TENANT_PAGE_SIZE * 2 - 1],
  ]);
});

Deno.test("classifyTenantRows: single object shape, empty, and error inputs", () => {
  assertEquals(
    classifyTenantRows(
      { data: { tenant_id: RIGHTFUL_TENANT }, error: null },
      "t",
    ),
    { disposition: "match", tenantId: RIGHTFUL_TENANT },
  );
  assertEquals(classifyTenantRows({ data: null, error: null }, "t"), {
    disposition: "no_match",
  });
  assertEquals(
    classifyTenantRows({ data: [{ tenant_id: null }], error: null }, "t"),
    { disposition: "no_match" },
  );
  // Same tenant twice is not ambiguous.
  assertEquals(
    classifyTenantRows({
      data: [{ tenant_id: RIGHTFUL_TENANT }, { tenant_id: RIGHTFUL_TENANT }],
      error: null,
    }, "t"),
    { disposition: "match", tenantId: RIGHTFUL_TENANT },
  );
  assertEquals(
    classifyTenantRows({
      data: [{ tenant_id: RIGHTFUL_TENANT }],
      error: {
        message: "boom",
      },
    }, "t").disposition,
    "error",
  );
});

Deno.test("index.ts routes every disposition through the resolver (no data-only branch)", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
    src.includes("resolveInboundTenant("),
    "the webhook must resolve the inbound tenant through the checked resolver",
  );
  assert(
    !/primary\.data\?\.tenant_id/.test(src),
    "the unchecked `primary.data?.tenant_id` fallthrough must be gone",
  );
  assert(
    /resolution\.disposition === "error"/.test(src) &&
      /resolution\.disposition === "no_match"/.test(src),
    "both the error and no_match dispositions must be handled explicitly",
  );
});
