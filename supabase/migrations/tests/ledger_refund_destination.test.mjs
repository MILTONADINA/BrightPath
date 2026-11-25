// Run: node --test supabase/migrations/tests/ledger_refund_destination.test.mjs
// FR-029 / BP-PAYMENT-REFUND-001 / INV-MONEY-023: applies the real refund
// destination migration to in-process Postgres (PGlite, no shared stack) and
// proves the database refusals independent of the application: a refund names
// cash | bank, cash names its payout custody evidence, bank names its
// destination reference, no other kind carries a destination, a manual refund
// is never origin = 'provider', and the decided fact's destination stays
// frozen while the single decision transition still commits.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = '20261125171500_fr029_ledger_refund_destination.sql';

const IDS = {
  tenant: '10000000-0000-4000-8000-000000000001',
  org: '70000000-0000-4000-8000-000000000001',
  student: '40000000-0000-4000-8000-000000000001',
  preparer: '50000000-0000-4000-8000-000000000001',
  approver: '50000000-0000-4000-8000-000000000002',
  settlement: '90000000-0000-4000-8000-000000000001',
  intent: '60000000-0000-4000-8000-000000000001',
  decision: '60000000-0000-4000-8000-000000000002',
};

// The pre-migration shape the real chain reaches: ledger_adjustments with its
// original append-only / one-decision guard and trigger already installed.
const PRE_MIGRATION_SCHEMA = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  CREATE TABLE public.students (id uuid PRIMARY KEY);
  CREATE TABLE public.ledger_adjustments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    organization_id uuid NOT NULL,
    kind varchar(20) NOT NULL CHECK (kind IN ('credit', 'waiver', 'refund', 'reversal')),
    origin varchar(20) NOT NULL CHECK (origin IN ('manual', 'provider', 'credit_note')),
    source_id uuid NULL,
    obligation_id uuid NULL,
    settlement_id uuid NULL,
    student_id uuid NOT NULL,
    payer_ref uuid NULL,
    amount numeric(15, 2) NOT NULL CHECK (amount > 0),
    currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    status varchar(20) NOT NULL DEFAULT 'requested'
      CHECK (status IN ('requested', 'applied', 'rejected')),
    reason text NOT NULL,
    correction_of varchar(120) NULL,
    evidence_ref varchar(200) NULL,
    headroom_ref varchar(80) NOT NULL,
    unwind_plan jsonb NULL,
    intent_id uuid NOT NULL,
    semantic_digest varchar(64) NOT NULL,
    requested_by uuid NULL,
    requested_at timestamptz NOT NULL DEFAULT now(),
    approved_by uuid NULL,
    decided_at timestamptz NULL,
    decision_intent_id uuid NULL,
    decision_digest varchar(64) NULL,
    version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ledger_adjustments_decision_shape CHECK (
      (status = 'requested' AND approved_by IS NULL AND decided_at IS NULL
        AND decision_intent_id IS NULL)
      OR (status <> 'requested' AND decided_at IS NOT NULL
          AND (approved_by IS NULL OR requested_by IS NULL
            OR approved_by <> requested_by)
          AND (origin = 'credit_note' OR origin = 'provider'
            OR approved_by IS NOT NULL))
    )
  );
  CREATE FUNCTION public.ledger_adjustments_guard_transition()
  RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'ledger_adjustments is append-only' USING ERRCODE = '42501';
    END IF;
    IF OLD.status <> 'requested'
       OR NEW.status NOT IN ('applied', 'rejected')
       OR NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.origin IS DISTINCT FROM OLD.origin
       OR NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.currency IS DISTINCT FROM OLD.currency
       OR NEW.obligation_id IS DISTINCT FROM OLD.obligation_id
       OR NEW.settlement_id IS DISTINCT FROM OLD.settlement_id
       OR NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.payer_ref IS DISTINCT FROM OLD.payer_ref
       OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
       OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
       OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
       OR NEW.intent_id IS DISTINCT FROM OLD.intent_id THEN
      RAISE EXCEPTION 'ledger adjustment facts admit only one decision transition'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END;
  $fn$;
  CREATE TRIGGER trg_ledger_adjustments_guard_transition
    BEFORE UPDATE OR DELETE ON public.ledger_adjustments
    FOR EACH ROW EXECUTE FUNCTION public.ledger_adjustments_guard_transition();
  INSERT INTO public.tenants VALUES ('${IDS.tenant}');
  INSERT INTO public.organizations VALUES ('${IDS.org}', '${IDS.tenant}');
  INSERT INTO public.students VALUES ('${IDS.student}');
`;

async function freshDb(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(PRE_MIGRATION_SCHEMA);
  await db.exec(await readFile(join(here, '..', MIGRATION), 'utf8'));
  return db;
}

const COLUMNS = [
  'tenant_id', 'organization_id', 'kind', 'origin', 'settlement_id', 'student_id',
  'amount', 'currency', 'status', 'reason', 'headroom_ref', 'intent_id',
  'semantic_digest', 'requested_by', 'destination_kind', 'destination_ref',
  'custody_evidence_ref', 'approved_by', 'decided_at', 'decision_intent_id',
];

function insertAdjustment(db, overrides = {}) {
  const row = {
    tenant_id: IDS.tenant,
    organization_id: IDS.org,
    kind: 'refund',
    origin: 'manual',
    settlement_id: IDS.settlement,
    student_id: IDS.student,
    amount: '100.00',
    currency: 'KES',
    status: 'requested',
    reason: 'Guardian asked for the overpayment back',
    headroom_ref: `settlement:${IDS.settlement}`,
    intent_id: IDS.intent,
    semantic_digest: 'a'.repeat(64),
    requested_by: IDS.preparer,
    destination_kind: 'cash',
    destination_ref: null,
    custody_evidence_ref: 'cash-voucher-17',
    approved_by: null,
    decided_at: null,
    decision_intent_id: null,
    ...overrides,
  };
  const values = COLUMNS.map((c) => row[c]);
  const placeholders = COLUMNS.map((_, i) => `$${i + 1}`).join(', ');
  return db.query(
    `INSERT INTO public.ledger_adjustments (${COLUMNS.join(', ')})
     VALUES (${placeholders}) RETURNING id`,
    values,
  );
}

async function refused(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('FR-029 a refund with no destination is refused at the database', async (t) => {
  const db = await freshDb(t);
  await refused(
    insertAdjustment(db, { destination_kind: null, custody_evidence_ref: null }),
    /ledger_adjustments_destination_shape/,
  );
});

test('FR-029 a cash refund without payout custody evidence is refused', async (t) => {
  const db = await freshDb(t);
  await refused(
    insertAdjustment(db, { destination_kind: 'cash', custody_evidence_ref: null }),
    /ledger_adjustments_destination_shape/,
  );
});

test('FR-029 a bank refund needs its destination reference; valid cash and bank refunds commit', async (t) => {
  const db = await freshDb(t);
  await refused(
    insertAdjustment(db, {
      destination_kind: 'bank',
      custody_evidence_ref: null,
      destination_ref: null,
    }),
    /ledger_adjustments_destination_shape/,
  );
  const bank = await insertAdjustment(db, {
    destination_kind: 'bank',
    custody_evidence_ref: null,
    destination_ref: 'stanbic-acc-0042',
  });
  assert.equal(bank.rows.length, 1);
  const cash = await insertAdjustment(db, { intent_id: IDS.decision });
  assert.equal(cash.rows.length, 1);
});

test('FR-029 a destination outside cash | bank is refused', async (t) => {
  const db = await freshDb(t);
  await refused(
    insertAdjustment(db, { destination_kind: 'credit_note' }),
    /ledger_adjustments_destination_shape/,
  );
  await refused(
    insertAdjustment(db, { destination_kind: 'provider_account' }),
    /ledger_adjustments_destination_shape/,
  );
});

test('FR-029 no credit or reversal row may carry a refund destination', async (t) => {
  const db = await freshDb(t);
  await refused(
    insertAdjustment(db, { kind: 'credit', settlement_id: null, obligation_id: null }),
    /ledger_adjustments_destination_shape/,
  );
  await refused(
    insertAdjustment(db, { kind: 'reversal' }),
    /ledger_adjustments_destination_shape/,
  );
});

test('FR-029 a refund is never provider origin; a manual refund commits', async (t) => {
  const db = await freshDb(t);
  await refused(
    insertAdjustment(db, { origin: 'provider', requested_by: null }),
    /ledger_adjustments_refund_origin_shape/,
  );
  const manual = await insertAdjustment(db);
  assert.equal(manual.rows.length, 1);
});

test('FR-029 the single decision transition commits and freezes destination, custody evidence and amount', async (t) => {
  const db = await freshDb(t);
  const { rows } = await insertAdjustment(db);
  const id = rows[0].id;
  await db.query(
    `UPDATE public.ledger_adjustments
        SET status = 'applied', approved_by = $2, decided_at = now(),
            decision_intent_id = $3, version = version + 1
      WHERE id = $1`,
    [id, IDS.approver, IDS.decision],
  );
  const applied = await db.query(
    'SELECT status, approved_by FROM public.ledger_adjustments WHERE id = $1',
    [id],
  );
  assert.equal(applied.rows[0].status, 'applied');
  assert.equal(applied.rows[0].approved_by, IDS.approver);
  await refused(
    db.query(
      `UPDATE public.ledger_adjustments SET destination_ref = 'other-bank' WHERE id = $1`,
      [id],
    ),
    /only one decision transition/,
  );
  await refused(
    db.query(
      `UPDATE public.ledger_adjustments SET custody_evidence_ref = 'forged' WHERE id = $1`,
      [id],
    ),
    /only one decision transition/,
  );
  await refused(
    db.query(
      `UPDATE public.ledger_adjustments SET destination_kind = 'bank' WHERE id = $1`,
      [id],
    ),
    /only one decision transition/,
  );
  await refused(
    db.query(
      `UPDATE public.ledger_adjustments SET amount = 999.00 WHERE id = $1`,
      [id],
    ),
    /only one decision transition/,
  );
});

test('FR-029 the refund fact is never deleted', async (t) => {
  const db = await freshDb(t);
  const { rows } = await insertAdjustment(db);
  await refused(
    db.query('DELETE FROM public.ledger_adjustments WHERE id = $1', [rows[0].id]),
    /append-only/,
  );
});
