// Regression tests for generate-subscription-invoice:
//
// 1. WRONG PLAN TABLE (every invoice minted at 0): the price lookup queried
//    `subscription_plans` (price_monthly / price_annually) with
//    plan_instances.plan_definition_id — but that FK REFERENCES
//    public.plan_definitions(id) (baseline migration
//    plan_instances_plan_definition_id_fkey), whose price columns are
//    monthly_price / yearly_price. The id can never exist in
//    subscription_plans, so `amount` stayed 0 and every generated invoice
//    billed nothing. resolvePlanInstanceAmount must read plan_definitions.
//
// 2. DEDUP KEY OMITS THE PLAN INSTANCE: the idempotency pre-check keyed only
//    (tenant_id, billing period), so a tenant's SECOND plan instance sharing
//    the same billing window was handed the FIRST instance's open invoice and
//    its own invoice was silently never minted. findExistingOpenInvoice must
//    discriminate by plan instance (jsonb containment on line_items).
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/generate-subscription-invoice/invoice-pricing-dedup_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  buildInvoiceLineItems,
  findExistingOpenInvoice,
  resolvePlanInstanceAmount,
} from "./index.ts";

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

// Price-lookup fake: serves a fixed row per table. The decoy subscription_plans
// row carries BOTH column spellings so a lookup against the wrong table cannot
// accidentally produce the right answer.
function priceDb(
  rowsByTable: Record<string, Record<string, unknown> | null>,
  error: { message: string } | null = null,
) {
  const queried: string[] = [];
  const db = {
    from(table: string) {
      queried.push(table);
      // deno-lint-ignore no-explicit-any
      const chain: any = {
        select: (_cols?: string) => chain,
        eq: (_col: string, _val: unknown) => chain,
        maybeSingle: () =>
          Promise.resolve(
            error
              ? { data: null, error }
              : { data: rowsByTable[table] ?? null, error: null },
          ),
      };
      return chain;
    },
  };
  return { db, queried };
}

// Dedup fake: a mini PostgREST that ACTUALLY evaluates eq/in against seeded
// subscription_invoices rows.
//
// It deliberately implements NO `contains`. An earlier version did, with
// correct jsonb-array-containment semantics — semantics postgrest-js does NOT
// have for an array argument (it emits a Postgres ARRAY literal, which errors
// against a jsonb column). Asserting against that fake proved only that the
// fake worked; the real function would have 500'd on every request. Plan
// discrimination is now done in JS by findExistingOpenInvoice, so the fake only
// has to model what PostgREST genuinely does.
function invoiceDb(
  rows: Record<string, unknown>[],
  error: { message: string } | null = null,
) {
  return {
    from(table: string) {
      let result = table === "subscription_invoices" ? [...rows] : [];
      // deno-lint-ignore no-explicit-any
      const chain: any = {
        select: (_cols?: string) => chain,
        eq(col: string, val: unknown) {
          result = result.filter((r) => r[col] === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          result = result.filter((r) => vals.includes(r[col]));
          return chain;
        },
        order: () => chain,
        limit(n: number) {
          result = result.slice(0, n);
          return chain;
        },
        // The dedup read now awaits the builder directly after .limit().
        then(res: (v: unknown) => unknown) {
          return Promise.resolve(
            error ? { data: null, error } : { data: result, error: null },
          ).then(res);
        },
        maybeSingle: () =>
          Promise.resolve(
            error
              ? { data: null, error }
              : { data: result[0] ?? null, error: null },
          ),
      };
      return chain;
    },
  };
}

const PLAN_DEF = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const TENANT = "11111111-1111-1111-1111-111111111111";

const CATALOG = {
  // The table the FK actually points at (NUMERIC arrives as strings).
  plan_definitions: { monthly_price: "49.99", yearly_price: "499.00" },
  // Decoy: if the code queries subscription_plans it gets a non-zero WRONG
  // price under either column spelling — the assertion below catches both the
  // old 0-amount outcome and any accidental cross-table hit.
  subscription_plans: {
    price_monthly: 888,
    price_annually: 8888,
    monthly_price: 777,
    yearly_price: 7777,
  },
};

// ---------------------------------------------------------------------------
// 1. Pricing reads the table the FK references
// ---------------------------------------------------------------------------

Deno.test("monthly price comes from plan_definitions.monthly_price (not subscription_plans)", async () => {
  const { db, queried } = priceDb(CATALOG);
  const amount = await resolvePlanInstanceAmount(db, PLAN_DEF, "monthly");
  assertEquals(amount, 49.99); // NOT 0 (old bug) and NOT the decoy 777/888
  assertEquals(queried, ["plan_definitions"]);
});

Deno.test("annual cycles (annually/annual/yearly) price from yearly_price", async () => {
  for (const cycle of ["annually", "annual", "yearly", "YEARLY"]) {
    const { db } = priceDb(CATALOG);
    assertEquals(await resolvePlanInstanceAmount(db, PLAN_DEF, cycle), 499);
  }
});

Deno.test("missing plan definition / null id resolve to 0 (never a fabricated price)", async () => {
  const { db } = priceDb({ plan_definitions: null });
  assertEquals(await resolvePlanInstanceAmount(db, PLAN_DEF, "monthly"), 0);
  const { db: db2, queried } = priceDb(CATALOG);
  assertEquals(await resolvePlanInstanceAmount(db2, null, "monthly"), 0);
  assertEquals(queried.length, 0); // no pointless query without an id
});

Deno.test("price-read { error } is thrown, not swallowed into a 0-amount invoice", async () => {
  const { db } = priceDb(CATALOG, { message: "pg down" });
  await assertRejects(
    () => resolvePlanInstanceAmount(db, PLAN_DEF, "monthly"),
    Error,
    "plan_definitions price read failed",
  );
});

// ---------------------------------------------------------------------------
// 2. Dedup discriminates the plan instance
// ---------------------------------------------------------------------------

const PLAN_A = "aaaa1111-0000-0000-0000-000000000001";
const PLAN_B = "bbbb2222-0000-0000-0000-000000000002";
const PS = "2026-07-01";
const PE = "2026-07-31";

const openInvoiceForA = {
  id: "inv-A",
  tenant_id: TENANT,
  status: "pending",
  billing_period_start: PS,
  billing_period_end: PE,
  line_items: buildInvoiceLineItems(PLAN_A, 49.99, PS, PE),
};

Deno.test("a SECOND plan instance in the same tenant+window does NOT match the first's invoice", async () => {
  const db = invoiceDb([openInvoiceForA]);
  // Pre-fix, the (tenant, period)-only key returned inv-A here — silently
  // replacing plan B's invoice with plan A's.
  const hit = await findExistingOpenInvoice(db, TENANT, PS, PE, PLAN_B);
  assertEquals(hit, null);
});

Deno.test("a retry for the SAME plan instance returns its open invoice (idempotent)", async () => {
  const db = invoiceDb([openInvoiceForA]);
  const hit = await findExistingOpenInvoice(db, TENANT, PS, PE, PLAN_A);
  assert(hit !== null);
  assertEquals(hit?.id, "inv-A");
});

Deno.test("settled/other-period/other-tenant invoices never match", async () => {
  const rows = [
    { ...openInvoiceForA, id: "inv-paid", status: "paid" },
    { ...openInvoiceForA, id: "inv-old", billing_period_start: "2026-06-01", billing_period_end: "2026-06-30" },
    { ...openInvoiceForA, id: "inv-other", tenant_id: "22222222-2222-2222-2222-222222222222" },
  ];
  const db = invoiceDb(rows);
  assertEquals(await findExistingOpenInvoice(db, TENANT, PS, PE, PLAN_A), null);
});

Deno.test("dedup-read { error } is thrown — never mint blind on a failed read", async () => {
  const db = invoiceDb([], { message: "pg down" });
  await assertRejects(
    () => findExistingOpenInvoice(db, TENANT, PS, PE, PLAN_A),
    Error,
    "dedup read failed",
  );
});

Deno.test("buildInvoiceLineItems embeds the plan-instance discriminator + amount", () => {
  const items = buildInvoiceLineItems(PLAN_A, 49.99, PS, PE);
  assertEquals(items.length, 1);
  assertEquals(items[0].plan_instance_id, PLAN_A);
  assertEquals(items[0].amount, 49.99);
});
