// INV-TRUTH-004 — a capped dedup read MUST NOT be diffed as if it were the
// complete candidate set, because a miss on it mints a billable invoice.
//
// THE BUG: `findExistingOpenInvoice` read
//
//     .eq(tenant_id).eq(billing_period_start).eq(billing_period_end)
//     .in("status", ["draft","pending"]).order("created_at").limit(50)
//
// and then `rows.find(namesThisPlan) ?? null`. Past 50 open invoices a
// TRUNCATED read's `null` is indistinguishable from a genuine absence, and the
// caller turns `null` straight into an INSERT (index.ts:467-487).
//
// The unique key does NOT backstop it: that INSERT never populates
// `plan_instance_id` — the discriminator lives only inside the `line_items`
// JSON — so every minted row has NULL there and Postgres treats NULLs as
// distinct. And each duplicate makes the next read likelier to truncate.
//
// The >50 state is reachable: the backend mints one invoice per plan instance
// per period (backend/src/owner/owner-invoice.helper.ts:253, :328).
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/generate-subscription-invoice/dedup-truncation_test.ts
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  findExistingOpenInvoice,
  OPEN_INVOICE_DEDUP_MAX_CANDIDATES,
  OPEN_INVOICE_DEDUP_SCAN_LIMIT,
} from "./index.ts";

const TENANT = "11111111-1111-1111-1111-111111111111";
const PERIOD_START = "2026-09-01";
const PERIOD_END = "2026-09-30";
const THIS_PLAN = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER_PLAN = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

/** An open invoice belonging to one plan instance. */
function openInvoice(id: string, planInstanceId: string) {
  return {
    id,
    tenant_id: TENANT,
    billing_period_start: PERIOD_START,
    billing_period_end: PERIOD_END,
    status: "pending",
    line_items: [{ plan_instance_id: planInstanceId, amount: "10.00" }],
  };
}

/** PostgREST-faithful: `.limit(n)` really truncates. */
function invoiceDb(rows: Record<string, unknown>[]) {
  const limits: number[] = [];
  return {
    limits,
    db: {
      from(table: string) {
        let result = table === "subscription_invoices" ? [...rows] : [];
        // deno-lint-ignore no-explicit-any
        const chain: any = {
          select: () => chain,
          eq(column: string, value: unknown) {
            result = result.filter((row) => row[column] === value);
            return chain;
          },
          in(column: string, values: unknown[]) {
            result = result.filter((row) => values.includes(row[column]));
            return chain;
          },
          order: () => chain,
          limit(n: number) {
            limits.push(n);
            result = result.slice(0, n);
            return chain;
          },
          then(resolve: (value: unknown) => unknown) {
            return Promise.resolve({ data: result, error: null }).then(resolve);
          },
        };
        return chain;
      },
    },
  };
}

Deno.test("the scan asks for ONE row past the set it can reason about", () => {
  assertEquals(
    OPEN_INVOICE_DEDUP_SCAN_LIMIT,
    OPEN_INVOICE_DEDUP_MAX_CANDIDATES + 1,
    "without a probe row a truncated read is indistinguishable from a full one",
  );
});

Deno.test("INV-TRUTH-004: a truncated MISS refuses to mint, it does not answer null", async () => {
  // Every open invoice belongs to OTHER plan instances, and there are more of
  // them than the scan can see. Pre-fix this returned null and the caller
  // minted a second invoice for THIS plan — possibly a duplicate of one sitting
  // just past the cap.
  const rows = Array.from(
    { length: OPEN_INVOICE_DEDUP_SCAN_LIMIT + 20 },
    (_, i) => openInvoice(`inv-${i}`, `${OTHER_PLAN}-${i}`),
  );
  const { db } = invoiceDb(rows);

  const error = await assertRejects(
    () =>
      findExistingOpenInvoice(db, TENANT, PERIOD_START, PERIOD_END, THIS_PLAN),
    Error,
  );
  assert(
    error.message.includes("truncated"),
    `the refusal must say the read was incomplete; got: ${error.message}`,
  );
  assert(
    error.message.includes("duplicate"),
    "the refusal must name the money consequence it is preventing",
  );
});

Deno.test("a HIT inside a truncated read is still definitive and is returned", async () => {
  // Truncation only invalidates a MISS. If this plan's invoice is among the
  // rows we did get, that is the idempotent answer and must be honoured —
  // failing here would break retry idempotency to fix a duplication bug.
  const rows = [
    openInvoice("inv-mine", THIS_PLAN),
    ...Array.from(
      { length: OPEN_INVOICE_DEDUP_SCAN_LIMIT + 5 },
      (_, i) => openInvoice(`inv-${i}`, `${OTHER_PLAN}-${i}`),
    ),
  ];
  const { db } = invoiceDb(rows);

  const found = await findExistingOpenInvoice(
    db,
    TENANT,
    PERIOD_START,
    PERIOD_END,
    THIS_PLAN,
  );
  assertEquals((found as { id: string } | null)?.id, "inv-mine");
});

Deno.test("an UNtruncated miss still answers null, so a first invoice can be minted", async () => {
  const { db, limits } = invoiceDb([
    openInvoice("inv-other", OTHER_PLAN),
  ]);

  assertEquals(
    await findExistingOpenInvoice(
      db,
      TENANT,
      PERIOD_START,
      PERIOD_END,
      THIS_PLAN,
    ),
    null,
  );
  assertEquals(limits, [OPEN_INVOICE_DEDUP_SCAN_LIMIT]);
});

Deno.test("a legacy row with no plan discriminator is still the tenant's invoice", async () => {
  const { db } = invoiceDb([
    {
      id: "inv-legacy",
      tenant_id: TENANT,
      billing_period_start: PERIOD_START,
      billing_period_end: PERIOD_END,
      status: "draft",
      line_items: [], // schema default, minted before the discriminator existed
    },
  ]);

  const found = await findExistingOpenInvoice(
    db,
    TENANT,
    PERIOD_START,
    PERIOD_END,
    THIS_PLAN,
  );
  assertEquals((found as { id: string } | null)?.id, "inv-legacy");
});
