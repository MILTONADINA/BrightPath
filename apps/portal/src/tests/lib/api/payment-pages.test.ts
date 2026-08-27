import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get },
}));

import {
  fetchAllPaymentRows,
  fetchPaymentsPage,
} from '@/lib/api/financial/payment-pages';

const generation = '0123456789abcdef0123456789abcdef';

function paymentRow(
  id = '11111111-1111-1111-1111-111111111111',
  overrides: Record<string, unknown> = {},
) {
  return {
    id,
    tenant_id: '22222222-2222-2222-2222-222222222222',
    receipt_number: 'RCPT-1',
    student_id: '33333333-3333-3333-3333-333333333333',
    invoice_id: null,
    guardian_id: null,
    amount: '100.00',
    currency: 'KES',
    payment_method: 'mpesa',
    payment_reference: null,
    phone_number: null,
    payment_date: '2026-08-25T00:00:00.000Z',
    processed_by: null,
    status: 'completed',
    notes: null,
    metadata: null,
    created_at: '2026-08-25T00:00:00.000Z',
    updated_at: '2026-08-25T00:00:00.000Z',
    organization_id: null,
    deleted_at: null,
    students: {
      id: '33333333-3333-3333-3333-333333333333',
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'S-1',
    },
    invoices: null,
    ...overrides,
  };
}

describe('payment page wire contract', () => {
  beforeEach(() => get.mockReset());

  it('preserves a complete Payment DTO page', async () => {
    get.mockResolvedValue({
      data: {
        data: [paymentRow()],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchPaymentsPage()).resolves.toMatchObject({
      data: [{ amount: '100.00', currency: 'KES', status: 'completed' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
  });

  it('preserves an authoritative empty terminal payment page', async () => {
    get.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchPaymentsPage()).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null, generation },
    });
  });

  it.each([
    ['row array', { data: { wrong: [] } }],
    ['identity', { data: [paymentRow('not-a-uuid')] }],
    ['money', { data: [paymentRow(undefined, { amount: 100 })] }],
    ['currency', { data: [paymentRow(undefined, { currency: undefined })] }],
    ['date', { data: [paymentRow(undefined, { payment_date: 'today' })] }],
    ['student relation', { data: [paymentRow(undefined, { students: null })] }],
    ['student relation identity', {
      data: [paymentRow(undefined, {
        students: {
          id: '44444444-4444-4444-4444-444444444444',
          first_name: 'Ada',
          last_name: 'Lovelace',
          admission_number: 'S-1',
        },
      })],
    }],
    ['invoice relation identity', {
      data: [paymentRow(undefined, {
        invoice_id: '55555555-5555-5555-5555-555555555555',
        invoices: {
          id: '66666666-6666-6666-6666-666666666666',
          invoice_number: 'INV-1',
        },
      })],
    }],
    ['method vocabulary', { data: [paymentRow(undefined, { payment_method: 'barter' })] }],
    ['status vocabulary', { data: [paymentRow(undefined, { status: 'settled' })] }],
  ])('rejects a malformed HTTP-200 Payment DTO (%s)', async (_label, body) => {
    get.mockResolvedValue({
      data: {
        ...body,
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchPaymentsPage()).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );
  });

  it('requires a generation token on every payment page', async () => {
    get.mockResolvedValue({
      data: {
        data: [paymentRow()],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchPaymentsPage()).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );
  });

  it('rejects duplicate identities within a terminal first payment page', async () => {
    get.mockResolvedValue({
      data: {
        data: [paymentRow(), paymentRow()],
        meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchPaymentsPage()).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );
  });

  it.each([
    ['stripe', 'verified'],
    ['manual_installment', 'refunded'],
    ['mtn', 'flagged'],
    ['mtn_mobile_money', 'completed'],
    ['mobile_money', 'completed'],
  ])('accepts canonical durable method %s and status %s', async (method, status) => {
    get.mockResolvedValue({
      data: {
        data: [paymentRow(undefined, { payment_method: method, status })],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchPaymentsPage()).resolves.toMatchObject({
      data: [{ payment_method: method, status }],
    });
  });

  it('rejects first-page false EOF and a cursor attached to EOF', async () => {
    get.mockResolvedValueOnce({
      data: {
        data: [paymentRow()],
        meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });
    await expect(fetchPaymentsPage()).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );

    get.mockResolvedValueOnce({
      data: {
        data: [paymentRow()],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: 'forged-cursor', generation },
      },
    });
    await expect(fetchPaymentsPage()).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );
  });

  it('rejects a terminal continuation that does not reconcile to total', async () => {
    get
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow()],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next-payment', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation },
        },
      });

    await expect(fetchAllPaymentRows()).rejects.toThrow(
      'Payment pagination ended before the authoritative total',
    );
  });

  it('rejects an empty continuation that claims another payment page', async () => {
    get.mockResolvedValue({
      data: {
        data: [],
        meta: {
          total: 2,
          limit: 100,
          hasMore: true,
          nextCursor: 'another-payment-page',
          generation,
        },
      },
    });

    await expect(fetchPaymentsPage({ after: 'current-payment-page' })).rejects.toThrow(
      'Payment list omitted authoritative pagination metadata',
    );
  });

  it('returns a complete stable two-page payment set', async () => {
    get
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow()],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next-payment', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow('44444444-4444-4444-4444-444444444444')],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation },
        },
      });

    await expect(fetchAllPaymentRows()).resolves.toHaveLength(2);
  });

  it('rejects same-total mixed generations and duplicate payment identities', async () => {
    get
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow()],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next-payment', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow('44444444-4444-4444-4444-444444444444')],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation: 'f'.repeat(32) },
        },
      });
    await expect(fetchAllPaymentRows()).rejects.toThrow(
      'Payment pagination snapshot changed between pages',
    );

    get
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow()],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next-payment', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow()],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation },
        },
      });
    await expect(fetchAllPaymentRows()).rejects.toThrow(
      'Payment pagination repeated a row identity',
    );
  });
});
