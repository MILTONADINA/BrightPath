import { Test, TestingModule } from '@nestjs/testing';
import { BankTransferService } from './bank-transfer.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';

const U = 'user-1';
const T = 'tenant-1';

describe('BankTransferService', () => {
  let service: BankTransferService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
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
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      bank_accounts: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'acc-1',
            bank_name: 'Equity',
            account_name: 'Demo School',
            account_number: '0123456789',
            currency: 'KES',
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
    };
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
    amount: 500,
    payment_reference: 'FT26ABC',
    notes: 'paid via mobile banking',
  };

  it('REGRESSION: stamps the payment with the INVOICE currency, not the KES default', async () => {
    // payments.currency is @default("KES"), so omitting it recorded a USD
    // invoice's settlement as a KES payment. Reconciliation then sums two
    // different currencies as if they were one.
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 'stu-1',
      total_amount: 1000,
      amount_paid: 0,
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
      currency: 'KES',
      status: 'partial',
    });
    await expect(
      service.recordBankTransfer(U, { ...dto, amount: 500 }, 1_700_000_000_000),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.payments.create).not.toHaveBeenCalled();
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
    expect(stored.payment_reference).toBe('FT26ABC');
    expect(stored.notes).toBe('paid via mobile banking');
  });

  describe('listPayableAccounts', () => {
    it('returns active accounts scoped to the caller tenant, primary first, no sensitive fields', async () => {
      const res = await service.listPayableAccounts(U);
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
      expect(args.where).toEqual({ tenant_id: T, is_active: true });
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
      });
    });

    it('defaults a null currency to KES', async () => {
      prisma.bank_accounts.findMany.mockResolvedValueOnce([
        {
          id: 'acc-2',
          bank_name: 'KCB',
          account_name: 'Demo',
          account_number: '999',
          currency: null,
        },
      ]);
      const res = await service.listPayableAccounts(U);
      expect(res[0].currency).toBe('KES');
    });

    it('returns [] when the caller has no tenant (no query)', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      const res = await service.listPayableAccounts(U);
      expect(res).toEqual([]);
      expect(prisma.bank_accounts.findMany).not.toHaveBeenCalled();
    });
  });

  it('double-submit returns the existing pending row (idempotent, no new write)', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      id: 'pay-existing',
      payment_reference: 'FT26ABC',
    });
    const res = await service.recordBankTransfer(U, dto, 1_700_000_000_000);
    expect(res).toEqual({ id: 'pay-existing', status: 'pending' });
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });
});
