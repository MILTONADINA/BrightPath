/**
 * Tests for financial.ts — Fee Reminders, Message Templates, Payment Plans
 *
 * Covers functions not tested by financial.test.ts or financial-extended.test.ts.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  fetchFeeReminderRules,
  createFeeReminderRule,
  updateFeeReminderRule,
  deleteFeeReminderRule,
  toggleFeeReminderRule,
  fetchFeeReminderLogs,
  fetchFeeReminderStats,
  fetchMessageTemplates,
  createMessageTemplate,
  updateMessageTemplate,
  deleteMessageTemplate,
  triggerFeeReminders,
  fetchPaymentPlans,
  createPaymentPlan,
  updatePaymentPlanProgress,
  fetchPaymentPlansWithDetails,
  fetchPaymentHistoryForTimeline,
  fetchStudentsListBasic,
  checkDuplicatePayment,
  fetchFinancialReportByTerm,
  fetchAcademicYears,
  fetchFinanceSummaryStats,
} from '@/lib/api/financial';

describe('Financial API — Fee Reminders', () => {
  beforeEach(() => vi.clearAllMocks());

  // ========== Fee Reminder Rules ==========

  it('fetchFeeReminderRules calls GET /finance/fee-reminders/rules', async () => {
    const rules = [{ id: 'r1', name: 'Before Due' }];
    mockGet.mockResolvedValue({ data: rules });
    const result = await fetchFeeReminderRules();
    expect(mockGet).toHaveBeenCalledWith('/finance/fee-reminders/rules');
    expect(result).toEqual(rules);
  });

  it('createFeeReminderRule calls POST with rule data', async () => {
    const rule = { name: 'After Due', trigger_type: 'after_due' as const, days_offset: 7, channels: ['sms'], is_enabled: true };
    mockPost.mockResolvedValue({ data: { id: 'r2', ...rule } });
    const result = await createFeeReminderRule(rule);
    expect(mockPost).toHaveBeenCalledWith('/finance/fee-reminders/rules', rule);
    expect(result.id).toBe('r2');
  });

  it('updateFeeReminderRule calls PATCH with updates', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'r1', name: 'Updated' } });
    const result = await updateFeeReminderRule('r1', { name: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/fee-reminders/rules/r1', { name: 'Updated' });
    expect(result.name).toBe('Updated');
  });

  it('deleteFeeReminderRule calls DELETE', async () => {
    mockDelete.mockResolvedValue({});
    await deleteFeeReminderRule('r1');
    expect(mockDelete).toHaveBeenCalledWith('/finance/fee-reminders/rules/r1');
  });

  it('toggleFeeReminderRule calls POST with enabled flag', async () => {
    mockPost.mockResolvedValue({});
    await toggleFeeReminderRule('r1', false);
    expect(mockPost).toHaveBeenCalledWith('/finance/fee-reminders/rules/r1/toggle', { enabled: false });
  });

  it('fetchFeeReminderLogs calls GET with optional ruleId', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchFeeReminderLogs('r1', 50);
    expect(mockGet).toHaveBeenCalledWith('/finance/fee-reminders/logs', { params: { ruleId: 'r1', limit: 50 } });
  });

  it('fetchFeeReminderLogs uses default limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchFeeReminderLogs();
    expect(mockGet).toHaveBeenCalledWith('/finance/fee-reminders/logs', { params: { ruleId: undefined, limit: 100 } });
  });

  it('fetchFeeReminderStats calls GET', async () => {
    const stats = { total_sent: 100, total_delivered: 95, total_failed: 5, delivery_rate: 95 };
    mockGet.mockResolvedValue({ data: stats });
    const result = await fetchFeeReminderStats();
    expect(mockGet).toHaveBeenCalledWith('/finance/fee-reminders/stats');
    expect(result.delivery_rate).toBe(95);
  });

  it('triggerFeeReminders calls POST with optional ruleId', async () => {
    mockPost.mockResolvedValue({ data: { triggered: 10, errors: 0 } });
    const result = await triggerFeeReminders('r1');
    expect(mockPost).toHaveBeenCalledWith('/finance/fee-reminders/trigger', { ruleId: 'r1' });
    expect(result.triggered).toBe(10);
  });

  it('triggerFeeReminders works without ruleId', async () => {
    mockPost.mockResolvedValue({ data: { triggered: 25, errors: 2 } });
    const result = await triggerFeeReminders();
    expect(mockPost).toHaveBeenCalledWith('/finance/fee-reminders/trigger', { ruleId: undefined });
    expect(result.errors).toBe(2);
  });
});

describe('Financial API — Message Templates', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchMessageTemplates calls GET without type filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 't1', name: 'Default' }] });
    const result = await fetchMessageTemplates();
    expect(mockGet).toHaveBeenCalledWith('/finance/message-templates', { params: undefined });
    expect(result).toHaveLength(1);
  });

  it('fetchMessageTemplates calls GET with type filter', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchMessageTemplates('sms');
    expect(mockGet).toHaveBeenCalledWith('/finance/message-templates', { params: { type: 'sms' } });
  });

  it('createMessageTemplate calls POST', async () => {
    const template = { name: 'New', type: 'email' as const, body: 'Hello', variables: ['name'], is_default: false };
    mockPost.mockResolvedValue({ data: { id: 't2', ...template } });
    const result = await createMessageTemplate(template);
    expect(mockPost).toHaveBeenCalledWith('/finance/message-templates', template);
    expect(result.id).toBe('t2');
  });

  it('updateMessageTemplate calls PATCH', async () => {
    mockPatch.mockResolvedValue({ data: { id: 't1', body: 'Updated body' } });
    const result = await updateMessageTemplate('t1', { body: 'Updated body' });
    expect(mockPatch).toHaveBeenCalledWith('/finance/message-templates/t1', { body: 'Updated body' });
    expect(result.body).toBe('Updated body');
  });

  it('deleteMessageTemplate calls DELETE', async () => {
    mockDelete.mockResolvedValue({});
    await deleteMessageTemplate('t1');
    expect(mockDelete).toHaveBeenCalledWith('/finance/message-templates/t1');
  });
});

describe('Financial API — Payment Plans', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchPaymentPlans calls GET without studentId', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPaymentPlans();
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-plans', { params: undefined });
  });

  it('fetchPaymentPlans calls GET with studentId', async () => {
    const plans = [{ id: 'pp1', total_amount: 5000 }];
    mockGet.mockResolvedValue({ data: plans });
    const result = await fetchPaymentPlans('s1');
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-plans', { params: { studentId: 's1' } });
    expect(result[0].total_amount).toBe(5000);
  });

  it('createPaymentPlan calls POST with a CreatePaymentPlanDto-shaped body', async () => {
    // camelCase keys only, and INV-MONEY-002: totalAmount is @IsExactMoney, so
    // it must leave as an exact decimal STRING (a JSON number 400s).
    const plan = {
      studentId: '11111111-1111-1111-1111-111111111111',
      totalAmount: '5000',
      installmentsCount: 3,
      frequency: 'monthly',
      startDate: '2026-01-15',
      currency: 'KES',
    };
    mockPost.mockResolvedValue({ data: { id: 'pp2', ...plan } });
    const result = await createPaymentPlan(plan);
    expect(mockPost).toHaveBeenCalledWith('/finance/payment-plans', {
      ...plan,
      totalAmount: '5000.00',
    });
    expect(result.id).toBe('pp2');
  });

  it('createPaymentPlan refuses a totalAmount that cannot be sent exactly', async () => {
    mockPost.mockClear();
    await expect(
      createPaymentPlan({
        studentId: '11111111-1111-1111-1111-111111111111',
        totalAmount: 0.1 + 0.2 as unknown as string,
        installmentsCount: 3,
        frequency: 'monthly',
        startDate: '2026-01-15',
        currency: 'KES',
      }),
    ).rejects.toThrow(/at most 2 decimal places/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('updatePaymentPlanProgress calls PATCH with installment index', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'pp1', status: 'active' } });
    const result = await updatePaymentPlanProgress('pp1', 0, 'paid');
    expect(mockPatch).toHaveBeenCalledWith('/finance/payment-plans/pp1/installments/0', { status: 'paid' });
    expect(result.id).toBe('pp1');
  });

  it('fetchPaymentPlansWithDetails calls GET', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'pp1', student: { first_name: 'John' } }] });
    const result = await fetchPaymentPlansWithDetails();
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-plans/detailed');
    expect(result[0].student.first_name).toBe('John');
  });

  it('fetchPaymentHistoryForTimeline hits the parent-scoped student route', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'ph1', amount: '100.25', currency: 'NGN' }],
      meta: { total: 2, limit: 5, hasMore: true, nextCursor: 'older' },
    });
    const result = await fetchPaymentHistoryForTimeline({ studentId: 's1', limit: 5 });
    // Must NOT call the non-existent admin-only /finance/payments/history.
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/payments', {
      params: { limit: 5 },
    });
    expect(result.data[0]).toMatchObject({ amount: '100.25', currency: 'NGN' });
    expect(result.meta).toMatchObject({ total: 2, hasMore: true, nextCursor: 'older' });
  });

  // INV-CONTRACT-004: backendApi has already unwrapped `{success,data}`. A raw
  // envelope here means the transport contract drifted and must not look empty.
  it('rejects a non-array payment-history response after transport unwrapping', async () => {
    mockGet.mockResolvedValue({ data: { success: true, data: [] } });
    await expect(fetchPaymentHistoryForTimeline({ studentId: 's1' }))
      .rejects.toThrow('Invalid payment-history page response');
  });

  it('fetchPaymentHistoryForTimeline forwards an invoice filter on the student route', async () => {
    mockGet.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
    await fetchPaymentHistoryForTimeline({
      studentId: 's1', invoiceId: 'inv-9', limit: 20, after: 'cursor-2',
    });
    expect(mockGet).toHaveBeenCalledWith('/finance/students/s1/payments', {
      params: { invoiceId: 'inv-9', limit: 20, after: 'cursor-2' },
    });
  });

  it('fetchPaymentHistoryForTimeline returns [] when no studentId/invoiceId given', async () => {
    const result = await fetchPaymentHistoryForTimeline({});
    expect(result).toEqual({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
    expect(mockGet).not.toHaveBeenCalled();
  });
});

describe('Financial API — Miscellaneous', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetchStudentsListBasic calls GET', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 's1', admission_number: 'A001' }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchStudentsListBasic();
    expect(mockGet).toHaveBeenCalledWith('/finance/students/list-basic', {
      params: { limit: 100 },
    });
    expect(result[0].admission_number).toBe('A001');
  });

  it('fetchStudentsListBasic reaches an invoice target after the first page', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 's-new', admission_number: 'A001' }],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'student-cursor' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 's-old', admission_number: 'A002' }],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    await expect(fetchStudentsListBasic()).resolves.toEqual([
      { id: 's-new', admission_number: 'A001' },
      { id: 's-old', admission_number: 'A002' },
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/students/list-basic', {
      params: { limit: 100, after: 'student-cursor' },
    });
  });

  it('checkDuplicatePayment returns data on match', async () => {
    const dup = { id: 'p1', amount: 500, status: 'completed' };
    mockGet.mockResolvedValue({ data: dup });
    const result = await checkDuplicatePayment('txn123', 'mpesa');
    expect(mockGet).toHaveBeenCalledWith('/finance/payments/check-duplicate', {
      params: { transactionId: 'txn123', paymentMethod: 'mpesa' },
    });
    expect(result).toEqual(dup);
  });

  // INV-TRUTH-001: this used to assert `result === null` on a failed lookup,
  // i.e. it certified that a 500/403 was reported to the caller as "no duplicate
  // exists" — the exact fail-open the duplicate-payment interlock must not have.
  // The failure is now propagated; see
  // src/tests/lib/api/financial/duplicate-payment-check.test.ts.
  it('checkDuplicatePayment propagates a failed lookup instead of answering null', async () => {
    mockGet.mockRejectedValue(new Error('not found'));
    await expect(checkDuplicatePayment('txn999', 'card')).rejects.toThrow('not found');
  });

  it('fetchFinancialReportByTerm calls GET with termId', async () => {
    const report = {
      totalExpected: 1000,
      totalCollected: 800,
      totalOutstanding: 200,
      collectionRate: '80.0',
      currency: 'KES',
      mixedCurrency: false,
      paidCount: 1,
      pendingCount: 0,
      overdueCount: 0,
      invoices: [{ id: 'invoice-1' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    };
    mockGet.mockResolvedValue({ data: report });
    const result = await fetchFinancialReportByTerm('term1');
    expect(mockGet).toHaveBeenCalledWith('/finance/reports/by-term', {
      params: { termId: 'term1', limit: 100 },
    });
    expect(result.totalExpected).toBe(1000);
    expect(result.meta).toMatchObject({ total: 1, complete: true });
  });

  it('fetchFinancialReportByTerm loads every stable detail page', async () => {
    const summary = {
      totalExpected: 300,
      totalCollected: 100,
      totalOutstanding: 200,
      collectionRate: '33.3',
      currency: 'KES',
      mixedCurrency: false,
      paidCount: 1,
      pendingCount: 1,
      overdueCount: 0,
    };
    mockGet
      .mockResolvedValueOnce({
        data: {
          ...summary,
          invoices: [{ id: 'invoice-new' }],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'invoice-cursor' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          ...summary,
          invoices: [{ id: 'invoice-old' }],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const result = await fetchFinancialReportByTerm('term1');

    expect(result.invoices.map((invoice) => invoice.id)).toEqual([
      'invoice-new',
      'invoice-old',
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/reports/by-term', {
      params: { termId: 'term1', limit: 100, after: 'invoice-cursor' },
    });
  });

  it('fetchAcademicYears calls the tenant-scoped endpoint without a fake school filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ay1', name: '2025/2026' }] });
    const result = await fetchAcademicYears();
    expect(mockGet).toHaveBeenCalledWith('/academic/years');
    expect(result[0].name).toBe('2025/2026');
  });

  it('fetchFinanceSummaryStats calls GET', async () => {
    const stats = { totalRevenue: 50000, totalPending: 10000, paidCount: 40 };
    mockGet.mockResolvedValue({ data: stats });
    const result = await fetchFinanceSummaryStats();
    expect(mockGet).toHaveBeenCalledWith('/finance/summary-stats');
    expect(result.totalRevenue).toBe(50000);
  });
});
