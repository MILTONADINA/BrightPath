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
  const generation = 'fedcba9876543210fedcba9876543210';
  const reminderRule = (overrides: Record<string, unknown> = {}) => ({
    id: '11111111-1111-1111-1111-111111111111',
    tenant_id: '22222222-2222-2222-2222-222222222222',
    name: 'Before Due',
    trigger_type: 'before_due',
    days_offset: 3,
    channels: ['sms'],
    is_enabled: true,
    created_at: '2026-08-25T00:00:00.000Z',
    ...overrides,
  });

  beforeEach(() => vi.clearAllMocks());

  // ========== Fee Reminder Rules ==========

  it('fetchFeeReminderRules calls GET /finance/fee-reminders/rules', async () => {
    const rules = [reminderRule()];
    const page = { data: rules, meta: { total: 501, activeTotal: 400, limit: 100, hasMore: true, nextCursor: 'older-100', generation } };
    mockGet.mockResolvedValue({ data: page });
    const result = await fetchFeeReminderRules();
    expect(mockGet).toHaveBeenCalledWith('/finance/fee-reminders/rules', { params: { limit: 100 } });
    expect(result).toEqual(page);
  });

  it('fetchFeeReminderRules forwards the opaque continuation beyond rule 500', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 501, activeTotal: 400, limit: 100, hasMore: false, nextCursor: null, generation } } });
    await fetchFeeReminderRules({ limit: 100, after: 'older-500' });
    expect(mockGet).toHaveBeenCalledWith('/finance/fee-reminders/rules', {
      params: { limit: 100, after: 'older-500' },
    });
  });

  it('rejects hasMore without a usable reminder cursor instead of treating it as EOF', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [reminderRule()],
        meta: { total: 2, activeTotal: 1, limit: 1, hasMore: true, nextCursor: null, generation },
      },
    });

    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );
  });

  it('requires authoritative activeTotal metadata', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );
  });

  it.each([
    ['row identity', { id: 'r1' }],
    ['tenant identity', { tenant_id: undefined }],
    ['name', { name: '' }],
    ['trigger', { trigger_type: 'whenever' }],
    ['days', { days_offset: 366 }],
    ['channels', { channels: ['push'] }],
    ['enabled flag', { is_enabled: 'yes' }],
    ['created date', { created_at: 'yesterday' }],
  ])('rejects a malformed full reminder-rule DTO field (%s)', async (_label, override) => {
    mockGet.mockResolvedValue({
      data: {
        data: [reminderRule(override)],
        meta: { total: 1, activeTotal: 1, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );
  });

  it('rejects a reminder page longer than its declared limit or total', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          reminderRule(),
          reminderRule({ id: '33333333-3333-3333-3333-333333333333' }),
        ],
        meta: { total: 1, activeTotal: 1, limit: 1, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );
  });

  it('rejects duplicate identities within a terminal first reminder page', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [reminderRule(), reminderRule()],
        meta: { total: 2, activeTotal: 2, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });

    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );
  });

  it('rejects reminder false EOF and a cursor attached to EOF', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [reminderRule()],
        meta: { total: 2, activeTotal: 1, limit: 100, hasMore: false, nextCursor: null, generation },
      },
    });
    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );

    mockGet.mockResolvedValueOnce({
      data: {
        data: [reminderRule()],
        meta: { total: 1, activeTotal: 1, limit: 100, hasMore: false, nextCursor: 'forged', generation },
      },
    });
    await expect(fetchFeeReminderRules()).rejects.toThrow(
      'Invalid fee-reminder rules page response',
    );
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

  it('fetchMessageTemplates calls GET without type filter, as one bounded page', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 't1', name: 'Default' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } },
    });
    const result = await fetchMessageTemplates();
    expect(mockGet).toHaveBeenCalledWith('/finance/message-templates', { params: { limit: 100 } });
    expect(result.data).toHaveLength(1);
  });

  it('fetchMessageTemplates calls GET with type filter', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    await fetchMessageTemplates('sms');
    expect(mockGet).toHaveBeenCalledWith('/finance/message-templates', { params: { type: 'sms', limit: 100 } });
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
  const planId = '11111111-1111-1111-1111-111111111111';
  const tenantId = '44444444-4444-4444-4444-444444444444';
  const studentId = '55555555-5555-4555-8555-555555555555';
  const installmentId = '22222222-2222-2222-2222-222222222222';
  const secondInstallmentId = '33333333-3333-3333-3333-333333333333';
  const thirdInstallmentId = '66666666-6666-4666-8666-666666666666';
  const detailedPlan = (overrides: Record<string, unknown> = {}) => ({
    id: planId,
    total_amount: '1000.00',
    currency: 'KES',
    status: 'active',
    student: { first_name: 'John', last_name: 'Doe', admission_number: 'S-1' },
    installments: [{
      id: installmentId,
      amount: '500.00',
      currency: 'KES',
      due_date: '2026-01-01',
      status: 'pending',
      paid_date: null,
    }, {
      id: secondInstallmentId,
      amount: '500.00',
      currency: 'KES',
      due_date: '2026-02-01',
      status: 'pending',
      paid_date: null,
    }],
    ...overrides,
  });
  const summaryPlan = (overrides: Record<string, unknown> = {}) => ({
    id: planId,
    tenant_id: tenantId,
    student_id: studentId,
    total_amount: '5000.00',
    currency: 'KES',
    installments: 3,
    frequency: 'monthly',
    status: 'active',
    payment_schedule: [{
      id: installmentId,
      installment_number: 1,
      due_date: '2026-01-01',
      amount: '1666.67',
      status: 'pending',
    }, {
      id: secondInstallmentId,
      installment_number: 2,
      due_date: '2026-02-01',
      amount: '1666.67',
      status: 'paid',
    }, {
      id: thirdInstallmentId,
      installment_number: 3,
      due_date: '2026-03-01',
      amount: '1666.66',
      status: 'overdue',
    }],
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  });

  beforeEach(() => vi.clearAllMocks());

  it('fetchPaymentPlans calls GET without studentId', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPaymentPlans();
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-plans', { params: undefined });
  });

  it('fetchPaymentPlans calls GET with studentId', async () => {
    const plans = [summaryPlan()];
    mockGet.mockResolvedValue({ data: plans });
    const result = await fetchPaymentPlans(studentId);
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-plans', { params: { studentId } });
    expect(result[0]).toEqual({
      id: planId,
      tenant_id: tenantId,
      student_id: studentId,
      total_amount: '5000.00',
      currency: 'KES',
      installments: 3,
      frequency: 'monthly',
      status: 'active',
      payment_schedule: plans[0].payment_schedule,
      created_at: '2026-01-01T00:00:00.000Z',
    });
    expect(result[0].payment_schedule).toHaveLength(3);
  });

  it.each([
    ['non-array response', {}],
    ['row identity', [summaryPlan({ id: 'pp1' })]],
    ['numeric money', [summaryPlan({ total_amount: 5000 })]],
    ['currency', [summaryPlan({ currency: undefined })]],
    ['installment count', [summaryPlan({ installments: 0 })]],
    ['frequency', [summaryPlan({ frequency: 'daily' })]],
    ['status', [summaryPlan({ status: 'paused' })]],
    ['requested student identity', [summaryPlan({ student_id: tenantId })]],
    ['created date', [summaryPlan({ created_at: 'today' })]],
    ['schedule length', [summaryPlan({ payment_schedule: [] })]],
    ['schedule total', [summaryPlan({ payment_schedule: [
      { id: installmentId, installment_number: 1, due_date: '2026-01-01', amount: '1666.67', status: 'pending' },
      { id: secondInstallmentId, installment_number: 2, due_date: '2026-02-01', amount: '1666.67', status: 'paid' },
      { id: thirdInstallmentId, installment_number: 3, due_date: '2026-03-01', amount: '1.00', status: 'overdue' },
    ] })]],
    ['schedule identity', [summaryPlan({ payment_schedule: [
      { id: installmentId, installment_number: 1, due_date: '2026-01-01', amount: '1666.67', status: 'pending' },
      { id: installmentId, installment_number: 2, due_date: '2026-02-01', amount: '1666.67', status: 'paid' },
      { id: thirdInstallmentId, installment_number: 3, due_date: '2026-03-01', amount: '1666.66', status: 'overdue' },
    ] })]],
    ['schedule ordinal', [summaryPlan({ payment_schedule: [
      { id: installmentId, installment_number: 1, due_date: '2026-01-01', amount: '1666.67', status: 'pending' },
      { id: secondInstallmentId, installment_number: 3, due_date: '2026-02-01', amount: '1666.67', status: 'paid' },
      { id: thirdInstallmentId, installment_number: 2, due_date: '2026-03-01', amount: '1666.66', status: 'overdue' },
    ] })]],
    ['schedule date', [summaryPlan({ payment_schedule: [
      { id: installmentId, installment_number: 1, due_date: 'tomorrow', amount: '1666.67', status: 'pending' },
      { id: secondInstallmentId, installment_number: 2, due_date: '2026-02-01', amount: '1666.67', status: 'paid' },
      { id: thirdInstallmentId, installment_number: 3, due_date: '2026-03-01', amount: '1666.66', status: 'overdue' },
    ] })]],
    ['schedule status', [summaryPlan({ payment_schedule: [
      { id: installmentId, installment_number: 1, due_date: '2026-01-01', amount: '1666.67', status: 'waived' },
      { id: secondInstallmentId, installment_number: 2, due_date: '2026-02-01', amount: '1666.67', status: 'paid' },
      { id: thirdInstallmentId, installment_number: 3, due_date: '2026-03-01', amount: '1666.66', status: 'overdue' },
    ] })]],
  ])('rejects a malformed payment-plan summary (%s)', async (_label, response) => {
    mockGet.mockResolvedValue({ data: response });
    await expect(fetchPaymentPlans(studentId)).rejects.toThrow(
      'Invalid payment-plan summary response',
    );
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
    mockGet.mockResolvedValue({ data: {
      data: [{
        ...detailedPlan(),
      }],
      meta: {
        total: 1,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: { active: 1 },
      },
    } });
    const result = await fetchPaymentPlansWithDetails();
    expect(mockGet).toHaveBeenCalledWith('/finance/payment-plans/detailed', { params: { limit: 20 } });
    expect(result.data[0].student.first_name).toBe('John');
    expect(result.meta.generation).toBe('0123456789abcdef0123456789abcdef');
  });

  it('preserves an authoritative empty terminal detailed-plan page', async () => {
    mockGet.mockResolvedValue({ data: {
      data: [],
      meta: {
        total: 0,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: {},
      },
    } });

    await expect(fetchPaymentPlansWithDetails()).resolves.toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: {},
      },
    });
  });

  it.each([
    ['plan total', { total_amount: 1000, installmentAmount: '500.00' }],
    ['installment amount', { total_amount: '1000.00', installmentAmount: 500 }],
  ])('rejects a non-string exact-money field in the detailed page (%s)', async (_label, money) => {
    mockGet.mockResolvedValue({ data: {
      data: [{
        ...detailedPlan({
          total_amount: money.total_amount,
          installments: [{
            id: installmentId,
            amount: money.installmentAmount,
            due_date: '2026-01-01',
            status: 'pending',
            paid_date: null,
          }],
        }),
      }],
      meta: {
        total: 1,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: { active: 1 },
      },
    } });

    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
  });

  it('rejects a detailed page without the required generation token', async () => {
    mockGet.mockResolvedValue({ data: {
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null, statusCounts: {} },
    } });

    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
  });

  it('rejects an empty continuation that claims another detailed-plan page', async () => {
    mockGet.mockResolvedValue({ data: {
      data: [],
      meta: {
        total: 2,
        limit: 20,
        hasMore: true,
        nextCursor: 'another-plan-page',
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: { active: 2 },
      },
    } });

    await expect(fetchPaymentPlansWithDetails({ after: 'current-plan-page' })).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
  });

  it.each([
    ['plan identity', { id: 'pp1' }],
    ['currency', { currency: 'kes' }],
    ['status', { status: '' }],
    ['student DTO', { student: { first_name: 'John', last_name: 'Doe' } }],
    ['installment date', { installments: [{ id: installmentId, amount: '500.00', due_date: '2026-02-30', status: 'pending', paid_date: null }] }],
    ['installment status', { installments: [
      { id: installmentId, amount: '500.00', due_date: '2026-01-01', status: 'waived', paid_date: null },
      { id: secondInstallmentId, amount: '500.00', due_date: '2026-02-01', status: 'pending', paid_date: null },
    ] }],
    ['paid installment without paid date', { installments: [
      { id: installmentId, amount: '500.00', due_date: '2026-01-01', status: 'paid', paid_date: null },
      { id: secondInstallmentId, amount: '500.00', due_date: '2026-02-01', status: 'pending', paid_date: null },
    ] }],
    ['pending installment with paid date', { installments: [
      { id: installmentId, amount: '500.00', due_date: '2026-01-01', status: 'pending', paid_date: '2026-01-01' },
      { id: secondInstallmentId, amount: '500.00', due_date: '2026-02-01', status: 'pending', paid_date: null },
    ] }],
    ['duplicate installment identity', { installments: [
      { id: installmentId, amount: '500.00', due_date: '2026-01-01', status: 'pending', paid_date: null },
      { id: installmentId, amount: '500.00', due_date: '2026-02-01', status: 'pending', paid_date: null },
    ] }],
    ['installments do not sum to plan total', { installments: [
      { id: installmentId, amount: '400.00', due_date: '2026-01-01', status: 'pending', paid_date: null },
      { id: secondInstallmentId, amount: '500.00', due_date: '2026-02-01', status: 'pending', paid_date: null },
    ] }],
  ])('rejects a malformed full detailed-plan DTO field (%s)', async (_label, override) => {
    mockGet.mockResolvedValue({ data: {
      data: [detailedPlan(override)],
      meta: {
        total: 1,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: { active: 1 },
      },
    } });

    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
  });

  it('rejects a detailed-plan page longer than its declared limit or total', async () => {
    mockGet.mockResolvedValue({ data: {
      data: [
        detailedPlan(),
        detailedPlan({ id: '33333333-3333-3333-3333-333333333333' }),
      ],
      meta: {
        total: 1,
        limit: 1,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: { active: 1 },
      },
    } });

    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
  });

  it('rejects duplicate identities within a terminal first detailed-plan page', async () => {
    mockGet.mockResolvedValue({ data: {
      data: [detailedPlan(), detailedPlan()],
      meta: {
        total: 2,
        limit: 20,
        hasMore: false,
        nextCursor: null,
        generation: '0123456789abcdef0123456789abcdef',
        statusCounts: { active: 2 },
      },
    } });

    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
  });

  it('rejects detailed-plan false EOF and a cursor attached to EOF', async () => {
    const meta = {
      total: 2,
      limit: 20,
      hasMore: false,
      nextCursor: null,
      generation: '0123456789abcdef0123456789abcdef',
      statusCounts: { active: 2 },
    };
    mockGet.mockResolvedValueOnce({ data: { data: [detailedPlan()], meta } });
    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );

    mockGet.mockResolvedValueOnce({ data: {
      data: [detailedPlan()],
      meta: {
        ...meta,
        total: 1,
        statusCounts: { active: 1 },
        nextCursor: 'forged',
      },
    } });
    await expect(fetchPaymentPlansWithDetails()).rejects.toThrow(
      'Invalid detailed payment-plan page response',
    );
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
      totalExpected: '1000.00',
      totalCollected: '800.00',
      totalOutstanding: '200.00',
      collectionRate: '80.0',
      currency: 'KES',
      mixedCurrency: false,
      currencyTotals: [{ currency: 'KES', totalExpected: '1000.00', totalCollected: '800.00', totalOutstanding: '200.00', collectionRate: '80.0' }],
      paidCount: 0,
      pendingCount: 1,
      overdueCount: 0,
      invoices: [{ id: '11111111-1111-4111-8111-111111111111', invoice_number: 'INV-1', total_amount: '1000.00', amount_paid: '800.00', currency: 'KES', status: 'partial', due_date: '2026-08-31', student_name: 'Ada Lovelace', admission_number: 'BP-1' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null, generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
    };
    mockGet.mockResolvedValue({ data: report });
    const result = await fetchFinancialReportByTerm('term1');
    expect(mockGet).toHaveBeenCalledWith('/finance/reports/by-term', {
      params: { termId: 'term1', limit: 100 },
    });
    expect(result.totalExpected).toBe('1000.00');
    expect(result.meta).toMatchObject({ total: 1, complete: true });
  });

  it('fetchFinancialReportByTerm loads every stable detail page', async () => {
    const summary = {
      totalExpected: '300.00',
      totalCollected: '100.00',
      totalOutstanding: '200.00',
      collectionRate: '33.3',
      currency: 'KES',
      mixedCurrency: false,
      currencyTotals: [{ currency: 'KES', totalExpected: '300.00', totalCollected: '100.00', totalOutstanding: '200.00', collectionRate: '33.3' }],
      paidCount: 0,
      pendingCount: 2,
      overdueCount: 0,
    };
    mockGet
      .mockResolvedValueOnce({
        data: {
          ...summary,
          invoices: [{ id: '22222222-2222-4222-8222-222222222222', invoice_number: 'INV-2', total_amount: '100.00', amount_paid: '50.00', currency: 'KES', status: 'partial', due_date: '2026-08-31', student_name: 'Ada Lovelace', admission_number: 'BP-2' }],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'invoice-cursor', generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          ...summary,
          invoices: [{ id: '33333333-3333-4333-8333-333333333333', invoice_number: 'INV-3', total_amount: '200.00', amount_paid: '50.00', currency: 'KES', status: 'partial', due_date: '2026-08-31', student_name: 'Grace Hopper', admission_number: 'BP-3' }],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null, generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
        },
      });

    const result = await fetchFinancialReportByTerm('term1');

    expect(result.invoices.map((invoice) => invoice.id)).toEqual([
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
    ]);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/finance/reports/by-term', {
      params: { termId: 'term1', limit: 100, after: 'invoice-cursor' },
    });
  });

  it('rejects equal-summary pages from different report generations', async () => {
    const summary = {
      totalExpected: '200.00', totalCollected: '100.00', totalOutstanding: '100.00',
      collectionRate: '50.0', currency: 'KES', mixedCurrency: false,
      currencyTotals: [{ currency: 'KES', totalExpected: '200.00', totalCollected: '100.00', totalOutstanding: '100.00', collectionRate: '50.0' }],
      paidCount: 0, pendingCount: 2, overdueCount: 0,
    };
    mockGet
      .mockResolvedValueOnce({ data: { ...summary, invoices: [{ id: '44444444-4444-4444-8444-444444444444', invoice_number: 'INV-4', total_amount: '100.00', amount_paid: '50.00', currency: 'KES', status: 'partial', due_date: '2026-08-31', student_name: 'Ada Lovelace', admission_number: 'BP-4' }], meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'next', generation: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' } } })
      .mockResolvedValueOnce({ data: { ...summary, invoices: [{ id: '55555555-5555-4555-8555-555555555555', invoice_number: 'INV-5', total_amount: '100.00', amount_paid: '50.00', currency: 'KES', status: 'partial', due_date: '2026-08-31', student_name: 'Grace Hopper', admission_number: 'BP-5' }], meta: { total: 2, limit: 1, hasMore: false, nextCursor: null, generation: 'cccccccccccccccccccccccccccccccc' } } });
    await expect(fetchFinancialReportByTerm('term1')).rejects.toThrow(/changed/);
  });

  it('fetchAcademicYears calls the tenant-scoped endpoint without a fake school filter', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ay1', name: '2025/2026' }] });
    const result = await fetchAcademicYears();
    expect(mockGet).toHaveBeenCalledWith('/academic/years');
    expect(result[0].name).toBe('2025/2026');
  });

  it('fetchFinanceSummaryStats calls GET', async () => {
    const stats = {
      currency: 'KES', totalRevenue: '50000.00', totalPending: '10000.00',
      totalOutstanding: '10000.00', paidCount: 40, pendingCount: 3,
      overdueCount: 2,
    };
    mockGet.mockResolvedValue({ data: stats });
    const result = await fetchFinanceSummaryStats();
    expect(mockGet).toHaveBeenCalledWith('/finance/summary-stats');
    expect(result.totalRevenue).toBe('50000.00');
  });
});
