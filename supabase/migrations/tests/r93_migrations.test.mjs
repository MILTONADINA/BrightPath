import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import "./r99_late_fee_overcredit.test.mjs";
import "./bpa_work_and_leave.test.mjs";

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, ".."),
);

async function migrationSql(fileName) {
  return readFile(join(migrationsDirectory, fileName), "utf8");
}

async function applyMigrationIfPresent(database, fileName) {
  try {
    await database.exec(await migrationSql(fileName));
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

async function withDatabase(run) {
  const database = new PGlite();
  try {
    await run(database);
  } finally {
    await database.close();
  }
}

test("#53 restores all Prisma-projected created_at columns and defaults", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE alumni_event_registrations (
        id integer PRIMARY KEY,
        registration_date timestamptz NOT NULL
      );
      CREATE TABLE credit_note_applications (
        id integer PRIMARY KEY,
        applied_at timestamptz NOT NULL
      );
      CREATE TABLE jss_practical_scores (
        id integer PRIMARY KEY,
        graded_at timestamptz
      );
      INSERT INTO alumni_event_registrations VALUES (1, CURRENT_TIMESTAMP);
      INSERT INTO credit_note_applications VALUES (1, CURRENT_TIMESTAMP);
      INSERT INTO jss_practical_scores VALUES (1, CURRENT_TIMESTAMP);
    `);

    await applyMigrationIfPresent(
      database,
      "20260728081000_add_missing_created_at_columns.sql",
    );

    const contract = await database.query(`
      SELECT count(*) AS column_count
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN (
          'alumni_event_registrations',
          'credit_note_applications',
          'jss_practical_scores'
        )
        AND column_name = 'created_at'
        AND data_type = 'timestamp with time zone'
        AND datetime_precision = 6
        AND is_nullable = 'YES'
        AND column_default IS NOT NULL
    `);
    assert.equal(Number(contract.rows[0].column_count), 3);

    await database.exec(`
      INSERT INTO alumni_event_registrations (id, registration_date)
      VALUES (2, CURRENT_TIMESTAMP);
      INSERT INTO credit_note_applications (id, applied_at)
      VALUES (2, CURRENT_TIMESTAMP);
      INSERT INTO jss_practical_scores (id, graded_at)
      VALUES (2, CURRENT_TIMESTAMP);
    `);

    const legacyRows = await database.query(`
      SELECT
        (SELECT count(*) FROM alumni_event_registrations
          WHERE id = 1 AND created_at IS NOT NULL) AS alumni_count,
        (SELECT count(*) FROM credit_note_applications
          WHERE id = 1 AND created_at IS NOT NULL) AS credit_count,
        (SELECT count(*) FROM jss_practical_scores
          WHERE id = 1 AND created_at IS NOT NULL) AS score_count
    `);
    assert.deepEqual(
      [
        Number(legacyRows.rows[0].alumni_count),
        Number(legacyRows.rows[0].credit_count),
        Number(legacyRows.rows[0].score_count),
      ],
      [1, 1, 1],
    );

    const defaultedRows = await database.query(`
      SELECT
        (SELECT created_at IS NOT NULL
          FROM alumni_event_registrations WHERE id = 2) AS alumni_default,
        (SELECT created_at IS NOT NULL
          FROM credit_note_applications WHERE id = 2) AS credit_default,
        (SELECT created_at IS NOT NULL
          FROM jss_practical_scores WHERE id = 2) AS score_default
    `);
    assert.deepEqual(defaultedRows.rows[0], {
      alumni_default: true,
      credit_default: true,
      score_default: true,
    });
  });
});

test("#55 makes grades.percentage stored, generated, and self-updating", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE grades (
        id integer PRIMARY KEY,
        marks_obtained numeric(6,2) NOT NULL,
        max_marks integer NOT NULL,
        percentage numeric(5,2)
      );
      INSERT INTO grades VALUES (1, 25, 40, NULL);
    `);

    await applyMigrationIfPresent(
      database,
      "20260728082000_restore_grades_generated_percentage.sql",
    );

    const contract = await database.query(`
      SELECT is_generated
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'grades'
        AND column_name = 'percentage'
    `);
    assert.equal(contract.rows[0].is_generated, "ALWAYS");

    let percentage = await database.query(
      "SELECT percentage FROM grades WHERE id = 1",
    );
    assert.equal(percentage.rows[0].percentage, "62.50");

    await database.exec(
      "UPDATE grades SET marks_obtained = 30 WHERE id = 1",
    );
    percentage = await database.query(
      "SELECT percentage FROM grades WHERE id = 1",
    );
    assert.equal(percentage.rows[0].percentage, "75.00");

    await assert.rejects(
      database.exec("UPDATE grades SET percentage = 99 WHERE id = 1"),
      (error) => error?.code === "428C9",
    );
  });
});

test("#45 removes anon ACL and PUBLIC read policies from sensitive tables", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT ON TABLES TO anon;
      CREATE FUNCTION public.is_platform_admin()
      RETURNS boolean
      LANGUAGE sql
      STABLE
      AS $$ SELECT false $$;

      CREATE TABLE analytics_monthly_metrics (id integer);
      CREATE TABLE platform_payment_settings (id integer);
      CREATE TABLE platform_settings (id integer);

      ALTER TABLE analytics_monthly_metrics ENABLE ROW LEVEL SECURITY;
      ALTER TABLE platform_payment_settings ENABLE ROW LEVEL SECURITY;
      ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

      CREATE POLICY analytics_monthly_metrics_read
        ON analytics_monthly_metrics FOR SELECT USING (true);
      CREATE POLICY platform_payment_settings_read
        ON platform_payment_settings FOR SELECT USING (true);
      CREATE POLICY platform_settings_read
        ON platform_settings FOR SELECT USING (true);

      GRANT SELECT ON
        analytics_monthly_metrics,
        platform_payment_settings,
        platform_settings
      TO anon, authenticated;
    `);

    await database.exec("CREATE TABLE default_privilege_probe (id integer)");
    const defaultPrivilegeBefore = await database.query(`
      SELECT has_table_privilege(
        'anon',
        'public.default_privilege_probe',
        'SELECT'
      ) AS anon_can_select
    `);
    assert.equal(defaultPrivilegeBefore.rows[0].anon_can_select, true);
    await database.exec("DROP TABLE default_privilege_probe");

    await applyMigrationIfPresent(
      database,
      "20260728083000_restrict_sensitive_platform_table_reads.sql",
    );

    const privileges = await database.query(`
      SELECT
        has_table_privilege(
          'anon',
          'public.analytics_monthly_metrics',
          'SELECT'
        ) AS metrics,
        has_table_privilege(
          'anon',
          'public.platform_payment_settings',
          'SELECT'
        ) AS payment_settings,
        has_table_privilege(
          'anon',
          'public.platform_settings',
          'SELECT'
        ) AS settings
    `);
    assert.deepEqual(privileges.rows[0], {
      metrics: false,
      payment_settings: false,
      settings: false,
    });

    const policies = await database.query(`
      SELECT tablename, roles, qual
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename IN (
          'analytics_monthly_metrics',
          'platform_payment_settings',
          'platform_settings'
        )
        AND cmd = 'SELECT'
      ORDER BY tablename
    `);
    assert.equal(policies.rows.length, 3);
    for (const policy of policies.rows) {
      assert.deepEqual(policy.roles, ["authenticated"]);
      assert.match(policy.qual, /is_platform_admin\(\)/);
    }

    await database.exec("CREATE TABLE future_sensitive_table (id integer)");
    const futurePrivilege = await database.query(`
      SELECT has_table_privilege(
        'anon',
        'public.future_sensitive_table',
        'SELECT'
      ) AS anon_can_select
    `);
    assert.equal(futurePrivilege.rows[0].anon_can_select, false);
  });
});

test("#48 requires unique versions and a forward-only history repair", async () => {
  const files = (await readdir(migrationsDirectory)).filter((fileName) =>
    /^\d{14}_.*\.sql$/.test(fileName)
  );
  const versions = new Map();
  for (const fileName of files) {
    const version = fileName.slice(0, 14);
    versions.set(version, [...(versions.get(version) ?? []), fileName]);
  }
  const duplicates = [...versions.entries()]
    .filter(([, names]) => names.length > 1)
    .map(([version, names]) => ({ version, names: names.sort() }));
  assert.deepEqual(duplicates, []);

  assert.equal(
    versions.get("20260728080000")?.[0],
    "20260728080000_reconcile_tenant_admin_settings_migration_history.sql",
  );
  assert.equal(
    versions.get("20260731010000")?.[0],
    "20260731010000_reconcile_file_and_tenant_settings_contracts.sql",
  );
});

test("#48 forward replay restores both contracts after history divergence", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE tenants (id uuid PRIMARY KEY);
      CREATE FUNCTION public.get_user_tenant_id()
      RETURNS uuid
      LANGUAGE sql
      STABLE
      AS $$ SELECT NULL::uuid $$;
      CREATE FUNCTION public.is_platform_admin()
      RETURNS boolean
      LANGUAGE sql
      STABLE
      AS $$ SELECT false $$;
    `);

    await applyMigrationIfPresent(
      database,
      "20260731010000_reconcile_file_and_tenant_settings_contracts.sql",
    );

    const contracts = await database.query(`
      SELECT
        to_regclass('public.file_records') IS NOT NULL AS file_records,
        to_regclass('public.tenant_admin_settings') IS NOT NULL AS settings
    `);
    assert.deepEqual(contracts.rows[0], {
      file_records: true,
      settings: true,
    });

    const isolation = await database.query(`
      SELECT relname, relrowsecurity
      FROM pg_class
      WHERE relname IN ('file_records', 'tenant_admin_settings')
      ORDER BY relname
    `);
    assert.deepEqual(isolation.rows, [
      { relname: "file_records", relrowsecurity: true },
      { relname: "tenant_admin_settings", relrowsecurity: true },
    ]);

    await applyMigrationIfPresent(
      database,
      "20260731010000_reconcile_file_and_tenant_settings_contracts.sql",
    );
  });
});

test("#50 restores school_id until the application contract is cut over", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE organizations (id uuid PRIMARY KEY);
      CREATE TABLE profiles (
        id uuid PRIMARY KEY,
        organization_id uuid
      );
      CREATE TABLE user_invitations_v2 (
        id uuid PRIMARY KEY,
        organization_id uuid
      );
      CREATE TABLE departments (
        id uuid PRIMARY KEY,
        organization_id uuid
      );

      INSERT INTO organizations VALUES
        ('81000000-0000-0000-0000-000000000001'),
        ('82000000-0000-0000-0000-000000000001'),
        ('83000000-0000-0000-0000-000000000001');
      INSERT INTO profiles VALUES (
        '91000000-0000-0000-0000-000000000001',
        '81000000-0000-0000-0000-000000000001'
      );
      INSERT INTO user_invitations_v2 VALUES (
        '92000000-0000-0000-0000-000000000001',
        '82000000-0000-0000-0000-000000000001'
      );
      INSERT INTO departments VALUES (
        '93000000-0000-0000-0000-000000000001',
        '83000000-0000-0000-0000-000000000001'
      );
    `);

    await applyMigrationIfPresent(
      database,
      "20260728084000_restore_school_id_until_contract_cutover.sql",
    );

    const columns = await database.query(`
      SELECT count(*) AS school_id_columns
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name IN (
          'profiles',
          'user_invitations_v2',
          'departments'
        )
        AND column_name = 'school_id'
    `);
    assert.equal(Number(columns.rows[0].school_id_columns), 3);

    const backfill = await database.query(`
      SELECT
        (SELECT school_id::text FROM profiles) AS profile_school_id,
        (SELECT school_id::text FROM user_invitations_v2) AS invite_school_id,
        (SELECT school_id::text FROM departments) AS department_school_id
    `);
    assert.deepEqual(backfill.rows[0], {
      profile_school_id: "81000000-0000-0000-0000-000000000001",
      invite_school_id: "82000000-0000-0000-0000-000000000001",
      department_school_id: "83000000-0000-0000-0000-000000000001",
    });

    const indexes = await database.query(`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname IN (
          'idx_profiles_school',
          'idx_user_invitations_v2_school_id_fk'
        )
      ORDER BY indexname
    `);
    assert.deepEqual(
      indexes.rows.map((row) => row.indexname),
      ["idx_profiles_school", "idx_user_invitations_v2_school_id_fk"],
    );

    await database.exec(`
      DELETE FROM organizations
      WHERE id = '81000000-0000-0000-0000-000000000001';
      DELETE FROM organizations
      WHERE id = '82000000-0000-0000-0000-000000000001';
    `);

    const deleteActions = await database.query(`
      SELECT
        (SELECT count(*) FROM profiles) AS profile_count,
        (SELECT count(*) FROM profiles WHERE school_id IS NULL) AS nulled_profiles,
        (SELECT count(*) FROM user_invitations_v2) AS invite_count
    `);
    assert.deepEqual(
      {
        profileCount: Number(deleteActions.rows[0].profile_count),
        nulledProfiles: Number(deleteActions.rows[0].nulled_profiles),
        inviteCount: Number(deleteActions.rows[0].invite_count),
      },
      { profileCount: 1, nulledProfiles: 1, inviteCount: 0 },
    );
  });
});

test("#R96 settles mobile-money payments and invoices in one transaction", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;

      CREATE TABLE invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        amount_paid numeric(15, 2) DEFAULT 0,
        total_amount numeric(15, 2) NOT NULL,
        balance numeric(15, 2),
        status varchar(50) NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        amount numeric(15, 2) NOT NULL,
        status varchar(50) NOT NULL,
        metadata jsonb,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payment_allocations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        payment_id uuid NOT NULL,
        invoice_id uuid NOT NULL,
        amount numeric(15, 2) NOT NULL CHECK (amount <> 13)
      );
      CREATE TABLE subscription_invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        status text,
        paid_at timestamptz,
        updated_at timestamptz DEFAULT now()
      );
      CREATE TABLE subscription_payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        status text,
        processed_at timestamptz,
        updated_at timestamptz DEFAULT now()
      );
    `);

    await applyMigrationIfPresent(
      database,
      "20260714130000_credit_invoice_terminal_status_guard.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731090000_atomic_mobile_money_settlement.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731203000_preserve_late_mobile_money_receipts.sql",
    );

    const tenant = "10000000-0000-0000-0000-000000000001";
    const feeInvoice = "20000000-0000-0000-0000-000000000001";
    const feePayment = "30000000-0000-0000-0000-000000000001";
    const terminalInvoice = "20000000-0000-0000-0000-000000000002";
    const terminalPayment = "30000000-0000-0000-0000-000000000002";
    const allocationFailInvoice = "20000000-0000-0000-0000-000000000003";
    const allocationFailPayment = "30000000-0000-0000-0000-000000000003";
    const subscriptionInvoice = "40000000-0000-0000-0000-000000000001";
    const subscriptionPayment = "50000000-0000-0000-0000-000000000001";
    const missingSubscriptionInvoice = "40000000-0000-0000-0000-000000000002";
    const missingSubscriptionPayment = "50000000-0000-0000-0000-000000000002";

    await database.exec(`
      INSERT INTO invoices
        (id, tenant_id, amount_paid, total_amount, balance, status)
      VALUES
        ('${feeInvoice}', '${tenant}', 0, 100, 100, 'pending'),
        ('${terminalInvoice}', '${tenant}', 0, 100, 100, 'cancelled'),
        ('${allocationFailInvoice}', '${tenant}', 0, 100, 100, 'pending');
      INSERT INTO payments
        (id, tenant_id, invoice_id, amount, status, metadata)
      VALUES
        ('${feePayment}', '${tenant}', '${feeInvoice}', 40, 'pending', '{}'),
        (
          '${terminalPayment}',
          '${tenant}',
          '${terminalInvoice}',
          20,
          'pending',
          '{}'
        ),
        (
          '${allocationFailPayment}',
          '${tenant}',
          '${allocationFailInvoice}',
          13,
          'pending',
          '{}'
        );
      INSERT INTO subscription_invoices (id, tenant_id, status)
      VALUES ('${subscriptionInvoice}', '${tenant}', 'pending');
      INSERT INTO subscription_payments
        (id, tenant_id, invoice_id, status)
      VALUES
        (
          '${subscriptionPayment}',
          '${tenant}',
          '${subscriptionInvoice}',
          'pending'
        ),
        (
          '${missingSubscriptionPayment}',
          '${tenant}',
          '${missingSubscriptionInvoice}',
          'pending'
        );
    `);

    const feeOutcome = await database.query(`
      SELECT public.settle_mobile_money_fee_payment(
        '${feePayment}',
        '${tenant}',
        '{"provider":"mtn"}',
        '2026-07-31T09:00:00Z'
      ) AS outcome
    `);
    assert.equal(feeOutcome.rows[0].outcome, "settled");

    const settledFee = await database.query(`
      SELECT
        payment.status AS payment_status,
        payment.metadata->>'provider' AS provider,
        invoice.amount_paid,
        invoice.balance,
        invoice.status AS invoice_status,
        (
          SELECT count(*)
          FROM payment_allocations
          WHERE payment_id = '${feePayment}'
            AND tenant_id = '${tenant}'
        ) AS allocation_count
      FROM payments AS payment
      JOIN invoices AS invoice ON invoice.id = payment.invoice_id
      WHERE payment.id = '${feePayment}'
    `);
    assert.deepEqual(
      {
        ...settledFee.rows[0],
        allocation_count: Number(settledFee.rows[0].allocation_count),
      },
      {
        payment_status: "completed",
        provider: "mtn",
        amount_paid: "40.00",
        balance: "60.00",
        invoice_status: "partial",
        allocation_count: 1,
      },
    );

    const replay = await database.query(`
      SELECT public.settle_mobile_money_fee_payment(
        '${feePayment}',
        '${tenant}',
        '{"provider":"airtel"}',
        '2026-07-31T09:01:00Z'
      ) AS outcome
    `);
    assert.equal(replay.rows[0].outcome, "unchanged");
    const replayState = await database.query(`
      SELECT
        (SELECT amount_paid FROM invoices WHERE id = '${feeInvoice}')
          AS amount_paid,
        (SELECT count(*) FROM payment_allocations
          WHERE payment_id = '${feePayment}') AS allocation_count
    `);
    assert.deepEqual(
      {
        amount_paid: replayState.rows[0].amount_paid,
        allocation_count: Number(replayState.rows[0].allocation_count),
      },
      { amount_paid: "40.00", allocation_count: 1 },
    );

    const terminalOutcome = await database.query(`
      SELECT public.settle_mobile_money_fee_payment(
        '${terminalPayment}',
        '${tenant}',
        '{}',
        '2026-07-31T09:02:00Z'
      ) AS outcome
    `);
    assert.equal(terminalOutcome.rows[0].outcome, "settled");
    const terminalReceipt = await database.query(`
      SELECT
        payment.status AS payment_status,
        payment.invoice_id::text AS payment_invoice_id,
        (SELECT amount_paid FROM invoices WHERE id = '${terminalInvoice}')
          AS amount_paid,
        (SELECT status FROM invoices WHERE id = '${terminalInvoice}')
          AS invoice_status
      FROM payments AS payment
      WHERE payment.id = '${terminalPayment}'
    `);
    assert.deepEqual(terminalReceipt.rows[0], {
      payment_status: "completed",
      payment_invoice_id: null,
      amount_paid: "0.00",
      invoice_status: "cancelled",
    });

    await assert.rejects(
      database.query(`
        SELECT public.settle_mobile_money_fee_payment(
          '${allocationFailPayment}',
          '${tenant}',
          '{}',
          '2026-07-31T09:03:00Z'
        )
      `),
      (error) => error?.code === "23514",
    );
    const allocationRollback = await database.query(`
      SELECT
        payment.status AS payment_status,
        invoice.amount_paid,
        (SELECT count(*) FROM payment_allocations
          WHERE payment_id = '${allocationFailPayment}') AS allocation_count
      FROM payments AS payment
      JOIN invoices AS invoice ON invoice.id = payment.invoice_id
      WHERE payment.id = '${allocationFailPayment}'
    `);
    assert.deepEqual(
      {
        ...allocationRollback.rows[0],
        allocation_count: Number(
          allocationRollback.rows[0].allocation_count,
        ),
      },
      {
        payment_status: "pending",
        amount_paid: "0.00",
        allocation_count: 0,
      },
    );

    const subscriptionOutcome = await database.query(`
      SELECT public.settle_mobile_money_subscription_payment(
        '${subscriptionPayment}',
        '${tenant}',
        '2026-07-31T09:04:00Z'
      ) AS outcome
    `);
    assert.equal(subscriptionOutcome.rows[0].outcome, "settled");
    const settledSubscription = await database.query(`
      SELECT
        payment.status AS payment_status,
        invoice.status AS invoice_status,
        invoice.paid_at
      FROM subscription_payments AS payment
      JOIN subscription_invoices AS invoice ON invoice.id = payment.invoice_id
      WHERE payment.id = '${subscriptionPayment}'
    `);
    assert.equal(settledSubscription.rows[0].payment_status, "completed");
    assert.equal(settledSubscription.rows[0].invoice_status, "paid");
    assert.ok(settledSubscription.rows[0].paid_at);

    await assert.rejects(
      database.query(`
        SELECT public.settle_mobile_money_subscription_payment(
          '${missingSubscriptionPayment}',
          '${tenant}',
          '2026-07-31T09:05:00Z'
        )
      `),
      /linked subscription invoice was missing/,
    );
    const missingInvoiceRollback = await database.query(`
      SELECT status
      FROM subscription_payments
      WHERE id = '${missingSubscriptionPayment}'
    `);
    assert.equal(missingInvoiceRollback.rows[0].status, "pending");

    const privileges = await database.query(`
      SELECT
        has_function_privilege(
          'service_role',
          'public.settle_mobile_money_fee_payment(
            uuid, uuid, jsonb, timestamptz
          )',
          'EXECUTE'
        ) AS fee_service,
        has_function_privilege(
          'anon',
          'public.settle_mobile_money_fee_payment(
            uuid, uuid, jsonb, timestamptz
          )',
          'EXECUTE'
        ) AS fee_anon,
        has_function_privilege(
          'authenticated',
          'public.settle_mobile_money_subscription_payment(
            uuid, uuid, timestamptz
          )',
          'EXECUTE'
        ) AS subscription_authenticated
    `);
    assert.deepEqual(privileges.rows[0], {
      fee_service: true,
      fee_anon: false,
      subscription_authenticated: false,
    });
  });
});

test("#R97 preserves a late fee receipt when its invoice is terminal", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;

      CREATE TABLE invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        amount_paid numeric(15, 2) DEFAULT 0,
        total_amount numeric(15, 2) NOT NULL,
        balance numeric(15, 2),
        status varchar(50) NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        amount numeric(15, 2) NOT NULL,
        status varchar(50) NOT NULL,
        metadata jsonb,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payment_allocations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        payment_id uuid NOT NULL,
        invoice_id uuid NOT NULL,
        amount numeric(15, 2) NOT NULL
      );
      CREATE TABLE subscription_invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        status text,
        paid_at timestamptz,
        updated_at timestamptz DEFAULT now()
      );
      CREATE TABLE subscription_payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        status text,
        processed_at timestamptz,
        updated_at timestamptz DEFAULT now()
      );
    `);

    await applyMigrationIfPresent(
      database,
      "20260714130000_credit_invoice_terminal_status_guard.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731090000_atomic_mobile_money_settlement.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731203000_preserve_late_mobile_money_receipts.sql",
    );

    const tenant = "10000000-0000-0000-0000-000000000001";
    const invoice = "20000000-0000-0000-0000-000000000001";
    const payment = "30000000-0000-0000-0000-000000000001";
    await database.exec(`
      INSERT INTO invoices
        (id, tenant_id, amount_paid, total_amount, balance, status)
      VALUES ('${invoice}', '${tenant}', 0, 100, 100, 'cancelled');
      INSERT INTO payments
        (id, tenant_id, invoice_id, amount, status, metadata)
      VALUES (
        '${payment}',
        '${tenant}',
        '${invoice}',
        40,
        'pending',
        '{"provider":"mtn"}'
      );
    `);

    const result = await database.query(`
      SELECT public.settle_mobile_money_fee_payment(
        '${payment}',
        '${tenant}',
        '{"provider":"mtn","provider_receipt":"receipt-1"}',
        '2026-07-31T20:30:00Z'
      ) AS outcome
    `);
    assert.equal(result.rows[0].outcome, "settled");

    const state = await database.query(`
      SELECT
        payment.status AS payment_status,
        payment.invoice_id::text AS payment_invoice_id,
        payment.metadata->>'provider_receipt' AS provider_receipt,
        payment.metadata->>'needs_review' AS needs_review,
        payment.metadata->>'review_reason' AS review_reason,
        payment.metadata->>'original_invoice_id' AS original_invoice_id,
        payment.metadata->>'linked_invoice_status' AS linked_invoice_status,
        (SELECT status FROM invoices WHERE id = '${invoice}') AS invoice_status,
        (SELECT amount_paid FROM invoices WHERE id = '${invoice}') AS amount_paid,
        (SELECT balance FROM invoices WHERE id = '${invoice}') AS balance,
        (SELECT count(*) FROM payment_allocations
          WHERE payment_id = '${payment}') AS allocation_count
      FROM payments AS payment
      WHERE payment.id = '${payment}'
    `);
    assert.deepEqual(
      {
        ...state.rows[0],
        allocation_count: Number(state.rows[0].allocation_count),
      },
      {
        payment_status: "completed",
        payment_invoice_id: null,
        provider_receipt: "receipt-1",
        needs_review: "true",
        review_reason: "late_payment_for_terminal_invoice",
        original_invoice_id: invoice,
        linked_invoice_status: "cancelled",
        invoice_status: "cancelled",
        amount_paid: "0.00",
        balance: "100.00",
        allocation_count: 0,
      },
    );

    const replay = await database.query(`
      SELECT public.settle_mobile_money_fee_payment(
        '${payment}',
        '${tenant}',
        '{}',
        '2026-07-31T20:31:00Z'
      ) AS outcome
    `);
    assert.equal(replay.rows[0].outcome, "unchanged");
  });
});

test("#R97 never resurrects a terminal subscription invoice", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;

      CREATE TABLE invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        amount_paid numeric(15, 2) DEFAULT 0,
        total_amount numeric(15, 2) NOT NULL,
        balance numeric(15, 2),
        status varchar(50) NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        amount numeric(15, 2) NOT NULL,
        status varchar(50) NOT NULL,
        metadata jsonb,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE payment_allocations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL,
        payment_id uuid NOT NULL,
        invoice_id uuid NOT NULL,
        amount numeric(15, 2) NOT NULL
      );
      CREATE TABLE subscription_invoices (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        status text,
        paid_at timestamptz,
        updated_at timestamptz DEFAULT now()
      );
      CREATE TABLE subscription_payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        invoice_id uuid,
        status text,
        processed_at timestamptz,
        updated_at timestamptz DEFAULT now()
      );
    `);

    await database.exec(`
      CREATE FUNCTION public.credit_invoice_amount_paid(
        p_invoice_id uuid,
        p_tenant_id uuid,
        p_amount numeric
      )
      RETURNS TABLE (
        id uuid,
        amount_paid numeric,
        total_amount numeric,
        status character varying
      )
      LANGUAGE sql
      AS $$ SELECT NULL::uuid, NULL::numeric, NULL::numeric, NULL::varchar
            WHERE false $$;
    `);
    await applyMigrationIfPresent(
      database,
      "20260731090000_atomic_mobile_money_settlement.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731203000_preserve_late_mobile_money_receipts.sql",
    );

    const tenant = "10000000-0000-0000-0000-000000000001";
    const refundedInvoice = "40000000-0000-0000-0000-000000000001";
    const refundedPayment = "50000000-0000-0000-0000-000000000001";
    const paidInvoice = "40000000-0000-0000-0000-000000000002";
    const paidPayment = "50000000-0000-0000-0000-000000000002";
    const replacementPayment = "50000000-0000-0000-0000-000000000003";
    await database.exec(`
      INSERT INTO subscription_invoices (id, tenant_id, status, paid_at)
      VALUES
        ('${refundedInvoice}', '${tenant}', 'refunded', NULL),
        (
          '${paidInvoice}',
          '${tenant}',
          'paid',
          '2026-07-30T12:00:00Z'
        );
      INSERT INTO subscription_payments (id, tenant_id, invoice_id, status)
      VALUES
        ('${refundedPayment}', '${tenant}', '${refundedInvoice}', 'pending'),
        ('${paidPayment}', '${tenant}', '${paidInvoice}', 'pending'),
        ('${replacementPayment}', '${tenant}', '${paidInvoice}', 'completed');
    `);

    for (const [payment, processedAt] of [
      [refundedPayment, "2026-07-31T20:32:00Z"],
      [paidPayment, "2026-07-31T20:33:00Z"],
    ]) {
      const result = await database.query(`
        SELECT public.settle_mobile_money_subscription_payment(
          '${payment}',
          '${tenant}',
          '${processedAt}'
        ) AS outcome
      `);
      assert.equal(result.rows[0].outcome, "settled");
    }

    const states = await database.query(`
      SELECT
        payment.id::text AS payment_id,
        payment.status AS payment_status,
        invoice.status AS invoice_status,
        CASE
          WHEN payment.id = '${refundedPayment}' THEN invoice.paid_at IS NULL
          ELSE invoice.paid_at = '2026-07-30T12:00:00Z'::timestamptz
        END AS paid_at_preserved
      FROM subscription_payments AS payment
      JOIN subscription_invoices AS invoice ON invoice.id = payment.invoice_id
      ORDER BY payment.id
    `);
    assert.deepEqual(states.rows, [
      {
        payment_id: refundedPayment,
        payment_status: "refund_required",
        invoice_status: "refunded",
        paid_at_preserved: true,
      },
      {
        payment_id: paidPayment,
        payment_status: "refund_required",
        invoice_status: "paid",
        paid_at_preserved: true,
      },
      {
        payment_id: replacementPayment,
        payment_status: "completed",
        invoice_status: "paid",
        paid_at_preserved: true,
      },
    ]);

    const completedForPaidInvoice = await database.query(`
      SELECT count(*) AS completed_count
      FROM subscription_payments
      WHERE invoice_id = '${paidInvoice}'
        AND status = 'completed'
    `);
    assert.equal(Number(completedForPaidInvoice.rows[0].completed_count), 1);

    const replay = await database.query(`
      SELECT public.settle_mobile_money_subscription_payment(
        '${paidPayment}',
        '${tenant}',
        '2026-07-31T20:34:00Z'
      ) AS outcome
    `);
    assert.equal(replay.rows[0].outcome, "unchanged");
  });
});

test("#R97 accepts the API client-message id contract through 255 chars", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE conversation_messages (
        id integer PRIMARY KEY,
        client_message_id varchar(64)
      );
      INSERT INTO conversation_messages (id, client_message_id)
      VALUES (1, repeat('a', 64));
    `);

    await applyMigrationIfPresent(
      database,
      "20260731202700_widen_client_message_id_to_api_contract.sql",
    );

    const contract = await database.query(`
      SELECT character_maximum_length
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'conversation_messages'
        AND column_name = 'client_message_id'
    `);
    assert.equal(Number(contract.rows[0].character_maximum_length), 255);

    await database.exec(`
      INSERT INTO conversation_messages (id, client_message_id)
      VALUES (2, repeat('b', 255))
    `);
    await assert.rejects(
      database.exec(`
        INSERT INTO conversation_messages (id, client_message_id)
        VALUES (3, repeat('c', 256))
      `),
      (error) => error?.code === "22001",
    );
  });
});

test("#R97 reconciles baseline kitchen stock thresholds for catering stats", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE kitchen_inventory (
        id integer PRIMARY KEY,
        tenant_id uuid NOT NULL,
        quantity numeric(10, 2) NOT NULL DEFAULT 0,
        reorder_level numeric(10, 2)
      );
      INSERT INTO kitchen_inventory
        (id, tenant_id, quantity, reorder_level)
      VALUES
        (1, '10000000-0000-0000-0000-000000000001', 2.50, 2.75),
        (2, '10000000-0000-0000-0000-000000000001', 1.00, NULL);
    `);

    await applyMigrationIfPresent(
      database,
      "20260731202800_reconcile_kitchen_inventory_stock_threshold.sql",
    );

    const contract = await database.query(`
      SELECT data_type, numeric_precision, numeric_scale, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'kitchen_inventory'
        AND column_name = 'min_stock_level'
    `);
    assert.deepEqual(contract.rows, [{
      data_type: "numeric",
      numeric_precision: 10,
      numeric_scale: 2,
      column_default: "0",
    }]);

    const thresholds = await database.query(`
      SELECT id, min_stock_level
      FROM kitchen_inventory
      ORDER BY id
    `);
    assert.deepEqual(thresholds.rows, [
      { id: 1, min_stock_level: "2.75" },
      { id: 2, min_stock_level: "0.00" },
    ]);

    const stats = await database.query(`
      SELECT count(*) AS low_stock
      FROM kitchen_inventory
      WHERE tenant_id = '10000000-0000-0000-0000-000000000001'
        AND quantity <= COALESCE(min_stock_level, 0)
    `);
    assert.equal(Number(stats.rows[0].low_stock), 1);

    await applyMigrationIfPresent(
      database,
      "20260731202800_reconcile_kitchen_inventory_stock_threshold.sql",
    );
  });
});

test("#R97 normalizes the alternate catering threshold without reorder_level", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE kitchen_inventory (
        id integer PRIMARY KEY,
        quantity integer NOT NULL DEFAULT 0,
        min_stock_level integer DEFAULT 0
      );
      INSERT INTO kitchen_inventory (id, quantity, min_stock_level)
      VALUES (1, 4, 7), (2, 2, NULL);
    `);

    await applyMigrationIfPresent(
      database,
      "20260731202800_reconcile_kitchen_inventory_stock_threshold.sql",
    );

    const contract = await database.query(`
      SELECT data_type, numeric_precision, numeric_scale, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'kitchen_inventory'
        AND column_name = 'min_stock_level'
    `);
    assert.deepEqual(contract.rows, [{
      data_type: "numeric",
      numeric_precision: 10,
      numeric_scale: 2,
      column_default: "0",
    }]);

    const thresholds = await database.query(`
      SELECT id, min_stock_level
      FROM kitchen_inventory
      ORDER BY id
    `);
    assert.deepEqual(thresholds.rows, [
      { id: 1, min_stock_level: "7.00" },
      { id: 2, min_stock_level: "0.00" },
    ]);
  });
});

test("#R97 forward-only bridge makes divergent history replayable", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE TABLE user_roles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES auth.users(id),
        role text NOT NULL
      );
      CREATE TABLE notification_preferences (id integer PRIMARY KEY);
      CREATE TABLE login_attempts (id integer PRIMARY KEY);
      CREATE TABLE payments (id integer PRIMARY KEY);
      CREATE TABLE invoices (id integer PRIMARY KEY);
      CREATE TABLE credit_notes (id integer PRIMARY KEY);
      CREATE TABLE fee_structures (id integer PRIMARY KEY);
      CREATE TABLE student_enrollments (id integer PRIMARY KEY);
      CREATE TABLE grades (id integer PRIMARY KEY);
    `);

    await applyMigrationIfPresent(
      database,
      "20260117000001_bridge_clean_replay_history_divergence.sql",
    );

    const reconciledColumns = await database.query(`
      SELECT count(*) AS column_count
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (table_name, column_name) IN (
          ('notification_preferences', 'tenant_id'),
          ('login_attempts', 'tenant_id'),
          ('payments', 'deleted_at'),
          ('invoices', 'deleted_at'),
          ('credit_notes', 'deleted_at'),
          ('fee_structures', 'deleted_at'),
          ('student_enrollments', 'deleted_at'),
          ('grades', 'deleted_at')
        )
    `);
    assert.equal(Number(reconciledColumns.rows[0].column_count), 8);

    // This is the exact insert shape that aborts historical migration 00007
    // after 00003 was neutralised. The bridge must suppress only this retired
    // orphan role; it must not create an auth identity to satisfy the FK.
    await database.exec(`
      INSERT INTO public.user_roles (user_id, role)
      SELECT '498f71d5-4b67-4791-84f3-8b353eb882ac', 'platform_admin'
      WHERE NOT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = '498f71d5-4b67-4791-84f3-8b353eb882ac'
          AND role = 'platform_admin'
      );
    `);
    const retiredRole = await database.query(`
      SELECT count(*) AS role_count FROM public.user_roles
    `);
    assert.equal(Number(retiredRole.rows[0].role_count), 0);

    const placeholder = await database.query(`
      SELECT
        obj_description(
          'public._prisma_migrations'::regclass,
          'pg_class'
        ) AS marker,
        relrowsecurity
      FROM pg_class
      WHERE oid = 'public._prisma_migrations'::regclass
    `);
    assert.deepEqual(placeholder.rows, [{
      marker: "brightpath-clean-replay-placeholder-v1",
      relrowsecurity: true,
    }]);

    await applyMigrationIfPresent(
      database,
      "20260731203100_finalize_clean_replay_history_bridge.sql",
    );

    const cleanup = await database.query(`
      SELECT
        to_regclass('public._prisma_migrations') IS NULL AS ledger_removed,
        to_regprocedure(
          'public.bp_skip_retired_test_platform_role()'
        ) IS NULL AS function_removed,
        NOT EXISTS (
          SELECT 1 FROM pg_trigger
          WHERE tgname = 'bp_skip_retired_test_platform_role'
            AND NOT tgisinternal
        ) AS trigger_removed
    `);
    assert.deepEqual(cleanup.rows, [{
      ledger_removed: true,
      function_removed: true,
      trigger_removed: true,
    }]);
  });
});

test("#R97 replay bridge never replaces a genuine Prisma ledger", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE TABLE feature_flags (id integer PRIMARY KEY);
      CREATE TABLE user_roles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES auth.users(id),
        role text NOT NULL
      );
      CREATE TABLE notification_preferences (id integer PRIMARY KEY);
      CREATE TABLE login_attempts (id integer PRIMARY KEY);
      CREATE TABLE payments (id integer PRIMARY KEY);
      CREATE TABLE invoices (id integer PRIMARY KEY);
      CREATE TABLE credit_notes (id integer PRIMARY KEY);
      CREATE TABLE fee_structures (id integer PRIMARY KEY);
      CREATE TABLE student_enrollments (id integer PRIMARY KEY);
      CREATE TABLE grades (id integer PRIMARY KEY);
      CREATE TABLE _prisma_migrations (
        id text PRIMARY KEY,
        migration_name text NOT NULL
      );
      INSERT INTO _prisma_migrations (id, migration_name)
      VALUES ('real-ledger-row', '0_baseline');
    `);

    await applyMigrationIfPresent(
      database,
      "20260117000001_bridge_clean_replay_history_divergence.sql",
    );
    await applyMigrationIfPresent(
      database,
      "20260731203100_finalize_clean_replay_history_bridge.sql",
    );

    const productionState = await database.query(`
      SELECT
        (SELECT count(*) FROM public._prisma_migrations) AS ledger_rows,
        to_regprocedure(
          'public.bp_skip_retired_test_platform_role()'
        ) IS NULL AS no_replay_function
    `);
    assert.deepEqual(productionState.rows, [{
      ledger_rows: 1,
      no_replay_function: true,
    }]);
  });
});

test("#R97 restores payment and tenant-security schema invariants", async () => {
  await withDatabase(async (database) => {
    await database.exec(`
      CREATE TABLE payment_history (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        payment_reference varchar(255)
      );
      CREATE TABLE tenant_security_settings (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL
      );
    `);

    const migrationName =
      "20260801010000_enforce_payment_and_tenant_security_contracts.sql";
    assert.equal(
      await applyMigrationIfPresent(database, migrationName),
      true,
    );
    assert.equal(
      await applyMigrationIfPresent(database, migrationName),
      true,
    );

    const deletedAt = await database.query(`
      SELECT data_type, datetime_precision, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'payment_history'
        AND column_name = 'deleted_at'
    `);
    assert.deepEqual(deletedAt.rows, [{
      data_type: "timestamp with time zone",
      datetime_precision: 6,
      is_nullable: "YES",
    }]);

    const constraints = await database.query(`
      SELECT constraint_name
      FROM information_schema.table_constraints
      WHERE table_schema = 'public'
        AND constraint_type = 'UNIQUE'
        AND constraint_name IN (
          'uq_payments_tenant_reference',
          'tenant_security_settings_tenant_id_key'
        )
      ORDER BY constraint_name
    `);
    assert.deepEqual(
      constraints.rows.map((row) => row.constraint_name),
      [
        "tenant_security_settings_tenant_id_key",
        "uq_payments_tenant_reference",
      ],
    );

    const tenantOne = "10000000-0000-0000-0000-000000000001";
    const tenantTwo = "10000000-0000-0000-0000-000000000002";
    await database.exec(`
      INSERT INTO payments (id, tenant_id, payment_reference)
      VALUES
        ('20000000-0000-0000-0000-000000000001', '${tenantOne}', 'ref-1'),
        ('20000000-0000-0000-0000-000000000002', '${tenantTwo}', 'ref-1'),
        ('20000000-0000-0000-0000-000000000003', '${tenantOne}', NULL),
        ('20000000-0000-0000-0000-000000000004', '${tenantOne}', NULL);
      INSERT INTO tenant_security_settings (id, tenant_id)
      VALUES ('30000000-0000-0000-0000-000000000001', '${tenantOne}');
    `);

    await assert.rejects(
      database.exec(`
        INSERT INTO payments (id, tenant_id, payment_reference)
        VALUES (
          '20000000-0000-0000-0000-000000000005',
          '${tenantOne}',
          'ref-1'
        )
      `),
      (error) => error?.code === "23505",
    );
    await assert.rejects(
      database.exec(`
        INSERT INTO tenant_security_settings (id, tenant_id)
        VALUES (
          '30000000-0000-0000-0000-000000000002',
          '${tenantOne}'
        )
      `),
      (error) => error?.code === "23505",
    );
  });
});

test("#R97 payment uniqueness preflight identifies every duplicate row", async () => {
  await withDatabase(async (database) => {
    const tenant = "10000000-0000-0000-0000-000000000001";
    const firstPayment = "20000000-0000-0000-0000-000000000001";
    const secondPayment = "20000000-0000-0000-0000-000000000002";
    await database.exec(`
      CREATE TABLE payment_history (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        payment_reference varchar(255)
      );
      CREATE TABLE tenant_security_settings (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL
      );
      INSERT INTO payments (id, tenant_id, payment_reference)
      VALUES
        ('${firstPayment}', '${tenant}', 'duplicate-reference'),
        ('${secondPayment}', '${tenant}', 'duplicate-reference');
    `);

    const migrationName =
      "20260801010000_enforce_payment_and_tenant_security_contracts.sql";
    await assert.rejects(
      applyMigrationIfPresent(database, migrationName),
      (error) => {
        const diagnostic = [error?.message, error?.detail, error?.hint]
          .filter(Boolean)
          .join(" ");
        assert.equal(error?.code, "23505");
        assert.match(diagnostic, /payments has 1 duplicate group/);
        assert.match(diagnostic, new RegExp(tenant));
        assert.match(diagnostic, /duplicate-reference/);
        assert.match(diagnostic, /row_count[^0-9]*2/);
        assert.match(diagnostic, new RegExp(firstPayment));
        assert.match(diagnostic, new RegExp(secondPayment));
        return true;
      },
    );
    await database.exec("ROLLBACK");

    const unchanged = await database.query(`
      SELECT
        (SELECT count(*) FROM payments) AS payment_count,
        NOT EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'payment_history'
            AND column_name = 'deleted_at'
        ) AS migration_rolled_back
    `);
    assert.deepEqual(unchanged.rows, [{
      payment_count: 2,
      migration_rolled_back: true,
    }]);
  });
});

test("#R97 security-settings preflight identifies every duplicate row", async () => {
  await withDatabase(async (database) => {
    const tenant = "10000000-0000-0000-0000-000000000001";
    const firstSetting = "30000000-0000-0000-0000-000000000001";
    const secondSetting = "30000000-0000-0000-0000-000000000002";
    await database.exec(`
      CREATE TABLE payment_history (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL
      );
      CREATE TABLE payments (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        payment_reference varchar(255)
      );
      CREATE TABLE tenant_security_settings (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL
      );
      INSERT INTO tenant_security_settings (id, tenant_id)
      VALUES
        ('${firstSetting}', '${tenant}'),
        ('${secondSetting}', '${tenant}');
    `);

    const migrationName =
      "20260801010000_enforce_payment_and_tenant_security_contracts.sql";
    await assert.rejects(
      applyMigrationIfPresent(database, migrationName),
      (error) => {
        const diagnostic = [error?.message, error?.detail, error?.hint]
          .filter(Boolean)
          .join(" ");
        assert.equal(error?.code, "23505");
        assert.match(
          diagnostic,
          /tenant_security_settings has 1 duplicate group/,
        );
        assert.match(diagnostic, new RegExp(tenant));
        assert.match(diagnostic, /row_count[^0-9]*2/);
        assert.match(diagnostic, new RegExp(firstSetting));
        assert.match(diagnostic, new RegExp(secondSetting));
        return true;
      },
    );
    await database.exec("ROLLBACK");

    const unchanged = await database.query(`
      SELECT count(*) AS setting_count
      FROM tenant_security_settings
    `);
    assert.deepEqual(unchanged.rows, [{ setting_count: 2 }]);
  });
});
