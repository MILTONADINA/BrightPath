/**
 * Tests for lib/api/bursar.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchBursarStats,
  fetchRecentPayments,
  fetchPayments,
  createPayment,
  fetchOutstandingAccounts,
  fetchInvoices,
  fetchInvoiceById,
  createInvoice,
  updateInvoice,
  getStudentFinancialSummary,
} from '@/lib/api/bursar';
import * as bursarApi from '@/lib/api/bursar';
import {
  summaryInvoice,
  summaryStudentId,
  validStudentFinancialSummary,
} from '@/tests/fixtures/student-financial-summary';
import { subtractExactMoney } from '@/lib/exact-money';

const generation = '0123456789abcdef0123456789abcdef';
const tenantId = '11111111-1111-4111-8111-111111111111';
const studentId = '22222222-2222-4222-8222-222222222222';

function paymentRow(
  id = '33333333-3333-4333-8333-333333333333',
  overrides: Record<string, unknown> = {},
) {
  return {
    id,
    tenant_id: tenantId,
    receipt_number: `RCPT-${id.slice(-4)}`,
    student_id: studentId,
    invoice_id: null,
    guardian_id: null,
    amount: '1000.00',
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
      id: studentId,
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'BP-1',
    },
    invoices: null,
    ...overrides,
  };
}

function invoiceRow(
  id = '44444444-4444-4444-8444-444444444444',
  overrides: Record<string, unknown> = {},
) {
  return {
    id,
    tenant_id: tenantId,
    invoice_number: `INV-${id.slice(-4)}`,
    student_id: studentId,
    academic_year_id: '55555555-5555-4555-8555-555555555555',
    term_id: null,
    issue_date: '2026-08-01T00:00:00.000Z',
    due_date: '2026-08-31T00:00:00.000Z',
    subtotal: '5000.00',
    discount_amount: '0.00',
    total_amount: '5000.00',
    amount_paid: '1500.00',
    balance: '3500.00',
    currency: 'KES',
    status: 'pending',
    notes: null,
    created_by: '66666666-6666-4666-8666-666666666666',
    created_at: '2026-08-01T00:00:00.000Z',
    updated_at: '2026-08-01T00:00:00.000Z',
    organization_id: null,
    issued_date: null,
    deleted_at: null,
    students: {
      id: studentId,
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'BP-1',
    },
    terms: null,
    academic_years: {
      id: '55555555-5555-4555-8555-555555555555',
      name: '2026',
    },
    invoiceItems: [],
    ...overrides,
  };
}

function page<T>(data: T[], meta: Record<string, unknown> = {}) {
  return {
    data: {
      data,
      meta: {
        total: data.length,
        limit: 100,
        hasMore: false,
        nextCursor: null,
        generation,
        ...meta,
      },
    },
  };
}

function invoicePage<T>(data: T[]) {
  return { data: { data, meta: {
    limit: 100, has_more: false, next_cursor: null, generation,
  } } };
}

describe('api/bursar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- Stats ----

  it('fetchBursarStats calls GET /financial/stats — the route the bursar role may read', async () => {
    // Path corrected against the backend role gates (the old '/finance/stats'
    // expectation was stale). This module backs /bursar/dashboard, whose only
    // non-admin audience is the canonical `bursar` role (roles-support.ts,
    // useAuthRedirect). `bursar` and `finance` are DISTINCT canonical roles —
    // ROLE_ALIASES folds neither into the other and RolesGuard matches by exact
    // intersection — so FinanceInvoicesController's
    //   @Get('stats') @Roles(ADMIN, FINANCE, PRINCIPAL)
    // 403s a bursar, while FinancialController's
    //   @Get('stats') @Roles('admin','bursar','principal')
    // admits one. Both return the identical field set, so the mapping below is
    // unaffected: feeStatsForTenant (financial-fee-stats.helper.ts) emits the
    // same {totalInvoiced,totalCollected,totalPending,paidCount,pendingCount,…}
    // as computeInvoiceStats (invoice-stats.helper.ts).
    //
    // The wire shape is that InvoiceStats-style body, NOT BursarStats —
    // fetchBursarStats maps between them. Mocking the mapped shape here made
    // the test pass while the real endpoint's fields went unmapped, which is
    // the exact drift R48 fixed in the implementation.
    mockGet.mockResolvedValue({
      data: {
        currency: 'KES',
        totalInvoiced: '100000.00',
        totalCollected: '75000.00',
        totalPending: '25000.00',
        totalInvoices: 40,
        paidCount: 30,
        pendingCount: 10,
        overdueCount: 0,
      },
    });
    const result = await fetchBursarStats();
    expect(mockGet).toHaveBeenCalledWith('/financial/stats');
    expect(result.totalExpected).toBe('100000.00');
    expect(result.collectionRate).toBe(75);
  });

  it('rejects a malformed successful bursar stats response instead of fabricating zeros', async () => {
    mockGet.mockResolvedValue({ data: {} });

    await expect(fetchBursarStats()).rejects.toThrow(
      'Fee statistics response is incomplete or inconsistent',
    );
  });

  it('rejects a reconciled-looking bursar snapshot with negative ledger money', async () => {
    mockGet.mockResolvedValue({
      data: {
        currency: 'KES',
        totalInvoiced: '-100.00',
        totalCollected: '-200.00',
        totalPending: '100.00',
        totalInvoices: 1,
        paidCount: 0,
        pendingCount: 1,
        overdueCount: 0,
      },
    });

    await expect(fetchBursarStats()).rejects.toThrow(
      'Fee statistics response is incomplete or inconsistent',
    );
  });

  // ---- Payments ----

  it('fetchRecentPayments calls GET /finance/payments with limit', async () => {
    mockGet.mockResolvedValue(page([paymentRow()]));
    // First arg is the tenant id (derived server-side, not sent); limit is 2nd.
    const result = await fetchRecentPayments('t1', 5);
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', { params: { limit: 5 } });
    expect(result).toHaveLength(1);
  });

  it('fetchRecentPayments uses default limit of 20', async () => {
    mockGet.mockResolvedValue(page([]));
    await fetchRecentPayments();
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', { params: { limit: 20 } });
  });

  it('fetchPayments calls GET /finance/payments with optional filters', async () => {
    mockGet.mockResolvedValue(page([paymentRow()]));
    const result = await fetchPayments('s1', 'completed', 'mpesa');
    expect(mockGet).toHaveBeenCalledWith('/finance/payments', {
      params: { student_id: 's1', status: 'completed', method: 'mpesa', limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchPayments follows payment cursors instead of exporting only page one', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow()],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'payment-page-2', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [paymentRow('77777777-7777-4777-8777-777777777777')],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation },
        },
      });

    const result = await fetchPayments();

    expect(result.map((row) => row.id)).toEqual([
      '33333333-3333-4333-8333-333333333333',
      '77777777-7777-4777-8777-777777777777',
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/payments', {
      params: { limit: 100, after: 'payment-page-2' },
    });
  });

  // CreatePaymentDto.amount is @IsExactMoney: the POST body carries an exact
  // decimal STRING; a JSON number is rejected by the backend outright.
  it('createPayment calls POST /finance/payments with an exact decimal string amount', async () => {
    mockPost.mockResolvedValue({ data: { id: 'p2', amount: '2000.00', student_id: 's1' } });
    const result = await createPayment({
      student_id: 's1',
      amount: '2000.00',
      invoice_id: 'inv1',
      created_at: '2026-01-01T00:00:00Z',
    } as Parameters<typeof createPayment>[0]);
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/payments',
      expect.objectContaining({ amount: '2000.00', student_id: 's1' })
    );
    expect(typeof mockPost.mock.calls[0][1].amount).toBe('string');
    expect(result.id).toBe('p2');
  });

  // FR-028 R6: POST /finance/payments/:id/reconcile is DISABLE-SPEC (provider
  // reconciliation is list C disabled, BP-PAYMENT-RECONCILE-001). The portal
  // write is removed; re-adding it must fail this spec.
  it('exposes no M-Pesa reconcile writer on the bursar API', () => {
    expect('reconcilePayment' in bursarApi).toBe(false);
    expect(mockPost).not.toHaveBeenCalledWith(
      '/finance/payments/p1/reconcile',
      expect.anything()
    );
  });

  // ---- Invoices ----

  it('fetchOutstandingAccounts uses the BURSAR-authorized multi-status page', async () => {
    mockGet.mockResolvedValue(invoicePage([invoiceRow()]));
    const result = await fetchOutstandingAccounts('t1', 10);
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
      params: { status: 'pending,partial,overdue', limit: 100 },
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('44444444-4444-4444-8444-444444444444');
  });

  // R24-01: the backend returns raw `invoices` rows (total_amount / amount_paid).
  // The api client maps them onto the portal shape (total_amount / paid_amount)
  // so the dashboard renders a real, non-zero balance instead of 0.
  it('fetchOutstandingAccounts maps total_amount and amount_paid onto the portal shape', async () => {
    mockGet.mockResolvedValue(invoicePage([invoiceRow()]));
    const result = await fetchOutstandingAccounts('t1');
    expect(result[0].total_amount).toBe('5000.00');
    expect(result[0].paid_amount).toBe('1500.00');
    // balance the dashboard computes = total_amount - paid_amount
    expect(subtractExactMoney(result[0].total_amount, result[0].paid_amount)).toBe('3500.00');
  });

  it('fetchOutstandingAccounts applies the client-side limit', async () => {
    mockGet.mockResolvedValue(invoicePage([
      invoiceRow('77777777-7777-4777-8777-777777777777'),
      invoiceRow('88888888-8888-4888-8888-888888888888', { status: 'partial' }),
      invoiceRow('99999999-9999-4999-8999-999999999999', { status: 'overdue' }),
    ]));
    const result = await fetchOutstandingAccounts('t1', 2);
    expect(result).toHaveLength(2);
    expect(result.map((row) => row.status)).toEqual(['overdue', 'partial']);
  });

  it('does not starve an overdue row returned on a later invoice page', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [invoiceRow()],
          meta: { total: 2, limit: 100, has_more: true, next_cursor: 'invoice-page-2', generation },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [invoiceRow('99999999-9999-4999-8999-999999999999', { status: 'overdue' })],
          meta: { total: 2, limit: 100, has_more: false, next_cursor: null, generation },
        },
      });

    const result = await fetchOutstandingAccounts('t1', 1);

    expect(result[0].id).toBe('99999999-9999-4999-8999-999999999999');
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/invoices', {
      params: {
        status: 'pending,partial,overdue',
        limit: 100,
        after: 'invoice-page-2',
      },
    });
  });

  it('fetchInvoices calls GET /finance/invoices with optional filters', async () => {
    mockGet.mockResolvedValue(invoicePage([invoiceRow(undefined, {
      subtotal: '100.30',
      total_amount: '100.30',
      amount_paid: '20.10',
      balance: '80.20',
    })]));
    const rows = await fetchInvoices('s1', 'paid');
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
      params: { student_id: 's1', status: 'paid', limit: 100, after: undefined },
    });
    expect(rows).toEqual([
      expect.objectContaining({ total_amount: '100.30', paid_amount: '20.10' }),
    ]);
  });

  it('fetchInvoiceById calls GET /finance/invoices/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'inv1', total_amount: '5000.00' } });
    const result = await fetchInvoiceById('inv1');
    expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1');
    expect(result.total_amount).toBe('5000.00');
  });

  it('createInvoice calls POST /finance/invoices', async () => {
    mockPost.mockResolvedValue({ data: { id: 'inv2', student_id: 's1', total_amount: '3000.00' } });
    const result = await createInvoice({
      student_id: 's1',
      total_amount: '3000.00',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/finance/invoices',
      expect.objectContaining({ student_id: 's1', total_amount: '3000.00' })
    );
    expect(result.id).toBe('inv2');
  });

  it('updateInvoice calls PATCH /finance/invoices/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'inv1', status: 'paid' } });
    const result = await updateInvoice('inv1', { status: 'paid' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/invoices/inv1', { status: 'paid' });
    expect(result.status).toBe('paid');
  });

  // ---- Student Financial Summary ----

  it('getStudentFinancialSummary calls GET /finance/students/:id/summary', async () => {
    const response = validStudentFinancialSummary(summaryStudentId, {
      invoices: [summaryInvoice(summaryStudentId)],
    });
    mockGet.mockResolvedValue({
      data: response,
    });
    const result = await getStudentFinancialSummary(summaryStudentId);
    expect(mockGet).toHaveBeenCalledWith(
      `/finance/students/${summaryStudentId}/summary`,
    );
    expect(result.summary.totalInvoiced).toBe('10000.00');
    expect(result.summary.balance).toBe('3000.00');
  });

  it('getStudentFinancialSummary rejects a non-reconciling successful response', async () => {
    mockGet.mockResolvedValue({
      data: validStudentFinancialSummary(summaryStudentId, {
        invoices: [summaryInvoice(summaryStudentId)],
        balance: '3000.01',
      }),
    });
    await expect(getStudentFinancialSummary(summaryStudentId)).rejects.toThrow(
      'Student financial summary is incomplete or inconsistent',
    );
  });
});
