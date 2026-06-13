import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';
import { PrismaService } from '../prisma/prisma.service';

// R18-08 regression: the user-facing M-Pesa status poll must only flip a
// 'pending' payment out of pending on a DEFINITIVELY-terminal Daraja code.
// An ambiguous/still-processing code must leave the row 'pending' so the
// authoritative async webhook can still credit the settling payment.
describe('FinancialMpesaStatusService.checkMpesaStatus (R18-08)', () => {
  let service: FinancialMpesaStatusService;

  const mockPrisma = {
    payments: { findFirst: jest.fn(), updateMany: jest.fn() },
    invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  };

  const config = {
    get: jest.fn((key: string, def?: string) => {
      const c: Record<string, string> = {
        MPESA_CONSUMER_KEY: 'k',
        MPESA_CONSUMER_SECRET: 's',
        MPESA_PASSKEY: 'p',
        MPESA_SHORTCODE: '174379',
        MPESA_ENVIRONMENT: 'sandbox',
      };
      return c[key] ?? def ?? undefined;
    }),
  };

  const pendingPayment = {
    id: 'pay-1',
    status: 'pending',
    payment_reference: 'cr-1',
    amount: 500,
    currency: 'KES',
    receipt_number: null,
    updated_at: new Date('2026-01-01'),
    metadata: {},
    invoice_id: 'inv-1',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancialMpesaStatusService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = module.get(FinancialMpesaStatusService);
  });

  const mockDaraja = (resultCode: string) => {
    const fetchMock = jest
      .fn()
      // OAuth token
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'tok' }),
      })
      // STK query
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({ ResultCode: resultCode, ResultDesc: 'desc' }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  };

  it('leaves the payment pending on an ambiguous (non-terminal) code', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    mockDaraja('9999'); // not 0, not a terminal failure code

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    // No terminal write happened — the $transaction (which performs the
    // pending->status flip) was never entered.
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(result.status).toBe('pending');
  });

  it('flips to failed only on a definitively-terminal code', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    mockPrisma.$transaction.mockImplementation(async (cb: Function) =>
      cb({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      }),
    );
    mockDaraja('1032'); // request cancelled by user — terminal

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('failed');
  });

  it('completes and credits the invoice on ResultCode 0', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txInvoices = {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'inv-1', amount_paid: 0, total_amount: 500 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    mockPrisma.$transaction.mockImplementation(async (cb: Function) =>
      cb({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }),
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result.status).toBe('completed');
    expect(txInvoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'inv-1', tenant_id: 't1' },
        data: expect.objectContaining({ amount_paid: { increment: 500 } }),
      }),
    );
  });
});
