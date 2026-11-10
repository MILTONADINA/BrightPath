import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { ManualInvoiceSettlementDto } from './dto/fee-policy-invoice.dto';
import { createFakeDb } from './fee-invoice-fake-db.spec-helper';
import { InvoiceCorrectionService } from './invoice-correction.service';
import { InvoiceManualSettlementService } from './invoice-manual-settlement.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ORG_B = '88888888-8888-4888-8888-888888888888';
const YEAR = '22222222-2222-4222-8222-222222222222';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PREPARER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const BURSAR = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const S_A1 = '81818181-8181-4818-8818-818181818181';
const S_B1 = '83838383-8383-4838-8838-838383838383';
const I_OPEN = '91919191-9191-4919-8919-919191919191';
const I_SMALL = '92929292-9292-4929-8929-929292929292';
const I_OTHER_SCHOOL = '93939393-9393-4939-8939-939393939393';
const I_PAID = '94949494-9494-4949-8949-949494949494';
const I_DRAFT = '95959595-9595-4959-8959-959595959595';
const I_CORRECTED = '96969696-9696-4969-8969-969696969696';
const KEY = 'manual-cash-000001';

const schoolA: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG_A],
};

const invoice = (overrides: Record<string, unknown>) => ({
  tenant_id: TENANT,
  invoice_number: `INV-${overrides.id}`,
  student_id: S_A1,
  academic_year_id: YEAR,
  total_amount: '1000.10',
  subtotal: '1000.10',
  discount_amount: '0.00',
  amount_paid: '0.00',
  balance: '1000.10',
  status: 'pending',
  currency: 'KES',
  organization_id: ORG_A,
  created_by: USER,
  deleted_at: null,
  ...overrides,
});

function seed() {
  return createFakeDb({
    tenants: [{ id: TENANT, timezone: 'UTC' }],
    organizations: [
      { id: ORG_A, tenant_id: TENANT, settings: {} },
      { id: ORG_B, tenant_id: TENANT, settings: {} },
    ],
    user_roles: [
      {
        user_id: PREPARER,
        tenant_id: TENANT,
        organization_id: ORG_A,
        role: 'clerk',
      },
      {
        user_id: BURSAR,
        tenant_id: TENANT,
        organization_id: ORG_A,
        role: 'bursar',
      },
    ],
    students: [
      { id: S_A1, tenant_id: TENANT, organization_id: ORG_A, deleted_at: null },
      { id: S_B1, tenant_id: TENANT, organization_id: ORG_B, deleted_at: null },
    ],
    invoices: [
      invoice({ id: I_OPEN }),
      invoice({
        id: I_CORRECTED,
        total_amount: '100.00',
        subtotal: '100.00',
        balance: '100.00',
      }),
      invoice({
        id: I_SMALL,
        total_amount: '0.30',
        subtotal: '0.30',
        balance: '0.30',
      }),
      invoice({ id: I_OTHER_SCHOOL, student_id: S_B1, organization_id: ORG_B }),
      invoice({
        id: I_PAID,
        status: 'paid',
        amount_paid: '1000.10',
        balance: '0.00',
      }),
      invoice({ id: I_DRAFT, status: 'draft' }),
    ],
  });
}

/** The stored invoice as the database would hold it: money as two-place strings. */
function storedInvoice(db: ReturnType<typeof createFakeDb>, id: string) {
  const row = db.tables.invoices.find((candidate) => candidate.id === id);
  const money = (value: unknown) =>
    new Prisma.Decimal(value as Prisma.Decimal.Value).toFixed(2);
  return {
    amount_paid: money(row?.amount_paid),
    balance: money(row?.balance),
    status: row?.status,
  };
}

function serviceFor(
  db: ReturnType<typeof createFakeDb>,
): InvoiceManualSettlementService {
  return new InvoiceManualSettlementService(
    db.client as unknown as PrismaService,
  );
}

const payload = (
  amount: string,
  method: 'cash' | 'bank_transfer' = 'cash',
  overrides: {
    student_id?: string;
    currency?: string;
    receipt_or_bank_reference?: string;
    captured_date?: string;
    evidence_reference?: string;
  } = {},
) => ({
  amount,
  payment_method: method,
  student_id: S_A1,
  currency: 'KES',
  // A default reference per amount and method keeps unrelated settlements distinct.
  receipt_or_bank_reference: `RCPT-${method}-${amount}`,
  captured_date: '2020-01-15',
  evidence_reference: 'RECEIPT-BOOK-0001',
  ...overrides,
});

describe('manual settlement of an invoice (INV-MONEY-020)', () => {
  it('moves the balance exactly through partial and full settlement, with no float drift', async () => {
    const db = seed();
    const service = serviceFor(db);

    const first = await service.settle(
      USER,
      I_OPEN,
      payload('333.33'),
      'key-first-0001',
      schoolA,
      TENANT,
    );
    expect(first.created).toBe(true);
    expect(first.invoice).toMatchObject({
      amount_paid: '333.33',
      balance: '666.77',
      status: 'partial',
    });

    const second = await service.settle(
      USER,
      I_OPEN,
      payload('666.77'),
      'key-second-002',
      schoolA,
      TENANT,
    );
    expect(second.invoice).toMatchObject({
      amount_paid: '1000.10',
      balance: '0.00',
      status: 'paid',
    });
    expect(db.tables.payments.map((row) => String(row.amount))).toEqual([
      '333.33',
      '666.77',
    ]);
  });

  it('keeps 0.10 + 0.20 exact: settling 0.10 then 0.20 leaves 0.00', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.settle(
      USER,
      I_SMALL,
      payload('0.10'),
      'key-small-0001',
      schoolA,
      TENANT,
    );

    const done = await service.settle(
      USER,
      I_SMALL,
      payload('0.20'),
      'key-small-0002',
      schoolA,
      TENANT,
    );

    expect(done.invoice).toMatchObject({
      amount_paid: '0.30',
      balance: '0.00',
      status: 'paid',
    });
  });

  it('refuses over-settlement before any write, and refuses a malformed amount', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.settle(
      USER,
      I_SMALL,
      payload('0.30'),
      'key-full-00001',
      schoolA,
      TENANT,
    );
    const paymentsBefore = db.tables.payments.length;

    await expect(
      service.settle(
        USER,
        I_SMALL,
        payload('0.01'),
        'key-over-00001',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.settle(
        USER,
        I_OPEN,
        payload('1000.11'),
        'key-over-00002',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.settle(
        USER,
        I_OPEN,
        payload('12.5'),
        'key-bad-amount1',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(db.tables.payments).toHaveLength(paymentsBefore);
    expect(storedInvoice(db, I_OPEN)).toMatchObject({
      amount_paid: '0.00',
      balance: '1000.10',
      status: 'pending',
    });
  });

  it('replays the same key without a second payment, and rejects the key reused for another amount', async () => {
    const db = seed();
    const service = serviceFor(db);
    const first = await service.settle(
      USER,
      I_OPEN,
      payload('333.33'),
      KEY,
      schoolA,
      TENANT,
    );

    const replay = await service.settle(
      USER,
      I_OPEN,
      payload('333.33'),
      KEY,
      schoolA,
      TENANT,
    );

    expect(replay.created).toBe(false);
    expect(replay.payment.id).toBe(first.payment.id);
    expect(db.tables.payments).toHaveLength(1);
    expect(storedInvoice(db, I_OPEN)).toMatchObject({
      amount_paid: '333.33',
      balance: '666.77',
    });
    await expect(
      service.settle(USER, I_OPEN, payload('100.00'), KEY, schoolA, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.payments).toHaveLength(1);
  });

  it('rolls the payment and the balance back when the audit insert fails (INV-MONEY-018)', async () => {
    const db = seed();
    const service = serviceFor(db);
    db.failAuditInsert = true;

    await expect(
      service.settle(
        USER,
        I_OPEN,
        payload('333.33'),
        'key-audit-00001',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow('audit insert rejected');

    expect(db.tables.payments).toHaveLength(0);
    expect(storedInvoice(db, I_OPEN)).toMatchObject({
      amount_paid: '0.00',
      balance: '1000.10',
      status: 'pending',
    });
  });

  it('writes the payment audit row in the same transaction, referencing the payment', async () => {
    const db = seed();
    const service = serviceFor(db);

    const result = await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'bank_transfer'),
      'key-audit-00002',
      schoolA,
      TENANT,
    );

    expect(db.tables.audit_logs).toEqual([
      expect.objectContaining({
        action: 'CREATE',
        resource_type: 'Payment',
        resource_id: result.payment.id,
      }),
    ]);
  });

  it('returns 404 for another school\u2019s invoice and writes nothing', async () => {
    const db = seed();
    const service = serviceFor(db);

    await expect(
      service.settle(
        USER,
        I_OTHER_SCHOOL,
        payload('10.00'),
        'key-other-0001',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.tables.payments).toHaveLength(0);
  });

  it('refuses to settle a paid or draft invoice', async () => {
    const db = seed();
    const service = serviceFor(db);

    await expect(
      service.settle(
        USER,
        I_PAID,
        payload('0.01'),
        'key-paid-00001',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.settle(
        USER,
        I_DRAFT,
        payload('0.01'),
        'key-draft-0001',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.payments).toHaveLength(0);
  });

  it('refuses a payer who is not the invoice learner, before any write', async () => {
    const db = seed();
    const service = serviceFor(db);
    await expect(
      service.settle(
        USER,
        I_OPEN,
        payload('100.00', 'cash', { student_id: S_B1 }),
        'key-payer-000001',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow('Payer does not match the invoice learner');
    expect(db.tables.payments).toHaveLength(0);
    expect(storedInvoice(db, I_OPEN)).toMatchObject({
      amount_paid: '0.00',
      balance: '1000.10',
    });
  });

  it('refuses a settlement in a currency other than the invoice currency, before any write', async () => {
    const db = seed();
    const service = serviceFor(db);
    await expect(
      service.settle(
        USER,
        I_OPEN,
        payload('100.00', 'bank_transfer', { currency: 'USD' }),
        'key-currency-0001',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow(
      'Settlement currency does not match the invoice currency',
    );
    expect(db.tables.payments).toHaveLength(0);
    expect(storedInvoice(db, I_OPEN)).toMatchObject({
      amount_paid: '0.00',
      balance: '1000.10',
    });
  });
});

/** Request then approve a correction through the real correction service, on the same store. */
async function applyApprovedCorrection(
  db: ReturnType<typeof createFakeDb>,
  invoiceId: string,
  amount: string,
  base: string,
  key: string,
) {
  const corrections = new InvoiceCorrectionService(db.client as PrismaService);
  const row = await corrections.request(
    PREPARER,
    invoiceId,
    { amount, currency: 'KES', base_balance: base, reason: 'Duplicate fee' },
    key,
    schoolA,
    TENANT,
  );
  await corrections.approve(BURSAR, row.id, {}, schoolA, TENANT);
}

describe('manual settlement after an approved correction (INV-MONEY-020, BP-FIN-CORRECTION-001)', () => {
  it('refuses to settle the original 100.00 once an approved 40.00 correction leaves 60.00 owed', async () => {
    const db = seed();
    await applyApprovedCorrection(
      db,
      I_CORRECTED,
      '40.00',
      '100.00',
      'corr-settle-0001',
    );

    await expect(
      serviceFor(db).settle(
        USER,
        I_CORRECTED,
        payload('100.00'),
        'key-corr-over-01',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.payments).toHaveLength(0);
    expect(storedInvoice(db, I_CORRECTED)).toMatchObject({
      amount_paid: '0.00',
      balance: '60.00',
      status: 'pending',
    });
  });

  it('settling 30.00 after the correction leaves 30.00 owed, not a balance rebuilt from total minus paid', async () => {
    const db = seed();
    await applyApprovedCorrection(
      db,
      I_CORRECTED,
      '40.00',
      '100.00',
      'corr-settle-0002',
    );

    const result = await serviceFor(db).settle(
      USER,
      I_CORRECTED,
      payload('30.00'),
      'key-corr-part-01',
      schoolA,
      TENANT,
    );

    expect(result.invoice).toMatchObject({
      amount_paid: '30.00',
      balance: '30.00',
      status: 'partial',
    });
    expect(storedInvoice(db, I_CORRECTED)).toMatchObject({
      amount_paid: '30.00',
      balance: '30.00',
      status: 'partial',
    });
  });

  it('settling exactly the corrected 60.00 marks the invoice paid', async () => {
    const db = seed();
    await applyApprovedCorrection(
      db,
      I_CORRECTED,
      '40.00',
      '100.00',
      'corr-settle-0003',
    );

    const result = await serviceFor(db).settle(
      USER,
      I_CORRECTED,
      payload('60.00'),
      'key-corr-full-01',
      schoolA,
      TENANT,
    );

    expect(result.invoice).toMatchObject({ balance: '0.00', status: 'paid' });
    expect(storedInvoice(db, I_CORRECTED)).toMatchObject({
      balance: '0.00',
      status: 'paid',
    });
  });

  it('fails closed when a correction lands between the settlement read and its write', async () => {
    const db = seed();
    const invoices = db.client.invoices as {
      findFirst: (args: unknown) => Promise<Record<string, unknown> | null>;
    };
    const readThrough = invoices.findFirst;
    let raced = false;
    invoices.findFirst = async (args: unknown) => {
      const row = await readThrough(args);
      if (!raced && row !== null) {
        raced = true;
        const stored = db.tables.invoices.find(
          (candidate) => candidate.id === I_OPEN,
        );
        if (stored) stored.balance = new Prisma.Decimal('700.10');
      }
      return row;
    };

    await expect(
      serviceFor(db).settle(
        USER,
        I_OPEN,
        payload('30.00'),
        'key-race-000001',
        schoolA,
        TENANT,
      ),
    ).rejects.toThrow('Invoice changed; reload and retry');
    expect(db.tables.payments).toHaveLength(0);
  });
});

describe('manual settlement references and evidence (BP-FIN-MANUAL-SETTLEMENT-001)', () => {
  it('refuses a settlement missing its receipt or bank reference, captured date or evidence, before any write', async () => {
    const db = seed();
    const service = serviceFor(db);
    const base = payload('100.00');
    const incomplete: Array<Partial<ManualInvoiceSettlementDto>> = [
      { ...base, receipt_or_bank_reference: undefined },
      { ...base, captured_date: undefined },
      { ...base, evidence_reference: undefined },
    ];

    for (const [index, dto] of incomplete.entries()) {
      await expect(
        service.settle(
          USER,
          I_OPEN,
          dto as ManualInvoiceSettlementDto,
          `key-missing-${index}0001`,
          schoolA,
          TENANT,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(db.tables.payments).toHaveLength(0);
    expect(storedInvoice(db, I_OPEN)).toMatchObject({
      amount_paid: '0.00',
      balance: '1000.10',
    });
  });

  it('refuses a malformed, impossible or future captured date, and a too-short reference or evidence', async () => {
    const db = seed();
    const service = serviceFor(db);
    const invalid: Array<{ overrides: Parameters<typeof payload>[2] }> = [
      { overrides: { captured_date: '15/01/2020' } },
      { overrides: { captured_date: '2026-02-30' } },
      { overrides: { captured_date: '2999-01-01' } },
      { overrides: { receipt_or_bank_reference: 'x' } },
      { overrides: { evidence_reference: '  ' } },
    ];

    for (const [index, { overrides }] of invalid.entries()) {
      await expect(
        service.settle(
          USER,
          I_OPEN,
          payload('100.00', 'cash', overrides),
          `key-invalid-${index}0001`,
          schoolA,
          TENANT,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(db.tables.payments).toHaveLength(0);
  });

  it('refuses a receipt reference already used for a settlement at the same school and method', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'cash', {
        receipt_or_bank_reference: 'RCPT-2026-0001',
      }),
      'key-reuse-0000001',
      schoolA,
      TENANT,
    );

    await expect(
      service.settle(
        USER,
        I_SMALL,
        payload('0.10', 'cash', {
          receipt_or_bank_reference: 'RCPT-2026-0001',
        }),
        'key-reuse-0000002',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.payments).toHaveLength(1);
    expect(storedInvoice(db, I_SMALL)).toMatchObject({
      amount_paid: '0.00',
      balance: '0.30',
    });
  });

  it('keeps cash and bank references in separate namespaces', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'cash', { receipt_or_bank_reference: 'REF-SHARED-01' }),
      'key-ns-00000001',
      schoolA,
      TENANT,
    );

    const bank = await service.settle(
      USER,
      I_SMALL,
      payload('0.10', 'bank_transfer', {
        receipt_or_bank_reference: 'REF-SHARED-01',
      }),
      'key-ns-00000002',
      schoolA,
      TENANT,
    );

    expect(bank.created).toBe(true);
    expect(db.tables.payments).toHaveLength(2);
  });

  it('allows the same reference at another school, which keeps its own namespace', async () => {
    const db = seed();
    const service = serviceFor(db);
    const schoolB: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [ORG_B],
    };
    await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'cash', {
        receipt_or_bank_reference: 'REF-SCHOOL-0001',
      }),
      'key-school-000001',
      schoolA,
      TENANT,
    );

    const other = await service.settle(
      USER,
      I_OTHER_SCHOOL,
      payload('10.00', 'cash', {
        student_id: S_B1,
        receipt_or_bank_reference: 'REF-SCHOOL-0001',
      }),
      'key-school-000002',
      schoolB,
      TENANT,
    );

    expect(other.created).toBe(true);
    expect(db.tables.payments).toHaveLength(2);
  });

  it('stores the reference, captured date and evidence, and dates the payment by the captured date', async () => {
    const db = seed();
    const service = serviceFor(db);

    await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'bank_transfer', {
        receipt_or_bank_reference: 'BANK-REF-88231',
        captured_date: '2020-01-15',
        evidence_reference: 'DEPOSIT-SLIP-0457',
      }),
      'key-fields-000001',
      schoolA,
      TENANT,
    );

    expect(db.tables.payments[0]).toMatchObject({
      payment_method: 'bank_transfer',
      payment_reference: 'manual-settlement:key-fields-000001',
      source_reference: 'BANK-REF-88231',
      captured_date: new Date('2020-01-15T00:00:00.000Z'),
      evidence_reference: 'DEPOSIT-SLIP-0457',
      payment_date: new Date('2020-01-15T00:00:00.000Z'),
    });
  });

  it('refuses a reference that a concurrent settlement committed after the check (unique key)', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'cash', {
        receipt_or_bank_reference: 'RCPT-RACE-0001',
      }),
      'key-race-ref-0001',
      schoolA,
      TENANT,
    );
    // The racing settlement's read did not see the committed row, so the
    // service check finds nothing; the unique key must still refuse the insert.
    const payments = db.client.payments as {
      findFirst: (args: {
        where?: Record<string, unknown>;
      }) => Promise<unknown>;
    };
    const readThrough = payments.findFirst;
    payments.findFirst = (args) =>
      args.where && 'source_reference' in args.where
        ? Promise.resolve(null)
        : readThrough(args);

    await expect(
      service.settle(
        USER,
        I_SMALL,
        payload('0.10', 'cash', {
          receipt_or_bank_reference: 'RCPT-RACE-0001',
        }),
        'key-race-ref-0002',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.payments).toHaveLength(1);
    expect(storedInvoice(db, I_SMALL)).toMatchObject({
      amount_paid: '0.00',
      balance: '0.30',
    });
  });

  it('refuses a replay of the key that alters the reference or evidence, and leaves the committed record as it was', async () => {
    const db = seed();
    const service = serviceFor(db);
    await service.settle(
      USER,
      I_OPEN,
      payload('100.00', 'cash', {
        receipt_or_bank_reference: 'RCPT-R-0001',
        evidence_reference: 'EVIDENCE-0001',
      }),
      'key-replay-00001',
      schoolA,
      TENANT,
    );

    await expect(
      service.settle(
        USER,
        I_OPEN,
        payload('100.00', 'cash', {
          receipt_or_bank_reference: 'RCPT-R-0001',
          evidence_reference: 'EVIDENCE-0002',
        }),
        'key-replay-00001',
        schoolA,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.payments).toHaveLength(1);
    expect(db.tables.payments[0]).toMatchObject({
      evidence_reference: 'EVIDENCE-0001',
      source_reference: 'RCPT-R-0001',
    });
  });
});
