import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { asPrisma } from '../../common/testing/in-memory-where';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { PROVIDER_OPERATION_ADMISSIONS } from './provider-admission.register';
import { loadProviderObligation } from './provider-intent-ledger.helper';
import { reserveProviderIntent } from './provider-intent-reserve.helper';
import { resolvePlanInvoiceId } from '../../finance/payment-plan-invoice-link.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const admission: ProviderOperationAdmission = {
  catalogue_operation_id: 'review.sandbox.collection',
  kind: 'inbound_collection',
  country: 'KE',
  currency: 'KES',
  product: 'synthetic',
  version: '1',
  merchant_account_ref: 'review-account',
  mode: 'sandbox',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  adapter_id: 'synthetic',
  credential_custody_ref: 'review-custody',
  approval_ref: 'synthetic-unit-only',
  runbook_ref: 'review-runbook',
  alert_ref: 'review-alert',
  disabled: false,
};

function fixture(
  aidMinor = 8000n,
  paid = '0.00',
  waived = '0.00',
  held = '0.00',
) {
  const invoice = {
    id: INVOICE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: ACTOR,
    deleted_at: null,
    total_amount: new Prisma.Decimal('100.00'),
    amount_paid: new Prisma.Decimal(paid),
    currency: 'KES',
    status: 'sent',
    students: { organization_id: SCHOOL, tenant_id: TENANT },
  };
  const db = {
    $queryRaw: jest.fn(async (_sql: Prisma.Sql): Promise<object[]> => []),
    invoices: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.id === invoice.id && where.tenant_id === invoice.tenant_id
            ? invoice
            : null,
        ),
      ),
    },
    aid_credits: {
      groupBy: jest.fn(() =>
        Promise.resolve([
          { currency: 'KES', _sum: { amount_minor: aidMinor } },
        ]),
      ),
    },
    ledger_allocations: {
      aggregate: jest.fn(() => Promise.resolve({ _sum: { amount: null } })),
    },
    ledger_adjustments: {
      aggregate: jest.fn(() => Promise.resolve({ _sum: { amount: null } })),
    },
    finance_waivers: {
      aggregate: jest.fn(() =>
        Promise.resolve({ _sum: { amount: new Prisma.Decimal(waived) } }),
      ),
    },
    provider_intents: {
      findFirst: jest.fn(() => Promise.resolve(null)),
      aggregate: jest.fn(() =>
        Promise.resolve({
          _sum: { reserved_amount: new Prisma.Decimal(held) },
        }),
      ),
      create: jest.fn(
        ({ data }: { data: Prisma.provider_intentsUncheckedCreateInput }) =>
          Promise.resolve({ id: 'synthetic-intent-row', ...data }),
      ),
    },
    audit_logs: { create: jest.fn(() => Promise.resolve({})) },
    $transaction: jest.fn(
      (
        fn: (tx: Prisma.TransactionClient) => Promise<unknown>,
      ): Promise<unknown> => fn(asPrisma(db)),
    ),
  };
  return {
    db,
    invoice,
    load: () =>
      loadProviderObligation(asPrisma(db), {
        tenantId: TENANT,
        invoiceId: INVOICE,
        scope: SCOPE,
      }),
    reserve: () =>
      reserveProviderIntent(asPrisma(db), {
        tenantId: TENANT,
        scope: SCOPE,
        actorId: ACTOR,
        intentId: '55555555-5555-4555-8555-555555555555',
        invoiceId: INVOICE,
        idempotencyKey: 'review-reservation-key',
        digest: 'synthetic-effect-digest',
        admission,
      }),
  };
}

// PR 867 / SEC-076/079 / INV-MONEY-043 sibling. This is the separate
// feature-19 provider_intents writer, NOT provider_operation_reservations.
// Synthetic admission exercises the dormant unit; the shipped register is empty.
describe('B68-C1 provider intents must count committed aid before reserving', () => {
  it('SEC-085 sweep: a linked installment plan cannot promise aid-consumed value', async () => {
    const f = fixture();
    f.invoice.status = 'pending';
    f.db.$queryRaw.mockImplementation(async (sql) => {
      if (sql.sql.includes('locked_invoice AS MATERIALIZED'))
        return [{ invoices: 1n }];
      return [
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
          reserved: '0.00',
        },
      ];
    });
    await expect(
      resolvePlanInvoiceId(
        asPrisma(f.db),
        TENANT,
        ACTOR,
        INVOICE,
        'KES',
        '21.00',
        SCOPE,
      ),
    ).rejects.toThrow('available balance');
    await expect(
      resolvePlanInvoiceId(
        asPrisma(f.db),
        TENANT,
        ACTOR,
        INVOICE,
        'KES',
        '20.00',
        SCOPE,
      ),
    ).resolves.toBe(INVOICE);
  });
  it('B68-C1 derives 20.00 headroom after 80.00 committed aid', async () => {
    const f = fixture();
    const obligation = await f.load();
    expect(obligation.headroom.toFixed(2)).toBe('20.00');
  });

  it('B68-C1 persists only 20.00 rather than re-reserving aid-consumed value', async () => {
    const f = fixture();
    const row = await f.reserve();
    expect(f.db.provider_intents.create).toHaveBeenCalledTimes(1);
    expect(f.db.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(row.reserved_amount.toFixed(2)).toBe('20.00');
  });

  it('B68-C1 refuses a fully aid-covered obligation before any reservation write', async () => {
    const f = fixture(10000n);
    const refusal = await f.reserve().then(
      () => null,
      (error: unknown) => error,
    );
    if (refusal !== null) {
      expect(refusal).toMatchObject({
        response: { code: 'FINANCE.HEADROOM.EXCEEDED' },
      });
    }
    expect({
      refused: refusal !== null,
      writes: f.db.provider_intents.create.mock.calls.length,
    }).toEqual({ refused: true, writes: 0 });
  });

  it('control: recorded paid, waivers and existing provider holds still reduce headroom', async () => {
    const f = fixture(0n, '30.00', '20.00', '10.00');
    await expect(f.load()).resolves.toMatchObject({
      headroom: new Prisma.Decimal('40.00'),
    });
  });

  it('control: another school cannot load the obligation', async () => {
    const f = fixture();
    await expect(
      loadProviderObligation(asPrisma(f.db), {
        tenantId: TENANT,
        invoiceId: INVOICE,
        scope: { tenantWide: false, organizationIds: ['other-school'] },
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(f.db.provider_intents.create).not.toHaveBeenCalled();
  });

  it('control: the shipped operation admission register remains empty', () => {
    expect(PROVIDER_OPERATION_ADMISSIONS).toEqual([]);
  });
});
