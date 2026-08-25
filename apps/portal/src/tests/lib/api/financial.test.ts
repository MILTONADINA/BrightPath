/**
 * Tests for financial.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { feeLedgerMatchesSummary } from '@/lib/fee-currency';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  createInvoice,
  recordPayment,
  fetchStudentInvoices,
  fetchStudentPayments,
  getPaymentById,
  fetchStudentStatement,
  fetchStudentsForStatements,
  getStudentFinancialSummary,
  fetchFeeStructures,
  createFeeStructure,
  updateFeeStructure,
  deleteFeeStructure,
  getFeeStats,
  cancelInvoice,
  updateInvoice,
  generateReceiptPDF,
  sendReceiptEmail,
  fetchInvoiceForPDF,
  generateInvoicePDFViaEdge,
  fetchAcademicYears,
  createInvoiceFromHook,
  fetchInvoiceById,
  fetchInvoices,
  fetchPayments,
  recordPaymentFromHook,
  fetchInvoicesForExport,
  fetchPaymentsForExport,
  bulkGenerateInvoices,
  initiateMpesaPayment,
  fetchPaymentById,
  updatePayment,
  getPaymentsByInvoice,
  createStripePaymentIntent,
  getInvoiceTenantId,
  createPendingPayment,
  fetchMonthlyRevenueTrend,
  fetchMRR,
  fetchAvgInvoice,
  fetchCollectionRate,
  fetchSubscriptionInvoices,
  fetchPaymentMethodDistribution,
  fetchAllPlanInstances,
  fetchAllTenants,
  fetchSubscriptionPayments,
  fetchSubscriptionInvoicePage,
  fetchSubscriptionPaymentPage,
  fetchSubscriptionBillingSummary,
  fetchBillingHistory,
  generateSubscriptionInvoice,
  recordSubscriptionPayment,
  updateSubscriptionInvoice,
  fetchOrganizationBillingContact,
  cancelSubscriptionInvoice,
  fetchMpesaSettings,
  fetchStripeSettings,
  upsertMpesaSettings,
  upsertStripeSettings,
  testMpesaConnection,
  testStripeConnection,
  fetchPaymentAnalytics,
  fetchAllSubscriptionInvoices,
  fetchRecentSubscriptionInvoices,
  fetchUpcomingDueInvoices,
  fetchBankAccounts,
  fetchBankTransactions,
  syncBankAccount,
  fetchPaymentGateways,
  configurePaymentGateway,
  togglePaymentGateway,
  fetchPaymentTransactions,
  initiateMTNPayment,
  initiateAirtelPayment,
  fetchHouseholds,
  createHousehold,
  updateHousehold,
  linkStudentToHousehold,
} from '@/lib/api/financial';

describe('Financial API Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== INVOICES ==========

  describe('createInvoice', () => {
    it('should post to /finance/invoices', async () => {
      const input = {
        student_id: 's1',
        academic_year_id: 'ay1',
        due_date: '2026-05-01',
        // INV-MONEY-002: InvoiceItemDto.unit_price is @IsExactMoney — an exact
        // decimal string. A JSON number is rejected outright by the backend.
        items: [{ description: 'Tuition', quantity: 1, unit_price: '1000.00' }],
      };
      const mockResponse = { invoice: { id: 'inv1' }, items: [] };
      mockPost.mockResolvedValue({ data: mockResponse });

      const result = await createInvoice(input, 'user1');
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices', input);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('fetchStudentInvoices', () => {
    it('preserves exact Decimal strings when getting invoices by student', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'inv1', total_amount: '100.10', amount_paid: '20.05' }],
          meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
        },
      });
      const result = await fetchStudentInvoices('s1');
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
        params: { student_id: 's1', limit: 100 },
      });
      expect(result).toEqual([
        expect.objectContaining({
          id: 'inv1',
          total_amount: '100.10',
          paid_amount: '20.05',
        }),
      ]);
    });
  });

  describe('fetchInvoiceById', () => {
    it('should get invoice by id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'inv1' } });
      const result = await fetchInvoiceById('inv1');
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1');
      expect(result).toEqual({ id: 'inv1' });
    });
  });

  describe('fetchInvoices', () => {
    beforeEach(() => mockGet.mockReset());

    it('loads the tagged invoice after row 100 from an advancing server page', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `invoice-${index + 1}`,
        invoice_number: `INV-${index + 1}`,
        total_amount: '1000',
        amount_paid: '250',
      }));
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: firstPage,
            meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'invoice-cursor-101' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [
              {
                id: 'invoice-tagged-101',
                invoice_number: 'INV-OLDER-TAGGED',
                total_amount: '900',
                amount_paid: '900',
              },
            ],
            meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
          },
        });

      const rows = await fetchInvoices();

      expect(rows).toHaveLength(101);
      expect(rows[rows.length - 1]).toMatchObject({
        id: 'invoice-tagged-101',
        invoice_number: 'INV-OLDER-TAGGED',
        total_amount: '900',
        paid_amount: '900',
      });
      expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/invoices', { params: { limit: 100 } });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/invoices', {
        params: { limit: 100, after: 'invoice-cursor-101' },
      });
    });

    it('honours an explicit caller limit with one server page', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'invoice-limited', total_amount: '10', amount_paid: '2' }],
          meta: { total: 50, limit: 10, hasMore: true, nextCursor: 'more' },
        },
      });

      await expect(fetchInvoices({ status: 'paid', limit: 10 })).resolves.toEqual([
        expect.objectContaining({ id: 'invoice-limited', total_amount: '10', paid_amount: '2' }),
      ]);
      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices', {
        params: { status: 'paid', limit: 10 },
      });
    });

    it('preserves a verified empty invoice list', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } },
      });

      await expect(fetchInvoices()).resolves.toEqual([]);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });
  });

  describe('createInvoiceFromHook', () => {
    it('should post to /finance/invoices', async () => {
      const input = {
        student_id: 's1',
        academic_year_id: 'ay1',
        due_date: '2026-05-01',
        // amount + unit_price are @IsExactMoney: exact decimal strings.
        items: [{ description: 'Books', quantity: 1, amount: '50.00', unit_price: '50.00' }],
      };
      mockPost.mockResolvedValue({ data: { id: 'inv2' } });
      const result = await createInvoiceFromHook(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices', input);
      expect(result).toEqual({ id: 'inv2' });
    });
  });

  describe('cancelInvoice', () => {
    it('POSTs to the dedicated cancel endpoint (generic PATCH rejects terminal states)', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await cancelInvoice('inv1', 'tenant1');
      // PATCH status:'cancelled' 400s (@IsIn(PATCHABLE_INVOICE_STATUSES) excludes
      // terminal states) — the dedicated route performs the fail-closed cancel.
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices/inv1/cancel');
    });
  });

  describe('updateInvoice', () => {
    it('should patch invoice with given input', async () => {
      mockPatch.mockResolvedValue({ data: {} });
      const input = { due_date: '2026-06-01', notes: 'Updated' };
      await updateInvoice('inv1', 'tenant1', input);
      expect(mockPatch).toHaveBeenCalledWith('/finance/invoices/inv1', input);
    });
  });

  describe('fetchInvoicesForExport', () => {
    it('should get invoices export with params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchInvoicesForExport({ fromDate: '2026-01-01' });
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/export', {
        params: { fromDate: '2026-01-01' },
      });
    });
  });

  describe('fetchInvoiceForPDF', () => {
    it('should get invoice PDF data', async () => {
      mockGet.mockResolvedValue({ data: { html: '<div>' } });
      const result = await fetchInvoiceForPDF('inv1');
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1/pdf-data');
      expect(result).toEqual({ html: '<div>' });
    });
  });

  describe('generateInvoicePDFViaEdge', () => {
    it('should post and return URL', async () => {
      mockPost.mockResolvedValue({ data: { url: 'https://pdf.url' } });
      const result = await generateInvoicePDFViaEdge('inv1');
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices/pdf', { invoiceId: 'inv1' });
      expect(result).toBe('https://pdf.url');
    });
  });

  describe('bulkGenerateInvoices', () => {
    it('should post bulk invoice input', async () => {
      const input = {
        studentIds: ['s1', 's2'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-05-01',
      };
      mockPost.mockResolvedValue({ data: { created: 2, failed: 0, errors: [] } });
      const result = await bulkGenerateInvoices(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices/bulk', input);
      expect(result).toEqual({
        created: 2,
        success: 2,
        failed: 0,
        outcomes: [
          { requestedId: 's1', status: 'succeeded' },
          { requestedId: 's2', status: 'succeeded' },
        ],
      });
    });

    it('preserves the failed student identity and safe reason', async () => {
      const input = {
        studentIds: ['s1', 's2'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-05-01',
      };
      mockPost.mockResolvedValue({
        data: {
          created: 1,
          failed: 1,
          errors: [{ studentId: 's2', error: 'No applicable fee structure' }],
        },
      });

      await expect(bulkGenerateInvoices(input)).resolves.toEqual({
        created: 1,
        success: 1,
        failed: 1,
        outcomes: [
          { requestedId: 's1', status: 'succeeded' },
          { requestedId: 's2', status: 'failed', reason: 'No applicable fee structure' },
        ],
      });
    });

    it('fails closed when a partial response omits failed student identities', async () => {
      const input = {
        studentIds: ['s1', 's2'],
        academicYearId: 'ay1',
        feeStructureIds: ['f1'],
        dueDate: '2026-05-01',
      };
      mockPost.mockResolvedValue({ data: { created: 1, failed: 1, errors: [] } });

      await expect(bulkGenerateInvoices(input)).rejects.toThrow(
        'omitted failed student identities',
      );
    });
  });

  // ========== PAYMENTS ==========

  describe('recordPayment', () => {
    // CreatePaymentDto.amount is @IsExactMoney: an exact decimal STRING. A JSON
    // number is rejected by the backend outright, so the body carries text.
    it('should post to /finance/payments', async () => {
      const input = {
        student_id: 's1',
        amount: '500.00',
        payment_method: 'cash' as const,
        payment_date: '2026-04-01',
      };
      mockPost.mockResolvedValue({ data: { id: 'pay1' } });
      const result = await recordPayment(input, 'user1');
      expect(mockPost).toHaveBeenCalledWith('/finance/payments', input);
      expect(typeof mockPost.mock.calls[0][1].amount).toBe('string');
      expect(result).toEqual({ id: 'pay1' });
    });
  });

  describe('fetchStudentPayments', () => {
    it('exhausts every student-payment page instead of presenting the newest 100 as complete', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'pay-new' }],
            meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'pay-cursor' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'pay-old' }],
            meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
          },
        });
      const result = await fetchStudentPayments('s1');
      expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/payments', {
        params: { student_id: 's1', limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/payments', {
        params: { student_id: 's1', limit: 100, after: 'pay-cursor' },
      });
      expect(result).toEqual([{ id: 'pay-new' }, { id: 'pay-old' }]);
    });
  });

  describe('getPaymentById', () => {
    it('should return payment when found', async () => {
      mockGet.mockResolvedValue({ data: { id: 'pay1' } });
      const result = await getPaymentById('pay1');
      expect(mockGet).toHaveBeenCalledWith('/finance/payer/payments/pay1');
      expect(result).toEqual({ id: 'pay1' });
    });

    it('should return null when not found', async () => {
      mockGet.mockRejectedValue({
        isAxiosError: true,
        response: { status: 404 },
      });
      const result = await getPaymentById('missing');
      expect(result).toBeNull();
    });

    it.each([401, 403, 500])('propagates an HTTP %s status outage', async (status) => {
      mockGet.mockRejectedValue({ isAxiosError: true, response: { status } });
      await expect(getPaymentById('pay1')).rejects.toMatchObject({
        response: { status },
      });
    });

    it('propagates a transport failure instead of reporting no payment', async () => {
      const outage = new Error('network down');
      mockGet.mockRejectedValue(outage);
      await expect(getPaymentById('pay1')).rejects.toBe(outage);
    });
  });

  describe('fetchPaymentById', () => {
    it('should get payment by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'pay1' } });
      const result = await fetchPaymentById('pay1');
      expect(mockGet).toHaveBeenCalledWith('/finance/payments/pay1');
      expect(result).toEqual({ id: 'pay1' });
    });
  });

  describe('fetchPayments', () => {
    it('should get payments with only backend-whitelisted params', async () => {
      mockGet.mockResolvedValue({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      // method/status/student_id are forwarded; unsupported keys are dropped so
      // the forbidNonWhitelisted ValidationPipe does not 400 the request.
      await fetchPayments({ status: 'completed', method: 'mpesa' });
      expect(mockGet).toHaveBeenCalledWith('/finance/payments', {
        params: { status: 'completed', method: 'mpesa', limit: 100 },
      });
    });

    it('maps a camelCase studentId alias to student_id', async () => {
      mockGet.mockResolvedValue({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      await fetchPayments({ studentId: 's1' });
      expect(mockGet).toHaveBeenCalledWith('/finance/payments', {
        params: { student_id: 's1', limit: 100 },
      });
    });

    it('loads an older payment page through the advancing server cursor', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: [{ id: 'pay-new' }],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'next-pay' },
        })
        .mockResolvedValueOnce({
          data: [{ id: 'pay-old' }],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
        });

      await expect(fetchPayments()).resolves.toEqual([
        { id: 'pay-new' },
        { id: 'pay-old' },
      ]);
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/payments', {
        params: { limit: 100, after: 'next-pay' },
      });
    });

    it('fails closed when the payment page omits completeness metadata', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pay1' }] });
      await expect(fetchPayments()).rejects.toThrow(
        'omitted authoritative pagination metadata',
      );
    });
  });

  describe('recordPaymentFromHook', () => {
    it('should post to /finance/payments', async () => {
      const input = {
        student_id: 's1',
        amount: '200.00',
        payment_method: 'mpesa' as const,
        payment_date: '2026-04-01',
      };
      mockPost.mockResolvedValue({ data: { id: 'pay2' } });
      const result = await recordPaymentFromHook(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/payments', input);
      expect(typeof mockPost.mock.calls[0][1].amount).toBe('string');
      expect(result).toEqual({ id: 'pay2' });
    });
  });

  describe('fetchPaymentsForExport', () => {
    beforeEach(() => mockGet.mockReset());

    it('loads every advancing server page so exports include records after row 100', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({ id: `payment-${index + 1}` }));
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: firstPage,
            meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'cursor-101' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'payment-tagged-101' }],
            meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
          },
        });

      const rows = await fetchPaymentsForExport({ fromDate: '2026-01-01', toDate: '2026-12-31' });

      expect(rows).toHaveLength(101);
      expect(rows.at(-1)).toEqual({ id: 'payment-tagged-101' });
      expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/payments/export-page', {
        params: { start_date: '2026-01-01', end_date: '2026-12-31', limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/payments/export-page', {
        params: {
          start_date: '2026-01-01',
          end_date: '2026-12-31',
          limit: 100,
          after: 'cursor-101',
        },
      });
    });

    it('propagates a failed page instead of manufacturing an empty payment export', async () => {
      mockGet
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false } } });
      const outcome = await fetchPaymentsForExport().then(
        () => ({ ok: true as const }),
        (error: Error) => ({ ok: false as const, error })
      );
      expect(outcome.ok).toBe(false);
      if (!outcome.ok) expect(outcome.error.message).toBe('boom');
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('preserves a successful single-page response', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'payment-single-page' }],
          meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
        },
      });

      await expect(fetchPaymentsForExport()).resolves.toEqual([{ id: 'payment-single-page' }]);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('preserves a verified empty payment dataset', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } },
      });

      await expect(fetchPaymentsForExport()).resolves.toEqual([]);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });
  });

  describe('updatePayment', () => {
    it('should patch payment by id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'pay1', status: 'completed' } });
      const result = await updatePayment('pay1', { status: 'completed' });
      expect(mockPatch).toHaveBeenCalledWith('/finance/payments/pay1', { status: 'completed' });
      expect(result).toEqual({ id: 'pay1', status: 'completed' });
    });

    // UpdatePaymentDto.amount is @IsExactMoney — a corrected amount crosses the
    // wire as a decimal string, never as a JSON number.
    it('sends a corrected amount as an exact decimal string', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'pay1' } });
      await updatePayment('pay1', { amount: '1250.75' });
      expect(mockPatch).toHaveBeenCalledWith('/finance/payments/pay1', { amount: '1250.75' });
      expect(typeof mockPatch.mock.calls[0][1].amount).toBe('string');
    });
  });

  describe('getPaymentsByInvoice', () => {
    it('should get payments for an invoice', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'pay1' }] });
      const result = await getPaymentsByInvoice('inv1');
      expect(mockGet).toHaveBeenCalledWith('/finance/invoices/inv1/payments');
      expect(result).toEqual([{ id: 'pay1' }]);
    });
  });

  // ========== STUDENT FINANCIAL DATA ==========

  describe('fetchStudentStatement', () => {
    it('should get student statement', async () => {
      const mockData = {
        invoices: [],
        payments: [],
        summary: { totalInvoiced: 1000, totalPaid: 500, totalOutstanding: 500 },
      };
      mockGet.mockResolvedValue({
        data: {
          data: mockData,
          meta: { total: 0, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchStudentStatement('s1');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/statement', {
        params: { limit: 100 },
      });
      expect(result).toEqual(mockData);
    });

    it('loads every statement line so displayed rows reconcile to the summary', async () => {
      const invoices = Array.from({ length: 250 }, (_, index) => ({
        id: `invoice-${index + 1}`,
        invoice_number: `INV-${index + 1}`,
        total_amount: '1000',
        amount_paid: '500',
        status: 'pending',
        currency: 'NGN',
      }));
      const payments = Array.from({ length: 250 }, (_, index) => ({
        id: `payment-${index + 1}`,
        amount: 500,
      }));
      const summary = {
        totalInvoiced: 250000,
        totalPaid: 125000,
        totalOutstanding: 125000,
      };
      mockGet.mockResolvedValueOnce({
        data: {
          data: { invoices, payments, summary },
          meta: { total: 250, limit: 100, hasMore: false, nextCursor: null },
        },
      });

      const result = await fetchStudentStatement('s1');

      expect(result.invoices).toHaveLength(250);
      expect(result.invoices.length).toBeGreaterThan(100);
      expect(result.payments).toHaveLength(250);
      expect(result.invoices[result.invoices.length - 1]?.id).toBe('invoice-250');
      expect(result.payments.at(-1)?.id).toBe('payment-250');
      expect(feeLedgerMatchesSummary(result.invoices, result.summary)).toBe(true);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });

    it('preserves an empty statement snapshot', async () => {
      const summary = { totalInvoiced: 0, totalPaid: 0, totalOutstanding: 0 };
      mockGet.mockResolvedValueOnce({
        data: {
          data: { invoices: [], payments: [], summary },
          meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
        },
      });

      const result = await fetchStudentStatement('s1');

      expect(result.invoices).toEqual([]);
      expect(result.payments).toEqual([]);
      expect(result.summary).toEqual(summary);
      expect(mockGet).toHaveBeenCalledTimes(1);
    });
  });

  describe('fetchStudentsForStatements', () => {
    it('should get students list with school_id param', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 's1', admission_number: 'A001' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchStudentsForStatements('school1');
      expect(mockGet).toHaveBeenCalledWith('/finance/students/list-for-statements', {
        params: { school_id: 'school1', limit: 100 },
      });
      expect(result).toEqual([{ id: 's1', admission_number: 'A001' }]);
    });

    it('loads students beyond the former 2000-row selector cap', async () => {
      const students = Array.from({ length: 2001 }, (_, index) => ({
        id: `student-${index + 1}`,
        admission_number: `ADM-${index + 1}`,
        profiles: {
          full_name: `Student ${index + 1}`,
          email: `student${index + 1}@example.com`,
          school_id: 'school1',
        },
      }));
      mockGet.mockImplementation(async (_url: string, config?: { params?: { after?: string } }) => {
        const after = config?.params?.after;
        const start = after ? students.findIndex((student) => student.id === after) + 1 : 0;
        const data = students.slice(start, start + 100);
        const hasMore = start + data.length < students.length;
        return {
          data: {
            data,
            meta: {
              limit: 100,
              hasMore,
              nextCursor: hasMore ? data.at(-1)?.id : null,
            },
          },
        };
      });

      const result = await fetchStudentsForStatements('school1');

      expect(result).toHaveLength(2001);
      expect(result.length).toBeGreaterThan(2000);
      expect(result.at(-1)?.id).toBe('student-2001');
      expect(mockGet).toHaveBeenCalledTimes(21);
    });

    it('fails closed on an empty student page with stale hasMore metadata', async () => {
      mockGet
        .mockReset()
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'student-1', admission_number: 'ADM-1', profiles: {} }],
            meta: { hasMore: true, nextCursor: 'student-1' },
          },
        })
        .mockResolvedValueOnce({
          data: { data: [], meta: { hasMore: true } },
        });

      await expect(fetchStudentsForStatements('school1')).rejects.toThrow(
        'claimed more rows but returned an empty page'
      );
      expect(mockGet).toHaveBeenCalledTimes(2);
    });
  });

  describe('getStudentFinancialSummary', () => {
    it('should return computed summary fields', async () => {
      mockGet.mockResolvedValue({
        data: {
          invoices: [{ id: 'inv1' }, { id: 'inv2' }],
          payments: [{ id: 'pay1' }],
          summary: { totalInvoiced: 2000, totalPaid: 800, balance: 1200 },
        },
      });
      const result = await getStudentFinancialSummary('s1');
      expect(result).toEqual({
        totalInvoiced: 2000,
        totalPaid: 800,
        totalBalance: 1200,
        invoiceCount: 2,
        paymentCount: 1,
      });
    });
  });

  // ========== FEE STRUCTURES ==========

  describe('fetchFeeStructures', () => {
    it('should get fee structures with optional params', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'f1', amount: '0.00' }],
          meta: { hasMore: false, nextCursor: null, total: 1, limit: 100 },
        },
      });
      const result = await fetchFeeStructures('ay1', 'gl1');
      expect(mockGet).toHaveBeenCalledWith('/finance/fee-structures', {
        params: {
          academic_year_id: 'ay1',
          grade_level_id: 'gl1',
          limit: 100,
        },
      });
      expect(result).toEqual([{ id: 'f1', amount: '0.00' }]);
    });
  });

  describe('createFeeStructure', () => {
    it('should post to /finance/fee-structures', async () => {
      const input = {
        academic_year_id: 'ay1',
        name: 'Tuition',
        category: 'tuition' as const,
        // FinanceCreateFeeStructureDto.amount is @IsExactMoney: exact decimal string.
        amount: '5000.00',
        billing_frequency: 'per_term' as const,
      };
      mockPost.mockResolvedValue({ data: { id: 'f1', ...input } });
      const result = await createFeeStructure(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/fee-structures', input);
      expect(result.id).toBe('f1');
    });
  });

  describe('updateFeeStructure', () => {
    it('should patch fee structure by id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'f1', amount: '6000.00' } });
      const result = await updateFeeStructure('f1', { amount: '6000.00' });
      // FinanceUpdateFeeStructureDto.amount is @IsExactMoney: the string goes out
      // untouched; the Decimal string also remains exact on the read boundary.
      expect(mockPatch).toHaveBeenCalledWith('/finance/fee-structures/f1', { amount: '6000.00' });
      expect(result.amount).toBe('6000.00');
    });
  });

  describe('deleteFeeStructure', () => {
    it('should delete fee structure', async () => {
      mockDelete.mockResolvedValue({ data: {} });
      await deleteFeeStructure('f1');
      expect(mockDelete).toHaveBeenCalledWith('/finance/fee-structures/f1');
    });
  });

  // ========== FEE STATS ==========

  describe('getFeeStats', () => {
    it('should return computed fee statistics', async () => {
      mockGet.mockResolvedValue({
        data: {
          currency: 'KES',
          totalInvoiced: '10000.00',
          totalCollected: '7500.00',
          totalPending: '2500.00',
          totalInvoices: 50,
          paidCount: 35,
          pendingCount: 10,
          overdueCount: 5,
        },
      });

      const result = await getFeeStats('tenant1');
      expect(mockGet).toHaveBeenCalledWith('/finance/stats');
      expect(result).toEqual({
        currency: 'KES',
        totalInvoiced: '10000.00',
        totalCollected: '7500.00',
        totalOutstanding: '2500.00',
        collectionRate: 75,
        invoiceCount: 50,
        paidInvoices: 35,
        pendingInvoices: 10,
        overdueInvoices: 5,
      });
    });

    // Money is per-currency: the backend scopes /finance/stats to ONE currency
    // and names it. Dropping that unit forces the UI to guess a symbol, which
    // is how a KES ledger ended up labelled "$".
    it('carries the backend currency through instead of dropping the unit', async () => {
      mockGet.mockResolvedValue({
        data: {
          currency: 'NGN',
          totalInvoiced: 10000,
          totalCollected: 7500,
          totalPending: 2500,
          totalInvoices: 50,
          paidCount: 35,
          pendingCount: 10,
          overdueCount: 5,
        },
      });

      const result = await getFeeStats('tenant1');
      expect(result.currency).toBe('NGN');
    });

    it('fails closed to a null unit when the server names no currency', async () => {
      mockGet.mockResolvedValue({
        data: {
          totalInvoiced: 10000,
          totalCollected: 7500,
          totalPending: 2500,
          totalInvoices: 50,
          paidCount: 35,
          pendingCount: 10,
          overdueCount: 5,
        },
      });

      const result = await getFeeStats('tenant1');
      // Never invent a denomination — an unknown unit must stay unknown.
      expect(result.currency).toBeNull();
    });

    it('rejects a malformed currency code rather than labelling money with it', async () => {
      mockGet.mockResolvedValue({
        data: {
          currency: 'dollars',
          totalInvoiced: 10000,
          totalCollected: 7500,
          totalPending: 2500,
          totalInvoices: 50,
          paidCount: 35,
          pendingCount: 10,
          overdueCount: 5,
        },
      });

      const result = await getFeeStats('tenant1');
      expect(result.currency).toBeNull();
    });

    it('should handle zero totalInvoiced with 0 collection rate', async () => {
      mockGet.mockResolvedValue({
        data: {
          totalInvoiced: 0,
          totalCollected: 0,
          totalPending: 0,
          totalInvoices: 0,
          paidCount: 0,
          pendingCount: 0,
          overdueCount: 0,
        },
      });

      const result = await getFeeStats('tenant1');
      expect(result.collectionRate).toBe(0);
    });
  });

  // ========== PDF & EMAIL ==========

  describe('generateReceiptPDF', () => {
    it('should return PDF URL', async () => {
      mockGet.mockResolvedValue({ data: { url: 'https://receipt.pdf' } });
      const result = await generateReceiptPDF('pay1');
      expect(mockGet).toHaveBeenCalledWith(
        '/finance/payer/payments/pay1/receipt',
      );
      expect(result).toBe('https://receipt.pdf');
    });
  });

  describe('sendReceiptEmail', () => {
    it('returns the backend delivery result instead of discarding non-delivery', async () => {
      mockPost.mockResolvedValue({
        data: { sent: false, message: 'Email provider not configured' },
      });
      const result = await sendReceiptEmail('pay1', 'test@example.com');
      expect(mockPost).toHaveBeenCalledWith('/finance/receipts/email', {
        paymentId: 'pay1',
        recipientEmail: 'test@example.com',
      });
      expect(result).toEqual({
        sent: false,
        message: 'Email provider not configured',
      });
    });
  });

  // ========== ACADEMIC YEARS ==========

  describe('fetchAcademicYears', () => {
    it('should get academic years', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ay1', name: '2026' }] });
      const result = await fetchAcademicYears();
      expect(mockGet).toHaveBeenCalledWith('/academic/years');
      expect(result).toEqual([{ id: 'ay1', name: '2026' }]);
    });
  });

  // ========== M-PESA ==========

  describe('initiateMpesaPayment', () => {
    it('should post M-Pesa initiation', async () => {
      const input = { invoiceId: 'inv1', phoneNumber: '254700000000', amount: 1000 };
      mockPost.mockResolvedValue({
        data: { paymentId: 'pay1', checkoutRequestId: 'cr1', status: 'initiated' },
      });
      const result = await initiateMpesaPayment(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/mpesa/initiate', input);
      expect(result.status).toBe('initiated');
    });
  });

  // ========== STRIPE ==========

  describe('createStripePaymentIntent', () => {
    it('should create Stripe payment intent', async () => {
      mockPost.mockResolvedValue({
        data: {
          clientSecret: 'cs_test',
          paymentIntentId: 'pi_test',
          publishableKey: 'pk_test_tenant',
        },
      });
      // INV-MONEY-002: StripeIntentDto.amount is @IsExactMoney — the request
      // body must carry an exact decimal STRING, never a JSON number.
      const result = await createStripePaymentIntent('inv1', 5000);
      expect(mockPost).toHaveBeenCalledWith('/finance/stripe/create-intent', {
        invoiceId: 'inv1',
        amount: '5000.00',
      });
      expect(result.clientSecret).toBe('cs_test');
      expect(result.publishableKey).toBe('pk_test_tenant');
    });
  });

  describe('getInvoiceTenantId', () => {
    it('should return tenant_id when found', async () => {
      mockGet.mockResolvedValue({ data: { tenant_id: 'tenant1' } });
      const result = await getInvoiceTenantId('inv1');
      expect(result).toBe('tenant1');
    });

    it('should return null when not found', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await getInvoiceTenantId('missing');
      expect(result).toBeNull();
    });
  });

  describe('createPendingPayment', () => {
    it('should return paymentId', async () => {
      mockPost.mockResolvedValue({ data: { paymentId: 'pay1' } });
      const result = await createPendingPayment({
        invoiceId: 'inv1',
        // CreatePendingPaymentDto.amount is @IsExactMoney — an exact string.
        amount: '1000.00',
        paymentIntentId: 'pi_test',
      });
      expect(mockPost).toHaveBeenCalledWith('/finance/payments/pending', {
        invoiceId: 'inv1',
        amount: '1000.00',
        paymentIntentId: 'pi_test',
      });
      expect(typeof mockPost.mock.calls[0][1].amount).toBe('string');
      expect(result).toBe('pay1');
    });
  });

  // ========== ANALYTICS ==========

  describe('fetchMonthlyRevenueTrend', () => {
    it('should get monthly revenue data', async () => {
      mockGet.mockResolvedValue({ data: [{ month: '2026-01', revenue: 5000 }] });
      const result = await fetchMonthlyRevenueTrend();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/monthly-revenue');
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchMRR', () => {
    it('should get MRR data', async () => {
      mockGet.mockResolvedValue({
        data: { current_mrr: 1000, previous_mrr: 900, growth_percentage: 11 },
      });
      const result = await fetchMRR();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/mrr');
      expect(result.current_mrr).toBe(1000);
    });
  });

  describe('fetchAvgInvoice', () => {
    it('should get average invoice data', async () => {
      mockGet.mockResolvedValue({
        data: { average_amount: 500, median_amount: 450, total_invoices: 100 },
      });
      const result = await fetchAvgInvoice();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/avg-invoice');
      expect(result.average_amount).toBe(500);
    });
  });

  describe('fetchCollectionRate', () => {
    it('should get collection rate', async () => {
      mockGet.mockResolvedValue({
        data: { collection_rate: 85, total_invoiced: 10000, total_collected: 8500 },
      });
      const result = await fetchCollectionRate();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/collection-rate');
      expect(result.collection_rate).toBe(85);
    });
  });

  describe('fetchPaymentMethodDistribution', () => {
    it('should get payment method distribution', async () => {
      mockGet.mockResolvedValue({
        data: [{ method: 'mpesa', count: 50, total_amount: 25000, percentage: 60 }],
      });
      const result = await fetchPaymentMethodDistribution();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payment-methods');
      expect(result[0].method).toBe('mpesa');
    });
  });

  describe('fetchPaymentAnalytics', () => {
    it('should get payment analytics', async () => {
      const analytics = {
        total_collected: 50000,
        total_pending: 10000,
        total_overdue: 5000,
        collection_rate: 80,
        avg_payment_time_days: 7,
        payment_method_breakdown: [],
      };
      mockGet.mockResolvedValue({ data: analytics });
      const result = await fetchPaymentAnalytics();
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments', {
        params: {},
      });
      expect(result.total_collected).toBe(50000);
    });

    it('REGRESSION: sends the reporting window the caller asked for', async () => {
      // The Analytics dashboard's range picker fed two arguments to a
      // zero-argument fetcher: the panel showed all-time figures under whatever
      // dates the operator had chosen. A filter that does not filter is worse
      // than none.
      mockGet.mockResolvedValue({ data: { payment_method_breakdown: [] } });
      await fetchPaymentAnalytics(new Date('2026-03-01T09:00:00'), new Date('2026-03-31T21:00:00'));
      expect(mockGet).toHaveBeenCalledWith('/finance/analytics/payments', {
        params: { from: '2026-03-01', to: '2026-03-31' },
      });
    });

    it('sends LOCAL calendar days — issue_date/payment_date are @db.Date', async () => {
      // toISOString() on a UTC+3 school's local midnight yields the PREVIOUS
      // day, moving a month of revenue into the previous report.
      mockGet.mockResolvedValue({ data: { payment_method_breakdown: [] } });
      await fetchPaymentAnalytics(new Date(2026, 2, 1, 0, 30));
      const [, config] = mockGet.mock.calls[mockGet.mock.calls.length - 1];
      expect(config.params.from).toBe('2026-03-01');
      expect(config.params.to).toBeUndefined();
    });
  });

  // ========== SUBSCRIPTION ==========

  describe('fetchSubscriptionInvoices', () => {
    it('exhausts every subscription-invoice page for analytics callers', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'invoice-new' }],
            meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'invoice-cursor' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'invoice-old' }],
            meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
          },
        });
      const result = await fetchSubscriptionInvoices();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/subscription-invoices/page', {
        params: { limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/subscription-invoices/page', {
        params: { limit: 100, after: 'invoice-cursor' },
      });
      expect(result).toEqual([{ id: 'invoice-new' }, { id: 'invoice-old' }]);
    });

    it('fails closed when an exhaustive invoice page omits continuation metadata', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'invoice-1' }] } });

      await expect(fetchSubscriptionInvoices()).rejects.toThrow(
        'omitted authoritative pagination metadata',
      );
    });
  });

  describe('subscription billing cursor reads', () => {
    it('preserves authoritative invoice metadata and forwards its cursor', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'invoice-old', amount: '12.50' }],
          meta: { total: 501, limit: 20, hasMore: true, nextCursor: 'next-invoice' },
        },
      });

      await expect(fetchSubscriptionInvoicePage('invoice-cursor', 20)).resolves.toEqual({
        data: [{ id: 'invoice-old', amount: '12.50' }],
        meta: { total: 501, limit: 20, hasMore: true, nextCursor: 'next-invoice' },
      });
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/page', {
        params: { limit: 20, after: 'invoice-cursor' },
      });
    });

    it('forwards the payment filter and reports the complete payment count', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'payment-1', amount: '9.99' }],
          meta: { total: 650, limit: 50, hasMore: false, nextCursor: null },
        },
      });

      const result = await fetchSubscriptionPaymentPage(undefined, 50, 'completed');

      expect(result.meta.total).toBe(650);
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-payments/page', {
        params: { limit: 50, status: 'completed' },
      });
    });

    it('fails closed when a ledger page omits completeness metadata', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'invoice-1' }] } });

      await expect(fetchSubscriptionInvoicePage()).rejects.toThrow(
        'omitted authoritative pagination metadata',
      );
    });

    it('returns exact currency-separated database aggregates', async () => {
      const response = {
        totalInvoices: 700,
        paidInvoices: 500,
        pendingInvoices: 150,
        overdueInvoices: 50,
        amountsByCurrency: [{
          currency: 'KES',
          totalRevenue: '9007199.91',
          thisMonthRevenue: '100.10',
          pendingAmount: '25.05',
        }],
      };
      mockGet.mockResolvedValue({ data: response });

      await expect(fetchSubscriptionBillingSummary()).resolves.toEqual(response);
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-billing-summary');
    });
  });

  describe('fetchAllPlanInstances', () => {
    it('should get all plan instances', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'p1', plan_name: 'Pro' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchAllPlanInstances();
      expect(mockGet).toHaveBeenCalledWith('/finance/platform/plan-instances', {
        params: { page: 1, limit: 100 },
      });
      expect(result[0].plan_name).toBe('Pro');
    });
  });

  describe('fetchAllTenants', () => {
    it('should get all tenants', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 't1', name: 'Test School' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const result = await fetchAllTenants();
      expect(mockGet).toHaveBeenCalledWith('/finance/tenants', {
        params: { page: 1, limit: 100 },
      });
      expect(result[0].name).toBe('Test School');
    });
  });

  describe('fetchSubscriptionPayments', () => {
    it('exhausts every subscription-payment page for analytics callers', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'payment-new' }],
            meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'payment-cursor' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'payment-old' }],
            meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
          },
        });
      await expect(fetchSubscriptionPayments()).resolves.toEqual([
        { id: 'payment-new' },
        { id: 'payment-old' },
      ]);
      expect(mockGet).toHaveBeenNthCalledWith(1, '/finance/subscription-payments/page', {
        params: { limit: 100 },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/subscription-payments/page', {
        params: { limit: 100, after: 'payment-cursor' },
      });
    });

    it('fails closed when an exhaustive payment page omits continuation metadata', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'payment-1' }] } });

      await expect(fetchSubscriptionPayments()).rejects.toThrow(
        'omitted authoritative pagination metadata',
      );
    });

    it('derives payment tenancy from authentication instead of a client tenant filter', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
        },
      });
      await fetchSubscriptionPayments('t1');
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-payments/page', {
        params: { limit: 100 },
      });
    });
  });

  describe('fetchBillingHistory', () => {
    it('should get billing history with tenantId', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'bh1' }] });
      const result = await fetchBillingHistory('t1');
      expect(mockGet).toHaveBeenCalledWith('/finance/billing-history', {
        params: { tenantId: 't1' },
      });
      expect(result).toHaveLength(1);
    });

    it('should get billing history without tenantId', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchBillingHistory();
      expect(mockGet).toHaveBeenCalledWith('/finance/billing-history', { params: undefined });
    });
  });

  describe('generateSubscriptionInvoice', () => {
    it('should generate subscription invoice for tenant', async () => {
      mockPost.mockResolvedValue({ data: { invoiceId: 'sinv1' } });
      const result = await generateSubscriptionInvoice('t1', {
        amount: '500.00',
        description: 'Monthly plan',
        due_date: '2026-05-01',
        clientRequestId: '11111111-1111-4111-8111-111111111111',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/finance/tenants/t1/invoices',
        {
          amount: '500.00',
          description: 'Monthly plan',
          due_date: '2026-05-01',
          clientRequestId: '11111111-1111-4111-8111-111111111111',
        },
        {
          headers: {
            'idempotency-key': '11111111-1111-4111-8111-111111111111',
          },
        },
      );
      // CreateTenantInvoiceDto.amount is @IsExactMoney: a number is a 400.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(typeof body.amount).toBe('string');
      expect(result.invoiceId).toBe('sinv1');
    });

    it('refuses an amount it cannot send exactly', async () => {
      mockPost.mockResolvedValue({ data: { invoiceId: 'sinv1' } });
      await expect(
        generateSubscriptionInvoice('t1', {
          amount: '500.005',
          description: 'Monthly plan',
          due_date: '2026-05-01',
          clientRequestId: '11111111-1111-4111-8111-111111111111',
        })
      ).rejects.toThrow();
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('recordSubscriptionPayment', () => {
    it('should record payment for invoice', async () => {
      mockPost.mockResolvedValue({ data: { paymentId: 'sp1' } });
      const result = await recordSubscriptionPayment('sinv1', {
        amount: '500.00',
        method: 'card',
        transactionId: 'CARD-1',
      });
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices/sinv1/payments', {
        amount: '500.00',
        method: 'card',
        transactionId: 'CARD-1',
      });
      // RecordSubscriptionPaymentDto.amount is @IsExactMoney.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(typeof body.amount).toBe('string');
      expect(result.paymentId).toBe('sp1');
    });

    it('canonicalises the typed amount to two decimals', async () => {
      mockPost.mockResolvedValue({ data: { paymentId: 'sp1' } });
      await recordSubscriptionPayment('sinv1', {
        amount: '500.5',
        method: 'card',
        transactionId: 'CARD-2',
      });
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices/sinv1/payments', {
        amount: '500.50',
        method: 'card',
        transactionId: 'CARD-2',
      });
    });
  });

  describe('updateSubscriptionInvoice', () => {
    it('patches only fields accepted by the backend invoice DTO', async () => {
      mockPatch.mockResolvedValue({ data: {} });
      await updateSubscriptionInvoice('sinv1', { notes: 'Corrected billing contact' });
      expect(mockPatch).toHaveBeenCalledWith('/finance/invoices/sinv1', {
        notes: 'Corrected billing contact',
      });
    });
  });

  describe('fetchOrganizationBillingContact', () => {
    it('should return contact when found', async () => {
      mockGet.mockResolvedValue({ data: { name: 'Jane', email: 'j@test.com' } });
      const result = await fetchOrganizationBillingContact('org1');
      expect(mockGet).toHaveBeenCalledWith('/finance/organizations/org1/billing-contact');
      expect(result!.name).toBe('Jane');
    });

    it('should return null on an authoritative 404', async () => {
      mockGet.mockRejectedValue({ response: { status: 404 } });
      const result = await fetchOrganizationBillingContact('missing');
      expect(result).toBeNull();
    });

    it('should reject when the billing-contact read is unavailable', async () => {
      const outage = Object.assign(new Error('Unavailable'), { response: { status: 503 } });
      mockGet.mockRejectedValue(outage);
      await expect(fetchOrganizationBillingContact('org1')).rejects.toBe(outage);
    });
  });

  describe('cancelSubscriptionInvoice', () => {
    it('should post cancel request', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await cancelSubscriptionInvoice('sinv1');
      expect(mockPost).toHaveBeenCalledWith('/finance/invoices/sinv1/cancel');
    });
  });

  // ========== BILLING DASHBOARD ==========

  describe('fetchAllSubscriptionInvoices', () => {
    it('should get all subscription invoices', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchAllSubscriptionInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/all');
    });
  });

  describe('fetchRecentSubscriptionInvoices', () => {
    it('should get recent invoices with default limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRecentSubscriptionInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/recent', {
        params: { limit: 10 },
      });
    });

    it('should get recent invoices with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchRecentSubscriptionInvoices(5);
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/recent', {
        params: { limit: 5 },
      });
    });
  });

  describe('fetchUpcomingDueInvoices', () => {
    it('should get upcoming invoices with default days', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchUpcomingDueInvoices();
      expect(mockGet).toHaveBeenCalledWith('/finance/subscription-invoices/upcoming', {
        params: { days: 30 },
      });
    });
  });

  // ========== PAYMENT GATEWAY SETTINGS ==========

  describe('fetchMpesaSettings', () => {
    it('should return settings when found', async () => {
      mockGet.mockResolvedValue({ data: { consumer_key: 'ck', is_enabled: true } });
      const result = await fetchMpesaSettings();
      expect(result!.consumer_key).toBe('ck');
    });

    it('should propagate an M-Pesa read error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      await expect(fetchMpesaSettings()).rejects.toThrow('Not found');
    });
  });

  describe('fetchStripeSettings', () => {
    it('should return settings when found', async () => {
      mockGet.mockResolvedValue({ data: { publishable_key: 'pk', is_enabled: true } });
      const result = await fetchStripeSettings();
      expect(result!.publishable_key).toBe('pk');
    });

    it('should propagate a Stripe read error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      await expect(fetchStripeSettings()).rejects.toThrow('Not found');
    });
  });

  describe('upsertMpesaSettings', () => {
    it('should post M-Pesa settings', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const settings = {
        consumer_key: 'ck',
        consumer_secret: 'cs',
        business_shortcode: '123',
        passkey: 'pk',
        is_sandbox: true,
        is_enabled: true,
      };
      await upsertMpesaSettings(settings);
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/mpesa', settings);
    });
  });

  describe('upsertStripeSettings', () => {
    it('should post Stripe settings', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const settings = { publishable_key: 'pk', secret_key: 'sk', is_enabled: true };
      await upsertStripeSettings(settings);
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/stripe', settings);
    });
  });

  describe('testMpesaConnection', () => {
    it('should return test result', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const result = await testMpesaConnection();
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/mpesa/test');
      expect(result.success).toBe(true);
    });
  });

  describe('testStripeConnection', () => {
    it('should return test result', async () => {
      mockPost.mockResolvedValue({ data: { success: true, message: 'Connected' } });
      const result = await testStripeConnection();
      expect(mockPost).toHaveBeenCalledWith('/finance/settings/stripe/test');
      expect(result.success).toBe(true);
    });
  });

  // ========== BANK ACCOUNTS ==========

  describe('fetchBankAccounts', () => {
    it('should get bank accounts', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ba1', bank_name: 'KCB' }] });
      const result = await fetchBankAccounts();
      expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts');
      expect(result[0].bank_name).toBe('KCB');
    });
  });

  describe('fetchBankTransactions', () => {
    it('should get transactions with default limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchBankTransactions('ba1');
      expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts/ba1/transactions', {
        params: { limit: 100 },
      });
    });

    it('should get transactions with custom limit', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchBankTransactions('ba1', 50);
      expect(mockGet).toHaveBeenCalledWith('/finance/bank-accounts/ba1/transactions', {
        params: { limit: 50 },
      });
    });
  });

  describe('syncBankAccount', () => {
    it('should post sync request', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const result = await syncBankAccount('ba1');
      expect(mockPost).toHaveBeenCalledWith('/finance/bank-accounts/ba1/sync');
      expect(result.success).toBe(true);
    });
  });

  // ========== PAYMENT GATEWAYS ==========

  describe('fetchPaymentGateways', () => {
    it('should get payment gateways', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'gw1', name: 'Stripe' }] });
      const result = await fetchPaymentGateways();
      expect(mockGet).toHaveBeenCalledWith('/finance/payment-gateways');
      expect(result[0].name).toBe('Stripe');
    });
  });

  describe('configurePaymentGateway', () => {
    it('should post gateway configuration', async () => {
      mockPost.mockResolvedValue({ data: { id: 'gw1', is_configured: true } });
      const settings = { api_key: 'key' };
      const result = await configurePaymentGateway('gw1', settings);
      expect(mockPost).toHaveBeenCalledWith('/finance/payment-gateways/gw1/configure', settings);
      expect(result.is_configured).toBe(true);
    });
  });

  describe('togglePaymentGateway', () => {
    it('should toggle gateway enabled state', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await togglePaymentGateway('gw1', true);
      expect(mockPost).toHaveBeenCalledWith('/finance/payment-gateways/gw1/toggle', {
        enabled: true,
      });
    });
  });

  describe('fetchPaymentTransactions', () => {
    it('should get transactions with optional params', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [],
          meta: { total: 0, hasMore: false, nextCursor: null },
          aggregates: [],
        },
      });
      const result = await fetchPaymentTransactions({ status: 'completed' });
      expect(mockGet).toHaveBeenCalledWith('/finance/payment-transactions', {
        params: { status: 'completed', limit: 100, after: undefined },
      });
      expect(result).toEqual({ transactions: [], aggregates: [], total: 0 });
    });
  });

  // ========== MOBILE MONEY ==========

  describe('initiateMTNPayment', () => {
    it('POSTs a MobileMoneyInitiateDto-shaped body (invoiceId, phone, amount, reference)', async () => {
      mockPost.mockResolvedValue({
        data: { success: true, transaction_id: 'mtn1', status: 'pending' },
      });
      const result = await initiateMTNPayment(
        '11111111-1111-1111-1111-111111111111',
        '256700000000',
        1000,
        'ref1'
      );
      expect(mockPost).toHaveBeenCalledWith('/finance/payments/mtn/initiate', {
        invoiceId: '11111111-1111-1111-1111-111111111111',
        phone: '256700000000',
        // @IsExactMoney: exact decimal string on the wire, never a number.
        amount: '1000.00',
        reference: 'ref1',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('initiateAirtelPayment', () => {
    it('POSTs a MobileMoneyInitiateDto-shaped body (invoiceId, phone, amount, reference)', async () => {
      mockPost.mockResolvedValue({
        data: { success: true, transaction_id: 'air1', status: 'pending' },
      });
      const result = await initiateAirtelPayment(
        '22222222-2222-2222-2222-222222222222',
        '256750000000',
        500,
        'ref2'
      );
      expect(mockPost).toHaveBeenCalledWith('/finance/payments/airtel/initiate', {
        invoiceId: '22222222-2222-2222-2222-222222222222',
        phone: '256750000000',
        // @IsExactMoney: exact decimal string on the wire, never a number.
        amount: '500.00',
        reference: 'ref2',
      });
      expect(result.success).toBe(true);
    });
  });

  // ========== HOUSEHOLDS ==========

  describe('fetchHouseholds', () => {
    it('should get households', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'h1', name: 'Smith Family' }] });
      const result = await fetchHouseholds();
      expect(mockGet).toHaveBeenCalledWith('/finance/households', {
        params: { limit: 100, after: undefined },
      });
      expect(result[0].name).toBe('Smith Family');
    });
  });

  describe('createHousehold', () => {
    it('should create household', async () => {
      const input = { name: 'Doe Family', primary_contact_name: 'John Doe' };
      mockPost.mockResolvedValue({ data: { id: 'h2', ...input } });
      const result = await createHousehold(input);
      expect(mockPost).toHaveBeenCalledWith('/finance/households', input);
      expect(result.name).toBe('Doe Family');
    });
  });

  describe('updateHousehold', () => {
    it('should update household', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'h1', name: 'Updated' } });
      const result = await updateHousehold('h1', { name: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/finance/households/h1', { name: 'Updated' });
      expect(result.name).toBe('Updated');
    });
  });

  describe('linkStudentToHousehold', () => {
    it('should link student to household', async () => {
      mockPost.mockResolvedValue({ data: {} });
      await linkStudentToHousehold('h1', 's1');
      expect(mockPost).toHaveBeenCalledWith('/finance/households/h1/students', { studentId: 's1' });
    });
  });
});
