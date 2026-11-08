import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// BP-PAYMENT-REVERSAL-001: the reversal ledger enforces its own invariants in
// PostgreSQL, independent of the application. Runs in-process (no shared stack).
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261107120200_payment_reversal_ledger.sql",
);
const appliedAllocationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261107130000_payment_reversal_applied_requires_allocation.sql",
);
const insertGuardPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261108090000_payment_reversal_insert_and_note_guards.sql",
);
const sourceBindingPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20261108100000_payment_reversal_source_binding.sql",
);

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  org: "20000000-0000-0000-0000-000000000001",
  student: "40000000-0000-0000-0000-000000000001",
  otherStudent: "40000000-0000-0000-0000-000000000002",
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
    CREATE ROLE service_role;
    -- Supabase grants service_role ALL on new public tables by default; the
    -- migration must strip TRUNCATE from it, so the test reproduces that grant.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
    CREATE TABLE public.tenants (id UUID PRIMARY KEY);
    CREATE TABLE public.organizations (id UUID PRIMARY KEY);
    CREATE TABLE public.students (id UUID PRIMARY KEY);
    CREATE TABLE public.invoices (id UUID PRIMARY KEY);
    -- Stub of the columns the source-binding trigger reads from payments.
    CREATE TABLE public.payments (
      id UUID PRIMARY KEY,
      tenant_id UUID NOT NULL,
      student_id UUID NOT NULL,
      invoice_id UUID,
      amount DECIMAL(15,2) NOT NULL,
      payment_method VARCHAR(50) NOT NULL
    );
    INSERT INTO public.tenants VALUES ('${IDS.tenant}');
    INSERT INTO public.organizations VALUES ('${IDS.org}');
    INSERT INTO public.students VALUES ('${IDS.student}'), ('${IDS.otherStudent}');
    INSERT INTO public.invoices VALUES ('${IDS.invoice}');
    INSERT INTO public.payments VALUES
      ('${IDS.payment}', '${IDS.tenant}', '${IDS.student}', '${IDS.invoice}', 1234.56, 'cheque');
  `);
  await db.exec(await readFile(migrationPath, "utf8"));
  await db.exec(await readFile(appliedAllocationPath, "utf8"));
  await db.exec(await readFile(insertGuardPath, "utf8"));
  await db.exec(await readFile(sourceBindingPath, "utf8"));
  return db;
}

async function insertRequested(db, overrides = {}) {
  const row = {
    tenant_id: IDS.tenant,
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

test("ledger tables enable RLS and deny direct client access", async (t) => {
  const db = await setup(t);
  const rls = await db.query(`
    SELECT relname, relrowsecurity FROM pg_class
    WHERE relname IN ('payment_reversals','payment_reversal_allocations')
    ORDER BY relname`);
  assert.deepEqual(rls.rows, [
    { relname: "payment_reversal_allocations", relrowsecurity: true },
    { relname: "payment_reversals", relrowsecurity: true },
  ]);
  const policies = await db.query(`
    SELECT tablename, policyname FROM pg_policies
    WHERE tablename IN ('payment_reversals','payment_reversal_allocations')
    ORDER BY tablename`);
  assert.equal(policies.rows.length, 2);
});

test("a requester can never decide their own reversal (DB-level separation)", async (t) => {
  const db = await setup(t);
  await expectError(
    db.query(`INSERT INTO public.payment_reversals
      (tenant_id, payment_id, student_id, amount, currency, payment_method, reason,
       status, idempotency_key, request_digest, requested_by, decided_by, decided_at)
      VALUES ($1,$2,$3,'1234.56','KES','cheque','Returned','applied',$4,$5,$6,$6,now())`,
      [IDS.tenant, IDS.payment, IDS.student, `reversal:${IDS.payment}:self-1`, "b".repeat(64), IDS.preparer]),
    /payment_reversals_separation_check/,
  );
});

test("only one live reversal per payment; a rejected request does not block", async (t) => {
  const db = await setup(t);
  const first = await insertRequested(db);
  await expectError(
    insertRequested(db, { idempotency_key: `reversal:${IDS.payment}:cheque-2` }),
    /payment_reversals_one_live_per_payment/,
  );
  await db.query(
    `UPDATE public.payment_reversals SET status='rejected', decided_by=$2, decided_at=now(), decision_note='no'
     WHERE id=$1`,
    [first, IDS.approver],
  );
  const second = await insertRequested(db, { idempotency_key: `reversal:${IDS.payment}:cheque-3` });
  assert.ok(second);
});

test("a decision changes only the status fields; decided facts and rows are immutable", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  // The decision writes its status and its allocation in one transaction.
  await db.exec("BEGIN");
  await db.query(
    `UPDATE public.payment_reversals SET status='applied', decided_by=$2, decided_at=now() WHERE id=$1`,
    [id, IDS.approver],
  );
  await db.query(
    `INSERT INTO public.payment_reversal_allocations (tenant_id, reversal_id, invoice_id, amount)
     VALUES ($1,$2,$3,'1234.56')`,
    [IDS.tenant, id, IDS.invoice],
  );
  await db.exec("COMMIT");
  await expectError(
    db.query(`UPDATE public.payment_reversals SET amount = 1.00 WHERE id = $1`, [id]),
    /decided payment reversal is immutable/,
  );
  await expectError(db.query(`DELETE FROM public.payment_reversals WHERE id = $1`, [id]), /retained record/);
});

test("a forged applied row with no allocation is refused at commit", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  // The forged shape the database lens reproduced: status flips to applied
  // through a service_role write that never writes the allocation or decrement.
  await expectError(
    db.exec(`BEGIN;
      UPDATE public.payment_reversals SET status='applied', decided_by='${IDS.approver}', decided_at=now() WHERE id='${id}';
      COMMIT;`),
    /exactly one allocation equal to its amount/,
  );
  const after = await db.query(`SELECT status FROM public.payment_reversals WHERE id = $1`, [id]);
  assert.equal(after.rows[0].status, "requested");
});

test("an applied row whose allocation does not equal its amount is refused at commit", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await expectError(
    db.exec(`BEGIN;
      UPDATE public.payment_reversals SET status='applied', decided_by='${IDS.approver}', decided_at=now() WHERE id='${id}';
      INSERT INTO public.payment_reversal_allocations (tenant_id, reversal_id, invoice_id, amount)
        VALUES ('${IDS.tenant}', '${id}', '${IDS.invoice}', '1.00');
      COMMIT;`),
    /exactly one allocation equal to its amount/,
  );
});

test("a requested row cannot have its amount rewritten before decision", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await expectError(
    db.query(`UPDATE public.payment_reversals SET amount = 1.00 WHERE id = $1`, [id]),
    /facts are immutable/,
  );
});

test("allocation rows are append-only and reference only their reversal", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await applyRequested(db, id);
  await expectError(
    db.query(`UPDATE public.payment_reversal_allocations SET amount = 1 WHERE reversal_id = $1`, [id]),
    /retained record/,
  );
  await expectError(
    db.query(`DELETE FROM public.payment_reversal_allocations WHERE reversal_id = $1`, [id]),
    /retained record/,
  );
});

test("retained ledger tables refuse TRUNCATE from service_role and every other role", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await applyRequested(db, id);
  for (const role of ["anon", "authenticated", "service_role"]) {
    for (const table of ["payment_reversals", "payment_reversal_allocations"]) {
      const priv = await db.query(`SELECT has_table_privilege($1, $2, 'TRUNCATE') AS ok`, [
        role,
        `public.${table}`,
      ]);
      assert.equal(priv.rows[0].ok, false, `${role} must not hold TRUNCATE on ${table}`);
    }
  }
  await db.exec("SET ROLE service_role");
  try {
    await expectError(db.query(`TRUNCATE public.payment_reversal_allocations`), /permission denied/);
  } finally {
    await db.exec("RESET ROLE");
  }
  // The statement-level trigger also refuses a role that bypasses the privilege
  // check (the table owner), so the guard holds without the grant revocation.
  await expectError(db.query(`TRUNCATE public.payment_reversal_allocations`), /retained record \(TRUNCATE\)/);
  await expectError(db.query(`TRUNCATE public.payment_reversals CASCADE`), /retained record \(TRUNCATE\)/);
  const kept = await db.query(`SELECT count(*)::int AS n FROM public.payment_reversal_allocations`);
  assert.equal(kept.rows[0].n, 1);
});

test("an allocation cannot attach to a requested or rejected reversal", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  const attach = () =>
    db.query(
      `INSERT INTO public.payment_reversal_allocations (tenant_id, reversal_id, invoice_id, amount)
       VALUES ($1,$2,$3,'1234.56')`,
      [IDS.tenant, id, IDS.invoice],
    );
  await expectError(attach(), /requires an applied reversal/);
  await db.query(
    `UPDATE public.payment_reversals SET status='rejected', decided_by=$2, decided_at=now(), decision_note='no'
     WHERE id=$1`,
    [id, IDS.approver],
  );
  await expectError(attach(), /requires an applied reversal/);
  const kept = await db.query(`SELECT count(*)::int AS n FROM public.payment_reversal_allocations`);
  assert.equal(kept.rows[0].n, 0);
});

test("an applied reversal takes exactly one allocation, even against a second invoice", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await applyRequested(db, id);
  const secondInvoice = "80000000-0000-0000-0000-000000000002";
  await db.query(`INSERT INTO public.invoices VALUES ($1)`, [secondInvoice]);
  await expectError(
    db.query(
      `INSERT INTO public.payment_reversal_allocations (tenant_id, reversal_id, invoice_id, amount)
       VALUES ($1,$2,$3,'1.00')`,
      [IDS.tenant, id, secondInvoice],
    ),
    /exactly one allocation/,
  );
  const kept = await db.query(
    `SELECT count(*)::int AS n, sum(amount)::text AS total
       FROM public.payment_reversal_allocations WHERE reversal_id = $1`,
    [id],
  );
  assert.deepEqual(kept.rows[0], { n: 1, total: "1234.56" });
});

test("a requested reversal's decision note cannot be rewritten before the decision", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await expectError(
    db.query(`UPDATE public.payment_reversals SET decision_note = 'pre-approved' WHERE id = $1`, [id]),
    /may change a payment reversal/,
  );
  const after = await db.query(
    `SELECT status, decision_note FROM public.payment_reversals WHERE id = $1`,
    [id],
  );
  assert.deepEqual(after.rows[0], { status: "requested", decision_note: null });
});

test("the decision records its note, and the decided note is then fixed", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  await applyRequested(db, id);
  const after = await db.query(
    `SELECT status, decision_note FROM public.payment_reversals WHERE id = $1`,
    [id],
  );
  assert.deepEqual(after.rows[0], { status: "applied", decision_note: "Bank advice checked" });
  await expectError(
    db.query(`UPDATE public.payment_reversals SET decision_note = 'rewritten' WHERE id = $1`, [id]),
    /decided payment reversal is immutable/,
  );
});

test("a reversal must match the amount, method and student of its payment", async (t) => {
  const db = await setup(t);
  await expectError(insertRequested(db, { amount: "1.00" }), /must match the amount, method and student/);
  await expectError(
    insertRequested(db, { payment_method: "bank_transfer" }),
    /must match the amount, method and student/,
  );
  await expectError(
    insertRequested(db, { student_id: IDS.otherStudent }),
    /must match the amount, method and student/,
  );
  const kept = await db.query(`SELECT count(*)::int AS n FROM public.payment_reversals`);
  assert.equal(kept.rows[0].n, 0);
});

test("a reversal of a payment stored with different spacing or case still binds", async (t) => {
  const db = await setup(t);
  // The application stores the trimmed, lower-cased method (planManualReversal).
  await db.query(`UPDATE public.payments SET payment_method = ' Cheque ' WHERE id = $1`, [IDS.payment]);
  const id = await insertRequested(db);
  const row = await db.query(`SELECT status, payment_method FROM public.payment_reversals WHERE id = $1`, [id]);
  assert.deepEqual(row.rows[0], { status: "requested", payment_method: "cheque" });
});

test("an allocation must credit the invoice of its payment", async (t) => {
  const db = await setup(t);
  const id = await insertRequested(db);
  const otherInvoice = "80000000-0000-0000-0000-000000000002";
  await db.query(`INSERT INTO public.invoices VALUES ($1)`, [otherInvoice]);
  await db.exec("BEGIN");
  await db.query(
    `UPDATE public.payment_reversals SET status='applied', decided_by=$2, decided_at=now(), decision_note='Checked' WHERE id=$1`,
    [id, IDS.approver],
  );
  await expectError(
    db.query(
      `INSERT INTO public.payment_reversal_allocations (tenant_id, reversal_id, invoice_id, amount)
       VALUES ($1,$2,$3,'1234.56')`,
      [IDS.tenant, id, otherInvoice],
    ),
    /credit the invoice of its payment/,
  );
  await db.exec("ROLLBACK");
  const after = await db.query(
    `SELECT r.status, (SELECT count(*)::int FROM public.payment_reversal_allocations a WHERE a.reversal_id = r.id) AS n
       FROM public.payment_reversals r WHERE r.id = $1`,
    [id],
  );
  assert.deepEqual(after.rows[0], { status: "requested", n: 0 });
});
