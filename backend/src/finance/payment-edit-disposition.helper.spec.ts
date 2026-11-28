import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceCorrectionsService } from '../finance-adjustments/finance-corrections.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LegacyPaymentEditDisposition,
  correctionKindForStatus,
  isStatusOnlyPaymentEdit,
  paymentEditFields,
  paymentStatusCorrectionIntent,
} from './payment-edit-disposition.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const OTHER_SCHOOL = '44444444-4444-4444-8444-444444444444';
const PAYMENT = '55555555-5555-4555-8555-555555555555';
const STUDENT = '66666666-6666-4666-8666-666666666666';
const SETTLEMENT = '77777777-7777-4777-8777-777777777777';
const SETTLEMENT_2 = 'abababab-abab-4bab-8bab-abababababab';
const ACTOR = '88888888-8888-4888-8888-888888888888';

const CORRECTION = {
  id: '99999999-9999-4999-8999-999999999999',
  source_id: SETTLEMENT,
  state: 'pending_approval',
};

/** Identity the controller resolves and fails closed on before delegating. */
const IDENTITY = { tenantId: TENANT, actorId: ACTOR };

type Client = {
  access_grants: { findMany: jest.Mock };
  access_grant_revocations: { findMany: jest.Mock };
  organizations: { findMany: jest.Mock };
  payments: { findFirst: jest.Mock };
  ledger_settlements: { findMany: jest.Mock };
  ledger_corrections: { aggregate: jest.Mock; findFirst: jest.Mock };
  collection_settlements: { findFirst: jest.Mock };
  $transaction: jest.Mock;
};

function client(
  grants: Array<{ organizationId: string }> = [{ organizationId: SCHOOL }],
): Client {
  return {
    access_grants: {
      findMany: jest.fn().mockResolvedValue(
        grants.map((g, i) => ({
          id: `grant-${i}`,
          organization_id: g.organizationId,
          role: 'finance_preparer',
        })),
      ),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: {
      findMany: jest.fn().mockResolvedValue(
        [SCHOOL, OTHER_SCHOOL].map((id) => ({
          id,
          type: 'school',
          is_active: true,
          archived_at: null,
        })),
      ),
    },
    payments: {
      findFirst: jest.fn().mockResolvedValue({
        id: PAYMENT,
        receipt_number: 'RCPT-1',
        payment_reference: 'PAYREF-1',
        student_id: STUDENT,
        currency: 'KES',
        status: 'completed',
      }),
    },
    ledger_settlements: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: SETTLEMENT, amount_minor: 150000n, currency: 'KES' },
        ]),
    },
    ledger_corrections: {
      aggregate: jest.fn().mockResolvedValue({
        _count: { _all: 0 },
        _sum: { amount_minor: null },
      }),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    // A pre-projection legacy settlement: no collection-ledger fact.
    collection_settlements: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(),
  };
}

function build(prisma: Client) {
  const corrections = {
    prepare: jest.fn().mockResolvedValue(CORRECTION),
  };
  const subject = new LegacyPaymentEditDisposition(
    prisma as unknown as PrismaService,
    corrections as unknown as FinanceCorrectionsService,
  );
  return { subject, corrections };
}

async function refusal(promise: Promise<unknown>): Promise<void> {
  const error: unknown = await promise.then(
    () => null,
    (rejection: unknown) => rejection,
  );
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect(domain.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  expect(domain.getStatus()).toBe(404);
}

describe('payment edit classification', () => {
  it('treats only a status-only body as expressible', () => {
    expect(paymentEditFields({ status: 'cancelled' })).toEqual(['status']);
    expect(isStatusOnlyPaymentEdit({ status: 'cancelled' })).toBe(true);
    expect(isStatusOnlyPaymentEdit({})).toBe(false);
    expect(isStatusOnlyPaymentEdit({ amount: '1.00' })).toBe(false);
    expect(
      isStatusOnlyPaymentEdit({ status: 'cancelled', amount: '1.00' }),
    ).toBe(false);
    expect(isStatusOnlyPaymentEdit({ status: 'cancelled', notes: 'x' })).toBe(
      false,
    );
  });

  it('maps only money-removing statuses to a reversal correction', () => {
    expect(correctionKindForStatus('cancelled')).toBe('reversal');
    expect(correctionKindForStatus('failed')).toBe('reversal');
    expect(correctionKindForStatus('completed')).toBeNull();
    expect(correctionKindForStatus('verified')).toBeNull();
    expect(correctionKindForStatus('pending')).toBeNull();
    expect(correctionKindForStatus(undefined)).toBeNull();
  });

  it('derives one stable intent per tenant, payment, status and attempt', () => {
    const first = paymentStatusCorrectionIntent(
      TENANT,
      PAYMENT,
      'cancelled',
      null,
    );
    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(
      paymentStatusCorrectionIntent(TENANT, PAYMENT, 'cancelled', null),
    ).toBe(first);
    expect(
      paymentStatusCorrectionIntent(TENANT, PAYMENT, 'failed', null),
    ).not.toBe(first);
    expect(
      paymentStatusCorrectionIntent(OTHER_TENANT, PAYMENT, 'cancelled', null),
    ).not.toBe(first);
    // A refused correction opens the next attempt at the same edit.
    expect(
      paymentStatusCorrectionIntent(
        TENANT,
        PAYMENT,
        'cancelled',
        CORRECTION.id,
      ),
    ).not.toBe(first);
  });
});

describe('LegacyPaymentEditDisposition', () => {
  it('answers the disabled response for an amount edit before any read', async () => {
    const prisma = client();
    const { subject, corrections } = build(prisma);
    await refusal(subject.dispose(IDENTITY, PAYMENT, { amount: '100.00' }));
    expect(prisma.access_grants.findMany).not.toHaveBeenCalled();
    expect(prisma.payments.findFirst).not.toHaveBeenCalled();
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('answers the disabled response for every money or identity field', async () => {
    const bodies = [
      { payment_method: 'mpesa' },
      { payment_reference: 'PAYREF-9' },
      { receipt_number: 'RCPT-9' },
      { invoice_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
      { payment_date: '2026-06-05' },
      { notes: 'note' },
      { metadata: { source: 'portal' } },
      {},
    ];
    for (const body of bodies) {
      const prisma = client();
      const { subject, corrections } = build(prisma);
      await refusal(subject.dispose(IDENTITY, PAYMENT, body));
      expect(prisma.payments.findFirst).not.toHaveBeenCalled();
      expect(corrections.prepare).not.toHaveBeenCalled();
    }
  });

  it('refuses a body that mixes a status change with a money edit', async () => {
    const prisma = client();
    const { subject, corrections } = build(prisma);
    await refusal(
      subject.dispose(IDENTITY, PAYMENT, {
        status: 'cancelled',
        amount: '100.00',
      }),
    );
    expect(prisma.payments.findFirst).not.toHaveBeenCalled();
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('refuses a status that moves no money', async () => {
    const prisma = client();
    const { subject, corrections } = build(prisma);
    await refusal(subject.dispose(IDENTITY, PAYMENT, { status: 'completed' }));
    expect(prisma.payments.findFirst).not.toHaveBeenCalled();
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('records a status-only cancellation as an appended reversal correction', async () => {
    const prisma = client();
    const { subject, corrections } = build(prisma);
    await expect(
      subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }),
    ).resolves.toEqual(CORRECTION);

    expect(prisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: PAYMENT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
        },
      }),
    );
    expect(prisma.ledger_settlements.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: STUDENT,
          reference: { in: ['RCPT-1', 'PAYREF-1'] },
        },
        take: 2,
      }),
    );
    expect(corrections.prepare).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        operationId: 'finance.correction.prepare',
      },
      {
        intent_id: paymentStatusCorrectionIntent(
          TENANT,
          PAYMENT,
          'cancelled',
          null,
        ),
        source_id: SETTLEMENT,
        kind: 'reversal',
        amount: '1500.00',
        currency: 'KES',
        base_version: 0,
        reason: 'Legacy payment status changed to cancelled',
        evidence_ref: `legacy-payment-status:${PAYMENT}`,
      },
    );
  });

  it('scopes the correction attempt by the latest refused correction on the settlement', async () => {
    const prisma = client();
    const refused = { id: 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd' };
    prisma.ledger_corrections.findFirst.mockResolvedValue(refused);
    const { subject, corrections } = build(prisma);

    await subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' });

    // Tenant and leaf school are both in the predicate: Prisma runs as
    // service_role and bypasses RLS.
    expect(prisma.ledger_corrections.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        source_kind: 'settlement',
        source_id: SETTLEMENT,
        decision: { is: { decision: 'refused' } },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    expect(corrections.prepare).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        intent_id: paymentStatusCorrectionIntent(
          TENANT,
          PAYMENT,
          'cancelled',
          refused.id,
        ),
      }),
    );
  });

  it('bases the compare-and-set version on the approved corrections already on the source', async () => {
    const prisma = client();
    prisma.ledger_corrections.aggregate.mockResolvedValue({
      _count: { _all: 1 },
      _sum: { amount_minor: 500n },
    });
    const { subject, corrections } = build(prisma);
    await subject.dispose(IDENTITY, PAYMENT, { status: 'failed' });
    expect(corrections.prepare).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ base_version: 1 }),
    );
  });

  it('answers 404 for a payment outside the caller tenant and leaf school', async () => {
    const prisma = client();
    prisma.payments.findFirst.mockResolvedValue(null);
    const { subject, corrections } = build(prisma);
    await expect(
      subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('refuses when the payment has no linked settlement', async () => {
    const prisma = client();
    prisma.ledger_settlements.findMany.mockResolvedValue([]);
    const { subject, corrections } = build(prisma);
    await refusal(subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }));
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('refuses when more than one settlement matches the payment identity', async () => {
    const prisma = client();
    prisma.ledger_settlements.findMany.mockResolvedValue([
      { id: SETTLEMENT, amount_minor: 150000n, currency: 'KES' },
      { id: SETTLEMENT_2, amount_minor: 150000n, currency: 'KES' },
    ]);
    const { subject, corrections } = build(prisma);
    await refusal(subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }));
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('drops references longer than the ledger reference column', async () => {
    const prisma = client();
    prisma.payments.findFirst.mockResolvedValue({
      id: PAYMENT,
      receipt_number: 'R'.repeat(65),
      payment_reference: 'PAYREF-1',
      student_id: STUDENT,
      currency: 'KES',
      status: 'completed',
    });
    const { subject } = build(prisma);
    await subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' });
    expect(prisma.ledger_settlements.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ reference: { in: ['PAYREF-1'] } }),
      }),
    );
  });

  it('refuses a payment currency that disagrees with its settlement', async () => {
    const prisma = client();
    prisma.payments.findFirst.mockResolvedValue({
      id: PAYMENT,
      receipt_number: 'RCPT-1',
      payment_reference: null,
      student_id: STUDENT,
      currency: 'USD',
      status: 'completed',
    });
    const { subject, corrections } = build(prisma);
    await refusal(subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }));
    expect(corrections.prepare).not.toHaveBeenCalled();
  });

  it('refuses without the correction capability at exactly one leaf school', async () => {
    const none = client([]);
    const first = build(none);
    await expect(
      first.subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CAPABILITY_DENIED });
    expect(first.corrections.prepare).not.toHaveBeenCalled();

    const two = client([
      { organizationId: SCHOOL },
      { organizationId: OTHER_SCHOOL },
    ]);
    const second = build(two);
    await expect(
      second.subject.dispose(IDENTITY, PAYMENT, { status: 'cancelled' }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CAPABILITY_DENIED });
    expect(two.payments.findFirst).not.toHaveBeenCalled();
  });
});
