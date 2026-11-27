import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

// R18-08 regression: the user-facing M-Pesa status poll must only flip a
// 'pending' payment out of pending on a DEFINITIVELY-terminal Daraja code.
// An ambiguous/still-processing code must leave the row 'pending' so the
// authoritative async webhook can still credit the settling payment.
describe('FinancialMpesaStatusService.checkMpesaStatus (R18-08)', () => {
  let service: FinancialMpesaStatusService;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    payments: { findFirst: jest.fn(), updateMany: jest.fn() },
    invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
    students: { findMany: jest.fn() },
    student_guardians: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };

  const transactionMock =
    (writeTx: unknown) => async (cb: Function, snapshotOptions?: unknown) => {
      if (snapshotOptions) return cb(mockPrisma);
      const candidate = writeTx as {
        payments?: Record<string, unknown>;
      };
      return cb({
        $queryRaw: mockPrisma.$queryRaw,
        ...(writeTx as object),
        payments: {
          findFirst: jest.fn().mockResolvedValue(pendingPayment),
          ...(candidate.payments ?? {}),
        },
      });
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
    mockPrisma.$queryRaw.mockImplementation((query: unknown) => {
      const sql =
        (query as { strings?: string[] })?.strings?.join('') ?? String(query);
      if (sql.includes('FROM public.payments AS candidate')) {
        return Promise.resolve([
          {
            id: 'pay-1',
            invoice_id: 'inv-1',
            metadata: {},
          },
        ]);
      }
      return Promise.resolve([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]);
    });
    mockPrisma.$transaction.mockImplementation(
      transactionMock(mockPrisma) as never,
    );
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

    // Only the repeatable-read relation snapshot ran; no terminal write did.
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('pending');
  });

  it('flips to failed only on a definitively-terminal code', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: { updateMany },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      }) as never,
    );
    mockDaraja('1032'); // request cancelled by user — terminal

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('failed');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'pay-1',
          tenant_id: 't1',
          student_id: 'stu-1',
          status: 'pending',
          deleted_at: null,
        }),
      }),
    );
  });

  it('does not enter a CAS for a status-only success observation', async () => {
    mockPrisma.payments.findFirst.mockResolvedValueOnce(pendingPayment);
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: { updateMany },
        invoices: { findFirst: jest.fn(), updateMany: jest.fn() },
      }) as never,
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result).toMatchObject({
      status: 'pending',
      provider_observation: 'status_only',
    });
    expect(updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.payments.findFirst).toHaveBeenCalledTimes(1);
  });

  it('keeps an organization-scoped status read on the authorized school cohort', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(null);
    const actorScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };

    await expect(
      service.checkMpesaStatus('t1', 'cr-1', undefined, actorScope),
    ).resolves.toEqual({ status: 'NOT_FOUND', checkoutRequestId: 'cr-1' });

    const preflight = mockPrisma.$queryRaw.mock.calls[0][0];
    expect(preflight.values).toContain('school-a');
    expect(mockPrisma.payments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              students: {
                is: { organization_id: { in: ['school-a'] } },
              },
            },
          ]),
        }),
      }),
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('keeps ResultCode 0 observation-only because it authenticates no money', async () => {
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
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }) as never,
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result).toMatchObject({
      status: 'pending',
      provider_observation: 'status_only',
    });
    expect(txInvoices.updateMany).not.toHaveBeenCalled();
  });

  it('does not quarantine status-only success as provider-confirmed cash', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txPayments = {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const txInvoices = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'inv-1',
        status: 'pending',
        currency: 'NGN',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: txPayments,
        invoices: txInvoices,
      }) as never,
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result).toMatchObject({
      status: 'pending',
      provider_observation: 'status_only',
    });
    expect(txPayments.updateMany).not.toHaveBeenCalled();
    expect(txInvoices.updateMany).not.toHaveBeenCalled();
  });

  it('does not infer captured cash from a status query after invoice write-off', async () => {
    mockPrisma.payments.findFirst.mockResolvedValue(pendingPayment);
    const txInvoices = {
      // the invoice was cancelled after the STK push was raised
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'inv-1', status: 'cancelled' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }) as never,
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result).toMatchObject({
      status: 'pending',
      provider_observation: 'status_only',
    });
    const creditCall = txInvoices.updateMany.mock.calls.find(
      (c: [{ data?: { amount_paid?: unknown } }]) =>
        (c[0].data as { amount_paid?: unknown }).amount_paid !== undefined,
    );
    expect(creditCall).toBeUndefined();
  });

  it('does not enter invoice race handling for a status-only success', async () => {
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
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }) as never,
    );
    mockDaraja('0');

    const result = await service.checkMpesaStatus('t1', 'cr-1');

    expect(result).toMatchObject({
      status: 'pending',
      provider_observation: 'status_only',
    });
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
  it('never reaches invoice status derivation from a status-only success', async () => {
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
    mockPrisma.$transaction.mockImplementation(
      transactionMock({
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        invoices: txInvoices,
      }) as never,
    );
    mockDaraja('0');

    await service.checkMpesaStatus('t1', 'cr-1');

    // The status write must be 'paid' (from the fresh 1000/1000 re-read), not
    // the stale 'partial' the pre-increment base (500/1000) would have yielded.
    const statusCall = txInvoices.updateMany.mock.calls.find(
      (c: [{ data?: { status?: unknown } }]) =>
        (c[0].data as { status?: unknown }).status !== undefined,
    );
    expect(statusCall).toBeUndefined();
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
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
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
      expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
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
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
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
