import { ErrorCode } from '../common/errors/error-codes';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import type { CreatePaymentDto } from './dto/create-payment.dto';
import type { RecordPaymentDto } from '../financial/record-payment.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const LEAF = '33333333-3333-4333-8333-333333333333';
const OTHER_LEAF = '33333333-3333-4333-8333-999999999999';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const INVOICE = '55555555-5555-4555-8555-555555555555';
const GUARDIAN = '66666666-6666-4666-8666-666666666666';
const OTHER_GUARDIAN = '77777777-7777-4777-8777-777777777777';

const caller = { user: { sub: ACTOR, tenant_id: TENANT } };

const settlement = {
  id: 'settlement-1',
  kind: 'cash',
  reference_namespace: 'cash_receipt',
  reference: 'RCP-1',
  student_id: STUDENT,
  payer_ref: GUARDIAN,
  captured_on: '2026-11-10',
  money: {
    amount: '1500.00',
    amount_minor: '150000',
    currency: 'KES',
    exponent: 2,
  },
  proposed_obligation_id: null,
  unallocated: {
    amount: '1500.00',
    amount_minor: '150000',
    currency: 'KES',
    exponent: 2,
  },
  intent_id: 'intent-1',
  replayed: false,
  created_at: '2026-11-10T10:00:00.000Z',
};

interface BuildOptions {
  grants?: { id: string; organization_id: string; role: string }[];
  invoice?: { student_id: string; currency: string | null } | null;
  guardians?: { guardian_id: string; is_primary_contact: boolean }[];
  currency?: string;
}

function build(options: BuildOptions = {}) {
  const grants = options.grants ?? [
    { id: 'grant-1', organization_id: LEAF, role: 'finance_preparer' },
  ];
  const prisma = {
    authority_generations: { findMany: jest.fn(async () => []) },
    access_grants: { findMany: jest.fn(async () => grants) },
    access_grant_revocations: { findMany: jest.fn(async () => []) },
    organizations: {
      findMany: jest.fn(async () =>
        grants.map((g) => ({
          id: g.organization_id,
          type: 'school',
          is_active: true,
          archived_at: null,
        })),
      ),
    },
    invoices: {
      findFirst: jest.fn(async () => options.invoice ?? null),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    student_guardians: {
      findMany: jest.fn(
        async () =>
          options.guardians ?? [
            { guardian_id: GUARDIAN, is_primary_contact: true },
          ],
      ),
    },
    tenants: {
      findUnique: jest.fn(async () => ({
        timezone: 'UTC',
        currency: options.currency ?? 'KES',
      })),
    },
    payments: { create: jest.fn(), update: jest.fn() },
  };
  const settlements = { record: jest.fn(async () => settlement) };
  const svc = new LegacySettlementDelegationService(
    prisma as never,
    settlements as never,
  );
  return { prisma, settlements, svc };
}

const cashPayment = (
  overrides: Partial<CreatePaymentDto> = {},
): CreatePaymentDto => ({
  receipt_number: 'RCP-1',
  student_id: STUDENT,
  amount: '1500.00',
  payment_method: 'cash',
  payment_date: '2026-11-10',
  ...overrides,
});

/** The DTO the delegation handed the ledger service on call `index`. */
function recordedDto(
  settlements: { record: jest.Mock },
  index = 0,
): Record<string, unknown> {
  expect(settlements.record).toHaveBeenCalled();
  return settlements.record.mock.calls[index][1] as Record<string, unknown>;
}

describe('LegacySettlementDelegationService', () => {
  afterEach(() => jest.useRealTimers());

  it('stamps the legacy alias admission before delegation to the fenced money effect', async () => {
    const { settlements, svc } = build();
    await svc.recordCreatePayment(caller, cashPayment());
    expect(settlements.record.mock.calls[0][0]).toMatchObject({
      authoritySnapshot: {
        tenantId: TENANT,
        principalId: ACTOR,
        tenantGeneration: 0n,
        principalGeneration: 0n,
      },
    });
  });

  it('preserves an earlier global authority admission instead of replacing it with a later read', async () => {
    const { settlements, svc } = build();
    const authoritySnapshot = {
      tenantId: TENANT,
      principalId: ACTOR,
      tenantGeneration: 3n,
      principalGeneration: 4n,
    };
    const admittedCaller = { ...caller, authoritySnapshot };
    await svc.recordCreatePayment(admittedCaller, cashPayment());
    expect(settlements.record.mock.calls[0][0]).toMatchObject({
      authoritySnapshot,
    });
  });

  it('records a cash receipt in the caller leaf without writing a payment', async () => {
    const { prisma, settlements, svc } = build();

    await svc.recordCreatePayment(caller, cashPayment());

    expect(settlements.record).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        organizationId: LEAF,
        actorId: ACTOR,
        operationId: 'finance.settlement.record_manual',
        authoritySnapshot: {
          tenantId: TENANT,
          principalId: ACTOR,
          tenantGeneration: 0n,
          principalGeneration: 0n,
        },
      },
      expect.objectContaining({
        kind: 'cash',
        reference_namespace: 'cash_receipt',
        reference: 'RCP-1',
        student_id: STUDENT,
        payer_ref: GUARDIAN,
        captured_on: '2026-11-10',
        amount: '1500.00',
        currency: 'KES',
        custody_holder_id: ACTOR,
        custody_evidence_ref: 'legacy:POST /finance/payments:RCP-1',
      }),
      'actor_user_id',
    );
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(prisma.payments.update).not.toHaveBeenCalled();
    expect(prisma.invoices.update).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('maps a bank transfer to a bank settlement and its own namespace', async () => {
    const { settlements, svc } = build();

    await svc.recordCreatePayment(
      caller,
      cashPayment({
        receipt_number: 'BNK-77',
        payment_method: 'bank_transfer',
      }),
    );

    expect(recordedDto(settlements)).toEqual(
      expect.objectContaining({
        kind: 'bank',
        reference_namespace: 'bank_reference',
        reference: 'BNK-77',
      }),
    );
  });

  it.each(['mpesa', 'card', 'stripe', 'mobile_money', 'cheque'])(
    'refuses the %s method instead of inventing a settlement kind',
    async (paymentMethod) => {
      const { prisma, settlements, svc } = build();

      await expect(
        svc.recordCreatePayment(
          caller,
          cashPayment({ payment_method: paymentMethod }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
      });
      expect(settlements.record).not.toHaveBeenCalled();
      expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
    },
  );

  it('denies the delegation when the actor holds no settlement capability', async () => {
    const { prisma, settlements, svc } = build({ grants: [] });

    await expect(
      svc.recordCreatePayment(caller, cashPayment()),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_CAPABILITY_DENIED,
    });
    expect(settlements.record).not.toHaveBeenCalled();
    expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
  });

  it('denies the delegation when the capability spans two leaf schools', async () => {
    const { settlements, svc } = build({
      grants: [
        { id: 'grant-1', organization_id: LEAF, role: 'finance_preparer' },
        {
          id: 'grant-2',
          organization_id: OTHER_LEAF,
          role: 'finance_preparer',
        },
      ],
    });

    await expect(
      svc.recordCreatePayment(caller, cashPayment()),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_CAPABILITY_DENIED,
    });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('denies a caller with no principal', async () => {
    const { settlements, svc } = build();

    await expect(
      svc.recordCreatePayment({ user: {} }, cashPayment()),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CAPABILITY_DENIED });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('uses the invoice currency and only proposes the invoice for allocation', async () => {
    const { prisma, settlements, svc } = build({
      invoice: { student_id: STUDENT, currency: 'UGX' },
    });

    await svc.recordCreatePayment(
      caller,
      cashPayment({ invoice_id: INVOICE, receipt_number: 'RCP-9' }),
    );

    expect(prisma.invoices.findFirst).toHaveBeenCalledWith({
      where: {
        id: INVOICE,
        tenant_id: TENANT,
        organization_id: LEAF,
        deleted_at: null,
      },
      select: { student_id: true, currency: true },
    });
    expect(recordedDto(settlements)).toEqual(
      expect.objectContaining({
        student_id: STUDENT,
        currency: 'UGX',
        proposed_obligation_id: INVOICE,
      }),
    );
    expect(prisma.invoices.update).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an invoice that is not in the caller tenant and leaf', async () => {
    const { settlements, svc } = build({ invoice: null });

    await expect(
      svc.recordCreatePayment(caller, cashPayment({ invoice_id: INVOICE })),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('refuses an invoice belonging to a different learner', async () => {
    const { settlements, svc } = build({
      invoice: {
        student_id: '88888888-8888-4888-8888-888888888888',
        currency: 'KES',
      },
    });

    await expect(
      svc.recordCreatePayment(caller, cashPayment({ invoice_id: INVOICE })),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_LEARNER_MISMATCH });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('refuses a payment with neither a learner nor an invoice', async () => {
    const { settlements, svc } = build();

    await expect(
      svc.recordFinancialPayment(caller, {
        amount: '10.00',
        payment_method: 'cash',
        transaction_reference: 'TXN-1',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('resolves the payer through the primary guardian link in the tenant', async () => {
    const { prisma, settlements, svc } = build({
      guardians: [
        { guardian_id: GUARDIAN, is_primary_contact: true },
        { guardian_id: OTHER_GUARDIAN, is_primary_contact: false },
      ],
    });

    await svc.recordCreatePayment(caller, cashPayment());

    expect(prisma.student_guardians.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, student_id: STUDENT },
      select: { guardian_id: true, is_primary_contact: true },
      orderBy: [{ is_primary_contact: 'desc' }, { created_at: 'asc' }],
      take: 2,
    });
    expect(recordedDto(settlements)).toEqual(
      expect.objectContaining({ payer_ref: GUARDIAN }),
    );
  });

  it('refuses several payers with no primary one', async () => {
    const { settlements, svc } = build({
      guardians: [
        { guardian_id: GUARDIAN, is_primary_contact: false },
        { guardian_id: OTHER_GUARDIAN, is_primary_contact: false },
      ],
    });

    await expect(
      svc.recordCreatePayment(caller, cashPayment()),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_PAYER_MISMATCH,
    });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('refuses a learner with no related payer', async () => {
    const { settlements, svc } = build({ guardians: [] });

    await expect(
      svc.recordCreatePayment(caller, cashPayment()),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_PAYER_MISMATCH,
    });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it.each([
    ['a reference longer than the ledger holds', 'R'.repeat(65)],
    ['a reference outside the ledger vocabulary', 'BAD REF'],
  ])('refuses %s', async (_label, receiptNumber) => {
    const { settlements, svc } = build();

    await expect(
      svc.recordCreatePayment(
        caller,
        cashPayment({ receipt_number: receiptNumber }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_PROVENANCE_REQUIRED });
    expect(settlements.record).not.toHaveBeenCalled();
  });

  it('derives one intent per receipt and a different one per reference', async () => {
    const { settlements, svc } = build();

    await svc.recordCreatePayment(caller, cashPayment());
    const first = recordedDto(settlements, 0).intent_id;
    await svc.recordCreatePayment(caller, cashPayment());
    const replay = recordedDto(settlements, 1).intent_id;
    settlements.record.mockClear();
    await svc.recordCreatePayment(
      caller,
      cashPayment({ receipt_number: 'RCP-2' }),
    );
    const second = recordedDto(settlements, 0).intent_id;

    expect(first).toBe(replay);
    expect(second).not.toBe(first);
    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it.each(['cash', 'bank_transfer'])(
    'SEC-121 case-equivalent %s references hand off the same intent and exact money',
    async (paymentMethod) => {
      const { settlements, svc } = build();
      for (const reference of ['Rcp-Case-1', 'rcp-case-1', 'RCP-CASE-1']) {
        await svc.recordCreatePayment(
          caller,
          cashPayment({
            receipt_number: reference,
            payment_method: paymentMethod,
          }),
        );
        await svc.recordFinancialPayment(caller, {
          student_id: STUDENT,
          amount: '1500.00',
          payment_method: paymentMethod,
          payment_date: '2026-11-10',
          transaction_reference: reference,
        });
      }
      const canonical = recordedDto(settlements);
      for (let index = 0; index < 6; index += 1) {
        expect(recordedDto(settlements, index)).toMatchObject({
          intent_id: canonical.intent_id,
          reference: 'RCP-CASE-1',
          amount: '1500.00',
          currency: 'KES',
          custody_evidence_ref:
            index % 2 === 0
              ? 'legacy:POST /finance/payments:RCP-CASE-1'
              : 'legacy:POST /financial/payments:RCP-CASE-1',
        });
      }
    },
  );

  it('defaults an undated financial payment to the tenant calendar day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-25T21:30:00.000Z'));
    const { settlements, svc } = build({ currency: 'GHS' });

    await svc.recordFinancialPayment(caller, {
      amount: '10.00',
      payment_method: 'cash',
      student_id: STUDENT,
      transaction_reference: 'TXN-1',
    } satisfies RecordPaymentDto);

    expect(recordedDto(settlements)).toEqual(
      expect.objectContaining({
        reference: 'TXN-1',
        captured_on: '2026-11-25',
        currency: 'GHS',
        custody_evidence_ref: 'legacy:POST /financial/payments:TXN-1',
      }),
    );
  });

  it('refuses a payment dated after the tenant calendar day', async () => {
    const { settlements, svc } = build();

    await expect(
      svc.recordCreatePayment(
        caller,
        cashPayment({ payment_date: '2099-01-01' }),
      ),
    ).rejects.toThrow(/is in the future/);
    expect(settlements.record).not.toHaveBeenCalled();
  });
});
