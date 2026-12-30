import { ErrorCode } from '../common/errors/error-codes';
import { FinanceCorrectionsService } from '../finance-adjustments/finance-corrections.service';
import {
  LegacyPaymentEditDisposition,
  paymentStatusCorrectionIntent,
} from './payment-edit-disposition.helper';

/**
 * FR-028 R2: a rejected status correction must not answer every later attempt
 * with the refused fact.
 *
 * These cases run the REAL `FinanceCorrectionsService` over a small in-memory
 * ledger, so "one correction", "a new pending correction" and "no second
 * correction" are asserted on the rows the service actually commits — not on a
 * mock's argument list.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const PAYMENT = '55555555-5555-4555-8555-555555555555';
const STUDENT = '66666666-6666-4666-8666-666666666666';
const SETTLEMENT = '77777777-7777-4777-8777-777777777777';
const PREPARER = '88888888-8888-4888-8888-888888888888';
const APPROVER = '99999999-9999-4999-8999-999999999999';
const GUARDIAN = 'abababab-abab-4bab-8bab-abababababab';

type Decision = { decision: 'approved' | 'refused'; decided_by: string };

interface CorrectionRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  source_kind: string;
  source_id: string;
  prior_correction_id: string | null;
  kind: string;
  amount_minor: bigint;
  currency: string;
  base_version: number;
  reason: string;
  evidence_ref: string;
  destination_ref: string | null;
  payer_ref: string;
  student_id: string;
  prepared_by: string;
  intent_id: string;
  request_digest: string;
  created_at: Date;
  decision: Decision | null;
}

const PAYMENT_ROW = {
  id: PAYMENT,
  receipt_number: 'RCPT-1',
  payment_reference: 'PAYREF-1',
  student_id: STUDENT,
  currency: 'KES',
  status: 'completed',
};

function build() {
  const rows: CorrectionRow[] = [];
  const sequence = { next: 0 };
  const approved = (): CorrectionRow[] =>
    rows.filter((row) => row.decision?.decision === 'approved');

  const ledgerCorrections = {
    aggregate: jest.fn(async () => ({
      _count: { _all: approved().length },
      _sum: {
        amount_minor: approved().length
          ? approved().reduce((acc, row) => acc + row.amount_minor, 0n)
          : null,
      },
    })),
    findFirst: jest.fn(
      async ({
        where,
      }: {
        where: Record<string, unknown>;
      }): Promise<unknown> => {
        if (typeof where.intent_id === 'string') {
          return rows.find((row) => row.intent_id === where.intent_id) ?? null;
        }
        return (
          [...rows]
            .reverse()
            .find((row) => row.decision?.decision === 'refused') ?? null
        );
      },
    ),
    create: jest.fn(async ({ data }: { data: CorrectionRow }) => {
      sequence.next += 1;
      const row: CorrectionRow = {
        ...data,
        id: `correction-${sequence.next}`,
        created_at: new Date(Date.UTC(2026, 10, 10, 10, sequence.next)),
        decision: null,
      };
      rows.push(row);
      return row;
    }),
  };

  const tx = {
    $queryRaw: jest.fn(async () => [
      {
        id: SETTLEMENT,
        amount_minor: 150000n,
        currency: 'KES',
        payer_ref: GUARDIAN,
        student_id: STUDENT,
      },
    ]),
    ledger_corrections: ledgerCorrections,
    collection_settlements: { findFirst: jest.fn(async () => null) },
    audit_logs: { create: jest.fn(async () => ({})) },
  };

  const prisma = {
    access_grants: {
      findMany: jest.fn(async () => [
        { id: 'grant-1', organization_id: SCHOOL, role: 'finance_preparer' },
      ]),
    },
    access_grant_revocations: { findMany: jest.fn(async () => []) },
    organizations: {
      findMany: jest.fn(async () => [
        { id: SCHOOL, type: 'school', is_active: true, archived_at: null },
      ]),
    },
    payments: { findFirst: jest.fn(async () => PAYMENT_ROW) },
    ledger_settlements: {
      findMany: jest.fn(async () => [
        { id: SETTLEMENT, amount_minor: 150000n, currency: 'KES' },
      ]),
    },
    ledger_corrections: ledgerCorrections,
    collection_settlements: { findFirst: jest.fn(async () => null) },
    $transaction: jest.fn(async (work: (client: unknown) => unknown) =>
      work(tx),
    ),
  };

  const corrections = new FinanceCorrectionsService(prisma as never);
  const subject = new LegacyPaymentEditDisposition(
    prisma as never,
    corrections,
  );
  return { subject, rows };
}

const IDENTITY = { tenantId: TENANT, actorId: PREPARER };
const EDIT = { status: 'cancelled' };

function decide(row: CorrectionRow, decision: Decision['decision']): void {
  row.decision = { decision, decided_by: APPROVER };
}

describe('FR-028 R2 a refused status correction does not block the next attempt', () => {
  it('replays the one pending correction for two identical calls with no decision', async () => {
    const { subject, rows } = build();

    const first = await subject.dispose(IDENTITY, PAYMENT, EDIT);
    const retry = await subject.dispose(IDENTITY, PAYMENT, EDIT);

    expect(rows).toHaveLength(1);
    expect(first.state).toBe('pending_approval');
    expect(first.replayed).toBe(false);
    expect(retry.id).toBe(first.id);
    expect(retry.replayed).toBe(true);
  });

  it('prepares a NEW pending correction after the first one is refused', async () => {
    const { subject, rows } = build();
    const refused = await subject.dispose(IDENTITY, PAYMENT, EDIT);
    decide(rows[0], 'refused');

    const second = await subject.dispose(IDENTITY, PAYMENT, EDIT);

    expect(rows).toHaveLength(2);
    expect(second.id).not.toBe(refused.id);
    expect(second.replayed).toBe(false);
    expect(second.state).toBe('pending_approval');
    expect(rows[1].intent_id).not.toBe(rows[0].intent_id);
    expect(rows[1].decision).toBeNull();
  });

  it('keeps the approved attempt and appends no second correction', async () => {
    const { subject, rows } = build();
    const first = await subject.dispose(IDENTITY, PAYMENT, EDIT);
    expect(first.replayed).toBe(false);
    decide(rows[0], 'refused');
    const second = await subject.dispose(IDENTITY, PAYMENT, EDIT);
    decide(rows[1], 'approved');

    // The attempt is derived from the latest REFUSAL, so it does not move when
    // the second correction is approved: the retry carries the same intent.
    expect(second.id).toBe(rows[1].id);
    expect(rows[1].intent_id).toBe(
      paymentStatusCorrectionIntent(TENANT, PAYMENT, 'cancelled', rows[0].id),
    );
    // An approval does move the settlement head, so that same intent now
    // carries a different compare-and-set base: the ledger refuses the stale
    // replay instead of appending a second correction.
    await expect(
      subject.dispose(IDENTITY, PAYMENT, EDIT),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_INTENT_REUSED });
    expect(rows).toHaveLength(2);
    expect(second.state).toBe('pending_approval');
    expect(rows[1].decision?.decision).toBe('approved');
  });
});
