import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, ".."),
  "20260826090000_finance_relation_coherence_materializations.sql",
);

const IDS = {
  tenant: "10000000-0000-0000-0000-000000000001",
  otherTenant: "10000000-0000-0000-0000-000000000002",
  org: "20000000-0000-0000-0000-000000000001",
  otherOrg: "20000000-0000-0000-0000-000000000002",
  crossTenantOrg: "20000000-0000-0000-0000-000000000003",
  profile: "30000000-0000-0000-0000-000000000001",
  student: "40000000-0000-0000-0000-000000000001",
  otherStudent: "40000000-0000-0000-0000-000000000002",
  crossTenantStudent: "40000000-0000-0000-0000-000000000003",
  year: "50000000-0000-0000-0000-000000000001",
  otherYear: "50000000-0000-0000-0000-000000000002",
  term: "60000000-0000-0000-0000-000000000001",
  fee: "70000000-0000-0000-0000-000000000001",
  invoice: "80000000-0000-0000-0000-000000000001",
  otherInvoice: "80000000-0000-0000-0000-000000000002",
  payment: "90000000-0000-0000-0000-000000000001",
  guardian: "a0000000-0000-0000-0000-000000000001",
  otherGuardian: "a0000000-0000-0000-0000-000000000002",
};

async function setup(options = {}) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;

    CREATE TABLE tenants (
      id uuid PRIMARY KEY,
      timezone text NOT NULL DEFAULT 'UTC'
    );
    CREATE TABLE profiles (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      email text,
      phone text
    );
    CREATE TABLE organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL
    );
    CREATE TABLE academic_years (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL
    );
    CREATE TABLE terms (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      academic_year_id uuid NOT NULL
    );
    CREATE TABLE students (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL,
      profile_id uuid,
      first_name text NOT NULL,
      last_name text NOT NULL,
      admission_number text NOT NULL,
      guardian_phone text,
      guardian_email text
    );
    CREATE TABLE guardians (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL
    );
    CREATE TABLE student_guardians (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      student_id uuid NOT NULL,
      guardian_id uuid NOT NULL
    );
    CREATE TABLE fee_structures (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid,
      academic_year_id uuid NOT NULL
    );
    CREATE TABLE invoices (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid,
      student_id uuid NOT NULL,
      academic_year_id uuid NOT NULL,
      term_id uuid,
      issue_date date NOT NULL,
      due_date date NOT NULL,
      subtotal numeric(15, 2) NOT NULL DEFAULT 0,
      discount_amount numeric(15, 2) DEFAULT 0,
      total_amount numeric(15, 2) NOT NULL,
      amount_paid numeric(15, 2) DEFAULT 0,
      balance numeric(15, 2),
      status varchar(50) NOT NULL,
      currency varchar(3),
      deleted_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE invoice_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      invoice_id uuid NOT NULL,
      fee_structure_id uuid,
      quantity integer DEFAULT 1,
      unit_price numeric(15, 2) NOT NULL,
      amount numeric(15, 2)
    );
    CREATE TABLE payments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      receipt_number varchar(100) NOT NULL,
      student_id uuid NOT NULL,
      invoice_id uuid,
      guardian_id uuid,
      amount numeric(15, 2) NOT NULL,
      payment_method varchar(50) NOT NULL,
      payment_reference varchar(255),
      phone_number varchar(20),
      payment_date date NOT NULL,
      processed_by uuid,
      status varchar(50) NOT NULL,
      notes text,
      metadata jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      currency varchar(3),
      organization_id uuid,
      deleted_at timestamptz
    );
    CREATE TABLE payment_allocations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid,
      payment_id uuid NOT NULL,
      invoice_id uuid NOT NULL,
      amount numeric(15, 2) NOT NULL
    );
    CREATE TABLE stripe_financial_effects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      payment_domain text NOT NULL,
      payment_id uuid NOT NULL,
      effect_type text NOT NULL,
      effect_id text NOT NULL,
      active_amount numeric NOT NULL DEFAULT 0,
      state text NOT NULL,
      provider_status text,
      last_event_id text NOT NULL
    );
    CREATE TABLE credit_notes (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      student_id uuid NOT NULL,
      refund_id uuid,
      amount numeric(15, 2) NOT NULL,
      currency varchar(3) NOT NULL,
      remaining_balance numeric(15, 2) NOT NULL,
      status text NOT NULL DEFAULT 'active',
      deleted_at timestamptz
    );
    CREATE TABLE refunds (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      payment_id uuid NOT NULL,
      student_id uuid NOT NULL,
      amount numeric(15, 2) NOT NULL,
      currency varchar(3) NOT NULL,
      refund_method text,
      status text NOT NULL,
      deleted_at timestamptz
    );
    CREATE TABLE credit_note_applications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid,
      credit_note_id uuid NOT NULL,
      invoice_id uuid NOT NULL,
      amount_applied numeric(15, 2) NOT NULL
    );
  `);
  if (options.beforeMigration) await options.beforeMigration(db);
  await db.exec(await readFile(migrationPath, "utf8"));
  if (options.skipStandardSeed) return db;
  await db.exec(`
    INSERT INTO tenants VALUES ('${IDS.tenant}'), ('${IDS.otherTenant}');
    INSERT INTO organizations VALUES
      ('${IDS.org}', '${IDS.tenant}'),
      ('${IDS.otherOrg}', '${IDS.tenant}'),
      ('${IDS.crossTenantOrg}', '${IDS.otherTenant}');
    INSERT INTO profiles VALUES
      ('${IDS.profile}', '${IDS.tenant}', 'payer@example.test', '+254700000001');
    INSERT INTO academic_years VALUES
      ('${IDS.year}', '${IDS.tenant}'),
      ('${IDS.otherYear}', '${IDS.tenant}');
    INSERT INTO terms VALUES
      ('${IDS.term}', '${IDS.tenant}', '${IDS.year}');
    INSERT INTO students VALUES
      ('${IDS.student}', '${IDS.tenant}', '${IDS.org}', '${IDS.profile}',
       'Ada', 'Okafor', 'A-1', '+254700000002', 'guardian@example.test'),
      ('${IDS.otherStudent}', '${IDS.tenant}', '${IDS.otherOrg}', NULL,
       'Kofi', 'Mensah', 'B-1', NULL, NULL),
      ('${IDS.crossTenantStudent}', '${IDS.otherTenant}',
       '${IDS.crossTenantOrg}', NULL, 'Amina', 'Diallo', 'C-1', NULL, NULL);
    INSERT INTO guardians VALUES
      ('${IDS.guardian}', '${IDS.tenant}'),
      ('${IDS.otherGuardian}', '${IDS.tenant}');
    INSERT INTO student_guardians (tenant_id, student_id, guardian_id) VALUES
      ('${IDS.tenant}', '${IDS.student}', '${IDS.guardian}');
    INSERT INTO fee_structures VALUES
      ('${IDS.fee}', '${IDS.tenant}', '${IDS.org}', '${IDS.year}');
    INSERT INTO invoices (
      id, tenant_id, organization_id, student_id, academic_year_id, term_id,
      issue_date, due_date, subtotal, discount_amount, total_amount,
      amount_paid, balance, status, currency
    ) VALUES
      ('${IDS.invoice}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}',
       '${IDS.year}', '${IDS.term}', '2026-08-01', '2099-08-31',
       100, 0, 100, 0, 100, 'pending', 'KES'),
      ('${IDS.otherInvoice}', '${IDS.tenant}', '${IDS.otherOrg}',
       '${IDS.otherStudent}', '${IDS.year}', NULL, '2026-08-01', '2099-08-31',
       100, 0, 100, 0, 100, 'pending', 'KES');
    INSERT INTO invoice_items (
      tenant_id, invoice_id, fee_structure_id, quantity, unit_price, amount
    ) VALUES ('${IDS.tenant}', '${IDS.invoice}', '${IDS.fee}', 1, 100, 100);
    INSERT INTO payments (
      id, tenant_id, receipt_number, student_id, invoice_id, guardian_id,
      amount, payment_method, payment_reference, payment_date, status,
      metadata, currency, organization_id
    ) VALUES (
      '${IDS.payment}', '${IDS.tenant}', 'REC-1', '${IDS.student}',
      '${IDS.invoice}', '${IDS.guardian}', 40, 'stripe', 'pi_1',
      '2026-08-20', 'pending', '{}', 'KES', '${IDS.org}'
    );
  `);
  return db;
}

async function scalar(db, sql) {
  const result = await db.query(sql);
  return result.rows[0]?.value;
}

async function rejectsRelation(db, sql, message) {
  await assert.rejects(() => db.query(sql), /relation mismatch/, message);
}

test("#R124 generated invoice balance becomes plain and is reconciled exactly", async () => {
  const legacy = {
    tenant: "10000000-0000-4000-8000-000000000090",
    org: "20000000-0000-4000-8000-000000000090",
    student: "40000000-0000-4000-8000-000000000090",
    year: "50000000-0000-4000-8000-000000000090",
    invoice: "80000000-0000-4000-8000-000000000090",
  };
  const db = await setup({
    skipStandardSeed: true,
    beforeMigration: async (client) => {
      await client.exec(`ALTER TABLE invoices DROP COLUMN balance;
        ALTER TABLE invoices ADD COLUMN balance numeric(15, 2)
          GENERATED ALWAYS AS (
            total_amount + COALESCE(amount_paid, 0)
          ) STORED;
        INSERT INTO tenants (id) VALUES ('${legacy.tenant}');
        INSERT INTO organizations (id, tenant_id)
        VALUES ('${legacy.org}', '${legacy.tenant}');
        INSERT INTO academic_years (id, tenant_id)
        VALUES ('${legacy.year}', '${legacy.tenant}');
        INSERT INTO students (
          id, tenant_id, organization_id, first_name, last_name,
          admission_number
        ) VALUES (
          '${legacy.student}', '${legacy.tenant}', '${legacy.org}',
          'Legacy', 'Balance', 'LEGACY-BALANCE-90'
        );
        INSERT INTO invoices (
          id, tenant_id, organization_id, student_id, academic_year_id,
          issue_date, due_date, subtotal, discount_amount, total_amount,
          amount_paid, status, currency
        ) VALUES (
          '${legacy.invoice}', '${legacy.tenant}', '${legacy.org}',
          '${legacy.student}', '${legacy.year}', '2026-08-01', '2099-08-31',
          100, 0, 100, 20, 'partial', 'KES'
        )`);
      assert.equal(
        await scalar(client, `SELECT attribute.attgenerated AS value
          FROM pg_catalog.pg_attribute AS attribute
          JOIN pg_catalog.pg_class AS relation
            ON relation.oid=attribute.attrelid
          JOIN pg_catalog.pg_namespace AS namespace
            ON namespace.oid=relation.relnamespace
          WHERE namespace.nspname='public' AND relation.relname='invoices'
            AND attribute.attname='balance'`),
        "s",
      );
      assert.equal(
        await scalar(client, `SELECT balance::text AS value FROM invoices
          WHERE id='${legacy.invoice}'`),
        "120.00",
        "the fixture must begin with a generated, contradictory baseline",
      );
    },
  });
  try {
    assert.equal(
      await scalar(db, `SELECT attribute.attgenerated AS value
        FROM pg_catalog.pg_attribute AS attribute
        JOIN pg_catalog.pg_class AS relation
          ON relation.oid=attribute.attrelid
        JOIN pg_catalog.pg_namespace AS namespace
          ON namespace.oid=relation.relnamespace
        WHERE namespace.nspname='public' AND relation.relname='invoices'
          AND attribute.attname='balance'`),
      "",
      "R124 must leave the canonical writer-maintained plain Decimal",
    );
    assert.equal(
      await scalar(db, `SELECT balance::text AS value FROM invoices
        WHERE id='${legacy.invoice}'`),
      "80.00",
      "existing generated or plain rows must reconcile to total minus paid",
    );
    await db.exec(`UPDATE invoices SET balance=75
      WHERE id='${legacy.invoice}'`);
    assert.equal(
      await scalar(db, `SELECT balance::text AS value FROM invoices
        WHERE id='${legacy.invoice}'`),
      "75.00",
      "production writers must be able to assign the plain balance column",
    );
  } finally {
    await db.close();
  }
});

test("#R124 plain invoice balance remains writable and is reconciled exactly", async () => {
  const legacy = {
    tenant: "10000000-0000-4000-8000-000000000091",
    org: "20000000-0000-4000-8000-000000000091",
    student: "40000000-0000-4000-8000-000000000091",
    year: "50000000-0000-4000-8000-000000000091",
    invoice: "80000000-0000-4000-8000-000000000091",
  };
  const db = await setup({
    skipStandardSeed: true,
    beforeMigration: async (client) => {
      await client.exec(`INSERT INTO tenants (id) VALUES ('${legacy.tenant}');
        INSERT INTO organizations (id, tenant_id)
        VALUES ('${legacy.org}', '${legacy.tenant}');
        INSERT INTO academic_years (id, tenant_id)
        VALUES ('${legacy.year}', '${legacy.tenant}');
        INSERT INTO students (
          id, tenant_id, organization_id, first_name, last_name,
          admission_number
        ) VALUES (
          '${legacy.student}', '${legacy.tenant}', '${legacy.org}',
          'Plain', 'Balance', 'PLAIN-BALANCE-91'
        );
        INSERT INTO invoices (
          id, tenant_id, organization_id, student_id, academic_year_id,
          issue_date, due_date, subtotal, discount_amount, total_amount,
          amount_paid, balance, status, currency
        ) VALUES (
          '${legacy.invoice}', '${legacy.tenant}', '${legacy.org}',
          '${legacy.student}', '${legacy.year}', '2026-08-01', '2099-08-31',
          100, 0, 100, 20, 120, 'partial', 'KES'
        )`);
      assert.equal(
        await scalar(client, `SELECT attribute.attgenerated AS value
          FROM pg_catalog.pg_attribute AS attribute
          JOIN pg_catalog.pg_class AS relation
            ON relation.oid=attribute.attrelid
          JOIN pg_catalog.pg_namespace AS namespace
            ON namespace.oid=relation.relnamespace
          WHERE namespace.nspname='public' AND relation.relname='invoices'
            AND attribute.attname='balance'`),
        "",
      );
    },
  });
  try {
    assert.equal(
      await scalar(db, `SELECT attribute.attgenerated AS value
        FROM pg_catalog.pg_attribute AS attribute
        JOIN pg_catalog.pg_class AS relation
          ON relation.oid=attribute.attrelid
        JOIN pg_catalog.pg_namespace AS namespace
          ON namespace.oid=relation.relnamespace
        WHERE namespace.nspname='public' AND relation.relname='invoices'
          AND attribute.attname='balance'`),
      "",
      "the conditional conversion must leave an already-plain column alone",
    );
    assert.equal(
      await scalar(db, `SELECT balance::text AS value FROM invoices
        WHERE id='${legacy.invoice}'`),
      "80.00",
      "a stale plain balance must be reconciled by the same exact backfill",
    );
    await db.exec(`UPDATE invoices SET balance=75
      WHERE id='${legacy.invoice}'`);
    assert.equal(
      await scalar(db, `SELECT balance::text AS value FROM invoices
        WHERE id='${legacy.invoice}'`),
      "75.00",
    );
  } finally {
    await db.close();
  }
});

test("#R124 coherent reminder/receipt materializations publish the exact row", async () => {
  const db = await setup();
  try {
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      true,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      true,
    );
    const reminder = await scalar(db, `SELECT
      public.materialize_finance_reminder_invoice(
        '${IDS.invoice}', '${IDS.tenant}') AS value`);
    const receipt = await scalar(db, `SELECT
      public.materialize_finance_receipt_payment(
        '${IDS.payment}', '${IDS.tenant}') AS value`);
    assert.equal(reminder.id, IDS.invoice);
    assert.equal(reminder.student.organization_id, IDS.org);
    assert.equal(receipt.id, IDS.payment);
    assert.equal(receipt.student.admission_number, "A-1");
  } finally {
    await db.close();
  }
});

test("#R124 same-tenant org/year/term/item mutations fail the invoice cohort closed", async () => {
  const db = await setup();
  try {
    const probe = () => rejectsRelation(db, `SELECT
      public.materialize_finance_reminder_invoice(
        '${IDS.invoice}', '${IDS.tenant}')`, "invoice poison must reject");

    await db.exec(`UPDATE invoices SET organization_id='${IDS.otherOrg}'
      WHERE id='${IDS.invoice}'`);
    await probe();
    await db.exec(`UPDATE invoices SET organization_id='${IDS.org}'
      WHERE id='${IDS.invoice}'`);

    await db.exec(`UPDATE terms SET academic_year_id='${IDS.otherYear}'
      WHERE id='${IDS.term}'`);
    await probe();
    await db.exec(`UPDATE terms SET academic_year_id='${IDS.year}'
      WHERE id='${IDS.term}'`);

    await db.exec(`UPDATE invoice_items SET tenant_id='${IDS.otherTenant}'
      WHERE invoice_id='${IDS.invoice}'`);
    await probe();
    await db.exec(`UPDATE invoice_items SET tenant_id='${IDS.tenant}'
      WHERE invoice_id='${IDS.invoice}'`);

    await db.exec(`UPDATE fee_structures SET organization_id='${IDS.otherOrg}'
      WHERE id='${IDS.fee}'`);
    await probe();
    await db.exec(`UPDATE fee_structures SET organization_id='${IDS.org}'
      WHERE id='${IDS.fee}'`);
    assert.equal((await scalar(db, `SELECT
      public.materialize_finance_reminder_invoice(
        '${IDS.invoice}', '${IDS.tenant}') AS value`)).id, IDS.invoice);
  } finally {
    await db.close();
  }
});

test("#R124 invoice scalar, lifecycle, and line-item equations fail closed", async () => {
  const db = await setup();
  try {
    const coherent = () => scalar(db, `SELECT
      public.finance_invoice_core_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`);
    const rejectReminder = () => rejectsRelation(db, `SELECT
      public.materialize_finance_reminder_invoice(
        '${IDS.invoice}', '${IDS.tenant}')`,
    "scalar invoice poison must not materialize");

    for (const mutation of [
      "amount_paid=150, balance=-50, status='paid'",
      "amount_paid=50, balance=100, status='paid'",
      "amount_paid=0, balance=100, status='paid'",
      "subtotal=110, discount_amount=0, total_amount=100",
      "subtotal=100, discount_amount=-1, total_amount=101, balance=101",
      "subtotal=100, discount_amount=101, total_amount=-1, balance=-1",
    ]) {
      await db.exec(`UPDATE invoices SET ${mutation}
        WHERE id='${IDS.invoice}'`);
      assert.equal(await coherent(), false, mutation);
      await rejectReminder();
      await db.exec(`UPDATE invoices SET subtotal=100, discount_amount=0,
        total_amount=100, amount_paid=0, balance=100, status='pending'
        WHERE id='${IDS.invoice}'`);
    }

    await db.exec(`UPDATE invoice_items SET amount=99
      WHERE invoice_id='${IDS.invoice}'`);
    assert.equal(await coherent(), false, "line amount must equal quantity × unit price");
    await db.exec(`UPDATE invoice_items SET amount=100, quantity=0
      WHERE invoice_id='${IDS.invoice}'`);
    assert.equal(await coherent(), false, "line quantity must be positive");
    await db.exec(`UPDATE invoice_items SET quantity=1, amount=90,
      unit_price=90 WHERE invoice_id='${IDS.invoice}'`);
    assert.equal(await coherent(), false, "subtotal must equal the exact line sum");
    await db.exec(`UPDATE invoice_items SET quantity=NULL, unit_price=100,
      amount=100 WHERE invoice_id='${IDS.invoice}'`);
    assert.equal(await coherent(), true, "a null quantity uses the schema default of one");
    await db.exec(`UPDATE invoice_items SET amount=NULL
      WHERE invoice_id='${IDS.invoice}'`);
    assert.equal(await coherent(), false, "a null line amount is never authoritative");
    await db.exec(`UPDATE invoice_items SET quantity=1, unit_price=100,
      amount=100 WHERE invoice_id='${IDS.invoice}'`);

    await db.exec(`UPDATE invoices SET subtotal=0, discount_amount=0,
      total_amount=0, amount_paid=0, balance=0, status='pending'
      WHERE id='${IDS.invoice}';
      UPDATE invoice_items SET quantity=1, unit_price=0, amount=0
      WHERE invoice_id='${IDS.invoice}'`);
    for (const zeroTotalStatus of [
      "draft",
      "pending",
      "overdue",
      "cancelled",
      "refunded",
      "paid",
    ]) {
      await db.exec(`UPDATE invoices SET status='${zeroTotalStatus}'
        WHERE id='${IDS.invoice}'`);
      assert.equal(
        await coherent(),
        true,
        `${zeroTotalStatus} preserves an exact zero-total invoice`,
      );
    }
    await db.exec(`UPDATE invoices SET subtotal=100, discount_amount=0,
      total_amount=100, amount_paid=0, balance=100, status='pending'
      WHERE id='${IDS.invoice}';
      UPDATE invoice_items SET quantity=1, unit_price=100, amount=100
      WHERE invoice_id='${IDS.invoice}'`);

    for (const zeroStatus of [
      "draft",
      "pending",
      "overdue",
      "cancelled",
      "refunded",
    ]) {
      await db.exec(`UPDATE invoices SET amount_paid=0, balance=100,
        status='${zeroStatus}' WHERE id='${IDS.invoice}'`);
      assert.equal(
        await coherent(),
        true,
        `${zeroStatus} is an authoritative zero-paid lifecycle state`,
      );
    }
    await db.exec(`UPDATE invoices SET amount_paid=50, balance=50,
      status='cancelled' WHERE id='${IDS.invoice}'`);
    assert.equal(await coherent(), false, "terminal status cannot hide partial cash");
    await db.exec(`UPDATE invoices SET amount_paid=0, balance=100,
      status='pending' WHERE id='${IDS.invoice}'`);
    assert.equal(await coherent(), true);
  } finally {
    await db.close();
  }
});

test("#R124 guardian/direct/allocation mutations fail payment and parent invoice reads", async () => {
  const db = await setup();
  try {
    const receiptProbe = () => rejectsRelation(db, `SELECT
      public.materialize_finance_receipt_payment(
        '${IDS.payment}', '${IDS.tenant}')`, "payment poison must reject");

    await db.exec(`UPDATE payments SET guardian_id='${IDS.otherGuardian}'
      WHERE id='${IDS.payment}'`);
    await receiptProbe();
    await db.exec(`UPDATE payments SET guardian_id='${IDS.guardian}'
      WHERE id='${IDS.payment}'`);

    await db.exec(`UPDATE payments SET organization_id='${IDS.otherOrg}'
      WHERE id='${IDS.payment}'`);
    await receiptProbe();
    await db.exec(`UPDATE payments SET organization_id='${IDS.org}'
      WHERE id='${IDS.payment}'`);

    await db.exec(`UPDATE payments SET invoice_id='${IDS.otherInvoice}'
      WHERE id='${IDS.payment}'`);
    await receiptProbe();
    await db.exec(`UPDATE payments SET invoice_id='${IDS.invoice}'
      WHERE id='${IDS.payment}'`);

    await db.exec(`INSERT INTO payment_allocations
      (tenant_id, payment_id, invoice_id, amount) VALUES
      ('${IDS.tenant}', '${IDS.payment}', '${IDS.otherInvoice}', 1)`);
    await receiptProbe();
    await db.exec(`DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}'`);

    await db.exec(`UPDATE payments SET student_id='${IDS.otherStudent}'
      WHERE id='${IDS.payment}'`);
    await rejectsRelation(db, `SELECT
      public.materialize_finance_reminder_invoice(
        '${IDS.invoice}', '${IDS.tenant}')`, "child payment poison must reject invoice");
  } finally {
    await db.close();
  }
});

test("#R124 metadata-only allocations retain exact student and currency ownership", async () => {
  const db = await setup();
  try {
    const bad = "90000000-0000-4000-8000-000000000099";
    await db.exec(`UPDATE invoices SET amount_paid=100, balance=0, status='paid'
      WHERE id='${IDS.invoice}';
      INSERT INTO payments (
        id, tenant_id, receipt_number, student_id, invoice_id, amount,
        payment_method, payment_date, status, metadata, currency, organization_id
      ) VALUES (
        '${bad}', '${IDS.tenant}', 'REC-META-BAD', '${IDS.otherStudent}', NULL,
        100, 'cash', '2026-08-20', 'completed', jsonb_build_object(
          'invoice_allocations', jsonb_build_array(jsonb_build_object(
            'invoice_id', '${IDS.invoice}', 'amount', '100.00'
          ))
        ), 'USD', '${IDS.otherOrg}'
      )`);
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${bad}', '${IDS.tenant}') AS value`),
      false,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      false,
    );
    await rejectsRelation(db, `SELECT public.materialize_finance_receipt_payment(
      '${bad}', '${IDS.tenant}')`,
    "metadata allocation cannot cross student/currency ownership");
  } finally {
    await db.close();
  }
});

test("#R124 clean settlement credits once; relation poison quarantines captured cash once", async () => {
  const db = await setup();
  try {
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}',
        '{"provider":"stripe","provider_receipt":"ch_1"}', now()) AS value`),
      "settled",
    );
    const clean = await db.query(`SELECT payment.status, invoice.amount_paid,
      (SELECT count(*) FROM payment_allocations WHERE payment_id=payment.id) allocations
      FROM payments AS payment JOIN invoices AS invoice
        ON invoice.id=payment.invoice_id WHERE payment.id='${IDS.payment}'`);
    assert.deepEqual(clean.rows[0], {
      status: "completed",
      amount_paid: "40.00",
      allocations: 1,
    });
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "settled",
    );

    await db.exec(`UPDATE payments SET status='pending', invoice_id='${IDS.invoice}',
      student_id='${IDS.student}', organization_id='${IDS.otherOrg}', metadata='{}'
      WHERE id='${IDS.payment}';
      UPDATE invoices SET amount_paid=0, balance=100, status='pending'
      WHERE id='${IDS.invoice}';
      DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}',
        '{"provider":"stripe","provider_receipt":"ch_poison"}', now()) AS value`),
      "quarantined",
    );
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "quarantined",
    );
    const quarantined = await db.query(`SELECT status, invoice_id,
      metadata->>'needs_review' needs_review,
      metadata->>'review_reason' review_reason,
      metadata->>'original_invoice_id' original_invoice_id,
      metadata->>'provider_receipt' provider_receipt,
      (SELECT count(*) FROM payment_allocations WHERE payment_id=payments.id) allocations
      FROM payments WHERE id='${IDS.payment}'`);
    assert.deepEqual(quarantined.rows[0], {
      status: "completed",
      invoice_id: null,
      needs_review: "true",
      review_reason: "financial_relation_mismatch",
      original_invoice_id: IDS.invoice,
      provider_receipt: "ch_poison",
      allocations: 0,
    });
    assert.equal(
      await scalar(db, `SELECT amount_paid AS value FROM invoices
        WHERE id='${IDS.invoice}'`),
      "0.00",
    );
  } finally {
    await db.close();
  }
});

test("#R124 pending direct poison cannot detach while an unexplained invoice credit survives", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET status='pending',
      organization_id='${IDS.otherOrg}', metadata='{}'
      WHERE id='${IDS.payment}';
      UPDATE invoices SET amount_paid=40, balance=60, status='partial'
      WHERE id='${IDS.invoice}';
      DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}'`);

    await assert.rejects(
      () => db.query(`SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"mpesa"}', now())`),
      /captured fee direct-credit reversal was not exact/,
    );
    assert.deepEqual(
      (await db.query(`SELECT status, invoice_id,
        metadata->>'needs_review' needs_review FROM payments
        WHERE id='${IDS.payment}'`)).rows[0],
      { status: "pending", invoice_id: IDS.invoice, needs_review: null },
      "the failed proof must roll back the attempted unlink and quarantine",
    );
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "40.00", balance: "60.00", status: "partial" },
      "unknown invoice cash cannot be silently orphaned",
    );
  } finally {
    await db.close();
  }
});

test("#R124 completed direct and table relation poison reverse their own cash before detach", async () => {
  for (const representation of ["direct", "table"]) {
    const db = await setup();
    try {
      await db.exec(`UPDATE payments SET status='completed',
        organization_id='${IDS.otherOrg}', metadata=jsonb_build_object(
          'needs_review', true,
          'quarantine_kind', 'captured_cash',
          'review_reason', 'legacy_relation_poison'
        ) WHERE id='${IDS.payment}';
        UPDATE invoices SET amount_paid=40, balance=60, status='partial'
        WHERE id='${IDS.invoice}';
        DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}';
        ${representation === "table"
          ? `INSERT INTO payment_allocations (
               tenant_id, payment_id, invoice_id, amount
             ) VALUES (
               '${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 40
             )`
          : ""}`);
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        false,
        `${representation} seed must be a real relation poison`,
      );

      assert.equal(
        await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
          '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
        "quarantined",
      );
      assert.deepEqual(
        (await db.query(`SELECT invoice_id,
          metadata->>'original_invoice_id' original_invoice_id,
          (SELECT count(*)::int FROM payment_allocations
            WHERE payment_id=payments.id) allocations
          FROM payments WHERE id='${IDS.payment}'`)).rows[0],
        {
          invoice_id: null,
          original_invoice_id: IDS.invoice,
          allocations: 0,
        },
      );
      assert.deepEqual(
        (await db.query(`SELECT amount_paid::text, balance::text, status
          FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
        { amount_paid: "0.00", balance: "100.00", status: "pending" },
        `${representation} cash must be neutralized atomically`,
      );
      assert.equal(
        await scalar(db, `SELECT public.finance_invoice_is_coherent(
          '${IDS.invoice}', '${IDS.tenant}') AS value`),
        true,
      );
    } finally {
      await db.close();
    }
  }
});

test("#R124 stale pending review debt cannot reverse a later exact capture", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET metadata =
      '{"needs_review":true,"review_reason":"provider status unknown after 5 retries","cleanup_retries":5}'
      WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"mpesa"}', now())
        AS value`),
      "settled",
    );
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"mpesa"}', now())
        AS value`),
      "settled",
    );
    const payment = (await db.query(`SELECT invoice_id,
      metadata->>'needs_review' needs_review,
      (SELECT count(*)::int FROM payment_allocations
        WHERE payment_id=payments.id) allocations
      FROM payments WHERE id='${IDS.payment}'`)).rows[0];
    assert.deepEqual(payment, {
      invoice_id: IDS.invoice,
      needs_review: null,
      allocations: 1,
    });
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "40.00", balance: "60.00", status: "partial" },
    );
  } finally {
    await db.close();
  }
});

test("#R124 an already-reviewed poisoned replay is detached before quarantine ACK", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE invoices SET amount_paid=40, balance=60,
      status='partial' WHERE id='${IDS.invoice}';
      UPDATE payments SET status='completed',
      metadata='{"needs_review":true,"quarantine_kind":"captured_cash","review_reason":"legacy_poison"}',
      invoice_id='${IDS.invoice}' WHERE id='${IDS.payment}';
      INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
      VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 40)`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "quarantined",
    );
    const row = await db.query(`SELECT invoice_id,
      metadata->>'needs_review' needs_review,
      metadata->>'quarantine_kind' quarantine_kind,
      metadata->>'review_reason' review_reason,
      (SELECT count(*)::int FROM payment_allocations
        WHERE payment_id=payments.id) allocations
      FROM payments WHERE id='${IDS.payment}'`);
    assert.deepEqual(row.rows[0], {
      invoice_id: null,
      needs_review: "true",
      quarantine_kind: "captured_cash",
      review_reason: "legacy_poison",
      allocations: 0,
    });
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "0.00", balance: "100.00", status: "pending" },
      "quarantine must reverse the exact durable invoice credit",
    );
  } finally {
    await db.close();
  }
});

test("#R124 quarantine cannot debit invoice credit owned by another allocation", async () => {
  const db = await setup();
  try {
    const corrupt = "90000000-0000-0000-0000-000000000007";
    await db.exec(`UPDATE invoices SET amount_paid=40, balance=60,
      status='partial' WHERE id='${IDS.invoice}';
      UPDATE payments SET status='completed' WHERE id='${IDS.payment}';
      INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
      VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 40);
      INSERT INTO payments (
        id, tenant_id, receipt_number, student_id, invoice_id, guardian_id,
        amount, payment_method, payment_reference, payment_date, status,
        metadata, currency, organization_id
      ) VALUES (
        '${corrupt}', '${IDS.tenant}', 'REC-CORRUPT', '${IDS.student}',
        '${IDS.invoice}', '${IDS.guardian}', 40, 'mpesa', 'corrupt-ref',
        '2026-08-20', 'completed',
        '{"needs_review":true,"quarantine_kind":"captured_cash","review_reason":"legacy_poison"}',
        'KES', '${IDS.org}'
      );
      INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
      VALUES ('${IDS.tenant}', '${corrupt}', '${IDS.invoice}', 40)`);
    await assert.rejects(
      () => db.query(`SELECT public.settle_mobile_money_fee_payment(
        '${corrupt}', '${IDS.tenant}', '{}', now())`),
      /captured fee allocation reversal was not exact/,
    );
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "40.00", balance: "60.00", status: "partial" },
    );
    assert.equal(
      await scalar(db, `SELECT count(*)::int AS value FROM payment_allocations
        WHERE invoice_id='${IDS.invoice}'`),
      2,
    );
    assert.equal(
      await scalar(db, `SELECT invoice_id AS value FROM payments
        WHERE id='${corrupt}'`),
      IDS.invoice,
    );
  } finally {
    await db.close();
  }
});

test("#R124 quarantine preserves an allocationless direct payment credit", async () => {
  const db = await setup();
  try {
    const corrupt = "90000000-0000-0000-0000-000000000008";
    await db.exec(`UPDATE invoices SET amount_paid=80, balance=20,
      status='partial' WHERE id='${IDS.invoice}';
      UPDATE payments SET status='completed' WHERE id='${IDS.payment}';
      INSERT INTO payments (
        id, tenant_id, receipt_number, student_id, invoice_id, guardian_id,
        amount, payment_method, payment_reference, payment_date, status,
        metadata, currency, organization_id
      ) VALUES (
        '${corrupt}', '${IDS.tenant}', 'REC-CORRUPT-DIRECT', '${IDS.student}',
        '${IDS.invoice}', '${IDS.guardian}', 40, 'mpesa', 'corrupt-direct-ref',
        '2026-08-20', 'completed',
        '{"needs_review":true,"quarantine_kind":"captured_cash","review_reason":"legacy_poison"}',
        'KES', '${IDS.org}'
      );
      INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
      VALUES ('${IDS.tenant}', '${corrupt}', '${IDS.invoice}', 40)`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${corrupt}', '${IDS.tenant}', '{}', now()) AS value`),
      "quarantined",
    );
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "40.00", balance: "60.00", status: "partial" },
    );
    assert.equal(
      await scalar(db, `SELECT count(*)::int AS value FROM payment_allocations
        WHERE payment_id='${corrupt}'`),
      0,
    );
    assert.equal(
      await scalar(db, `SELECT invoice_id AS value FROM payments
        WHERE id='${corrupt}'`),
      null,
    );
  } finally {
    await db.close();
  }
});

test("#R124 quarantine preserves metadata and credit-note neighbors", async () => {
  for (const neighbor of ["metadata", "credit_note"]) {
    const db = await setup();
    try {
      const target = neighbor === "metadata"
        ? "90000000-0000-4000-8000-000000000061"
        : "90000000-0000-4000-8000-000000000062";
      await db.exec(`UPDATE invoices SET amount_paid=100, balance=0,
        status='paid' WHERE id='${IDS.invoice}';
        UPDATE payments SET status='completed', amount=40,
          metadata=${neighbor === "metadata"
            ? `jsonb_build_object('invoice_allocations', jsonb_build_array(
                jsonb_build_object('invoice_id', '${IDS.invoice}',
                  'amount', '40.00')))`
            : "'{}'::jsonb"}
        WHERE id='${IDS.payment}';
        INSERT INTO payments (
          id, tenant_id, receipt_number, student_id, invoice_id, guardian_id,
          amount, payment_method, payment_reference, payment_date, status,
          metadata, currency, organization_id
        ) VALUES (
          '${target}', '${IDS.tenant}', 'REC-REVIEW-NEIGHBOR', '${IDS.student}',
          '${IDS.invoice}', '${IDS.guardian}', 60, 'mpesa',
          'review-neighbor-${neighbor}', '2026-08-20', 'completed',
          '{"needs_review":true,"quarantine_kind":"captured_cash","review_reason":"legacy_poison"}',
          'KES', '${IDS.org}'
        );
        INSERT INTO payment_allocations (
          tenant_id, payment_id, invoice_id, amount
        ) VALUES ('${IDS.tenant}', '${target}', '${IDS.invoice}', 60);
        ${neighbor === "credit_note"
          ? `UPDATE payments SET status='pending' WHERE id='${IDS.payment}';
             INSERT INTO credit_notes (
               id, tenant_id, student_id, amount, currency, remaining_balance,
               status
             ) VALUES (
               'b0000000-0000-4000-8000-000000000040', '${IDS.tenant}',
               '${IDS.student}', 40, 'KES', 0, 'used'
             );
             INSERT INTO credit_note_applications (
               tenant_id, credit_note_id, invoice_id, amount_applied
             ) VALUES (
               '${IDS.tenant}', 'b0000000-0000-4000-8000-000000000040',
               '${IDS.invoice}', 40
             )`
          : ""}`);

      assert.equal(
        await scalar(db, `SELECT public.finance_invoice_is_coherent(
          '${IDS.invoice}', '${IDS.tenant}') AS value`),
        true,
        `${neighbor} seed must be a valid neighboring constituent`,
      );
      assert.equal(
        await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
          '${target}', '${IDS.tenant}', '{}', now()) AS value`),
        "quarantined",
      );
      assert.deepEqual(
        (await db.query(`SELECT amount_paid::text, balance::text, status
          FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
        { amount_paid: "40.00", balance: "60.00", status: "partial" },
      );
      assert.equal(
        await scalar(db, `SELECT count(*)::int AS value
          FROM payment_allocations WHERE payment_id='${target}'`),
        0,
      );
      if (neighbor === "metadata") {
        assert.equal(
          await scalar(db, `SELECT public.finance_payment_is_coherent(
            '${IDS.payment}', '${IDS.tenant}') AS value`),
          true,
        );
      } else {
        assert.equal(
          await scalar(db, `SELECT count(*)::int AS value
            FROM credit_note_applications
            WHERE invoice_id='${IDS.invoice}'`),
          1,
        );
      }
    } finally {
      await db.close();
    }
  }
});

test("#R124 credit-note assets and processed sources reconcile as one exact cohort", async () => {
  const db = await setup();
  try {
    const note = "b0000000-0000-4000-8000-000000000071";
    const sourcePayment = "90000000-0000-4000-8000-000000000071";
    const refund = "c0000000-0000-4000-8000-000000000071";
    await db.exec(`UPDATE invoices SET amount_paid=40, balance=60,
      status='partial' WHERE id='${IDS.invoice}';
      INSERT INTO payments (
        id, tenant_id, receipt_number, student_id, invoice_id, guardian_id,
        amount, payment_method, payment_reference, payment_date, status,
        metadata, currency, organization_id
      ) VALUES (
        '${sourcePayment}', '${IDS.tenant}', 'REC-CREDIT-SOURCE',
        '${IDS.student}', NULL, '${IDS.guardian}', 100, 'cash',
        'credit-source-71', '2026-08-20', 'completed', '{}', 'KES', '${IDS.org}'
      );
      INSERT INTO refunds (
        id, tenant_id, payment_id, student_id, amount, currency,
        refund_method, status
      ) VALUES (
        '${refund}', '${IDS.tenant}', '${sourcePayment}', '${IDS.student}',
        40, 'KES', 'credit_note', 'processed'
      );
      INSERT INTO credit_notes (
        id, tenant_id, student_id, refund_id, amount, currency,
        remaining_balance, status
      ) VALUES (
        '${note}', '${IDS.tenant}', '${IDS.student}', '${refund}', 40, 'KES',
        0, 'used'
      );
      INSERT INTO credit_note_applications (
        tenant_id, credit_note_id, invoice_id, amount_applied
      ) VALUES ('${IDS.tenant}', '${note}', '${IDS.invoice}', 40)`);

    const noteIsCoherent = () => scalar(db, `SELECT
      public.finance_credit_note_is_coherent(
        '${note}', '${IDS.tenant}'
      ) AS value`);
    assert.equal(await noteIsCoherent(), true);
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      true,
    );

    for (const mutation of [
      `tenant_id='${IDS.otherTenant}'`,
      `student_id='${IDS.otherStudent}'`,
      "amount=39",
      "currency='USD'",
      "status='approved'",
    ]) {
      await db.exec(`UPDATE refunds SET ${mutation} WHERE id='${refund}'`);
      assert.equal(await noteIsCoherent(), false, mutation);
      await db.exec(`UPDATE refunds SET tenant_id='${IDS.tenant}',
        student_id='${IDS.student}', amount=40, currency='KES',
        status='processed' WHERE id='${refund}'`);
    }

    await db.exec(`UPDATE credit_notes SET amount=100, remaining_balance=60,
      status='active', refund_id=NULL WHERE id='${note}'`);
    assert.equal(await noteIsCoherent(), true, "40 applied leaves 60 spendable");
    await db.exec(`UPDATE credit_notes SET remaining_balance=100
      WHERE id='${note}'`);
    assert.equal(await noteIsCoherent(), false, "spent credit cannot remain spendable");
    await db.exec(`UPDATE credit_notes SET remaining_balance=60
      WHERE id='${note}';
      INSERT INTO credit_note_applications (
        tenant_id, credit_note_id, invoice_id, amount_applied
      ) VALUES ('${IDS.tenant}', '${note}', '${IDS.invoice}', 70)`);
    assert.equal(await noteIsCoherent(), false, "applications cannot exceed the asset");
  } finally {
    await db.close();
  }
});

test("#R124 one processed refund cannot back duplicate live credit-note assets", async () => {
  const db = await setup();
  try {
    const payment = "90000000-0000-4000-8000-000000000072";
    const refund = "c0000000-0000-4000-8000-000000000072";
    const first = "b0000000-0000-4000-8000-000000000072";
    const second = "b0000000-0000-4000-8000-000000000073";
    await db.exec(`
      INSERT INTO payments (
        id, tenant_id, receipt_number, student_id, amount, payment_method,
        payment_reference, payment_date, status, metadata, currency,
        organization_id
      ) VALUES (
        '${payment}', '${IDS.tenant}', 'REC-CREDIT-DUP', '${IDS.student}',
        40, 'cash', 'credit-dup-72', '2026-08-20', 'completed', '{}', 'KES',
        '${IDS.org}'
      );
      INSERT INTO refunds (
        id, tenant_id, payment_id, student_id, amount, currency,
        refund_method, status
      ) VALUES (
        '${refund}', '${IDS.tenant}', '${payment}', '${IDS.student}',
        40, 'KES', 'credit_note', 'processed'
      );
      INSERT INTO credit_notes (
        id, tenant_id, student_id, refund_id, amount, currency,
        remaining_balance, status
      ) VALUES (
        '${first}', '${IDS.tenant}', '${IDS.student}', '${refund}',
        40, 'KES', 40, 'active'
      );
    `);
    assert.equal(
      await scalar(db, `SELECT public.finance_credit_note_is_coherent(
        '${first}', '${IDS.tenant}') AS value`),
      true,
    );
    await assert.rejects(() => db.exec(`
      INSERT INTO credit_notes (
        id, tenant_id, student_id, refund_id, amount, currency,
        remaining_balance, status
      ) VALUES (
        '${second}', '${IDS.tenant}', '${IDS.student}', '${refund}',
        40, 'KES', 40, 'active'
      )
    `));

    // Simulate a legacy duplicate that existed before the partial unique index:
    // the predicate itself must also poison both assets instead of relying only
    // on future-write prevention.
    await db.exec(`
      DROP INDEX public.credit_notes_one_live_asset_per_refund_idx;
      INSERT INTO credit_notes (
        id, tenant_id, student_id, refund_id, amount, currency,
        remaining_balance, status
      ) VALUES (
        '${second}', '${IDS.tenant}', '${IDS.student}', '${refund}',
        40, 'KES', 40, 'active'
      )
    `);
    for (const note of [first, second]) {
      assert.equal(
        await scalar(db, `SELECT public.finance_credit_note_is_coherent(
          '${note}', '${IDS.tenant}') AS value`),
        false,
      );
    }
  } finally {
    await db.close();
  }
});

for (const neighborPoison of ["underallocated", "metadata"] ) {
  test(`#R124 quarantine cannot debit beside a ${neighborPoison} payment constituent`, async () => {
    const db = await setup();
    try {
      const corrupt = neighborPoison === "underallocated"
        ? "90000000-0000-0000-0000-000000000009"
        : "90000000-0000-0000-0000-000000000010";
      await db.exec(`UPDATE invoices SET amount_paid=80, balance=20,
        status='partial' WHERE id='${IDS.invoice}';
        UPDATE payments SET status='completed', amount=${
          neighborPoison === "underallocated" ? 80 : 40
        }, metadata=${
          neighborPoison === "metadata"
            ? `' {"invoice_allocations":"malformed"}'::jsonb`
            : "'{}'::jsonb"
        } WHERE id='${IDS.payment}';
        INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
        VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 40);
        INSERT INTO payments (
          id, tenant_id, receipt_number, student_id, invoice_id, guardian_id,
          amount, payment_method, payment_reference, payment_date, status,
          metadata, currency, organization_id
        ) VALUES (
          '${corrupt}', '${IDS.tenant}', 'REC-CORRUPT-NEIGHBOR', '${IDS.student}',
          '${IDS.invoice}', '${IDS.guardian}', 40, 'mpesa',
          'corrupt-neighbor-${neighborPoison}', '2026-08-20', 'completed',
          '{"needs_review":true,"quarantine_kind":"captured_cash","review_reason":"legacy_poison"}',
          'KES', '${IDS.org}'
        );
        INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
        VALUES ('${IDS.tenant}', '${corrupt}', '${IDS.invoice}', 40)`);
      await assert.rejects(
        () => db.query(`SELECT public.settle_mobile_money_fee_payment(
          '${corrupt}', '${IDS.tenant}', '{}', now())`),
        /captured fee allocation reversal was not exact/,
      );
      assert.deepEqual(
        (await db.query(`SELECT amount_paid::text, balance::text, status
          FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
        { amount_paid: "80.00", balance: "20.00", status: "partial" },
      );
      assert.equal(
        await scalar(db, `SELECT count(*)::int AS value FROM payment_allocations
          WHERE invoice_id='${IDS.invoice}'`),
        2,
      );
    } finally {
      await db.close();
    }
  });
}

test("#R124 legacy delayed-capture quarantine is backfilled and discoverable", async () => {
  const db = await setup({
    skipStandardSeed: true,
    beforeMigration: async (database) => {
      await database.exec(`INSERT INTO tenants (id) VALUES ('${IDS.tenant}');
        INSERT INTO payments (
          id, tenant_id, receipt_number, student_id, amount, payment_method,
          payment_reference, payment_date, status, metadata, currency,
          organization_id, updated_at
        ) VALUES
        (
          '${IDS.payment}', '${IDS.tenant}', 'LEGACY-1', '${IDS.student}', 40,
          'mpesa', 'legacy-provider-ref-1', '2026-08-20', 'completed',
          '{"needs_review":true,"review_reason":"late_payment_for_terminal_invoice","legacy_note":"preserve"}',
          'KES', '${IDS.org}', '2026-08-21T12:34:56Z'
        ),
        (
          '90000000-0000-0000-0000-000000000002', '${IDS.tenant}',
          'LEGACY-2', '${IDS.student}', 40, 'airtel',
          'legacy-provider-ref-2', '2026-08-20', 'completed',
          '{"needs_review":true,"review_reason":"late_payment_exceeds_invoice_balance"}',
          'KES', '${IDS.org}', '2026-08-21T12:34:56Z'
        ),
        (
          '90000000-0000-0000-0000-000000000003', '${IDS.tenant}',
          'LEGACY-3', '${IDS.student}', 40, 'mpesa',
          'legacy-provider-ref-3', '2026-08-20', 'completed',
          '{"needs_review":true,"provider_confirmed":true,"review_reason":"provider_completed_invoice_uncreditable"}',
          'KES', '${IDS.org}', '2026-08-21T12:34:56Z'
        ),
        (
          '90000000-0000-0000-0000-000000000004', '${IDS.tenant}',
          'LEGACY-4', '${IDS.student}', 40, 'mtn',
          'legacy-provider-ref-4', '2026-08-20', 'completed',
          '{"needs_review":true,"provider_confirmed":true,"review_reason":"provider_completed_payment_unapplied"}',
          'KES', '${IDS.org}', '2026-08-21T12:34:56Z'
        ),
        (
          '90000000-0000-0000-0000-000000000005', '${IDS.tenant}',
          'LEGACY-5', '${IDS.student}', 75, 'mtn',
          'legacy-provider-ref-5', '2026-08-20', 'completed',
          '{"needs_review":true,"review_reason":"authenticated_amount_mismatch","provider":"mtn","expected_amount":"100.00","callback_amount":"75.00"}',
          'KES', '${IDS.org}', '2026-08-21T12:34:56Z'
        ),
        (
          '90000000-0000-0000-0000-000000000006', '${IDS.tenant}',
          'LEGACY-6', '${IDS.student}', 40, 'mpesa',
          'legacy-provider-ref-6', '2026-08-20', 'completed',
          '{"needs_review":true,"review_reason":"provider_completed_invoice_uncreditable","provider_confirmed":false}',
          'KES', '${IDS.org}', '2026-08-21T12:34:56Z'
        )`);
    },
  });
  try {
    const metadata = await scalar(db, `SELECT metadata AS value FROM payments
      WHERE id='${IDS.payment}'`);
    assert.equal(metadata.legacy_note, "preserve");
    assert.equal(metadata.quarantine_kind, "captured_cash");
    assert.equal(
      new Date(metadata.quarantined_at).toISOString(),
      "2026-08-21T12:34:56.000Z",
    );
    const page = await scalar(db, `SELECT
      public.materialize_finance_quarantine_page(
        '${IDS.tenant}', NULL, NULL, NULL, 100) AS value`);
    assert.equal(page.rows.length, 5);
    assert.deepEqual(
      page.rows.map((row) => row.id),
      [
        IDS.payment,
        "90000000-0000-0000-0000-000000000002",
        "90000000-0000-0000-0000-000000000003",
        "90000000-0000-0000-0000-000000000004",
        "90000000-0000-0000-0000-000000000005",
      ],
    );
    assert.equal(
      await scalar(db, `SELECT metadata->>'quarantine_kind' AS value
        FROM payments
        WHERE id='90000000-0000-0000-0000-000000000006'`),
      null,
      "an unconfirmed dynamic cleanup shape must not be blessed",
    );
  } finally {
    await db.close();
  }
});

test("#R124 quarantine is excluded from analytics and remains bounded/discoverable", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET organization_id='${IDS.otherOrg}'
      WHERE id='${IDS.payment}'`);
    await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
      '${IDS.payment}', '${IDS.tenant}', '{"provider":"mtn"}', now()) AS value`);
    const report = await db.query(`SELECT * FROM
      public.materialize_finance_report_page(
        '${IDS.tenant}', 'fee_collection', NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, 100)`);
    assert.deepEqual(
      report.rows[0].materialize_finance_report_page.rows,
      [],
      "review cash must not become revenue",
    );
    assert.equal(
      await scalar(db, `SELECT public.materialize_finance_receipt_payment(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      null,
      "review cash must not become an ordinary receipt",
    );
    const ops = await scalar(db, `SELECT
      public.materialize_finance_quarantine_page(
        '${IDS.tenant}', NULL, NULL, NULL, 100) AS value`);
    assert.equal(ops.rows.length, 1);
    assert.equal(ops.rows[0].id, IDS.payment);
    assert.equal(ops.next_after_id, IDS.payment);
    assert.equal(ops.has_more, false);
    assert.equal(ops.total, 1);
    assert.match(ops.generation, /^\d+$/);
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_quarantine_page(
        '${IDS.tenant}', NULL, NULL, NULL, 101)`),
      /between 1 and 100 rows/,
    );
  } finally {
    await db.close();
  }
});

test("#R124 first bounded page rejects poison later in the scalar base cohort", async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO invoices (
      id, tenant_id, organization_id, student_id, academic_year_id, term_id,
      issue_date, due_date, subtotal, discount_amount, total_amount,
      amount_paid, balance, status, currency
    ) VALUES (
      '80000000-0000-0000-0000-000000000099', '${IDS.tenant}',
      '${IDS.otherOrg}', '${IDS.student}', '${IDS.year}', '${IDS.term}',
      '2026-08-01', '2099-08-31', 50, 0, 50, 0, 50, 'pending', 'KES'
    )`);
    await rejectsRelation(db, `SELECT * FROM
      public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', NULL, NULL, NULL, 1)`,
    "a poisoned later row must fail before the valid first row publishes");
    await db.exec(`UPDATE invoices SET organization_id='${IDS.org}'
      WHERE id='80000000-0000-0000-0000-000000000099'`);
    const page = await db.query(`SELECT * FROM
      public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', NULL, NULL, NULL, 1)`);
    assert.equal(
      page.rows[0].materialize_finance_reminder_invoice_page.rows.length,
      1,
    );
    await assert.rejects(
      () => db.query(`SELECT * FROM
        public.materialize_finance_reminder_invoice_page(
          '${IDS.tenant}', '2099-08-31', NULL, NULL, NULL, 101)`),
      /between 1 and 100 rows/,
    );
  } finally {
    await db.close();
  }
});

test("#R124 pure credits and ordinary report poison roll back", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET organization_id='${IDS.otherOrg}',
      status='completed' WHERE id='${IDS.payment}'`);
    await rejectsRelation(db, `SELECT * FROM
      public.credit_invoice_amount_paid('${IDS.invoice}', '${IDS.tenant}', 10)`,
    "credit must reject poisoned invoice child payment");
    assert.equal(
      await scalar(db, `SELECT amount_paid AS value FROM invoices
        WHERE id='${IDS.invoice}'`),
      "0.00",
    );
    await rejectsRelation(db, `SELECT * FROM
      public.materialize_finance_report_page(
        '${IDS.tenant}', 'fee_collection', NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, 1000)`,
    "valid student joins must not hide a poisoned payment");
  } finally {
    await db.close();
  }
});

test("#R124 private invoice-credit helper is positive, cent-exact, and bounded", async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO payments (
      id, tenant_id, receipt_number, student_id, invoice_id, amount,
      payment_method, payment_date, status, metadata, currency, organization_id
    ) VALUES (
      '90000000-0000-4000-8000-000000000090', '${IDS.tenant}',
      'REC-CREDIT-BASE', '${IDS.student}', '${IDS.invoice}', 90,
      'cash', '2026-08-20', 'completed', '{}', 'KES', '${IDS.org}'
    )`);
    await db.exec(`UPDATE invoices SET amount_paid=90, balance=10,
      status='partial' WHERE id='${IDS.invoice}'`);
    await db.exec("BEGIN");
    assert.equal(
      (await db.query(`SELECT status FROM public.credit_invoice_amount_paid(
        '${IDS.invoice}', '${IDS.tenant}', 10)`)).rows[0]?.status,
      "paid",
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      false,
      "the internal scalar step cannot be committed without its constituent",
    );
    await db.exec("ROLLBACK");
    assert.equal(
      (await db.query(`SELECT * FROM public.credit_invoice_amount_paid(
        '${IDS.invoice}', '${IDS.tenant}', 10.01)`)).rows.length,
      0,
    );
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "90.00", balance: "10.00", status: "partial" },
    );

    for (const status of ["partial", "cancelled", "refunded"]) {
      const paid = status === "partial" ? 10 : 0;
      const balance = 100 - paid;
      await db.exec(`UPDATE invoices SET amount_paid=${paid}, balance=${balance},
        status='${status}' WHERE id='${IDS.invoice}'`);
      await assert.rejects(
        () => db.query(`SELECT * FROM public.credit_invoice_amount_paid(
          '${IDS.invoice}', '${IDS.tenant}', -10)`),
        /invalid invoice credit input/,
      );
      assert.deepEqual(
        (await db.query(`SELECT amount_paid::text, balance::text, status
          FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
        {
          amount_paid: `${paid.toFixed(2)}`,
          balance: `${balance.toFixed(2)}`,
          status,
        },
      );
    }
    await assert.rejects(
      () => db.query(`SELECT * FROM public.credit_invoice_amount_paid(
        '${IDS.invoice}', '${IDS.tenant}', 0)`),
      /invalid invoice credit input/,
    );
    await assert.rejects(
      () => db.query(`SELECT * FROM public.credit_invoice_amount_paid(
        '${IDS.invoice}', '${IDS.tenant}', 0.001)`),
      /invalid invoice credit input/,
    );
    await db.exec(`UPDATE invoices SET amount_paid=0, balance=100,
      status='cancelled' WHERE id='${IDS.invoice}';
      UPDATE payments SET status='pending'
      WHERE id='90000000-0000-4000-8000-000000000090'`);
    assert.equal(
      (await db.query(`SELECT * FROM public.credit_invoice_amount_paid(
        '${IDS.invoice}', '${IDS.tenant}', 1)`)).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});

test("#R124 zero base/lost claim stays distinct from quarantine", async () => {
  const db = await setup();
  try {
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '90000000-0000-0000-0000-000000000099', '${IDS.tenant}', '{}', now())
        AS value`),
      "unchanged",
    );
    await db.exec(`UPDATE payments SET status='failed' WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "unchanged",
    );
    assert.equal(
      await scalar(db, `SELECT metadata->>'needs_review' AS value FROM payments
        WHERE id='${IDS.payment}'`),
      null,
    );
  } finally {
    await db.close();
  }
});

test("#R124 materialization continuations reject a committed UUID-under-cutoff insert", async () => {
  const db = await setup();
  try {
    const first = await scalar(db, `SELECT
      public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', NULL, NULL, NULL, 1) AS value`);
    assert.equal(first.rows.length, 1);
    assert.match(first.generation, /^\d+$/);
    await db.exec(`INSERT INTO invoices (
      id, tenant_id, organization_id, student_id, academic_year_id, term_id,
      issue_date, due_date, subtotal, discount_amount, total_amount,
      amount_paid, balance, status, currency
    ) VALUES (
      '00000000-0000-4000-8000-000000000001', '${IDS.tenant}', '${IDS.org}',
      '${IDS.student}', '${IDS.year}', '${IDS.term}', '2026-08-01',
      '2099-08-31', 25, 0, 25, 0, 25, 'pending', 'KES'
    )`);
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', '${first.next_after_id}',
        '${first.cutoff_id}', '${first.generation}', 1)`),
      /generation changed/,
      "a new v4-style UUID below the old cutoff must invalidate continuation",
    );
  } finally {
    await db.close();
  }
});

test("#R124 generation is persisted/constant-memory, not an unbounded payload aggregate", async () => {
  const source = await readFile(migrationPath, "utf8");
  assert(!source.includes("jsonb_agg(snapshot.payload"));
  assert(!source.includes("md5(COALESCE(jsonb_agg"));
  assert(source.includes("finance_materialization_generations"));

  const db = await setup();
  try {
    const values = [];
    for (let index = 10; index < 510; index++) {
      const suffix = String(index).padStart(12, "0");
      values.push(`(
        '80000000-0000-4000-8000-${suffix}', '${IDS.tenant}', '${IDS.org}',
        '${IDS.student}', '${IDS.year}', '${IDS.term}', '2026-08-01',
        '2099-08-31', 10, 0, 10, 0, 10, 'pending', 'KES'
      )`);
    }
    await db.exec(`INSERT INTO invoices (
      id, tenant_id, organization_id, student_id, academic_year_id, term_id,
      issue_date, due_date, subtotal, discount_amount, total_amount,
      amount_paid, balance, status, currency
    ) VALUES ${values.join(",")}`);
    const page = await scalar(db, `SELECT
      public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', NULL, NULL, NULL, 1) AS value`);
    assert.equal(page.rows.length, 1);
    assert.equal(page.total, 502);
    assert.equal(page.has_more, true);
  } finally {
    await db.close();
  }
});

test("#R124 invalid amount/currency and allocation constituents fail closed", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET amount=0 WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"mtn"}', now()) AS value`),
      "quarantined",
    );
    await db.exec(`UPDATE payments SET status='pending', amount=40,
      invoice_id='${IDS.invoice}', organization_id='${IDS.org}', metadata='{}',
      currency='USD' WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"stripe"}', now()) AS value`),
      "quarantined",
    );

    await db.exec(`UPDATE payments SET status='pending', amount=40,
      invoice_id='${IDS.invoice}', organization_id='${IDS.org}', metadata='{}',
      currency='KES' WHERE id='${IDS.payment}';
      INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
      VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 10)`);
    await assert.rejects(
      () => db.query(`SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"mtn"}', now())`),
      /captured fee allocation reversal was not exact/,
      "an under-credited allocation must roll the quarantine transaction back",
    );
    assert.equal(
      await scalar(db, `SELECT count(*)::int AS value
        FROM payment_allocations WHERE payment_id='${IDS.payment}'`),
      1,
      "failed exact reversal must preserve every constituent",
    );

    await db.exec(`UPDATE payments SET status='completed', amount=40,
      invoice_id='${IDS.invoice}', metadata='{}', currency='KES'
      WHERE id='${IDS.payment}';
      INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount)
      VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', -1)`);
    await rejectsRelation(db, `SELECT
      public.materialize_finance_receipt_payment(
        '${IDS.payment}', '${IDS.tenant}')`,
    "negative allocation cannot prove a completed payment");
    await assert.rejects(
      () => db.query(`SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now())`),
      /captured fee allocation reversal was not exact/,
      "a malformed negative allocation cannot be erased during quarantine",
    );
    const terminal = await db.query(`SELECT invoice_id,
      metadata->>'needs_review' needs_review
      FROM payments WHERE id='${IDS.payment}'`);
    assert.deepEqual(terminal.rows[0], {
      invoice_id: IDS.invoice,
      needs_review: null,
    });
  } finally {
    await db.close();
  }
});

test("#R124 pending capture cannot stack onto a preexisting allocation", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET amount=100, status='pending'
      WHERE id='${IDS.payment}';
      UPDATE invoices SET total_amount=150, subtotal=150, amount_paid=50,
        balance=100, status='partial' WHERE id='${IDS.invoice}';
      UPDATE invoice_items SET unit_price=150, amount=150
      WHERE invoice_id='${IDS.invoice}';
      INSERT INTO payment_allocations (
        tenant_id, payment_id, invoice_id, amount
      ) VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 50)`);

    const constituentsMatch = () => scalar(db, `SELECT
      public.finance_invoice_constituents_match(
        '${IDS.invoice}', '${IDS.tenant}') AS value`);
    assert.equal(await constituentsMatch(), false, "pending owner is excluded");
    await db.exec(`UPDATE payments SET status='failed'
      WHERE id='${IDS.payment}'`);
    assert.equal(await constituentsMatch(), false, "failed owner is excluded");
    await db.exec(`UPDATE payments SET status='completed', deleted_at=now()
      WHERE id='${IDS.payment}'`);
    assert.equal(await constituentsMatch(), false, "deleted owner is excluded");
    await db.exec(`UPDATE payments SET deleted_at=NULL,
      tenant_id='${IDS.otherTenant}' WHERE id='${IDS.payment}'`);
    assert.equal(await constituentsMatch(), false, "cross-tenant owner is excluded");
    await db.exec(`UPDATE payments SET tenant_id='${IDS.tenant}', status='pending'
      WHERE id='${IDS.payment}'`);

    await assert.rejects(
      () => db.query(`SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{"provider":"mpesa"}', now())`),
      /captured fee allocation reversal was not exact/,
      "ambiguous preexisting ownership must remain retryable and unchanged",
    );
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "50.00", balance: "100.00", status: "partial" },
    );
    assert.equal(
      await scalar(db, `SELECT count(*)::int AS value
        FROM payment_allocations WHERE payment_id='${IDS.payment}'`),
      1,
    );
    assert.deepEqual(
      (await db.query(`SELECT invoice_id, status,
        metadata->>'needs_review' needs_review
        FROM payments WHERE id='${IDS.payment}'`)).rows[0],
      { invoice_id: IDS.invoice, status: "pending", needs_review: null },
    );
  } finally {
    await db.close();
  }
});

test("#R124 verified observations do not become invoice cash before completion", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET amount=100, status='verified'
      WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      true,
      "a constituent-free verified observation remains a coherent non-credit",
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      true,
      "verified provider evidence contributes zero invoice cash",
    );

    await db.exec(`UPDATE payments SET status='completed'
      WHERE id='${IDS.payment}';
      UPDATE invoices SET amount_paid=100, balance=0, status='paid'
      WHERE id='${IDS.invoice}';
      INSERT INTO payment_allocations (
        tenant_id, payment_id, invoice_id, amount
      ) VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 100)`);
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      true,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      true,
      "only the completed exact constituent credits the invoice",
    );
  } finally {
    await db.close();
  }
});

test("#R124 one payment cannot double-credit through two representations", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE invoices SET subtotal=200, total_amount=200,
      amount_paid=200, balance=0, status='paid'
      WHERE id='${IDS.invoice}';
      UPDATE invoice_items SET unit_price=200, amount=200
      WHERE invoice_id='${IDS.invoice}';
      UPDATE payments SET amount=100, status='completed', metadata=jsonb_build_object(
        'invoice_allocations', jsonb_build_array(jsonb_build_object(
          'invoice_id', '${IDS.invoice}', 'amount', '100.00'
        ))) WHERE id='${IDS.payment}';
      INSERT INTO payment_allocations (
        tenant_id, payment_id, invoice_id, amount
      ) VALUES ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', 100)`);

    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      false,
    );
    await rejectsRelation(db, `SELECT public.materialize_finance_receipt_payment(
      '${IDS.payment}', '${IDS.tenant}')`,
    "one receipt cannot satisfy both table and metadata allocations");
  } finally {
    await db.close();
  }
});

test("#R124 settlement locks every mutable relation used by its proof", async () => {
  const source = await readFile(migrationPath, "utf8");
  assert.match(
    source,
    /pg_catalog\.pg_advisory_xact_lock\s*\(\s*pg_catalog\.hashtextextended\s*\(\s*'brightpath:finance:'\s*\|\|\s*p_tenant_id::text\s*,\s*0/s,
    "SQL and Nest writers must contend on the identical tenant advisory key",
  );
  const lockBody = source.slice(
    source.indexOf("CREATE OR REPLACE FUNCTION public.lock_finance_payment_relations"),
    source.indexOf("CREATE OR REPLACE FUNCTION public.assert_finance_payment_coherent"),
  );
  for (const table of [
    "payment_allocations",
    "credit_note_applications",
    "credit_notes",
    "students",
    "profiles",
    "organizations",
    "guardians",
    "student_guardians",
    "invoices",
    "academic_years",
    "terms",
    "invoice_items",
    "fee_structures",
  ]) {
    assert.match(lockBody, new RegExp(`FROM public\\.${table}\\b`));
  }
  assert(!lockBody.includes("FOR KEY SHARE"));
  assert.match(lockBody, /FOR UPDATE/g);
});

test("#R124 broad reads and exact replay preserve coherent legacy direct payments", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET status='completed', metadata=jsonb_build_object(
      'invoice_allocations', jsonb_build_array(jsonb_build_object(
        'invoice_id', '${IDS.invoice}', 'amount', '40.00')))
      WHERE id='${IDS.payment}';
      DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}';
      UPDATE invoices SET amount_paid=40, balance=60, status='partial'
      WHERE id='${IDS.invoice}'`);
    const receipt = await scalar(db, `SELECT
      public.materialize_finance_receipt_payment(
        '${IDS.payment}', '${IDS.tenant}') AS value`);
    assert.equal(receipt.id, IDS.payment, "legacy direct cash remains readable");
    await db.exec(`UPDATE invoices SET amount_paid=0, balance=100,
      status='pending' WHERE id='${IDS.invoice}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      false,
      "completed direct cash cannot materialize before its invoice credit",
    );
    await rejectsRelation(db, `SELECT public.materialize_finance_receipt_payment(
      '${IDS.payment}', '${IDS.tenant}')`,
    "receipt must reject a completed-but-uncredited direct payment");
    await db.exec(`UPDATE invoices SET amount_paid=40, balance=60,
      status='partial' WHERE id='${IDS.invoice}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "settled",
      "an exact replay preserves the coherent legacy direct credit",
    );
  } finally {
    await db.close();
  }
});

test("#R124 exact direct replay settles and review quarantine reverses its own credit", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET status='completed', metadata='{}'
      WHERE id='${IDS.payment}';
      UPDATE invoices SET amount_paid=40, balance=60, status='partial'
      WHERE id='${IDS.invoice}';
      DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "settled",
      "a coherent completed direct payment is an exact legacy replay",
    );
    await db.exec(`UPDATE payments SET metadata=jsonb_build_object(
      'needs_review', true, 'quarantine_kind', 'captured_cash',
      'review_reason', 'authenticated_amount_mismatch'
    ) WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '{}', now()) AS value`),
      "quarantined",
    );
    assert.deepEqual(
      (await db.query(`SELECT amount_paid::text, balance::text, status
        FROM invoices WHERE id='${IDS.invoice}'`)).rows[0],
      { amount_paid: "0.00", balance: "100.00", status: "pending" },
    );
    assert.equal(
      await scalar(db, `SELECT invoice_id AS value FROM payments
        WHERE id='${IDS.payment}'`),
      null,
    );
  } finally {
    await db.close();
  }
});

test("#R124 versioned Stripe effects materialize exact net allocation through replay and reinstatement", async () => {
  const db = await setup();
  const setStripeState = async ({
    refunded,
    disputed,
    financialState,
    status,
    net,
  }) => {
    await db.exec(`UPDATE payments SET payment_method='stripe', status='${status}',
      amount=40, metadata=jsonb_build_object(
        'stripe_financial_version', 'v1',
        'stripe_event_id', 'evt-net-${refunded}-${disputed}',
        'stripe_original_amount', '40.00',
        'refunded_amount', '${refunded}',
        'stripe_disputed_amount', '${disputed}',
        'stripe_financial_state', '${financialState}'
      ) WHERE id='${IDS.payment}';
      DELETE FROM payment_allocations WHERE payment_id='${IDS.payment}';
      ${net === "0.00" ? "" : `INSERT INTO payment_allocations
        (tenant_id, payment_id, invoice_id, amount) VALUES
        ('${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', ${net});`}
      UPDATE invoices SET amount_paid=${net}, balance=total_amount-${net},
        status=CASE WHEN ${net}::numeric > 0 THEN 'partial' ELSE 'pending' END
        WHERE id='${IDS.invoice}'`);
  };
  const assertReadable = async () => {
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      true,
    );
    assert.equal(
      (await scalar(db, `SELECT public.materialize_finance_receipt_payment(
        '${IDS.payment}', '${IDS.tenant}') AS value`)).id,
      IDS.payment,
    );
    assert.equal(
      (await scalar(db, `SELECT public.materialize_finance_reminder_invoice(
        '${IDS.invoice}', '${IDS.tenant}') AS value`)).id,
      IDS.invoice,
    );
  };
  try {
    await setStripeState({
      refunded: "10.00",
      disputed: "0.00",
      financialState: "partially_refunded",
      status: "completed",
      net: "30.00",
    });
    await assertReadable();
    await assertReadable(); // exact provider replay is a byte-stable no-op

    await db.exec(`UPDATE payments SET metadata=jsonb_set(
      metadata, '{refunded_amount}', '10.00'::jsonb)
      WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "JSON numeric money cannot impersonate an exact canonical string",
    );
    await setStripeState({
      refunded: "10.00",
      disputed: "0.00",
      financialState: "partially_refunded",
      status: "completed",
      net: "30.00",
    });

    await setStripeState({
      refunded: "10.00",
      disputed: "30.00",
      financialState: "disputed",
      status: "disputed",
      net: "0.00",
    });
    await assertReadable();

    await setStripeState({
      refunded: "10.00",
      disputed: "0.00",
      financialState: "partially_refunded",
      status: "completed",
      net: "30.00",
    });
    await assertReadable();

    await setStripeState({
      refunded: "0.00",
      disputed: "0.00",
      financialState: "completed",
      status: "completed",
      net: "40.00",
    });
    await assertReadable();

    await db.exec(`UPDATE payments SET payment_method='cash'
      WHERE id='${IDS.payment}'; UPDATE payment_allocations SET amount=30
      WHERE payment_id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "non-Stripe refunded metadata must remain under the gross allocation proof",
    );
    await db.exec(`UPDATE payments SET payment_method='stripe',
      metadata=metadata-'stripe_financial_version'
      WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "unversioned Stripe metadata cannot opt into the net equation",
    );
  } finally {
    await db.close();
  }
});

test("#R124 applied migration bridges durable legacy Stripe effects to exact net constituents", async () => {
  const cases = [
    {
      suffix: "081",
      paid: 80,
      invoiceStatus: "partial",
      paymentStatus: "completed",
      refunded: 20,
      disputed: 0,
      disputeState: null,
      representation: "table",
      expectedNet: 80,
    },
    {
      suffix: "082",
      paid: 0,
      invoiceStatus: "pending",
      paymentStatus: "disputed",
      refunded: 0,
      disputed: 100,
      disputeState: "withdrawn",
      representation: "direct",
      expectedNet: 0,
    },
    {
      suffix: "083",
      paid: 100,
      invoiceStatus: "paid",
      paymentStatus: "completed",
      refunded: 0,
      disputed: 0,
      disputeState: "reinstated",
      representation: "direct",
      expectedNet: 100,
    },
    {
      suffix: "084",
      paid: 70,
      invoiceStatus: "partial",
      paymentStatus: "completed",
      refunded: 30,
      disputed: 0,
      disputeState: null,
      representation: "metadata",
      expectedNet: 70,
    },
  ];
  const db = await setup({
    skipStandardSeed: true,
    beforeMigration: async (database) => {
      await database.exec(`INSERT INTO tenants VALUES ('${IDS.tenant}');
        INSERT INTO organizations VALUES ('${IDS.org}', '${IDS.tenant}');
        INSERT INTO academic_years VALUES ('${IDS.year}', '${IDS.tenant}');
        INSERT INTO students VALUES (
          '${IDS.student}', '${IDS.tenant}', '${IDS.org}', NULL,
          'Legacy', 'Stripe', 'STRIPE-LEGACY', NULL, NULL
        )`);
      for (const row of cases) {
        const invoice = `80000000-0000-4000-8000-000000000${row.suffix}`;
        const payment = `90000000-0000-4000-8000-000000000${row.suffix}`;
        const metadata = {
          stripe_event_id: `evt_legacy_${row.suffix}`,
          refunded_amount: row.refunded,
          stripe_disputed_amount: row.disputed,
          stripe_financial_state: row.disputed > 0
            ? "disputed"
            : row.refunded > 0
            ? "partially_refunded"
            : "completed",
          ...(row.representation === "metadata"
            ? {
              invoice_allocations: [{
                invoice_id: invoice,
                amount: "100.00",
              }],
            }
            : {}),
        };
        await database.exec(`INSERT INTO invoices (
          id, tenant_id, organization_id, student_id, academic_year_id,
          issue_date, due_date, subtotal, discount_amount, total_amount,
          amount_paid, balance, status, currency
        ) VALUES (
          '${invoice}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}',
          '${IDS.year}', '2026-08-01', '2099-08-31', 100, 0, 100,
          ${row.paid}, ${100 - row.paid}, '${row.invoiceStatus}', 'KES'
        );
        INSERT INTO payments (
          id, tenant_id, receipt_number, student_id, invoice_id, amount,
          payment_method, payment_reference, payment_date, status, metadata,
          currency, organization_id
        ) VALUES (
          '${payment}', '${IDS.tenant}', 'LEGACY-${row.suffix}',
          '${IDS.student}', '${invoice}', 100, 'stripe',
          'pi_legacy_${row.suffix}', '2026-08-20', '${row.paymentStatus}',
          '${JSON.stringify(metadata)}'::jsonb, 'KES', '${IDS.org}'
        );
        INSERT INTO stripe_financial_effects (
          tenant_id, payment_domain, payment_id, effect_type, effect_id,
          active_amount, state, provider_status, last_event_id
        ) VALUES (
          '${IDS.tenant}', 'fee', '${payment}', 'refund_aggregate',
          'charge_refunds', ${row.refunded},
          '${row.refunded > 0 ? "active" : "none"}', 'legacy_seed',
          'evt_legacy_${row.suffix}'
        );
        ${row.disputeState
          ? `INSERT INTO stripe_financial_effects (
              tenant_id, payment_domain, payment_id, effect_type, effect_id,
              active_amount, state, provider_status, last_event_id
            ) VALUES (
              '${IDS.tenant}', 'fee', '${payment}', 'dispute',
              'dp_legacy_${row.suffix}', ${row.disputed},
              '${row.disputeState}', '${row.disputed > 0 ? "lost" : "won"}',
              'evt_dispute_${row.suffix}'
            );`
          : ""}
        ${row.representation === "table"
          ? `INSERT INTO payment_allocations (
              tenant_id, payment_id, invoice_id, amount
            ) VALUES (
              '${IDS.tenant}', '${payment}', '${invoice}', 100
            );`
          : ""}`);
      }
    },
  });
  try {
    for (const row of cases) {
      const invoice = `80000000-0000-4000-8000-000000000${row.suffix}`;
      const payment = `90000000-0000-4000-8000-000000000${row.suffix}`;
      const state = (await db.query(`SELECT status, metadata
        FROM payments WHERE id='${payment}'`)).rows[0];
      assert.equal(state.metadata.stripe_financial_version, "v1");
      assert.equal(typeof state.metadata.refunded_amount, "string");
      assert.equal(typeof state.metadata.stripe_disputed_amount, "string");
      assert.equal(state.status, row.paymentStatus);
      assert.equal(
        await scalar(db, `SELECT COALESCE(sum(amount), 0)::int AS value
          FROM payment_allocations WHERE payment_id='${payment}'`),
        row.expectedNet,
      );
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${payment}', '${IDS.tenant}') AS value`),
        true,
      );
      assert.equal(
        await scalar(db, `SELECT public.finance_invoice_is_coherent(
          '${invoice}', '${IDS.tenant}') AS value`),
        true,
      );
      assert.equal(
        (await scalar(db, `SELECT public.materialize_finance_receipt_payment(
          '${payment}', '${IDS.tenant}') AS value`)).id,
        payment,
      );
    }
  } finally {
    await db.close();
  }
});

test("#R124 legacy Stripe bridge refuses combined reversals above captured cash", async () => {
  const invoice = "80000000-0000-4000-8000-000000000085";
  const payment = "90000000-0000-4000-8000-000000000085";
  const db = await setup({
    skipStandardSeed: true,
    beforeMigration: async (database) => {
      await database.exec(`INSERT INTO tenants VALUES ('${IDS.tenant}');
        INSERT INTO organizations VALUES ('${IDS.org}', '${IDS.tenant}');
        INSERT INTO academic_years VALUES ('${IDS.year}', '${IDS.tenant}');
        INSERT INTO students VALUES (
          '${IDS.student}', '${IDS.tenant}', '${IDS.org}', NULL,
          'Legacy', 'Overgross', 'STRIPE-OVERGROSS', NULL, NULL
        );
        INSERT INTO invoices (
          id, tenant_id, organization_id, student_id, academic_year_id,
          issue_date, due_date, subtotal, discount_amount, total_amount,
          amount_paid, balance, status, currency
        ) VALUES (
          '${invoice}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}',
          '${IDS.year}', '2026-08-01', '2099-08-31', 100, 0, 100,
          0, 100, 'pending', 'KES'
        );
        INSERT INTO payments (
          id, tenant_id, receipt_number, student_id, invoice_id, amount,
          payment_method, payment_reference, payment_date, status, metadata,
          currency, organization_id
        ) VALUES (
          '${payment}', '${IDS.tenant}', 'LEGACY-OVERGROSS',
          '${IDS.student}', '${invoice}', 100, 'stripe',
          'pi_legacy_overgross', '2026-08-20', 'disputed', '{}',
          'KES', '${IDS.org}'
        );
        INSERT INTO payment_allocations (
          tenant_id, payment_id, invoice_id, amount
        ) VALUES ('${IDS.tenant}', '${payment}', '${invoice}', 100);
        INSERT INTO stripe_financial_effects (
          tenant_id, payment_domain, payment_id, effect_type, effect_id,
          active_amount, state, provider_status, last_event_id
        ) VALUES
          ('${IDS.tenant}', 'fee', '${payment}', 'refund_aggregate',
           'charge_refunds', 60, 'active', 'succeeded', 'evt_refund_overgross'),
          ('${IDS.tenant}', 'fee', '${payment}', 'dispute',
           'dp_overgross', 60, 'withdrawn', 'lost', 'evt_dispute_overgross');`);
    },
  });
  try {
    const state = (await db.query(`SELECT metadata FROM payments
      WHERE id='${payment}'`)).rows[0];
    assert.equal(
      state.metadata.stripe_financial_version,
      undefined,
      "over-gross durable effects must remain outside the reviewed bridge",
    );
    assert.equal(
      await scalar(db, `SELECT COALESCE(sum(amount), 0)::int AS value
        FROM payment_allocations WHERE payment_id='${payment}'`),
      100,
      "a refused bridge must not rewrite the predecessor allocation",
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${payment}', '${IDS.tenant}') AS value`),
      false,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${invoice}', '${IDS.tenant}') AS value`),
      false,
    );
  } finally {
    await db.close();
  }
});

test("#R124 legacy bridge normalizes malformed allocation JSON before inspection", async () => {
  const malformed = ["scalar", "object"];
  const db = await setup({
    skipStandardSeed: true,
    beforeMigration: async (database) => {
      await database.exec(`INSERT INTO tenants VALUES ('${IDS.tenant}');
        INSERT INTO organizations VALUES ('${IDS.org}', '${IDS.tenant}');
        INSERT INTO academic_years VALUES ('${IDS.year}', '${IDS.tenant}');
        INSERT INTO students VALUES (
          '${IDS.student}', '${IDS.tenant}', '${IDS.org}', NULL,
          'Malformed', 'Legacy', 'MALFORMED-LEGACY', NULL, NULL
        )`);
      for (const [index, shape] of malformed.entries()) {
        const suffix = 91 + index;
        const invoice = `80000000-0000-4000-8000-0000000000${suffix}`;
        const payment = `90000000-0000-4000-8000-0000000000${suffix}`;
        const invoiceAllocations = shape === "scalar" ? "poison" : { amount: "100.00" };
        const metadata = {
          stripe_event_id: `evt_malformed_${suffix}`,
          refunded_amount: 20,
          stripe_disputed_amount: 0,
          stripe_financial_state: "partially_refunded",
          invoice_allocations: invoiceAllocations,
        };
        await database.exec(`INSERT INTO invoices (
          id, tenant_id, organization_id, student_id, academic_year_id,
          issue_date, due_date, subtotal, discount_amount, total_amount,
          amount_paid, balance, status, currency
        ) VALUES (
          '${invoice}', '${IDS.tenant}', '${IDS.org}', '${IDS.student}',
          '${IDS.year}', '2026-08-01', '2099-08-31', 100, 0, 100,
          80, 20, 'partial', 'KES'
        );
        INSERT INTO payments (
          id, tenant_id, receipt_number, student_id, invoice_id, amount,
          payment_method, payment_reference, payment_date, status, metadata,
          currency, organization_id
        ) VALUES (
          '${payment}', '${IDS.tenant}', 'MALFORMED-${suffix}',
          '${IDS.student}', '${invoice}', 100, 'stripe',
          'pi_malformed_${suffix}', '2026-08-20', 'completed',
          '${JSON.stringify(metadata)}'::jsonb, 'KES', '${IDS.org}'
        );
        INSERT INTO stripe_financial_effects (
          tenant_id, payment_domain, payment_id, effect_type, effect_id,
          active_amount, state, provider_status, last_event_id
        ) VALUES (
          '${IDS.tenant}', 'fee', '${payment}', 'refund_aggregate',
          'charge_refunds', 20, 'active', 'legacy_seed',
          'evt_malformed_${suffix}'
        )`);
      }
    },
  });
  try {
    for (const [index, shape] of malformed.entries()) {
      const suffix = 91 + index;
      const payment = `90000000-0000-4000-8000-0000000000${suffix}`;
      const state = (await db.query(`SELECT metadata FROM payments
        WHERE id='${payment}'`)).rows[0];
      assert.equal(state.metadata.stripe_financial_version, undefined, shape);
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${payment}', '${IDS.tenant}') AS value`),
        false,
        `${shape} poison must remain unblessed`,
      );
    }
  } finally {
    await db.close();
  }
});

test("#R124 manual refund representations preserve exact net cash through full reversal", async () => {
  for (const representation of ["direct_v1", "table_v1", "metadata_v1"]) {
    const db = await setup();
    try {
      const writeState = async (manualAmount) => {
        const net = 100 - manualAmount;
        const metadata = {
          ...(representation === "metadata_v1"
            ? {
              invoice_allocations: [{
                invoice_id: IDS.invoice,
                amount: "100.00",
              }],
            }
            : {}),
          manual_refund_version: "v1",
          manual_refund_representation: representation,
          manual_refunded_amount: `${manualAmount.toFixed(2)}`,
          manual_refund_allocations: [{
            invoice_id: IDS.invoice,
            amount: `${manualAmount.toFixed(2)}`,
          }],
        };
        await db.exec(`DELETE FROM payment_allocations
          WHERE payment_id='${IDS.payment}';
          UPDATE payments SET amount=100, payment_method='cash',
            status='${net === 0 ? "refunded" : "completed"}',
            metadata='${JSON.stringify(metadata)}'::jsonb
          WHERE id='${IDS.payment}';
          UPDATE invoices SET amount_paid=${net}, balance=${100 - net},
            status='${net === 0 ? "pending" : net === 100 ? "paid" : "partial"}'
          WHERE id='${IDS.invoice}';
          ${representation === "table_v1" && net > 0
            ? `INSERT INTO payment_allocations (
                tenant_id, payment_id, invoice_id, amount
              ) VALUES (
                '${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', ${net}
              )`
            : ""}`);
      };

      for (const cumulative of [40, 70, 100]) {
        await writeState(cumulative);
        assert.equal(
          await scalar(db, `SELECT public.finance_manual_refund_is_coherent(
            '${IDS.payment}', '${IDS.tenant}') AS value`),
          true,
          `${representation} manual state ${cumulative} must be exact`,
        );
        assert.equal(
          await scalar(db, `SELECT public.finance_payment_is_coherent(
            '${IDS.payment}', '${IDS.tenant}') AS value`),
          true,
          `${representation} payment ${cumulative} must remain coherent`,
        );
        assert.equal(
          await scalar(db, `SELECT public.finance_invoice_is_coherent(
            '${IDS.invoice}', '${IDS.tenant}') AS value`),
          true,
          `${representation} invoice ${cumulative} counts net cash once`,
        );
      }

      await db.exec(`UPDATE payments SET metadata=jsonb_set(
        metadata, '{manual_refunded_amount}', '"malformed"'::jsonb
      ) WHERE id='${IDS.payment}'`);
      assert.equal(
        await scalar(db, `SELECT public.finance_manual_refund_is_coherent(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        false,
        "malformed manual money is deterministic poison, not a cast error",
      );
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_net_amount(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        null,
      );
    } finally {
      await db.close();
    }
  }
});

test("#R124 manual and signed Stripe reversals converge in either order", async () => {
  for (const order of ["manual-first", "stripe-first"]) {
    const db = await setup();
    try {
      const writeCombined = async (manual, provider, representation = "table_v1") => {
        const net = 100 - manual - provider;
        const metadata = {
          ...(manual > 0
            ? {
              manual_refund_version: "v1",
              manual_refund_representation: representation,
              manual_refunded_amount: `${manual.toFixed(2)}`,
              manual_refund_allocations: [{
                invoice_id: IDS.invoice,
                amount: `${manual.toFixed(2)}`,
              }],
            }
            : {}),
          ...(provider > 0
            ? {
              stripe_financial_version: "v1",
              stripe_event_id: `evt_${order}_${provider}`,
              stripe_original_amount: "100.00",
              refunded_amount: `${provider.toFixed(2)}`,
              stripe_disputed_amount: "0.00",
              stripe_financial_state: "partially_refunded",
            }
            : {}),
        };
        await db.exec(`DELETE FROM payment_allocations
          WHERE payment_id='${IDS.payment}';
          UPDATE payments SET amount=100, payment_method='stripe',
            status='completed', metadata='${JSON.stringify(metadata)}'::jsonb
          WHERE id='${IDS.payment}';
          UPDATE invoices SET amount_paid=${net}, balance=${100 - net},
            status='partial' WHERE id='${IDS.invoice}';
          ${representation === "table_v1"
            ? `INSERT INTO payment_allocations (
                tenant_id, payment_id, invoice_id, amount
              ) VALUES (
                '${IDS.tenant}', '${IDS.payment}', '${IDS.invoice}', ${net}
              )`
            : ""}`);
      };
      if (order === "manual-first") {
        await writeCombined(30, 0);
      } else {
        await writeCombined(0, 20);
      }
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        true,
        `${order} first effect remains coherent`,
      );

      await writeCombined(30, 20);
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        true,
        `${order} converges to the same combined net`,
      );
      assert.equal(
        await scalar(db, `SELECT public.finance_invoice_is_coherent(
          '${IDS.invoice}', '${IDS.tenant}') AS value`),
        true,
      );

      await writeCombined(30, 20, "direct_v1");
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        true,
        "an exact direct mixed reversal contributes its net once",
      );

      const badMetadata = {
        manual_refund_version: "v1",
        manual_refund_representation: "metadata_v1",
        manual_refunded_amount: "30.00",
        manual_refund_allocations: [{
          invoice_id: IDS.invoice,
          amount: "30.00",
        }],
        invoice_allocations: [{ invoice_id: IDS.invoice, amount: "100.00" }],
        stripe_financial_version: "v1",
        stripe_event_id: "evt_ambiguous_split",
        stripe_original_amount: "100.00",
        refunded_amount: "20.00",
        stripe_disputed_amount: "0.00",
        stripe_financial_state: "partially_refunded",
      };
      await db.exec(`UPDATE payments SET metadata=
        '${JSON.stringify(badMetadata)}'::jsonb WHERE id='${IDS.payment}'`);
      assert.equal(
        await scalar(db, `SELECT public.finance_payment_is_coherent(
          '${IDS.payment}', '${IDS.tenant}') AS value`),
        false,
        "provider reversal across an unassigned metadata split is ambiguous",
      );
    } finally {
      await db.close();
    }
  }
});

test("#R124 overpayment invoice and credit-note debits remain one exact source cohort", async () => {
  const db = await setup();
  const noteId = "b0000000-0000-4000-8000-000000000001";
  const refundOne = "c0000000-0000-4000-8000-000000000001";
  const refundTwo = "c0000000-0000-4000-8000-000000000002";
  const allocation = {
    invoice_id: IDS.invoice,
    invoice_amount: "100.00",
    credit_note_id: noteId,
    credit_note_amount: "50.00",
  };
  const entry = (sourceId) => ({
    kind: "refund",
    source_id: sourceId,
    invoice_id: IDS.invoice,
    invoice_amount: "50.00",
    credit_note_id: noteId,
    credit_note_amount: "25.00",
  });
  const probe = async (expected = true) => {
    const diagnostics = (await db.query(`SELECT
      public.finance_manual_refund_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS manual,
      public.finance_overpayment_debits_are_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS overpayment,
      public.finance_invoice_core_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS invoice_core,
      public.finance_invoice_constituents_match(
        '${IDS.invoice}', '${IDS.tenant}') AS constituents`)).rows[0];
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      expected,
      JSON.stringify(diagnostics),
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_is_coherent(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      expected,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_credit_note_is_coherent(
        '${noteId}', '${IDS.tenant}') AS value`),
      expected,
    );
  };
  try {
    const initial = {
      invoice_allocations: [{ invoice_id: IDS.invoice, amount: "100.00" }],
      overpayment_allocation: allocation,
    };
    await db.exec(`UPDATE payments SET amount=150, status='completed',
      payment_method='cash', metadata='${JSON.stringify(initial)}'::jsonb
      WHERE id='${IDS.payment}';
      UPDATE invoices SET amount_paid=100, balance=0, status='paid'
      WHERE id='${IDS.invoice}';
      INSERT INTO credit_notes (
        id, tenant_id, student_id, amount, currency, remaining_balance, status
      ) VALUES (
        '${noteId}', '${IDS.tenant}', '${IDS.student}', 50, 'KES', 50, 'active'
      )`);
    await probe();

    const sibling = "90000000-0000-4000-8000-000000000071";
    await db.exec(`INSERT INTO payments (
      id, tenant_id, receipt_number, student_id, invoice_id, amount,
      payment_method, payment_date, status, metadata, currency, organization_id
    ) VALUES (
      '${sibling}', '${IDS.tenant}', 'REC-OVERPAYMENT-SIBLING',
      '${IDS.student}', NULL, 1, 'cash', '2026-08-20', 'pending',
      jsonb_build_object('overpayment_allocation', jsonb_build_object(
        'credit_note_id', '${noteId}'
      )), 'KES', '${IDS.org}'
    )`);
    assert.equal(
      await scalar(db, `SELECT public.finance_overpayment_debits_are_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "a live same-tenant sibling cannot claim the same credit-note asset",
    );
    await db.exec(`UPDATE payments SET deleted_at=now()
      WHERE id='${sibling}'`);
    await probe();
    await db.exec(`UPDATE payments SET tenant_id='${IDS.otherTenant}',
      student_id='${IDS.crossTenantStudent}',
      organization_id='${IDS.crossTenantOrg}', deleted_at=NULL
      WHERE id='${sibling}'`);
    await probe();
    await db.exec(`DELETE FROM payments WHERE id='${sibling}'`);

    await db.exec(`INSERT INTO refunds (
      id, tenant_id, payment_id, student_id, amount, currency,
      refund_method, status
    ) VALUES (
      '${refundOne}', '${IDS.tenant}', '${IDS.payment}', '${IDS.student}',
      75, 'KES', 'cash', 'processed'
    );
    UPDATE payments SET metadata='${JSON.stringify({
      ...initial,
      overpayment_debit_version: "v1",
      overpayment_debits: [entry(refundOne)],
      manual_overpayment_refund: {
        invoice_amount: "50.00",
        credit_note_amount: "25.00",
      },
      manual_refunded_amount: "75.00",
    })}'::jsonb WHERE id='${IDS.payment}';
    UPDATE invoices SET amount_paid=50, balance=50, status='partial'
      WHERE id='${IDS.invoice}';
    UPDATE credit_notes SET remaining_balance=25, status='active'
      WHERE id='${noteId}'`);
    await probe();

    await db.exec(`UPDATE credit_notes SET remaining_balance=50
      WHERE id='${noteId}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_overpayment_debits_are_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "the source payment must prove the credit note's post-debit balance",
    );
    await db.exec(`UPDATE credit_notes SET remaining_balance=25, status='used'
      WHERE id='${noteId}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_overpayment_debits_are_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "the source payment must prove the credit note's derived status",
    );
    await db.exec(`UPDATE credit_notes SET status='active'
      WHERE id='${noteId}';
      INSERT INTO credit_note_applications (
        tenant_id, credit_note_id, invoice_id, amount_applied
      ) VALUES (
        '${IDS.tenant}', '${noteId}', '${IDS.invoice}', 10
      )`);
    assert.equal(
      await scalar(db, `SELECT public.finance_overpayment_debits_are_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "the source payment must prove the whole application-plus-debit cohort",
    );
    await db.exec(`DELETE FROM credit_note_applications
      WHERE credit_note_id='${noteId}';
      UPDATE payments SET metadata=metadata || jsonb_build_object(
        'manual_refund_version', 'v1',
        'manual_refund_representation', 'direct_v1',
        'manual_refund_allocations', jsonb_build_array()
      ) WHERE id='${IDS.payment}'`);
    assert.equal(
      await scalar(db, `SELECT public.finance_overpayment_debits_are_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      false,
      "ordinary manual-refund identity keys cannot overlap an overpayment debit",
    );
    await db.exec(`UPDATE payments SET metadata=metadata
      - 'manual_refund_version'
      - 'manual_refund_representation'
      - 'manual_refund_allocations'
      WHERE id='${IDS.payment}'`);
    await probe();

    assert.equal(
      Number(await scalar(db, `SELECT public.finance_overpayment_invoice_debit_amount(
        '${IDS.payment}', '${IDS.invoice}', '${IDS.tenant}') AS value`)),
      50,
    );
    assert.equal(
      Number(await scalar(db, `SELECT public.finance_overpayment_credit_debit_amount(
        '${IDS.payment}', '${noteId}', '${IDS.tenant}') AS value`)),
      25,
    );

    const fullMetadata = {
      ...initial,
      overpayment_debit_version: "v1",
      overpayment_debits: [entry(refundOne), entry(refundTwo)],
      manual_overpayment_refund: {
        invoice_amount: "100.00",
        credit_note_amount: "50.00",
      },
      manual_refunded_amount: "150.00",
    };
    await db.exec(`INSERT INTO refunds (
      id, tenant_id, payment_id, student_id, amount, currency,
      refund_method, status
    ) VALUES (
      '${refundTwo}', '${IDS.tenant}', '${IDS.payment}', '${IDS.student}',
      75, 'KES', 'cash', 'processed'
    );
    UPDATE payments SET status='refunded',
      metadata='${JSON.stringify(fullMetadata)}'::jsonb
      WHERE id='${IDS.payment}';
    UPDATE invoices SET amount_paid=0, balance=100, status='pending'
      WHERE id='${IDS.invoice}';
    UPDATE credit_notes SET remaining_balance=0, status='used'
      WHERE id='${noteId}'`);
    await probe();

    await db.exec(`UPDATE payments SET metadata=jsonb_set(
      metadata, '{overpayment_debits}',
      (metadata->'overpayment_debits') || (metadata->'overpayment_debits'->0)
    ) WHERE id='${IDS.payment}'`);
    await probe(false);

    const correction = {
      invoice_allocations: [],
      overpayment_debit_version: "v1",
      overpayment_debits: [{
        kind: "correction",
        source_id: IDS.payment,
        invoice_id: IDS.invoice,
        invoice_amount: "100.00",
        credit_note_id: noteId,
        credit_note_amount: "50.00",
      }],
    };
    await db.exec(`DELETE FROM refunds WHERE payment_id='${IDS.payment}';
      UPDATE payments SET status='failed', metadata=
        '${JSON.stringify(correction)}'::jsonb WHERE id='${IDS.payment}'`);
    await probe();

    await db.exec(`UPDATE payments SET metadata=jsonb_set(
      metadata, '{overpayment_debits,0,source_id}',
      '"${refundOne}"'::jsonb
    ) WHERE id='${IDS.payment}'`);
    await probe(false);
  } finally {
    await db.close();
  }
});

test("#R124 organization-scoped preflight covers exactly the requested cohort", async () => {
  const db = await setup();
  try {
    await db.exec(`INSERT INTO payments (
      id, tenant_id, receipt_number, student_id, invoice_id, amount,
      payment_method, payment_date, status, metadata, currency, organization_id
    ) VALUES (
      '90000000-0000-4000-8000-000000000099', '${IDS.tenant}', 'REC-BAD',
      '${IDS.otherStudent}', '${IDS.invoice}', 10, 'cash', '2026-08-20',
      'completed', '{}', 'KES', '${IDS.otherOrg}'
    )`);
    const scoped = await scalar(db, `SELECT public.materialize_finance_report_page(
      '${IDS.tenant}', 'fee_collection', ARRAY['${IDS.org}']::uuid[], NULL,
      NULL, NULL, NULL, NULL, NULL, 100) AS value`);
    assert.equal(scoped.rows.length, 0);
    await rejectsRelation(db, `SELECT public.materialize_finance_report_page(
      '${IDS.tenant}', 'fee_collection', ARRAY['${IDS.otherOrg}']::uuid[], NULL,
      NULL, NULL, NULL, NULL, NULL, 100)`,
    "poison in the requested school cohort must reject");
  } finally {
    await db.close();
  }
});

test("#R124 report continuation is bound to the exact initial filter cohort", async () => {
  const db = await setup();
  try {
    await db.exec(`UPDATE payments SET status='completed'
      WHERE id='${IDS.payment}';
      UPDATE invoices SET amount_paid=40, balance=60, status='partial'
      WHERE id='${IDS.invoice}'`);
    const first = await scalar(db, `SELECT public.materialize_finance_report_page(
      '${IDS.tenant}', 'fee_collection', ARRAY['${IDS.org}']::uuid[], NULL,
      NULL, NULL, NULL, NULL, NULL, 1, NULL) AS value`);
    assert.match(first.filter_identity, /^[0-9a-f]{32}$/);
    for (const changedScope of [
      `'fee_collection', ARRAY['${IDS.otherOrg}']::uuid[], NULL, NULL, NULL`,
      `'financial', ARRAY['${IDS.org}']::uuid[], NULL, NULL, NULL`,
      `'fee_collection', ARRAY['${IDS.org}']::uuid[], '${IDS.otherStudent}', NULL, NULL`,
    ]) {
      await assert.rejects(
        () => db.query(`SELECT public.materialize_finance_report_page(
          '${IDS.tenant}', ${changedScope}, '${first.next_after_id}',
          '${first.cutoff_id}', '${first.generation}', 1,
          '${first.filter_identity}')`),
        /filter identity changed/,
      );
    }
  } finally {
    await db.close();
  }
});

test("#R124 stable row materializers use one statement snapshot", async () => {
  const source = await readFile(migrationPath, "utf8");
  const reminder = source.slice(
    source.indexOf("CREATE OR REPLACE FUNCTION public.materialize_finance_reminder_invoice("),
    source.indexOf("CREATE OR REPLACE FUNCTION public.materialize_finance_receipt_payment("),
  );
  const receipt = source.slice(
    source.indexOf("CREATE OR REPLACE FUNCTION public.materialize_finance_receipt_payment("),
    source.indexOf("CREATE OR REPLACE FUNCTION public.materialize_finance_reminder_invoice_page("),
  );
  assert.match(reminder, /STABLE/);
  assert.match(receipt, /STABLE/);
  assert.match(reminder, /NOT public\.finance_invoice_is_coherent/);
  assert.match(receipt, /NOT public\.finance_payment_is_coherent/);
  assert(!reminder.includes("assert_finance_invoice_coherent"));
  assert(!receipt.includes("assert_finance_payment_coherent"));
});

test("#R124 SECURITY DEFINER helpers are private and public RPCs are service-role only", async () => {
  const db = await setup();
  try {
    const privileges = await db.query(`SELECT
      has_function_privilege('anon',
        'public.finance_payment_is_coherent(uuid,uuid)', 'EXECUTE') anon_helper,
      has_function_privilege('service_role',
        'public.finance_payment_is_coherent(uuid,uuid)', 'EXECUTE') service_helper,
      has_function_privilege('service_role',
        'public.finance_invoice_constituents_match(uuid,uuid)', 'EXECUTE') constituent_helper,
      has_function_privilege('service_role',
        'public.finance_credit_note_is_coherent(uuid,uuid)', 'EXECUTE') credit_note_helper,
      has_function_privilege('service_role',
        'public.finance_overpayment_invoice_debit_amount(uuid,uuid,uuid)',
        'EXECUTE') service_debit_helper,
      has_function_privilege('anon',
        'public.finance_jsonb_object(jsonb)', 'EXECUTE') anon_json_helper,
      has_function_privilege('authenticated',
        'public.finance_overpayment_debits_are_coherent(uuid,uuid)',
        'EXECUTE') auth_overpayment_helper,
      has_function_privilege('authenticated',
        'public.finance_overpayment_credit_asset_is_coherent(uuid,uuid,uuid,numeric,numeric)',
        'EXECUTE') auth_credit_asset_helper,
      has_function_privilege('service_role',
        'public.bump_finance_materialization_generation()', 'EXECUTE') trigger_helper,
      has_function_privilege('service_role',
        'public.credit_invoice_amount_paid(uuid,uuid,numeric)', 'EXECUTE') credit_helper,
      has_function_privilege('anon',
        'public.materialize_finance_receipt_payment(uuid,uuid)', 'EXECUTE') anon_rpc,
      has_function_privilege('authenticated',
        'public.materialize_finance_receipt_payment(uuid,uuid)', 'EXECUTE') auth_rpc,
      has_function_privilege('service_role',
        'public.materialize_finance_receipt_payment(uuid,uuid)', 'EXECUTE') service_rpc,
      has_table_privilege('service_role',
        'public.finance_materialization_generations', 'SELECT') generation_select`);
    assert.deepEqual(privileges.rows[0], {
      anon_helper: false,
      service_helper: true,
      constituent_helper: true,
      credit_note_helper: true,
      service_debit_helper: false,
      anon_json_helper: false,
      auth_overpayment_helper: false,
      auth_credit_asset_helper: false,
      trigger_helper: false,
      credit_helper: false,
      anon_rpc: false,
      auth_rpc: false,
      service_rpc: true,
      generation_select: false,
    });
    const privateFunctions = await db.query(`SELECT role_name, signature,
        has_function_privilege(role_name, signature, 'EXECUTE') AS allowed
      FROM (VALUES ('anon'), ('authenticated'), ('service_role'))
        AS roles(role_name)
      CROSS JOIN (VALUES
        ('public.finance_jsonb_object(jsonb)'),
        ('public.finance_overpayment_credit_asset_is_coherent(uuid,uuid,uuid,numeric,numeric)'),
        ('public.finance_overpayment_debits_are_coherent(uuid,uuid)'),
        ('public.finance_overpayment_invoice_debit_amount(uuid,uuid,uuid)'),
        ('public.finance_overpayment_credit_debit_amount(uuid,uuid,uuid)')
      ) AS functions(signature)
      ORDER BY role_name, signature`);
    assert.equal(privateFunctions.rows.length, 15);
    assert(
      privateFunctions.rows.every((row) => row.allowed === false),
      JSON.stringify(privateFunctions.rows),
    );
    const configs = await db.query(`SELECT proname, proconfig
      FROM pg_proc JOIN pg_namespace ON pg_namespace.oid=pg_proc.pronamespace
      WHERE pg_namespace.nspname='public'
        AND proname IN (
          'lock_finance_tenant_writer',
          'bump_finance_materialization_generation',
          'finance_invoice_core_is_coherent',
          'finance_jsonb_exact_money',
          'finance_jsonb_array',
          'finance_jsonb_object',
          'finance_invoice_constituents_match',
          'finance_stripe_effect_is_coherent',
          'finance_manual_refund_is_coherent',
          'finance_payment_net_amount',
          'finance_overpayment_credit_asset_is_coherent',
          'finance_overpayment_debits_are_coherent',
          'finance_overpayment_invoice_debit_amount',
          'finance_overpayment_credit_debit_amount',
          'finance_credit_note_is_coherent',
          'finance_payment_is_coherent',
          'finance_invoice_is_coherent',
          'lock_finance_payment_relations',
          'assert_finance_payment_coherent',
          'assert_finance_invoice_coherent',
          'credit_invoice_amount_paid',
          'reverse_captured_fee_allocations',
          'settle_mobile_money_fee_payment',
          'materialize_finance_reminder_invoice',
          'materialize_finance_receipt_payment',
          'materialize_finance_reminder_invoice_page',
          'materialize_finance_quarantine_page',
          'materialize_finance_report_page'
        )`);
    assert.equal(configs.rows.length, 28);
    for (const row of configs.rows) {
      assert(
        row.proconfig?.includes("search_path=\"\"") ||
          row.proconfig?.includes("search_path="),
        `${row.proname} must pin an empty search_path`,
      );
    }
    const readableNote = "b0000000-0000-4000-8000-000000000099";
    await db.exec(`INSERT INTO credit_notes (
      id, tenant_id, student_id, amount, currency, remaining_balance, status
    ) VALUES (
      '${readableNote}', '${IDS.tenant}', '${IDS.student}',
      10, 'KES', 10, 'active'
    )`);
    await db.exec("SET ROLE service_role");
    assert.equal(
      await scalar(db, `SELECT public.finance_payment_is_coherent(
        '${IDS.payment}', '${IDS.tenant}') AS value`),
      true,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_credit_note_is_coherent(
        '${readableNote}', '${IDS.tenant}') AS value`),
      true,
    );
    assert.equal(
      await scalar(db, `SELECT public.finance_invoice_constituents_match(
        '${IDS.invoice}', '${IDS.tenant}') AS value`),
      true,
    );
    await db.exec("RESET ROLE");

    await db.exec("SET ROLE anon");
    await assert.rejects(
      () => db.query("SELECT public.finance_jsonb_object('{}'::jsonb)"),
      /permission denied/,
    );
    await db.exec("RESET ROLE; SET ROLE authenticated");
    await assert.rejects(
      () => db.query(`SELECT public.finance_overpayment_invoice_debit_amount(
        '${IDS.payment}', '${IDS.invoice}', '${IDS.tenant}')`),
      /permission denied/,
    );
    await db.exec("RESET ROLE");
  } finally {
    await db.close();
  }
});

test("#R124 service-role RPCs reject malformed scope and continuation inputs", async () => {
  const db = await setup();
  try {
    await assert.rejects(
      () => db.query(`SELECT public.settle_mobile_money_fee_payment(
        '${IDS.payment}', '${IDS.tenant}', '[]'::jsonb, now())`),
      /invalid mobile-money fee settlement input/,
    );
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', NULL, NULL, NULL, NULL, 10)`),
      /reminder page must be between 1 and 100 rows/,
    );
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_report_page(
        '${IDS.tenant}', 'financial', NULL, NULL, '2026-08-31',
        '2026-08-01', NULL, NULL, NULL, 10)`),
      /date range is reversed/,
    );
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_quarantine_page(
        '${IDS.tenant}', '${IDS.payment}', NULL, NULL, 10)`),
      /exact cursor, cutoff, and generation tuple/,
    );
    for (const query of [
      `SELECT public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', NULL, NULL, NULL, NULL)`,
      `SELECT public.materialize_finance_report_page(
        '${IDS.tenant}', 'financial', NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, NULL)`,
      `SELECT public.materialize_finance_quarantine_page(
        '${IDS.tenant}', NULL, NULL, NULL, NULL)`,
    ]) {
      await assert.rejects(() => db.query(query), /page must be between/,
        "NULL LIMIT must never become an unbounded materialization");
    }
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_report_page(
        '${IDS.tenant}', NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, 10)`),
      /unsupported finance report materialization/,
    );
    await assert.rejects(
      () => db.query(`SELECT public.materialize_finance_report_page(
        '${IDS.tenant}', 'financial', ARRAY['${IDS.org}', NULL]::uuid[],
        NULL, NULL, NULL, NULL, NULL, NULL, 10)`),
      /organization scope contains null/,
    );
    for (const query of [
      `SELECT public.materialize_finance_reminder_invoice_page(
        '${IDS.tenant}', '2099-08-31', '${IDS.invoice}',
        '${IDS.invoice}', NULL, 10)`,
      `SELECT public.materialize_finance_report_page(
        '${IDS.tenant}', 'financial', NULL, NULL, NULL, NULL,
        '${IDS.invoice}', '${IDS.invoice}', NULL, 10)`,
      `SELECT public.materialize_finance_quarantine_page(
        '${IDS.tenant}', '${IDS.payment}', '${IDS.payment}', NULL, 10)`,
    ]) {
      await assert.rejects(
        () => db.query(query),
        /exact cursor, cutoff, and generation tuple/,
        "a continuation without its bound generation must fail closed",
      );
    }
  } finally {
    await db.close();
  }
});
