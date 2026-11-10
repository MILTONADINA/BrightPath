import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// BP-FIN-CORRECTION-001: the correction ledger enforces its invariants in
// PostgreSQL, independent of the application. Runs in-process (no shared stack).
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261110120000_invoice_corrections.sql",
);

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  org: "20000000-0000-0000-0000-000000000001",
  invoice: "80000000-0000-0000-0000-000000000001",
  preparer: "a0000000-0000-0000-0000-000000000001",
  approver: "a0000000-0000-0000-0000-000000000002",
};

async function setup(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE public.tenants (id UUID PRIMARY KEY);
    CREATE TABLE public.organizations (id UUID PRIMARY KEY);
    CREATE TABLE public.invoices (id UUID PRIMARY KEY);
    INSERT INTO public.tenants VALUES ('${IDS.tenant}');
    INSERT INTO public.organizations VALUES ('${IDS.org}');
    INSERT INTO public.invoices VALUES ('${IDS.invoice}');
  `);
  await db.exec(await readFile(migrationPath, "utf8"));
  return db;
}

async function insertRequested(db, overrides = {}) {
  const row = {
    tenant_id: IDS.tenant,
    organization_id: IDS.org,
    invoice_id: IDS.invoice,
    amount: "150.00",
    currency: "KES",
    base_balance: "1000.10",
    reason: "Fee charged twice",
    idempotency_key: "correction-key-000001",
    request_digest: "a".repeat(64),
    requested_by: IDS.preparer,
    ...overrides,
  };
  const cols = Object.keys(row);
  const params = cols.map((_, i) => `$${i + 1}`);
  await db.query(
    `INSERT INTO public.invoice_corrections (${cols.join(", ")}) VALUES (${params.join(", ")})`,
    cols.map((c) => row[c]),
  );
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test("a requested correction is recorded with its base balance", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  const { rows } = await db.query(
    "SELECT status, amount::text AS amount, base_balance::text AS base FROM public.invoice_corrections",
  );
  assert.deepEqual(rows, [{ status: "requested", amount: "150.00", base: "1000.10" }]);
});

test("the approver can never be the preparer (separation below the application)", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  await rejects(
    db.query(
      "UPDATE public.invoice_corrections SET status = 'applied', decided_by = requested_by, decided_at = now()",
    ),
    /invoice_corrections_separation_check/,
  );
});

test("a requested correction can be decided once by a different approver", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  await db.query(
    "UPDATE public.invoice_corrections SET status = 'applied', decided_by = $1, decided_at = now()",
    [IDS.approver],
  );
  const { rows } = await db.query("SELECT status, decided_by FROM public.invoice_corrections");
  assert.deepEqual(rows, [{ status: "applied", decided_by: IDS.approver }]);
  await rejects(
    db.query("UPDATE public.invoice_corrections SET decision_note = 'again'"),
    /a decided invoice correction is immutable/,
  );
});

test("request facts cannot be edited while requested, and rows cannot be deleted", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  await rejects(
    db.query("UPDATE public.invoice_corrections SET amount = 900.00"),
    /invoice correction facts are immutable/,
  );
  await rejects(db.query("DELETE FROM public.invoice_corrections"), /retained record \(DELETE\)/);
});

test("a retried key cannot create a second correction for the same tenant", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  await rejects(insertRequested(db), /invoice_corrections_idempotency_key/);
});

test("amount, base, currency, reason and status checks refuse malformed requests", async (t) => {
  const db = await setup(t);
  await rejects(insertRequested(db, { amount: "0.00" }), /invoice_corrections_amount_check/);
  await rejects(
    insertRequested(db, { amount: "200.00", base_balance: "100.00", idempotency_key: "correction-key-000002" }),
    /invoice_corrections_base_balance_check/,
  );
  await rejects(
    insertRequested(db, { currency: "kes", idempotency_key: "correction-key-000003" }),
    /invoice_corrections_currency_check/,
  );
  await rejects(
    insertRequested(db, { reason: "   ", idempotency_key: "correction-key-000004" }),
    /invoice_corrections_reason_check/,
  );
});

test("the table has row level security on and denies direct client access", async (t) => {
  const db = await setup(t);
  const { rows } = await db.query(
    "SELECT relrowsecurity FROM pg_class WHERE relname = 'invoice_corrections'",
  );
  assert.deepEqual(rows, [{ relrowsecurity: true }]);
  const policies = await db.query(
    "SELECT policyname FROM pg_policies WHERE tablename = 'invoice_corrections'",
  );
  assert.deepEqual(policies.rows, [{ policyname: "invoice_corrections_deny_direct" }]);
});
