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
    students: { findMany: jest.fn() },
    student_guardians: { findMany: jest.fn() },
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
    student_id: 'stu-1',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.payments.updateMany.mockResolvedValue({ count: 1 });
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
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    mockPrisma.$transaction.mockImplementation(async (cb: Function) =>
      cb({
        payments: { updateMany },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      }),
    );
    mockDaraja('1032'); // request cancelled by user — terminal

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('failed');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'pay-1',
          tenant_id: 't1',
          status: 'pending',
          deleted_at: null,
        },
      }),
    );
  });

  it('returns the persisted status instead of false success when another callback wins the CAS', async () => {
    mockPrisma.payments.findFirst
      .mockResolvedValueOnce(pendingPayment)
      .mockResolvedValueOnce({
        status: 'failed',
        updated_at: new Date('2026-01-02'),
      });
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    mockPrisma.$transaction.mockImplementation(async (cb: Function) =>
      cb({
        payments: { updateMany },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      }),
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result.status).toBe('failed');
    expect(result.updated_at).toEqual(new Date('2026-01-02'));
    expect(mockPrisma.payments.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          id: 'pay-1',
          tenant_id: 't1',
          deleted_at: null,
        },
      }),
    );
  });

  it('completes and credits the invoice on ResultCode 0', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txInvoices = {
      // First call: the invoice lookup (id only). Second call: the
      // setInvoiceStatusFromCurrentPaid post-increment re-read.
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({ id: 'inv-1' })
        .mockResolvedValueOnce({ amount_paid: 500, total_amount: 500 }),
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
    // The credit is an increment-only updateMany (no status in the same write).
    expect(txInvoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: expect.objectContaining({ amount_paid: expect.any(Object) }),
      }),
    );
    // The increment write must NOT carry an inline status (R27-01).
    const incrementCall = txInvoices.updateMany.mock.calls.find(
      (c: [{ data?: { amount_paid?: unknown; status?: unknown } }]) =>
        (c[0].data as { amount_paid?: unknown }).amount_paid !== undefined,
    );
    expect(
      (incrementCall![0].data as { status?: unknown }).status,
    ).toBeUndefined();
    expect(
      String(
        (
          incrementCall![0].data as {
            amount_paid: { increment: unknown };
          }
        ).amount_paid.increment,
      ),
    ).toBe('500');
  });

  it('quarantines provider-confirmed cash when payment and invoice currencies differ', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txInvoices = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'inv-1',
        status: 'pending',
        currency: 'NGN',
      }),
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

    expect(result).toMatchObject({
      status: 'completed',
      provider_confirmed: true,
      needs_review: true,
    });
    expect(mockPrisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'pay-1',
          tenant_id: 't1',
          status: 'pending',
          invoice_id: 'inv-1',
        }),
        data: expect.objectContaining({
          status: 'completed',
          invoice_id: null,
          metadata: expect.objectContaining({
            provider_confirmed: true,
            needs_review: true,
            original_invoice_id: 'inv-1',
          }),
        }),
      }),
    );
    const credit = txInvoices.updateMany.mock.calls.find(
      (call) => call[0]?.data?.amount_paid,
    );
    expect(credit).toBeUndefined();
  });

  it('marks cash completed-but-unapplied when its invoice was written off', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txInvoices = {
      // the invoice was cancelled after the STK push was raised
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'inv-1', status: 'cancelled' }),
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

    expect(result).toMatchObject({
      status: 'completed',
      provider_confirmed: true,
      needs_review: true,
    });
    const creditCall = txInvoices.updateMany.mock.calls.find(
      (c: [{ data?: { amount_paid?: unknown } }]) =>
        (c[0].data as { amount_paid?: unknown }).amount_paid !== undefined,
    );
    expect(creditCall).toBeUndefined();
  });

  it('quarantines cash when a linked invoice is race-cancelled', async () => {
    // Pre-read is non-terminal (passes), but a concurrent cancel commits so the
    // terminal-filtered increment matches 0 rows. The status recompute MUST be
    // gated on that count — else it recomputes 'pending' and resurrects the row.
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txInvoices = {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'inv-1', status: 'pending' }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }), // race-cancelled
    };
    mockPrisma.$transaction.mockImplementation(async (cb: Function) =>
      cb({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }),
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result).toMatchObject({ status: 'completed', needs_review: true });
    // The status-recompute updateMany (data.status) never fired.
    const statusWrite = txInvoices.updateMany.mock.calls.find(
      (c: [{ data?: { status?: unknown } }]) => c[0].data?.status !== undefined,
    );
    expect(statusWrite).toBeUndefined();
  });

  // R27-01 regression: the invoice status MUST be derived from the
  // POST-increment paid total (re-read inside the tx by
  // setInvoiceStatusFromCurrentPaid), never from the pre-increment lookup.
  // Here a concurrent sibling credit lands BEFORE this poll's increment, so the
  // pre-increment row still reads 0 (would compute 'partial' for a 500 credit
  // on a 1000 invoice), but the fresh post-increment total is 1000 ⇒ 'paid'.
  it('derives invoice status from the fresh post-increment total, not the stale pre-increment read (R27-01)', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue({
      ...pendingPayment,
      amount: 500,
    });
    const txInvoices = {
      findFirst: jest
        .fn()
        // 1) invoice lookup — id only; the old code read amount_paid here (0)
        .mockResolvedValueOnce({
          id: 'inv-1',
          amount_paid: 0,
          total_amount: 1000,
        })
        // 2) setInvoiceStatusFromCurrentPaid re-read — fresh post-increment
        //    total after a concurrent sibling credit also landed: 1000/1000.
        .mockResolvedValueOnce({ amount_paid: 1000, total_amount: 1000 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    mockPrisma.$transaction.mockImplementation(async (cb: Function) =>
      cb({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }),
    );
    mockDaraja('0');

    await service.checkMpesaStatus('t1', 'cr-1');

    // The status write must be 'paid' (from the fresh 1000/1000 re-read), not
    // the stale 'partial' the pre-increment base (500/1000) would have yielded.
    const statusCall = txInvoices.updateMany.mock.calls.find(
      (c: [{ data?: { status?: unknown } }]) =>
        (c[0].data as { status?: unknown }).status !== undefined,
    );
    expect(statusCall).toBeDefined();
    expect((statusCall![0].data as { status: string }).status).toBe('paid');
    expect((statusCall![0].data as { status: string }).status).not.toBe(
      'partial',
    );
  });

  // R55-02 regression: the parent-reachable status read matches a payment by
  // receipt_number (the guessable OR arm). A parent supplying ANOTHER family's
  // receipt must get the SAME not-found value (no existence oracle) and must
  // NOT trigger a Daraja reconciliation on that other family's payment.
  describe('R55-02 cross-family scope', () => {
    it("returns NOT_FOUND when the matched payment is not the parent's child (no Daraja call)", async () => {
      // The OR-match resolves a real payment for student stu-OTHER...
      mockPrisma.payments.findFirst.mockResolvedValue({
        ...pendingPayment,
        student_id: 'stu-OTHER',
      });
      // ...but the parent's OWN children are only [stu-1].
      mockPrisma.students.findMany.mockResolvedValue([]);
      mockPrisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'stu-1' },
      ]);
      const fetchMock = mockDaraja('0');

      const result = await service.checkMpesaStatus('t1', 'cr-1', 'parent-sub');

      expect(result).toEqual({
        status: 'NOT_FOUND',
        checkoutRequestId: 'cr-1',
      });
      // Scoped out BEFORE any reconciliation — neither Daraja nor a status flip.
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it("returns the real status when the payment IS the parent's child", async () => {
      mockPrisma.payments.findFirst.mockResolvedValue({
        ...pendingPayment,
        status: 'completed',
        student_id: 'stu-1',
      });
      mockPrisma.students.findMany.mockResolvedValue([]);
      mockPrisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'stu-1' },
      ]);

      const result = await service.checkMpesaStatus('t1', 'cr-1', 'parent-sub');

      expect(result.status).toBe('completed');
      expect(result.id).toBe('pay-1');
    });

    it('matches a STUDENT caller via their own students row (self arm)', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue({
        ...pendingPayment,
        status: 'completed',
        student_id: 'stu-1',
      });
      mockPrisma.students.findMany.mockResolvedValue([{ id: 'stu-1' }]);
      mockPrisma.student_guardians.findMany.mockResolvedValue([]);

      const result = await service.checkMpesaStatus(
        't1',
        'cr-1',
        'student-sub',
      );

      expect(result.status).toBe('completed');
    });

    it('staff caller (no parentScopeUserId) skips the family check entirely', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue({
        ...pendingPayment,
        status: 'completed',
        student_id: 'stu-OTHER',
      });

      const result = await service.checkMpesaStatus('t1', 'cr-1');

      expect(result.status).toBe('completed');
      // Staff path never resolves children.
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.student_guardians.findMany).not.toHaveBeenCalled();
    });

    it('returns NOT_FOUND when the matched payment has a null student_id', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue({
        ...pendingPayment,
        student_id: null,
      });
      mockPrisma.students.findMany.mockResolvedValue([]);
      mockPrisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'stu-1' },
      ]);

      const result = await service.checkMpesaStatus('t1', 'cr-1', 'parent-sub');

      expect(result).toEqual({
        status: 'NOT_FOUND',
        checkoutRequestId: 'cr-1',
      });
    });
  });

  // FINDINGS[10][11] regression: every outbound Daraja fetch must carry an
  // AbortSignal timeout so a reachable-but-hung host can't pin the serverless
  // invocation to undici's ~300s default. A timeout is a distinct unavailable
  // read, never fabricated as a provider-confirmed last-known status.
  describe('Daraja fetch timeout', () => {
    it('passes an AbortSignal timeout to the stkpushquery fetch', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
      const fetchMock = mockDaraja('9999'); // non-terminal — no DB write needed

      await service.checkMpesaStatus('t1', 'cr-1');

      // call[0] = OAuth token, call[1] = STK query — both must be time-boxed.
      for (const call of fetchMock.mock.calls) {
        const opts = call[1] as RequestInit;
        expect(opts.signal).toBeInstanceOf(AbortSignal);
      }
    });

    it('surfaces a stable unavailable error when Daraja aborts', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
      const logger = jest
        .spyOn(
          (service as unknown as { logger: { error(message: string): void } })
            .logger,
          'error',
        )
        .mockImplementation(() => undefined);
      const abortErr = new Error('The operation was aborted');
      abortErr.message =
        'The operation was aborted at 10.0.0.7 for checkout secret-checkout';
      abortErr.name = 'AbortError';
      global.fetch = jest
        .fn()
        .mockRejectedValue(abortErr) as unknown as typeof fetch;

      await expect(
        service.checkMpesaStatus('t1', 'cr-1'),
      ).rejects.toMatchObject({
        response: {
          code: 'MPESA_STATUS_UNAVAILABLE',
          message:
            'M-Pesa status could not be confirmed. No payment state was changed; please try again.',
        },
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(logger).toHaveBeenCalledWith(
        'M-Pesa status provider query failed',
      );
      expect(JSON.stringify(logger.mock.calls)).not.toContain('10.0.0.7');
      expect(JSON.stringify(logger.mock.calls)).not.toContain(
        'secret-checkout',
      );
      logger.mockRestore();
    });

    it('surfaces the same unavailable contract for a non-OK provider response', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ access_token: 'tok' }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
        }) as unknown as typeof fetch;

      await expect(
        service.checkMpesaStatus('t1', 'cr-1'),
      ).rejects.toMatchObject({
        response: { code: 'MPESA_STATUS_UNAVAILABLE' },
      });
    });

    it('does not present a pending row as provider-confirmed when credentials are absent', async () => {
      mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
      (
        service as unknown as { mpesaConsumerKey: string | undefined }
      ).mpesaConsumerKey = undefined;

      await expect(
        service.checkMpesaStatus('t1', 'cr-1'),
      ).rejects.toMatchObject({
        response: { code: 'MPESA_STATUS_UNAVAILABLE' },
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });
});
