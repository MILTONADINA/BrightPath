import { Prisma } from '@prisma/client';
import { validate } from 'class-validator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { BankTransferDto } from './dto/gateway-payment.dto';
import { CreateBankAccountDto } from './dto/bank-account.dto';
import { createManualPayment } from './manual-payment-create.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const STUDENT = '11111111-1111-4111-8111-111111111111';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ACCOUNT = '44444444-4444-4444-8444-444444444444';

describe('canonical sub-unit settlement', () => {
  it('admits exactly 0.01 for manual and bank payment contracts', async () => {
    const manual = Object.assign(new CreatePaymentDto(), {
      receipt_number: 'RCP-CENT-1',
      student_id: STUDENT,
      amount: '0.01',
      payment_method: 'cash',
      payment_date: '2026-08-25',
    });
    const bank = Object.assign(new BankTransferDto(), {
      invoice_id: INVOICE,
      amount: '0.01',
      payment_reference: 'BANK-CENT-1',
      bank_account_id: ACCOUNT,
    });

    await expect(validate(manual)).resolves.toHaveLength(0);
    await expect(validate(bank)).resolves.toHaveLength(0);
  });

  it.each(['0', '0.001'])(
    'rejects non-positive/non-ledger amount %s',
    async (amount) => {
      const manual = Object.assign(new CreatePaymentDto(), {
        receipt_number: 'RCP-CENT-BAD',
        student_id: STUDENT,
        amount,
        payment_method: 'cash',
        payment_date: '2026-08-25',
      });
      const bank = Object.assign(new BankTransferDto(), {
        invoice_id: INVOICE,
        amount,
        payment_reference: 'BANK-CENT-BAD',
        bank_account_id: ACCOUNT,
      });

      expect(await validate(manual)).not.toHaveLength(0);
      expect(await validate(bank)).not.toHaveLength(0);
    },
  );

  it('replays the same 0.01 manual operation without a second ledger insert', async () => {
    const existing = {
      id: '55555555-5555-4555-8555-555555555555',
      invoice_id: null,
      student_id: STUDENT,
      amount: new Prisma.Decimal('0.01'),
      currency: 'USD',
      payment_method: 'cash',
      phone_number: null,
      notes: null,
      payment_date: new Date('2026-08-25T00:00:00.000Z'),
      status: 'completed',
      organization_id: null,
      deleted_at: null,
    };
    const tx = {
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'USD' }),
      },
      payments: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query?.strings?.join(' ') ?? '';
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
        return Promise.resolve([{ pg_advisory_xact_lock: null }]);
      }),
    };
    const prisma = {
      $transaction: jest.fn((work) => work(tx)),
    } as unknown as Parameters<typeof createManualPayment>[0];

    await expect(
      createManualPayment(prisma, TENANT, 'user-1', {
        student_id: STUDENT,
        amount: '0.01',
        currency: 'USD',
        payment_method: 'cash',
        payment_reference: 'manual-operation-cent-1',
        receipt_number: 'RCP-CENT-1',
        payment_date: new Date('2026-08-25T00:00:00.000Z'),
        status: 'completed',
      }),
    ).resolves.toEqual({ payment: existing, created: false });
    expect(tx.payments.create).not.toHaveBeenCalled();
  });

  it('requires an explicit canonical currency for every bank account', async () => {
    const missing = Object.assign(new CreateBankAccountDto(), {
      account_name: 'Operations',
      account_number: '1234',
      bank_name: 'Example Bank',
    });
    const present = Object.assign(new CreateBankAccountDto(), {
      account_name: 'Operations',
      account_number: '1234',
      bank_name: 'Example Bank',
      currency: 'UGX',
    });

    expect(await validate(missing)).not.toHaveLength(0);
    await expect(validate(present)).resolves.toHaveLength(0);
  });
});
