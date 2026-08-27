import { Prisma } from '@prisma/client';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';
import {
  reverseInvoiceCreditForRefund,
  reverseLockedInvoiceCreditForRefund,
} from './refund-invoice-reversal.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

jest.mock('./refund-invoice-reversal.helper', () => ({
  reverseInvoiceCreditForRefund: jest.fn(),
  reverseLockedInvoiceCreditForRefund: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
}));

const reverseInvoice = reverseInvoiceCreditForRefund as jest.MockedFunction<
  typeof reverseInvoiceCreditForRefund
>;
const reverseLocked =
  reverseLockedInvoiceCreditForRefund as jest.MockedFunction<
    typeof reverseLockedInvoiceCreditForRefund
  >;
const relationGuard = jest.mocked(lockAndAssertInvoiceRelations);

describe('reverseRefundAcrossAllocations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    reverseLocked.mockResolvedValue(true);
    relationGuard.mockResolvedValue();
  });

  it('shrinks and then deletes a table allocation across exact partial/full refunds', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          tenant_id: 'tenant-table',
          invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          amount_text: '100.00',
        },
      ])
      .mockResolvedValueOnce([{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }])
      .mockResolvedValueOnce([
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          tenant_id: 'tenant-table',
          invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          amount_text: '60.00',
        },
      ])
      .mockResolvedValueOnce([{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }]);
    const payment = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      amount: '100.00',
      invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      payment_method: 'airtel_money',
      metadata: {} as Record<string, unknown>,
    };

    await expect(
      reverseRefundAcrossAllocations(
        { $queryRaw: query } as never,
        'tenant-table',
        payment,
        '40.00',
      ),
    ).resolves.toBe(true);
    expect(payment.metadata).toMatchObject({
      manual_refund_version: 'v1',
      manual_refund_representation: 'table_v1',
      manual_refunded_amount: '40.00',
      manual_refund_allocations: [
        {
          invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          amount: '40.00',
        },
      ],
    });
    expect((query.mock.calls[1][0] as { text: string }).text).toContain(
      'SET amount =',
    );

    await expect(
      reverseRefundAcrossAllocations(
        { $queryRaw: query } as never,
        'tenant-table',
        payment,
        '60.00',
      ),
    ).resolves.toBe(true);
    expect(payment.metadata).toMatchObject({
      manual_refunded_amount: '100.00',
      manual_refund_allocations: [
        {
          invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          amount: '100.00',
        },
      ],
    });
    expect((query.mock.calls[3][0] as { text: string }).text).toContain(
      'DELETE FROM public.payment_allocations',
    );
    expect(relationGuard).toHaveBeenCalledTimes(2);
    expect(reverseLocked).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      'tenant-table',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '40.00',
    );
    expect(reverseLocked).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      'tenant-table',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '60.00',
    );
  });

  it('combines prior manual and signed Stripe reversal on a direct payment', async () => {
    const payment = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      amount: '1000.00',
      invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      payment_method: 'stripe',
      metadata: {
        manual_refund_version: 'v1',
        manual_refund_representation: 'direct_v1',
        manual_refunded_amount: '200.00',
        manual_refund_allocations: [
          {
            invoice_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            amount: '200.00',
          },
        ],
        stripe_financial_version: 'v1',
        refunded_amount: '400.00',
        stripe_disputed_amount: '0.00',
      } as Record<string, unknown>,
    };

    await expect(
      reverseRefundAcrossAllocations(
        { $queryRaw: jest.fn().mockResolvedValue([]) } as never,
        'tenant-direct',
        payment,
        '400.00',
      ),
    ).resolves.toBe(true);
    expect(reverseLocked).toHaveBeenCalledWith(
      expect.anything(),
      'tenant-direct',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '400.00',
    );
    expect(payment.metadata.manual_refunded_amount).toBe('600.00');
  });

  it('applies repeated partial refunds only to each allocation remaining balance', async () => {
    const remaining = new Map([
      ['inv-A', 1n],
      ['inv-B', 99n],
    ]);
    reverseInvoice.mockImplementation(
      async (_tx, tenantId, invoiceId, amount) => {
        expect(tenantId).toBe('tenant-1');
        const cents = BigInt(new Prisma.Decimal(amount).times(100).toFixed(0));
        const available = remaining.get(invoiceId ?? '') ?? 0n;
        if (cents > available) return false;
        remaining.set(invoiceId ?? '', available - cents);
        return true;
      },
    );
    const payment: {
      invoice_id: string;
      metadata: Record<string, unknown>;
    } = {
      invoice_id: 'inv-A',
      metadata: {
        invoice_allocations: [
          { invoice_id: 'inv-A', amount: 0.01 },
          { invoice_id: 'inv-B', amount: 0.99 },
        ],
      },
    };

    expect(
      await reverseRefundAcrossAllocations(
        {} as never,
        'tenant-1',
        payment,
        0.5,
      ),
    ).toBe(true);
    // The workflow persists this authoritative aggregate alongside the staged
    // exact state before any later refund loads the payment.
    payment.metadata.manual_refunded_amount = '0.50';
    expect(
      await reverseRefundAcrossAllocations(
        {} as never,
        'tenant-1',
        payment,
        0.5,
      ),
    ).toBe(true);

    expect(remaining).toEqual(
      new Map([
        ['inv-A', 0n],
        ['inv-B', 0n],
      ]),
    );
    expect(reverseInvoice.mock.calls.map((c) => [c[2], c[3]])).toEqual([
      ['inv-A', '0.01'],
      ['inv-B', '0.49'],
      ['inv-B', '0.50'],
    ]);
    expect(payment.metadata).toEqual(
      expect.objectContaining({
        manual_refund_allocations: [
          { invoice_id: 'inv-A', amount: '0.01' },
          { invoice_id: 'inv-B', amount: '0.99' },
        ],
      }),
    );
  });

  it('does not advance persisted allocation state when a reversal fails', async () => {
    reverseInvoice.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const metadata = {
      invoice_allocations: [
        { invoice_id: 'inv-A', amount: 0.6 },
        { invoice_id: 'inv-B', amount: 0.4 },
      ],
    };
    const payment = { invoice_id: 'inv-A', metadata };

    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-rollback',
        payment,
        0.5,
      ),
    ).resolves.toBe(false);

    expect(reverseInvoice.mock.calls.map((call) => call.slice(1))).toEqual([
      ['tenant-rollback', 'inv-A', '0.30'],
      ['tenant-rollback', 'inv-B', '0.20'],
    ]);
    expect(payment.metadata).toBe(metadata);
    expect(payment.metadata).not.toHaveProperty('manual_refund_allocations');
  });

  it.each([
    ['mismatched', true, 0.2],
    ['missing', false, 0],
    ['non-finite', true, Number.POSITIVE_INFINITY],
    ['negative', true, -0.01],
  ])(
    'fails closed for %s cumulative metadata alongside exact state',
    async (_label, includeCumulative, cumulative) => {
      const metadata: Record<string, unknown> = {
        invoice_allocations: [
          { invoice_id: 'inv-A', amount: 0.4 },
          { invoice_id: 'inv-B', amount: 0.6 },
        ],
        manual_refund_allocations: [
          { invoice_id: 'inv-A', amount: 0.1 },
          { invoice_id: 'inv-B', amount: 0.2 },
        ],
      };
      if (includeCumulative) metadata.manual_refunded_amount = cumulative;

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-state',
          { invoice_id: 'inv-A', metadata },
          0.1,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    },
  );

  it('accepts explicit zero cumulative metadata with empty exact state', async () => {
    reverseInvoice.mockResolvedValue(true);
    const payment = {
      invoice_id: 'inv-A',
      metadata: {
        invoice_allocations: [
          { invoice_id: 'inv-A', amount: 0.4 },
          { invoice_id: 'inv-B', amount: 0.6 },
        ],
        manual_refund_allocations: [],
        manual_refunded_amount: 0,
        refunded_amount: '0',
      },
    };

    await expect(
      reverseRefundAcrossAllocations({} as never, 'tenant-zero', payment, 0.1),
    ).resolves.toBe(true);
    expect(reverseInvoice.mock.calls.map((call) => call.slice(1))).toEqual([
      ['tenant-zero', 'inv-A', '0.04'],
      ['tenant-zero', 'inv-B', '0.06'],
    ]);
  });

  it.each([
    [
      'all-malformed',
      [
        { invoice_id: '', amount: 0.4 },
        { invoice_id: 'inv-B', amount: 'not-money' },
      ],
    ],
    [
      'mixed valid and malformed',
      [
        { invoice_id: 'inv-A', amount: 0.4 },
        { invoice_id: '', amount: 0.6 },
      ],
    ],
    [
      'duplicate invoice ids',
      [
        { invoice_id: 'inv-A', amount: 0.2 },
        { invoice_id: 'inv-A', amount: 0.2 },
      ],
    ],
    [
      'unsafe accumulated cents',
      [
        { invoice_id: 'inv-A', amount: 50_000_000_000_000 },
        { invoice_id: 'inv-B', amount: 50_000_000_000_000 },
      ],
    ],
  ])('fails closed for %s split metadata', async (_label, allocations) => {
    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-malformed-split',
        {
          invoice_id: 'scalar-fallback-must-not-run',
          metadata: { invoice_allocations: allocations },
        },
        0.1,
      ),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('keeps scalar fallback for an explicitly empty valid split', async () => {
    reverseInvoice.mockResolvedValue(true);

    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-empty-split',
        {
          invoice_id: 'inv-scalar',
          metadata: { invoice_allocations: [] },
        },
        0.1,
      ),
    ).resolves.toBe(true);
    expect(reverseInvoice).toHaveBeenCalledWith(
      expect.anything(),
      'tenant-empty-split',
      'inv-scalar',
      '0.10',
    );
  });

  it.each([
    ['missing', false],
    ['explicitly empty', true],
  ])(
    'fails closed when invoice allocations are %s but exact split state exists',
    async (_label, includeEmptySplit) => {
      const metadata: Record<string, unknown> = {
        manual_refund_allocations: [{ invoice_id: 'inv-A', amount: 0.1 }],
        manual_refunded_amount: 0.1,
      };
      if (includeEmptySplit) metadata.invoice_allocations = [];

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-erased-split',
          { invoice_id: 'scalar-must-not-run', metadata },
          0.1,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    },
  );

  it.each([0.01, Number.POSITIVE_INFINITY, -0.01, 'not-a-number'])(
    'fails closed for split payments with unsafe Stripe refund state (%s)',
    async (stripeRefundedAmount) => {
      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-stripe-state',
          {
            invoice_id: 'inv-A',
            metadata: {
              invoice_allocations: [
                { invoice_id: 'inv-A', amount: 0.4 },
                { invoice_id: 'inv-B', amount: 0.6 },
              ],
              refunded_amount: stripeRefundedAmount,
            },
          },
          0.1,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['non-finite', Number.POSITIVE_INFINITY],
    ['malformed', { unexpected: true }],
  ])(
    'fails closed for %s cumulative refund metadata without throwing',
    async (_label, manualRefundedAmount) => {
      const payment = {
        invoice_id: 'inv-A',
        metadata: {
          invoice_allocations: [
            { invoice_id: 'inv-A', amount: 0.4 },
            { invoice_id: 'inv-B', amount: 0.6 },
          ],
          manual_refunded_amount: manualRefundedAmount,
        },
      };

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-invalid',
          payment,
          0.1,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    },
  );

  describe('refund amount guards', () => {
    const splitPayment = () => ({
      invoice_id: 'inv-A',
      metadata: { invoice_allocations: [{ invoice_id: 'inv-A', amount: 5 }] },
    });

    it.each([
      ['unparseable', Number.NaN],
      ['non-finite', Number.POSITIVE_INFINITY],
      ['beyond safe cent precision', 1e15],
    ])('fails closed for an %s refund amount', async (_label, refundAmount) => {
      reverseInvoice.mockReset();
      const payment = splitPayment();

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-amount',
          payment,
          refundAmount,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
      expect(payment.metadata).not.toHaveProperty('manual_refund_allocations');
    });

    it('treats a zero refund as a no-op success that debits nothing', async () => {
      reverseInvoice.mockReset();
      const payment = splitPayment();

      await expect(
        reverseRefundAcrossAllocations({} as never, 'tenant-zero', payment, 0),
      ).resolves.toBe(true);
      expect(reverseInvoice).not.toHaveBeenCalled();
      expect(payment.metadata).not.toHaveProperty('manual_refund_allocations');
    });
  });

  describe('overpayment payments delegate to the surplus-credit reversal', () => {
    const overpaymentMetadata = () => ({
      overpayment_allocation: {
        invoice_id: 'inv-A',
        invoice_amount: 0.6,
        credit_note_amount: 0.4,
        credit_note_id: 'cn-1',
      },
      invoice_allocations: [{ invoice_id: 'inv-A', amount: 0.6 }],
    });

    it('returns the overpayment verdict and never re-runs the split path', async () => {
      reverseInvoice.mockReset().mockResolvedValue(true);
      const credit_notes = {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
      const payment: {
        amount: number; // justified: test-double only; the production column is @db.Decimal (serialises to a string) and this helper does no float arithmetic on it
        invoice_id: string;
        metadata: Record<string, unknown>;
      } = {
        amount: 1,
        invoice_id: 'inv-A',
        metadata: overpaymentMetadata(),
      };

      await expect(
        reverseRefundAcrossAllocations(
          { credit_notes } as never,
          'tenant-overpay',
          payment,
          1,
          '11111111-1111-4111-8111-111111111111',
        ),
      ).resolves.toBe(true);

      // 60c came off the invoice, 40c off the surplus credit note — both
      // tenant-scoped, and the invoice is debited exactly once.
      expect(reverseInvoice.mock.calls.map((call) => call.slice(1))).toEqual([
        ['tenant-overpay', 'inv-A', '0.60'],
      ]);
      expect(credit_notes.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'cn-1',
            tenant_id: 'tenant-overpay',
          }),
        }),
      );
      // Overpayment state is persisted; the ordinary split ledger must stay
      // absent or a later refund would double-count the same cents.
      expect(payment.metadata.manual_overpayment_refund).toEqual({
        invoice_amount: '0.60',
        credit_note_amount: '0.40',
      });
      expect(payment.metadata.overpayment_debit_version).toBe('v1');
      expect(payment.metadata.overpayment_debits).toEqual([
        {
          kind: 'refund',
          source_id: '11111111-1111-4111-8111-111111111111',
          invoice_id: 'inv-A',
          invoice_amount: '0.60',
          credit_note_id: 'cn-1',
          credit_note_amount: '0.40',
        },
      ]);
      expect(payment.metadata).not.toHaveProperty('manual_refund_allocations');
    });

    it('fails closed on a malformed overpayment record instead of falling back to the split path', async () => {
      reverseInvoice.mockReset();
      const metadata = overpaymentMetadata();
      // invoice_amount / credit_note_amount erased: the two redundant ledgers
      // now disagree, so guessing which asset to debit is not allowed.
      delete (metadata.overpayment_allocation as Record<string, unknown>)
        .invoice_amount;

      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-overpay-bad',
          { amount: 1, invoice_id: 'inv-A', metadata },
          0.5,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    });
  });

  describe('malformed split metadata', () => {
    it.each([
      ['a keyed object', { 'inv-A': 0.5 }],
      ['a scalar string', 'inv-A:0.5'],
      ['a number', 0.5],
    ])(
      'fails closed when invoice_allocations is %s rather than an array',
      async (_label, allocations) => {
        reverseInvoice.mockReset();

        await expect(
          reverseRefundAcrossAllocations(
            {} as never,
            'tenant-shape',
            {
              invoice_id: 'scalar-fallback-must-not-run',
              metadata: { invoice_allocations: allocations },
            },
            0.1,
          ),
        ).resolves.toBe(false);
        expect(reverseInvoice).not.toHaveBeenCalled();
      },
    );

    it('fails closed on an allocation share too small to represent in cents', async () => {
      reverseInvoice.mockReset();

      // 0.001 survives the allocation reader (finite and > 0) but rounds to 0
      // cents, so its share can never be debited — reversing anything here
      // would silently move the cents onto another invoice.
      await expect(
        reverseRefundAcrossAllocations(
          {} as never,
          'tenant-subcent',
          {
            invoice_id: 'scalar-fallback-must-not-run',
            metadata: {
              invoice_allocations: [{ invoice_id: 'inv-A', amount: 0.001 }],
            },
          },
          0.01,
        ),
      ).resolves.toBe(false);
      expect(reverseInvoice).not.toHaveBeenCalled();
    });

    it.each([
      ['a scalar string', 'inv-A:0.1'],
      ['a keyed object', { 'inv-A': 0.1 }],
    ])(
      'fails closed when the stored exact refund state is %s rather than an array',
      async (_label, storedState) => {
        reverseInvoice.mockReset();

        await expect(
          reverseRefundAcrossAllocations(
            {} as never,
            'tenant-state-shape',
            {
              invoice_id: 'inv-A',
              metadata: {
                invoice_allocations: [
                  { invoice_id: 'inv-A', amount: 0.4 },
                  { invoice_id: 'inv-B', amount: 0.6 },
                ],
                manual_refund_allocations: storedState,
                manual_refunded_amount: 0.1,
              },
            },
            0.1,
          ),
        ).resolves.toBe(false);
        expect(reverseInvoice).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['null', null],
      ['a bare number', 0.1],
      ['a string', 'inv-A'],
    ])(
      'fails closed when a stored exact refund row is %s',
      async (_label, storedRow) => {
        reverseInvoice.mockReset();

        await expect(
          reverseRefundAcrossAllocations(
            {} as never,
            'tenant-state-row',
            {
              invoice_id: 'inv-A',
              metadata: {
                invoice_allocations: [
                  { invoice_id: 'inv-A', amount: 0.4 },
                  { invoice_id: 'inv-B', amount: 0.6 },
                ],
                manual_refund_allocations: [storedRow],
                manual_refunded_amount: 0.1,
              },
            },
            0.1,
          ),
        ).resolves.toBe(false);
        expect(reverseInvoice).not.toHaveBeenCalled();
      },
    );

    it.each([
      [
        'an invoice outside the split',
        { invoice_id: 'inv-GHOST', amount: 0.1 },
      ],
      ['a non-string invoice id', { invoice_id: 42, amount: 0.1 }],
      ['an unparseable amount', { invoice_id: 'inv-A', amount: 'not-money' }],
    ])(
      'fails closed when a stored exact refund row names %s',
      async (_label, storedRow) => {
        reverseInvoice.mockReset();

        await expect(
          reverseRefundAcrossAllocations(
            {} as never,
            'tenant-state-row-id',
            {
              invoice_id: 'inv-A',
              metadata: {
                invoice_allocations: [
                  { invoice_id: 'inv-A', amount: 0.4 },
                  { invoice_id: 'inv-B', amount: 0.6 },
                ],
                manual_refund_allocations: [storedRow],
                manual_refunded_amount: 0.1,
              },
            },
            0.1,
          ),
        ).resolves.toBe(false);
        expect(reverseInvoice).not.toHaveBeenCalled();
      },
    );
  });

  it('fails closed when the refund exceeds everything the payment allocated', async () => {
    reverseInvoice.mockReset();

    // 2.00 requested against a 1.00 split: crediting it would push the invoices
    // past what this payment ever paid them.
    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-over-capacity',
        {
          invoice_id: 'inv-A',
          metadata: {
            invoice_allocations: [
              { invoice_id: 'inv-A', amount: 0.4 },
              { invoice_id: 'inv-B', amount: 0.6 },
            ],
          },
        },
        2,
      ),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('treats a legacy zero cumulative total as nothing refunded yet', async () => {
    reverseInvoice.mockReset().mockResolvedValue(true);
    const payment: {
      invoice_id: string;
      metadata: Record<string, unknown>;
    } = {
      invoice_id: 'inv-A',
      metadata: {
        invoice_allocations: [
          { invoice_id: 'inv-A', amount: 0.4 },
          { invoice_id: 'inv-B', amount: 0.6 },
        ],
        // Legacy shape: an aggregate but no per-invoice state. Zero is exactly
        // reconstructable, so the full split is still available.
        manual_refunded_amount: 0,
      },
    };

    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-legacy-zero',
        payment,
        0.5,
      ),
    ).resolves.toBe(true);
    expect(reverseInvoice.mock.calls.map((call) => call.slice(1))).toEqual([
      ['tenant-legacy-zero', 'inv-A', '0.20'],
      ['tenant-legacy-zero', 'inv-B', '0.30'],
    ]);
    expect(payment.metadata.manual_refund_allocations).toEqual([
      { invoice_id: 'inv-A', amount: '0.20' },
      { invoice_id: 'inv-B', amount: '0.30' },
    ]);
  });

  it('splits an indivisible refund by largest remainder without minting or losing a cent', async () => {
    reverseInvoice.mockReset().mockResolvedValue(true);
    const payment: {
      invoice_id: string;
      metadata: Record<string, unknown>;
    } = {
      invoice_id: 'inv-A',
      metadata: {
        invoice_allocations: [
          { invoice_id: 'inv-A', amount: 0.03 },
          { invoice_id: 'inv-B', amount: 0.01 },
          { invoice_id: 'inv-C', amount: 0.02 },
          { invoice_id: 'inv-D', amount: 0.01 },
        ],
      },
    };

    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-remainder',
        payment,
        0.04,
      ),
    ).resolves.toBe(true);

    // 4c over a 3/1/2/1 split: floors are 1/0/1/0, and the two spare cents go
    // to the largest remainders (A then B). D's zero share issues no write.
    expect(reverseInvoice.mock.calls.map((call) => [call[2], call[3]])).toEqual(
      [
        ['inv-A', '0.02'],
        ['inv-B', '0.01'],
        ['inv-C', '0.01'],
      ],
    );
    const debited = reverseInvoice.mock.calls.reduce(
      (sum, call) =>
        sum + BigInt(new Prisma.Decimal(call[3]).times(100).toFixed(0)),
      0n,
    );
    expect(debited).toBe(4n);
    expect(payment.metadata.manual_refund_allocations).toEqual([
      { invoice_id: 'inv-A', amount: '0.02' },
      { invoice_id: 'inv-B', amount: '0.01' },
      { invoice_id: 'inv-C', amount: '0.01' },
    ]);
  });

  it.each([
    ['a null payment row', null],
    ['an undefined payment row', undefined],
    ['a payment with no invoice link', { invoice_id: null, metadata: {} }],
  ])('is a no-op success for %s', async (_label, payment) => {
    reverseInvoice.mockReset();

    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-no-invoice',
        payment,
        0.5,
      ),
    ).resolves.toBe(true);
    expect(reverseInvoice).not.toHaveBeenCalled();
  });

  it('fails closed when legacy cumulative state cannot identify prior invoice shares', async () => {
    const payment = {
      invoice_id: 'inv-A',
      metadata: {
        invoice_allocations: [
          { invoice_id: 'inv-A', amount: 0.01 },
          { invoice_id: 'inv-B', amount: 0.99 },
        ],
        manual_refunded_amount: 0.5,
      },
    };

    await expect(
      reverseRefundAcrossAllocations(
        {} as never,
        'tenant-legacy',
        payment,
        0.5,
      ),
    ).resolves.toBe(false);
    expect(reverseInvoice).not.toHaveBeenCalled();
    expect(payment.metadata).not.toHaveProperty('manual_refund_allocations');
  });
});
