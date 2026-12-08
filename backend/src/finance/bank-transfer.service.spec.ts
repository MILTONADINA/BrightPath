import { Test, TestingModule } from '@nestjs/testing';
import { BankTransferService } from './bank-transfer.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import {
  committedAidHeadroomTables,
  emptyObligationHeadroomTables,
} from '../common/testing/empty-obligation-headroom.spec-helper';

const U = 'user-1';
const T = 'tenant-1';

describe('BankTransferService', () => {
  let service: BankTransferService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      ...emptyObligationHeadroomTables(),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      // payment_date is @db.Date; resolveTenantLocalDate reads the tenant tz.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 's-1',
          total_amount: 1000,
          amount_paid: 0,
          currency: 'KES',
          status: 'pending',
          organization_id: 'school-1',
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1', status: 'pending' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      bank_accounts: {
        findFirst: jest.fn().mockResolvedValue({ id: 'acc-1' }),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'acc-1',
            bank_name: 'Equity',
            account_name: 'Demo School',
            account_number: '0123456789',
            currency: 'KES',
            is_primary: true,
          },
        ]),
      },
      // assertCallerLinkedToInvoiceStudent resolves roles from the DB then runs
      // the parent-child guard. Default = a STAFF role (admin) → pass-through.
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
      },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query?.strings?.join(' ') ?? '';
        if (sql.includes('locked_invoice AS MATERIALIZED')) {
          return Promise.resolve([{ invoices: 1 }]);
        }
        if (sql.includes('locked_payment AS MATERIALIZED')) {
          return Promise.resolve([{ payments: 1 }]);
        }
        if (sql.includes('poisoned_invoice_relation')) {
          return Promise.resolve([
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ]);
        }
        return Promise.resolve([]);
      }),
      // pg_advisory_xact_lock returns void: effect-only, INV-CONC-037.
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    prisma.$transaction = jest.fn((callback: (tx: unknown) => unknown) =>
      callback(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BankTransferService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BankTransferService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = {
    invoice_id: 'inv-1',
    amount: '500.00',
    payment_reference: 'FT26ABC',
    notes: 'paid via mobile banking',
    bank_account_id: 'acc-1',
  };

  it('REGRESSION: stamps the payment with the INVOICE currency, not the KES default', async () => {
    // payments.currency is @default("KES"), so omitting it recorded a USD
    // invoice's settlement as a KES payment. Reconciliation then sums two
    // different currencies as if they were one.
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 'stu-1',
      total_amount: 1000,
      amount_paid: 0,
      organization_id: 'school-1',
      currency: 'USD',
      status: 'sent',
    });

    await service.recordBankTransfer(U, dto, 1_700_000_000_000);

    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currency: 'USD' }),
      }),
    );
  });

  it('rejects a cross-tenant invoice (not found, no write)', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.recordBankTransfer(U, dto, 1_700_000_000_000),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects an amount over the invoice balance (no write)', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: 100,
      amount_paid: 80,
      organization_id: 'school-1',
      currency: 'KES',
      status: 'partial',
    });
    await expect(
      service.recordBankTransfer(
        U,
        { ...dto, amount: '500.00' },
        1_700_000_000_000,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('records the exact 0.01 storage unit without rounding or rejecting it', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: '0.01',
      amount_paid: '0.00',
      currency: 'KES',
      status: 'pending',
      organization_id: 'school-1',
    });

    await service.recordBankTransfer(
      U,
      { ...dto, amount: '0.01', payment_reference: 'BANK-CENT-1' },
      1_700_000_000_000,
    );

    const stored = prisma.payments.create.mock.calls[0][0].data;
    expect(stored.amount.toString()).toBe('0.01');
    expect(stored.currency).toBe('KES');
  });

  // Per-charge ownership: a PARENT-only caller not linked to the invoice's
  // student is rejected BEFORE any write — the IDOR guard, not merely tenant
  // scope, blocks paying another family's same-tenant invoice.
  it('rejects a PARENT not linked to the invoice student (Forbidden, no write)', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.recordBankTransfer(U, dto, 1_700_000_000_000),
    ).rejects.toThrow(/your own children/i);
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('records a PENDING bank_transfer for a linked PARENT with the invoice-derived student_id', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce({ id: 'g-1' });
    const res = await service.recordBankTransfer(U, dto, 1_700_000_000_000);
    expect(res).toEqual({ id: 'pay-1', status: 'pending' });
    const stored = prisma.payments.create.mock.calls[0][0].data;
    expect(stored.payment_method).toBe('bank_transfer');
    expect(stored.status).toBe('pending');
    // student_id is DERIVED from the invoice, never from the client body.
    expect(stored.student_id).toBe('s-1');
    expect(stored.organization_id).toBe('school-1');
    expect(stored.payment_reference).toBe('FT26ABC');
    expect(stored.notes).toBe('paid via mobile banking');
  });

  describe('listPayableAccounts', () => {
    it('returns active accounts scoped to the caller tenant, primary first, no sensitive fields', async () => {
      const res = await service.listPayableAccounts(U, 'inv-1');
      expect(res).toEqual([
        {
          id: 'acc-1',
          bank_name: 'Equity',
          account_name: 'Demo School',
          account_number: '0123456789',
          currency: 'KES',
        },
      ]);
      const args = prisma.bank_accounts.findMany.mock.calls[0][0];
      // tenant from the JWT-resolved profile, never the client; active only.
      expect(args.where).toEqual({
        tenant_id: T,
        is_active: true,
        // FR-009: exactly the invoice currency; a NULL-currency account never matches.
        currency: { equals: 'KES', mode: 'insensitive' },
      });
      expect(args.orderBy).toEqual([
        { is_primary: 'desc' },
        { created_at: 'asc' },
      ]);
      // only payer-facing fields selected — no balance/swift/branch/transactions.
      expect(args.select).toEqual({
        id: true,
        bank_name: true,
        account_name: true,
        account_number: true,
        currency: true,
        is_primary: true,
      });
    });

    it('FR-009: refuses a legacy account with no currency instead of defaulting it to KES', async () => {
      prisma.bank_accounts.findMany.mockResolvedValueOnce([
        {
          id: 'acc-2',
          bank_name: 'KCB',
          account_name: 'Demo',
          account_number: '999',
          currency: null,
          is_primary: false,
        },
      ]);
      await expect(
        service.listPayableAccounts(U, 'inv-1'),
      ).rejects.toMatchObject({
        code: 'FINANCE.CURRENCY.UNRESOLVED',
        status: 422,
      });
    });

    it('fails closed when legacy rows expose competing primary destinations', async () => {
      prisma.bank_accounts.findMany.mockResolvedValueOnce([
        {
          id: 'acc-a',
          bank_name: 'A',
          account_name: 'School',
          account_number: '111',
          currency: 'KES',
          is_primary: true,
        },
        {
          id: 'acc-b',
          bank_name: 'B',
          account_name: 'School',
          account_number: '222',
          currency: 'KES',
          is_primary: true,
        },
      ]);
      await expect(
        service.listPayableAccounts(U, 'inv-1'),
      ).rejects.toMatchObject({ status: 409 });
    });

    it('returns [] when the caller has no tenant (no query)', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      const res = await service.listPayableAccounts(U, 'inv-1');
      expect(res).toEqual([]);
      expect(prisma.bank_accounts.findMany).not.toHaveBeenCalled();
    });

    it('selects only destinations in the invoice currency', async () => {
      prisma.invoices.findFirst.mockResolvedValueOnce({
        student_id: 's-1',
        total_amount: 1000,
        amount_paid: 0,
        currency: 'USD',
        status: 'pending',
        organization_id: null,
      });
      prisma.bank_accounts.findMany.mockResolvedValueOnce([]);

      await service.listPayableAccounts(U, 'inv-usd');

      expect(prisma.bank_accounts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: T,
            is_active: true,
            currency: { equals: 'USD', mode: 'insensitive' },
          },
        }),
      );
    });
  });

  it('rejects an inactive, foreign, or wrong-currency destination before recording', async () => {
    prisma.bank_accounts.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.recordBankTransfer(U, dto, 1_700_000_000_000),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    expect(prisma.bank_accounts.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'acc-1',
        tenant_id: T,
        is_active: true,
        // FR-009: exactly the invoice currency; a NULL-currency account never matches.
        currency: { equals: 'KES', mode: 'insensitive' },
      },
      select: { id: true },
    });
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('double-submit returns the existing pending row (idempotent, no new write)', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'pay-existing',
        invoice_id: 'inv-1',
        student_id: 's-1',
        amount: '500.00',
        currency: 'KES',
        payment_method: 'bank_transfer',
        notes: 'paid via mobile banking',
        status: 'pending',
        deleted_at: null,
        payment_reference: 'FT26ABC',
        metadata: { bank_account_id: 'acc-1' },
      },
    ]);
    const res = await service.recordBankTransfer(U, dto, 1_700_000_000_000);
    expect(res).toEqual({ id: 'pay-existing', status: 'pending' });
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        strings: expect.arrayContaining([
          expect.stringContaining('pg_advisory_xact_lock'),
        ]),
        values: ['bank-transfer:tenant-1:FT26ABC'],
      }),
    );
  });

  it('does not merge distinct real transfers merely because amount and invoice match', async () => {
    prisma.payments.create
      .mockResolvedValueOnce({ id: 'pay-a', status: 'pending' })
      .mockResolvedValueOnce({ id: 'pay-b', status: 'pending' });

    await service.recordBankTransfer(
      U,
      { ...dto, payment_reference: 'BANK-REF-A' },
      1_700_000_000_000,
    );
    await service.recordBankTransfer(
      U,
      { ...dto, payment_reference: 'BANK-REF-B' },
      1_700_000_000_001,
    );

    expect(prisma.payments.create).toHaveBeenCalledTimes(2);
    expect(
      prisma.payments.create.mock.calls.map(
        ([call]: [{ data: { payment_reference: string } }]) =>
          call.data.payment_reference,
      ),
    ).toEqual(['BANK-REF-A', 'BANK-REF-B']);
    expect(prisma.payments.findMany).toHaveBeenCalledTimes(2);
  });

  it('normalizes the stable bank reference before reserving it', async () => {
    await service.recordBankTransfer(
      U,
      { ...dto, payment_reference: '  ft26   abc  ' },
      1_700_000_000_000,
    );
    expect(prisma.payments.create.mock.calls[0][0].data.payment_reference).toBe(
      'FT26 ABC',
    );
  });

  it('surfaces a reference collision when immutable transfer identity differs', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'pay-other',
        invoice_id: 'inv-other',
        student_id: 's-1',
        amount: '500.00',
        currency: 'KES',
        payment_method: 'bank_transfer',
        status: 'pending',
        deleted_at: null,
        metadata: { bank_account_id: 'acc-1' },
      },
    ]);

    await expect(
      service.recordBankTransfer(U, dto, 1_700_000_000_000),
    ).rejects.toMatchObject({ code: 'PAYMENT.DUPLICATE' });
  });

  it('rejects a blank reference before attempting the atomic insert', async () => {
    await expect(
      service.recordBankTransfer(
        U,
        { ...dto, payment_reference: '   ' },
        1_700_000_000_000,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  // B65 sweep (INV-MONEY-043): 80.00 aid on a 100.00 obligation leaves 20.00.
  describe('aid-aware chargeable balance (bank transfer)', () => {
    beforeEach(() => {
      Object.assign(prisma, committedAidHeadroomTables('KES', 8000n));
      prisma.invoices.findFirst.mockResolvedValue({
        student_id: 's-1',
        total_amount: '100.00',
        amount_paid: '0.00',
        currency: 'KES',
        status: 'pending',
        organization_id: 'school-1',
      });
    });

    it('refuses recording a 100.00 transfer intent after 80.00 aid: no write', async () => {
      await expect(
        service.recordBankTransfer(
          U,
          { ...dto, amount: '100.00' },
          1_700_000_000_000,
        ),
      ).rejects.toBeInstanceOf(DomainException);
      expect(prisma.payments.create).not.toHaveBeenCalled();
    });

    it('still records the remaining 20.00', async () => {
      await service.recordBankTransfer(
        U,
        { ...dto, amount: '20.00' },
        1_700_000_000_000,
      );
      expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    });
  });
});
