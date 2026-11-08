import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// BP-PAYMENT-REVERSAL-001 (PR #436 gate round 2): the reversal source binding
// must cover currency, organization and the payment's live completed status
// (DB-1), and a payment's money columns must be immutable while a reversal is
// requested or applied, for every role including service_role (DB-2).
// Runs in-process (no shared stack). Each reproducer fails without its
// migration: 20261108150000 for DB-1, 20261108150100 for DB-2.
const here = dirname(fileURLToPath(import.meta.url));
const migrationDir = process.env.MIGRATIONS_DIR ?? join(here, "..");
const chain = [
  "20261107120200_payment_reversal_ledger.sql",
  "20261107130000_payment_reversal_applied_requires_allocation.sql",
  "20261108090000_payment_reversal_insert_and_note_guards.sql",
  "20261108100000_payment_reversal_source_binding.sql",
  "20261108150000_payment_reversal_source_binding_complete.sql",
  "20261108150100_payment_reversal_payment_money_lock.sql",
  "20261108210000_payment_reversal_money_binding_row_lock.sql",
];

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  org: "20000000-0000-0000-0000-000000000001",
  otherOrg: "20000000-0000-0000-0000-000000000002",
  student: "40000000-0000-0000-0000-000000000001",
  invoice: "80000000-0000-0000-0000-000000000001",
  payment: "90000000-0000-0000-0000-000000000001",
  preparer: "a0000000-0000-0000-0000-000000000001",
  approver: "a0000000-0000-0000-0000-000000000002",
};

async function setup(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    -- Supabase's service_role bypasses RLS; the guard's lookup of
    -- payment_reversals must see the live reversal under that role.
    CREATE ROLE service_role BYPASSRLS;
    -- Supabase grants service_role ALL on new public tables by default.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
    CREATE TABLE public.tenants (id UUID PRIMARY KEY);
    CREATE TABLE public.organizations (id UUID PRIMARY KEY);
    CREATE TABLE public.students (id UUID PRIMARY KEY);
    CREATE TABLE public.invoices (id UUID PRIMARY KEY);
    -- Stub of the payments columns the reversal triggers read.
    CREATE TABLE public.payments (
      id UUID PRIMARY KEY,
      tenant_id UUID NOT NULL,
      organization_id UUID,
      student_id UUID NOT NULL,
      invoice_id UUID,
      amount DECIMAL(15,2) NOT NULL,
      payment_method VARCHAR(50) NOT NULL,
      currency VARCHAR(3),
      status VARCHAR(50) NOT NULL DEFAULT 'completed',
      deleted_at TIMESTAMPTZ
    );
    INSERT INTO public.tenants VALUES ('${IDS.tenant}');
    INSERT INTO public.organizations VALUES ('${IDS.org}'), ('${IDS.otherOrg}');
    INSERT INTO public.students VALUES ('${IDS.student}');
    INSERT INTO public.invoices VALUES ('${IDS.invoice}');
    INSERT INTO public.payments (id, tenant_id, organization_id, student_id, invoice_id, amount, payment_method, currency)
      VALUES ('${IDS.payment}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}', '${IDS.invoice}', 1234.56, 'cheque', 'KES');
  `);
  for (const file of chain) {
    await db.exec(await readFile(resolve(migrationDir, file), "utf8"));
  }
  return db;
}

async function insertRequested(db, overrides = {}) {
  const row = {
    tenant_id: IDS.tenant,
    organization_id: IDS.org,
    payment_id: IDS.payment,
    student_id: IDS.student,
    amount: "1234.56",
    currency: "KES",
    payment_method: "cheque",
    reason: "Cheque returned",
    idempotency_key: `reversal:${IDS.payment}:cheque-1`,
    request_digest: "a".repeat(64),
    requested_by: IDS.preparer,
    ...overrides,
  };
  const cols = Object.keys(row);
  const values = cols.map((c, i) => `$${i + 1}`);
  const result = await db.query(
    `INSERT INTO public.payment_reversals (${cols.join(",")}) VALUES (${values.join(",")}) RETURNING id`,
    cols.map((c) => row[c]),
  );
  return result.rows[0].id;
}

/** Apply a requested reversal the way the decision transaction does: claim, then allocate. */
async function applyRequested(db, id) {
  await db.exec("BEGIN");
  await db.query(
    `UPDATE public.payment_reversals SET status='applied', decided_by=$2, decided_at=now(), decision_note='Bank advice checked' WHERE id=$1`,
    [id, IDS.approver],
  );
  await db.query(
    `INSERT INTO public.payment_reversal_allocations (tenant_id, reversal_id, invoice_id, amount)
     VALUES ($1,$2,$3,'1234.56')`,
    [IDS.tenant, id, IDS.invoice],
  );
  await db.exec("COMMIT");
}

async function expectError(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

// DB-1: source binding covers currency, organization and live completed status.

test("DB-1: a reversal in a different currency from its payment is refused", async (t) => {
  const db = await setup(t);
  await expectError(insertRequested(db, { currency: "USD" }), /must match the amount, method, student, currency and organization/);
});

test("DB-1: a reversal whose organization differs from its payment is refused", async (t) => {
  const db = await setup(t);
  await expectError(insertRequested(db, { organization_id: IDS.otherOrg }), /must match the amount, method, student, currency and organization/);
});

test("DB-1: a reversal against a voided payment is refused", async (t) => {
  const db = await setup(t);
  await db.exec(`UPDATE public.payments SET status = 'voided' WHERE id = '${IDS.payment}'`);
  await expectError(insertRequested(db), /payment must be completed and live/);
});

test("DB-1: a reversal against a soft-deleted payment is refused", async (t) => {
  const db = await setup(t);
  await db.exec(`UPDATE public.payments SET deleted_at = now() WHERE id = '${IDS.payment}'`);
  await expectError(insertRequested(db), /payment must be completed and live/);
});

test("DB-1 control: a reversal that matches its payment on every bound field is accepted", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  assert.match(String(id), /^[0-9a-f-]{36}$/);
});

// DB-2: payment money columns are immutable while a reversal is requested or applied.

test("DB-2: service_role cannot change payments.amount after an applied reversal", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await applyRequested(db, id);
  await db.exec("SET ROLE service_role");
  await expectError(
    db.query(`UPDATE public.payments SET amount = 1.00 WHERE id = $1`, [IDS.payment]),
    /immutable money columns/,
  );
  await db.exec("RESET ROLE");
  const state = await db.query(`
    SELECT p.amount::text AS amount,
           (SELECT sum(a.amount)::text FROM public.payment_reversal_allocations a) AS allocated
      FROM public.payments p WHERE p.id = $1`, [IDS.payment]);
  assert.deepEqual(state.rows[0], { amount: "1234.56", allocated: "1234.56" });
});

test("DB-2: a requested reversal also locks payments.currency and payment_method", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  await db.exec("SET ROLE service_role");
  await expectError(
    db.query(`UPDATE public.payments SET currency = 'USD' WHERE id = $1`, [IDS.payment]),
    /immutable money columns/,
  );
  await expectError(
    db.query(`UPDATE public.payments SET payment_method = 'cash' WHERE id = $1`, [IDS.payment]),
    /immutable money columns/,
  );
  await db.exec("RESET ROLE");
});

test("DB-2: a non-money update on a payment with an applied reversal is still allowed", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await applyRequested(db, id);
  await db.exec("SET ROLE service_role");
  await db.query(`UPDATE public.payments SET status = 'completed' WHERE id = $1`, [IDS.payment]);
  await db.exec("RESET ROLE");
});

test("DB-2 control: a money update is allowed when the payment has no reversal", async (t) => {
  const db = await setup(t);
  await db.exec("SET ROLE service_role");
  await db.query(`UPDATE public.payments SET amount = 1000.00 WHERE id = $1`, [IDS.payment]);
  await db.exec("RESET ROLE");
  const amount = await db.query(`SELECT amount::text AS amount FROM public.payments WHERE id = $1`, [IDS.payment]);
  assert.equal(amount.rows[0].amount, "1000.00");
});

// DB-2 (PR #436 gate round 3): the guard's existence check must not leak a
// permission error about payment_reversals to a caller who may update payments.
test("DB-2: an authenticated money update on a reversed payment gets the guard error, not a payment_reversals permission error", async (t) => {
  const db = await setup(t);
  await insertRequested(db);
  await db.exec("GRANT SELECT, UPDATE ON public.payments TO authenticated");
  await db.exec("SET ROLE authenticated");
  await expectError(
    db.query(`UPDATE public.payments SET amount = 1.00 WHERE id = $1`, [IDS.payment]),
    /immutable money columns/,
  );
  await db.exec("RESET ROLE");
});
