import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, ".."),
);
const migrationName =
  "20260814120000_atomic_stripe_financial_lifecycle.sql";

const TENANT = "10000000-0000-0000-0000-000000000043";
const INVOICE = "20000000-0000-0000-0000-000000000059";
const PAYMENT = "30000000-0000-0000-0000-000000000137";
const SUBSCRIPTION_INVOICE = "40000000-0000-0000-0000-000000000500";
const SUBSCRIPTION_PAYMENT = "50000000-0000-0000-0000-000000000400";
const SUBSCRIPTION_TOP_UP = "50000000-0000-0000-0000-000000000100";

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;

    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE invoices (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      amount_paid numeric(15, 2) DEFAULT 0,
      total_amount numeric(15, 2) NOT NULL,
      balance numeric(15, 2),
      status varchar(50) NOT NULL,
      updated_at timestamptz(6) NOT NULL DEFAULT now()
    );
    CREATE TABLE payments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      invoice_id uuid,
      amount numeric(15, 2) NOT NULL,
      status varchar(50) NOT NULL,
      metadata jsonb,
      updated_at timestamptz(6) NOT NULL DEFAULT now(),
      CONSTRAINT chk_payments_status CHECK (status IN (
        'pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified'
      ))
    );
    CREATE TABLE subscription_invoices (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      total_amount numeric(10, 2) NOT NULL,
      currency text DEFAULT 'USD',
      status text,
      paid_at timestamptz(6),
      updated_at timestamptz(6) NOT NULL DEFAULT now()
    );
    CREATE TABLE subscription_payments (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      invoice_id uuid,
      amount numeric(10, 2) NOT NULL,
      currency text DEFAULT 'USD',
      status text,
      processed_at timestamptz(6),
      updated_at timestamptz(6) NOT NULL DEFAULT now()
    );

    INSERT INTO tenants VALUES ('${TENANT}');
    INSERT INTO invoices
      (id, tenant_id, amount_paid, total_amount, balance, status)
    VALUES ('${INVOICE}', '${TENANT}', 431, 700, 269, 'partial');
    INSERT INTO payments
      (id, tenant_id, invoice_id, amount, status, metadata)
    VALUES (
      '${PAYMENT}',
      '${TENANT}',
      '${INVOICE}',
      137,
      'completed',
      '{"tag":"payment-ledger-137"}'
    );
  `);

  const migration = await readFile(
    join(migrationsDirectory, migrationName),
    "utf8",
  );
  await database.exec(migration);
  // Replay-safety is part of the migration contract.
  await database.exec(migration);
  return database;
}

async function applyEffect(database, {
  eventId,
  effectType,
  effectId,
  refundedAmount = null,
  disputeAmount = null,
  providerStatus,
  failureReason = null,
}) {
  const sqlValue = (value) => value === null
    ? "NULL"
    : `'${String(value).replaceAll("'", "''")}'`;
  const result = await database.query(`
    SELECT public.apply_stripe_financial_effect(
      'fee',
      '${PAYMENT}',
      '${TENANT}',
      ${sqlValue(eventId)},
      ${sqlValue(effectType)},
      ${sqlValue(effectId)},
      137,
      ${sqlValue(refundedAmount)},
      ${sqlValue(disputeAmount)},
      ${sqlValue(providerStatus)},
      ${sqlValue(failureReason)}
    ) AS result
  `);
  return result.rows[0].result;
}

async function ledgerState(database) {
  const result = await database.query(`
    SELECT
      payment.status AS payment_status,
      payment.amount AS payment_amount,
      payment.metadata->>'tag' AS payment_tag,
      payment.metadata->>'refunded_amount' AS refunded_amount,
      payment.metadata->>'stripe_disputed_amount' AS disputed_amount,
      payment.metadata->>'stripe_financial_state' AS financial_state,
      invoice.amount_paid AS invoice_amount_paid,
      invoice.balance AS invoice_balance,
      invoice.status AS invoice_status,
      (SELECT count(*) FROM stripe_financial_effects) AS effect_count,
      (SELECT count(*) FROM stripe_financial_effects
        WHERE effect_type = 'refund_failure') AS failure_count,
      (SELECT count(*) FROM stripe_financial_effects
        WHERE effect_type = 'dispute') AS dispute_count,
      (SELECT COALESCE(sum(active_amount), 0)::numeric(15, 2)
        FROM stripe_financial_effects
        WHERE effect_type = 'dispute') AS active_dispute_amount
    FROM payments AS payment
    CROSS JOIN invoices AS invoice
    WHERE payment.id = '${PAYMENT}'
      AND invoice.id = '${INVOICE}'
  `);
  const row = result.rows[0];
  return {
    ...row,
    effect_count: Number(row.effect_count),
    failure_count: Number(row.failure_count),
    dispute_count: Number(row.dispute_count),
  };
}

async function applySubscriptionEffect(database, {
  eventId,
  effectType,
  effectId,
  refundedAmount = null,
  disputeAmount = null,
  providerStatus,
}) {
  const sqlValue = (value) => value === null
    ? "NULL"
    : `'${String(value).replaceAll("'", "''")}'`;
  const result = await database.query(`
    SELECT public.apply_stripe_financial_effect(
      'subscription',
      '${SUBSCRIPTION_PAYMENT}',
      '${TENANT}',
      ${sqlValue(eventId)},
      ${sqlValue(effectType)},
      ${sqlValue(effectId)},
      500,
      ${sqlValue(refundedAmount)},
      ${sqlValue(disputeAmount)},
      ${sqlValue(providerStatus)},
      NULL
    ) AS result
  `);
  return result.rows[0].result;
}

async function subscriptionLedgerState(database) {
  const result = await database.query(`
    SELECT
      payment.amount AS payment_amount,
      payment.status AS payment_status,
      invoice.status AS invoice_status,
      invoice.paid_at IS NOT NULL AS invoice_paid,
      (SELECT count(*) FROM stripe_financial_effects
        WHERE payment_domain = 'subscription') AS effect_count,
      (SELECT COALESCE(sum(active_amount), 0)::numeric(15, 2)
        FROM stripe_financial_effects
        WHERE payment_domain = 'subscription'
          AND effect_type = 'dispute') AS active_dispute_amount
    FROM subscription_payments AS payment
    CROSS JOIN subscription_invoices AS invoice
    WHERE payment.id = '${SUBSCRIPTION_PAYMENT}'
      AND invoice.id = '${SUBSCRIPTION_INVOICE}'
  `);
  return {
    ...result.rows[0],
    effect_count: Number(result.rows[0].effect_count),
  };
}

test("#R100 aborts both ledger writes when the invoice half fails", async () => {
  const database = await setupDatabase();
  try {
    await database.exec(`
      CREATE FUNCTION reject_stripe_invoice_write()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $$
      BEGIN
        RAISE EXCEPTION 'tagged invoice write rejected';
      END;
      $$;
      CREATE TRIGGER reject_stripe_invoice_write
      BEFORE UPDATE ON invoices
      FOR EACH ROW EXECUTE FUNCTION reject_stripe_invoice_write();
    `);

    await assert.rejects(
      applyEffect(database, {
        eventId: "evt_abort_173",
        effectType: "refund",
        effectId: "charge_refunds",
        refundedAmount: "137.00",
        providerStatus: "succeeded",
      }),
      /tagged invoice write rejected/,
    );

    assert.deepEqual(await ledgerState(database), {
      payment_status: "completed",
      payment_amount: "137.00",
      payment_tag: "payment-ledger-137",
      refunded_amount: null,
      disputed_amount: null,
      financial_state: null,
      invoice_amount_paid: "431.00",
      invoice_balance: "269.00",
      invoice_status: "partial",
      effect_count: 0,
      failure_count: 0,
      dispute_count: 0,
      active_dispute_amount: "0.00",
    });
  } finally {
    await database.close();
  }
});

test("#R100 books a normal refund in both ledgers exactly once", async () => {
  const database = await setupDatabase();
  try {
    const first = await applyEffect(database, {
      eventId: "evt_refund_181",
      effectType: "refund",
      effectId: "charge_refunds",
      refundedAmount: "137.00",
      providerStatus: "succeeded",
    });
    assert.equal(first.outcome, "applied");
    assert.equal(first.original_amount, "137.00");
    assert.equal(first.refunded_amount, "137.00");
    assert.equal(first.effective_reversal, "137.00");
    assert.equal(first.invoice_amount_paid, "294.00");

    const expected = {
      payment_status: "refunded",
      payment_amount: "137.00",
      payment_tag: "payment-ledger-137",
      refunded_amount: "137.00",
      disputed_amount: "0",
      financial_state: "refunded",
      invoice_amount_paid: "294.00",
      invoice_balance: "406.00",
      invoice_status: "partial",
      effect_count: 1,
      failure_count: 0,
      dispute_count: 0,
      active_dispute_amount: "0.00",
    };
    assert.deepEqual(await ledgerState(database), expected);

    const duplicate = await applyEffect(database, {
      eventId: "evt_refund_duplicate_191",
      effectType: "refund",
      effectId: "charge_refunds",
      refundedAmount: "137.00",
      providerStatus: "succeeded",
    });
    assert.equal(duplicate.outcome, "unchanged");
    assert.deepEqual(await ledgerState(database), expected);
  } finally {
    await database.close();
  }
});

test("#R100 failed refunds and disputes converge without double application", async () => {
  const database = await setupDatabase();
  try {
    await applyEffect(database, {
      eventId: "evt_partial_refund_193",
      effectType: "refund",
      effectId: "charge_refunds",
      refundedAmount: "59.00",
      providerStatus: "pending",
    });
    let state = await ledgerState(database);
    assert.equal(state.refunded_amount, "59.00");
    assert.equal(state.invoice_amount_paid, "372.00");
    assert.equal(state.payment_status, "completed");
    assert.equal(state.effect_count, 1);

    await applyEffect(database, {
      eventId: "evt_refund_failed_197",
      effectType: "refund_failure",
      effectId: "re_failed_59",
      refundedAmount: "0.00",
      providerStatus: "failed",
      failureReason: "declined",
    });
    state = await ledgerState(database);
    assert.equal(state.refunded_amount, "0.00");
    assert.equal(state.invoice_amount_paid, "431.00");
    assert.equal(state.payment_status, "completed");
    assert.equal(state.effect_count, 2);
    assert.equal(state.failure_count, 1);

    await applyEffect(database, {
      eventId: "evt_refund_failed_duplicate_199",
      effectType: "refund_failure",
      effectId: "re_failed_59",
      refundedAmount: "0.00",
      providerStatus: "failed",
      failureReason: "declined",
    });
    assert.equal((await ledgerState(database)).invoice_amount_paid, "431.00");
    assert.equal((await ledgerState(database)).effect_count, 2);

    await applyEffect(database, {
      eventId: "evt_dispute_withdrawn_211",
      effectType: "dispute",
      effectId: "dp_tagged_73",
      disputeAmount: "73.00",
      providerStatus: "under_review",
    });
    state = await ledgerState(database);
    assert.equal(state.invoice_amount_paid, "358.00");
    assert.equal(state.disputed_amount, "73.00");
    assert.equal(state.financial_state, "partially_disputed");
    assert.equal(state.payment_status, "completed");
    assert.equal(state.effect_count, 3);
    assert.equal(state.dispute_count, 1);
    assert.equal(state.active_dispute_amount, "73.00");

    await applyEffect(database, {
      eventId: "evt_dispute_reinstated_223",
      effectType: "dispute",
      effectId: "dp_tagged_73",
      disputeAmount: "0.00",
      providerStatus: "won",
    });
    state = await ledgerState(database);
    assert.equal(state.invoice_amount_paid, "431.00");
    assert.equal(state.disputed_amount, "0.00");
    assert.equal(state.payment_status, "completed");
    assert.equal(state.effect_count, 3);
    assert.equal(state.active_dispute_amount, "0.00");

    // A delayed non-terminal update cannot reopen a dispute already won.
    await applyEffect(database, {
      eventId: "evt_dispute_delayed_update_225",
      effectType: "dispute",
      effectId: "dp_tagged_73",
      disputeAmount: "73.00",
      providerStatus: "under_review",
    });
    state = await ledgerState(database);
    assert.equal(state.invoice_amount_paid, "431.00");
    assert.equal(state.disputed_amount, "0.00");
    assert.equal(state.active_dispute_amount, "0.00");
    const retainedProviderState = await database.query(`
      SELECT metadata->>'stripe_provider_status' AS provider_status
      FROM payments
      WHERE id = '${PAYMENT}'
    `);
    assert.equal(retainedProviderState.rows[0].provider_status, "won");

    await applyEffect(database, {
      eventId: "evt_dispute_lost_227",
      effectType: "dispute",
      effectId: "dp_tagged_73",
      disputeAmount: "137.00",
      providerStatus: "lost",
    });
    state = await ledgerState(database);
    assert.equal(state.invoice_amount_paid, "294.00");
    assert.equal(state.disputed_amount, "137.00");
    assert.equal(state.financial_state, "disputed");
    assert.equal(state.payment_status, "disputed");
    assert.equal(state.effect_count, 3);
    assert.equal(state.active_dispute_amount, "137.00");
  } finally {
    await database.close();
  }
});

test("#R100 reconciles subscription refund failures and disputes atomically", async () => {
  const database = await setupDatabase();
  try {
    await database.exec(`
      INSERT INTO subscription_invoices (
        id, tenant_id, total_amount, currency, status, paid_at
      ) VALUES (
        '${SUBSCRIPTION_INVOICE}', '${TENANT}', 500, 'USD', 'paid', now()
      );
      INSERT INTO subscription_payments (
        id, tenant_id, invoice_id, amount, currency, status, processed_at
      ) VALUES
        (
          '${SUBSCRIPTION_PAYMENT}', '${TENANT}', '${SUBSCRIPTION_INVOICE}',
          400, 'USD', 'completed', now()
        ),
        (
          '${SUBSCRIPTION_TOP_UP}', '${TENANT}', '${SUBSCRIPTION_INVOICE}',
          100, 'USD', 'completed', now()
        );
    `);

    const restored = await applySubscriptionEffect(database, {
      eventId: "evt_subscription_refund_failed_307",
      effectType: "refund_failure",
      effectId: "re_subscription_failed_60",
      refundedAmount: "40.00",
      providerStatus: "failed",
    });
    assert.equal(restored.outcome, "applied");
    assert.equal(restored.original_amount, "500.00");
    assert.equal(restored.refunded_amount, "40.00");
    assert.equal(restored.payment_amount, "460.00");
    assert.deepEqual(await subscriptionLedgerState(database), {
      payment_amount: "460.00",
      payment_status: "completed",
      invoice_status: "paid",
      invoice_paid: true,
      effect_count: 2,
      active_dispute_amount: "0.00",
    });

    await applySubscriptionEffect(database, {
      eventId: "evt_subscription_dispute_311",
      effectType: "dispute",
      effectId: "dp_subscription_460",
      disputeAmount: "460.00",
      providerStatus: "lost",
    });
    assert.deepEqual(await subscriptionLedgerState(database), {
      payment_amount: "0.00",
      payment_status: "disputed",
      invoice_status: "partial",
      invoice_paid: false,
      effect_count: 3,
      active_dispute_amount: "460.00",
    });

    await applySubscriptionEffect(database, {
      eventId: "evt_subscription_reinstated_313",
      effectType: "dispute",
      effectId: "dp_subscription_460",
      disputeAmount: "0.00",
      providerStatus: "won",
    });
    assert.deepEqual(await subscriptionLedgerState(database), {
      payment_amount: "460.00",
      payment_status: "completed",
      invoice_status: "paid",
      invoice_paid: true,
      effect_count: 3,
      active_dispute_amount: "0.00",
    });
  } finally {
    await database.close();
  }
});
