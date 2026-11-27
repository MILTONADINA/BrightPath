import { BadRequestException } from '@nestjs/common';
import {
  assertNoRefundMetadataForLedgerChange,
  preparePaymentMetadataUpdate,
  readStrictInvoiceAllocations,
} from './payment-update-metadata.helper';

const alloc = (invoiceId: string, value: unknown) => ({
  invoice_id: invoiceId,
  amount: value,
});

describe('readStrictInvoiceAllocations', () => {
  it('returns the cent-normalised split when it reconciles to the payment amount', () => {
    expect(
      readStrictInvoiceAllocations(
        {
          invoice_allocations: [alloc('inv-A', 0.01), alloc('inv-B', 0.99)],
          other_server_key: 'kept',
        },
        1,
        'inv-A',
      ),
    ).toEqual([
      { invoice_id: 'inv-A', amount: '0.01' },
      { invoice_id: 'inv-B', amount: '0.99' },
    ]);
  });

  it('accepts a string-encoded allocation amount (JSON metadata may hold Decimal strings)', () => {
    expect(
      readStrictInvoiceAllocations(
        { invoice_allocations: [alloc('inv-A', '12.50')] },
        12.5,
        'inv-A',
      ),
    ).toEqual([{ invoice_id: 'inv-A', amount: '12.50' }]);
  });

  it('preserves an exact split beyond the IEEE safe-integer range', () => {
    expect(
      readStrictInvoiceAllocations(
        {
          invoice_allocations: [
            alloc('inv-A', '50000000000000.00'),
            alloc('inv-B', '50000000000000.00'),
          ],
        },
        '100000000000000.00',
        'inv-A',
      ),
    ).toEqual([
      { invoice_id: 'inv-A', amount: '50000000000000.00' },
      { invoice_id: 'inv-B', amount: '50000000000000.00' },
    ]);
  });

  const emptyCases: Array<[string, unknown]> = [
    ['metadata is null', null],
    ['metadata is a scalar', 'not-an-object'],
    ['metadata is an array', [{ invoice_allocations: [] }]],
    ['the allocations key is absent', { refunded_amount: 0 }],
    ['the allocations list is explicitly empty', { invoice_allocations: [] }],
  ];

  it.each(emptyCases)(
    'reports no split (single-invoice payment) when %s',
    (_label, metadata) => {
      expect(readStrictInvoiceAllocations(metadata, 100, 'inv-A')).toEqual([]);
    },
  );

  const rejectCases: Array<[string, unknown, unknown, string | null]> = [
    [
      'the allocations key is not an array',
      { invoice_allocations: {} },
      1,
      'inv-A',
    ],
    [
      'an allocation entry is not an object',
      { invoice_allocations: ['inv-A'] },
      1,
      'inv-A',
    ],
    [
      'an allocation entry is null',
      { invoice_allocations: [null] },
      1,
      'inv-A',
    ],
    [
      'an invoice id is not a string',
      { invoice_allocations: [{ invoice_id: 7, amount: 1 }] },
      1,
      'inv-A',
    ],
    [
      'an invoice id is blank',
      { invoice_allocations: [alloc('   ', 1)] },
      1,
      '   ',
    ],
    [
      'an invoice id repeats',
      { invoice_allocations: [alloc('inv-A', 0.5), alloc('inv-A', 0.5)] },
      1,
      'inv-A',
    ],
    [
      'an amount is zero',
      { invoice_allocations: [alloc('inv-A', 0)] },
      1,
      'inv-A',
    ],
    [
      'an amount is negative',
      { invoice_allocations: [alloc('inv-A', -1)] },
      1,
      'inv-A',
    ],
    [
      'an amount is non-finite',
      { invoice_allocations: [alloc('inv-A', Number.POSITIVE_INFINITY)] },
      1,
      'inv-A',
    ],
    [
      'an amount is blank',
      { invoice_allocations: [alloc('inv-A', '   ')] },
      1,
      'inv-A',
    ],
    [
      'an amount is unparseable',
      { invoice_allocations: [alloc('inv-A', 'ten')] },
      1,
      'inv-A',
    ],
    [
      'an amount carries sub-cent precision',
      { invoice_allocations: [alloc('inv-A', 0.005)] },
      0.005,
      'inv-A',
    ],
    [
      'the split does not sum to the payment amount',
      { invoice_allocations: [alloc('inv-A', 0.5), alloc('inv-B', 0.4)] },
      1,
      'inv-A',
    ],
    [
      'the payment amount itself is not safe cents',
      { invoice_allocations: [alloc('inv-A', 1)] },
      0,
      'inv-A',
    ],
    [
      'the first allocation disagrees with the scalar invoice_id',
      { invoice_allocations: [alloc('inv-B', 1)] },
      1,
      'inv-A',
    ],
    [
      'the scalar invoice_id is missing on a split payment',
      { invoice_allocations: [alloc('inv-A', 1)] },
      1,
      null,
    ],
  ];

  it.each(rejectCases)(
    'rejects the PATCH when %s',
    (_label, metadata, paymentAmount, scalarInvoiceId) => {
      // A 400 (not a silent []) is what stops a correction tool from re-writing
      // the ledger off inconsistent server-owned allocation metadata.
      expect(() =>
        readStrictInvoiceAllocations(metadata, paymentAmount, scalarInvoiceId),
      ).toThrow(BadRequestException);
      expect(() =>
        readStrictInvoiceAllocations(metadata, paymentAmount, scalarInvoiceId),
      ).toThrow('Payment invoice allocation metadata is inconsistent');
    },
  );
});

describe('assertNoRefundMetadataForLedgerChange', () => {
  const allowed: Array<[string, unknown]> = [
    ['metadata is absent', undefined],
    ['metadata is not a record', 'nope'],
    ['metadata carries no refund keys', { invoice_allocations: [] }],
    [
      'the cumulative manual total is an explicit zero',
      { manual_refunded_amount: 0 },
    ],
    [
      'the cumulative gateway total is an explicit zero string',
      { refunded_amount: '0' },
    ],
    [
      'the exact manual split is explicitly empty',
      { manual_refund_allocations: [] },
    ],
    [
      'every refund marker is an explicit zero',
      {
        manual_refunded_amount: 0,
        refunded_amount: '0.00',
        manual_refund_allocations: [],
      },
    ],
  ];

  it.each(allowed)('allows the ledger change when %s', (_label, metadata) => {
    expect(() => assertNoRefundMetadataForLedgerChange(metadata)).not.toThrow();
  });

  const blocked: Array<[string, unknown]> = [
    ['a manual refund has been booked', { manual_refunded_amount: 0.01 }],
    ['a gateway refund has been booked', { refunded_amount: '2500' }],
    [
      'an exact manual split has been staged',
      { manual_refund_allocations: [{ invoice_id: 'inv-A', amount: 0.1 }] },
    ],
    [
      'the exact manual split is not even a list',
      { manual_refund_allocations: 'corrupt' },
    ],
    ['a refund marker is unparseable', { refunded_amount: null }],
    ['a refund marker is non-finite', { manual_refunded_amount: Number.NaN }],
    ['a refund marker is blank', { refunded_amount: '  ' }],
  ];

  it.each(blocked)(
    'blocks the ledger change with a 400 when %s',
    (_label, metadata) => {
      expect(() => assertNoRefundMetadataForLedgerChange(metadata)).toThrow(
        BadRequestException,
      );
      expect(() => assertNoRefundMetadataForLedgerChange(metadata)).toThrow(
        'Payment ledger fields cannot change after refund activity',
      );
    },
  );
});

describe('preparePaymentMetadataUpdate', () => {
  const base = {
    existingMetadata: { invoice_allocations: [], server_note: 'keep me' },
    requestedMetadata: undefined as unknown,
    rewriteAllocations: false,
    removeOverpaymentAllocation: false,
    newCredits: true,
    newInvoiceId: 'inv-new',
    newAmount: 40,
  };

  it('writes no metadata at all when neither allocation rewrite is requested', () => {
    expect(preparePaymentMetadataUpdate({ ...base })).toBeUndefined();
  });

  it('accepts an empty client metadata object as a no-op', () => {
    expect(
      preparePaymentMetadataUpdate({ ...base, requestedMetadata: {} }),
    ).toBeUndefined();
  });

  const nonRecords: Array<[string, unknown]> = [
    ['a string', 'nope'],
    ['an array', []],
    ['null', null],
    ['a number', 7],
  ];

  it.each(nonRecords)(
    'rejects client metadata that is %s',
    (_label, requestedMetadata) => {
      expect(() =>
        preparePaymentMetadataUpdate({ ...base, requestedMetadata }),
      ).toThrow(BadRequestException);
      expect(() =>
        preparePaymentMetadataUpdate({ ...base, requestedMetadata }),
      ).toThrow('Payment metadata must be an object');
    },
  );

  it('rejects any client-supplied metadata key (metadata is server-managed)', () => {
    expect(() =>
      preparePaymentMetadataUpdate({
        ...base,
        requestedMetadata: { manual_refunded_amount: 0 },
      }),
    ).toThrow(
      'Payment metadata is server-managed; PATCH metadata must be empty',
    );
  });

  it('rewrites the allocation to the new invoice while preserving other server keys', () => {
    expect(
      preparePaymentMetadataUpdate({ ...base, rewriteAllocations: true }),
    ).toEqual({
      server_note: 'keep me',
      invoice_allocations: [{ invoice_id: 'inv-new', amount: 40 }],
    });
  });

  const clearedCases: Array<[string, boolean, string | null]> = [
    ['the payment no longer credits', false, 'inv-new'],
    ['the payment no longer points at an invoice', true, null],
  ];

  it.each(clearedCases)(
    'empties the allocation list when %s',
    (_label, newCredits, newInvoiceId) => {
      expect(
        preparePaymentMetadataUpdate({
          ...base,
          rewriteAllocations: true,
          newCredits,
          newInvoiceId,
        }),
      ).toEqual({ server_note: 'keep me', invoice_allocations: [] });
    },
  );

  it('drops a stale overpayment allocation without disturbing the rest', () => {
    const existingMetadata = {
      server_note: 'keep me',
      overpayment_allocation: { amount: 10 },
      invoice_allocations: [{ invoice_id: 'inv-old', amount: 5 }],
    };

    const merged = preparePaymentMetadataUpdate({
      ...base,
      existingMetadata,
      removeOverpaymentAllocation: true,
    });

    expect(merged).toEqual({
      server_note: 'keep me',
      invoice_allocations: [{ invoice_id: 'inv-old', amount: 5 }],
    });
    expect(merged).not.toHaveProperty('overpayment_allocation');
    // The caller's row snapshot must not be mutated in place.
    expect(existingMetadata).toHaveProperty('overpayment_allocation');
  });

  it('rewrites the allocation and drops the overpayment record together', () => {
    expect(
      preparePaymentMetadataUpdate({
        ...base,
        existingMetadata: { overpayment_allocation: { amount: 10 } },
        rewriteAllocations: true,
        removeOverpaymentAllocation: true,
      }),
    ).toEqual({
      invoice_allocations: [{ invoice_id: 'inv-new', amount: 40 }],
    });
  });

  it('starts from an empty record when the stored metadata is not an object', () => {
    expect(
      preparePaymentMetadataUpdate({
        ...base,
        existingMetadata: null,
        rewriteAllocations: true,
      }),
    ).toEqual({
      invoice_allocations: [{ invoice_id: 'inv-new', amount: 40 }],
    });
  });
});
