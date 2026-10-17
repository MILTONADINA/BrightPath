import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get },
}));

import { fetchPaymentAnalytics } from '@/lib/api/financial/payment-analytics';
import {
  fetchAvgInvoice,
  fetchCollectionRate,
  fetchMRR,
  fetchMonthlyRevenueTrend,
  fetchPaymentMethodDistribution,
} from '@/lib/api/financial/subscriptions';
import { fetchFinanceSummaryStats } from '@/lib/api/financial/invoices';

const validPayment = {
  currency: 'KES',
  total_collected: '80.00',
  total_pending: '20.00',
  total_overdue: '10.00',
  collection_rate: 80,
  avg_payment_time_days: 2.5,
  payment_method_breakdown: [
    { method: 'mpesa', amount: '80.00', count: 1 },
  ],
};

describe('authoritative finance response boundaries', () => {
  beforeEach(() => get.mockReset());

  it.each([
    ['missing fields', {}],
    [
      'method sum contradicts collected total',
      {
        ...validPayment,
        payment_method_breakdown: [
          { method: 'mpesa', amount: '79.99', count: 1 },
        ],
      },
    ],
    ['rate contradicts exact totals', { ...validPayment, collection_rate: 90 }],
    ['overdue exceeds outstanding', { ...validPayment, total_overdue: '21.00' }],
  ])('rejects malformed payment analytics: %s', async (_label, payload) => {
    get.mockResolvedValue({ data: payload });
    await expect(fetchPaymentAnalytics()).rejects.toThrow(
      'Invalid payment analytics response',
    );
  });

  it('rejects an MRR growth percentage that contradicts its exact totals', async () => {
    get.mockResolvedValue({
      data: {
        currency: 'KES',
        current_mrr: '125.00',
        previous_mrr: '100.00',
        growth_percentage: 24,
      },
    });
    await expect(fetchMRR()).rejects.toThrow('Invalid MRR response');
  });

  it.each([
    [
      'impossible counts',
      [{ month: '2026-01', currency: 'KES', revenue: '1.00', invoice_count: 2, paid_count: 1 }],
    ],
    [
      'mixed currencies',
      [
        { month: '2026-01', currency: 'KES', revenue: '1.00', invoice_count: 1, paid_count: 1 },
        { month: '2026-02', currency: 'NGN', revenue: '2.00', invoice_count: 1, paid_count: 1 },
      ],
    ],
  ])('rejects a malformed monthly series: %s', async (_label, payload) => {
    get.mockResolvedValue({ data: payload });
    await expect(fetchMonthlyRevenueTrend()).rejects.toThrow(
      'Invalid monthly revenue response',
    );
  });

  it('rejects a finance summary whose duplicate outstanding fields disagree', async () => {
    get.mockResolvedValue({
      data: {
        currency: 'KES',
        totalRevenue: '100.00',
        totalPending: '20.00',
        totalOutstanding: '19.99',
        paidCount: 1,
        pendingCount: 1,
        overdueCount: 0,
      },
    });
    await expect(fetchFinanceSummaryStats()).rejects.toThrow(
      'Invalid finance summary response',
    );
  });

  it.each([
    ['missing fields', {}],
    ['numeric money', { currency: 'KES', average_amount: 1, median_amount: '1.00', total_invoices: 1 }],
    ['nonzero empty cohort', { currency: 'KES', average_amount: '1.00', median_amount: '0.00', total_invoices: 0 }],
    ['data without authority', { currency: null, average_amount: '1.00', median_amount: '1.00', total_invoices: 1 }],
  ])('rejects malformed average-invoice analytics: %s', async (_label, payload) => {
    get.mockResolvedValue({ data: payload });
    await expect(fetchAvgInvoice()).rejects.toThrow(
      'Invalid average invoice response',
    );
  });

  it.each([
    ['collected exceeds invoiced', { currency: 'KES', collection_rate: 110, total_invoiced: '100.00', total_collected: '110.00' }],
    ['rate contradicts exact totals', { currency: 'KES', collection_rate: 80, total_invoiced: '100.00', total_collected: '75.00' }],
    ['numeric money', { currency: 'KES', collection_rate: 50, total_invoiced: 100, total_collected: '50.00' }],
  ])('rejects malformed collection-rate analytics: %s', async (_label, payload) => {
    get.mockResolvedValue({ data: payload });
    await expect(fetchCollectionRate()).rejects.toThrow(
      'Invalid collection rate response',
    );
  });

  it.each([
    ['percentage contradicts exact method totals', [
      { method: 'cash', currency: 'KES', count: 1, total_amount: '25.00', percentage: 50 },
      { method: 'mpesa', currency: 'KES', count: 1, total_amount: '75.00', percentage: 50 },
    ]],
    ['mixed currencies', [
      { method: 'cash', currency: 'KES', count: 1, total_amount: '1.00', percentage: 50 },
      { method: 'mpesa', currency: 'USD', count: 1, total_amount: '1.00', percentage: 50 },
    ]],
    ['duplicate methods', [
      { method: 'cash', currency: 'KES', count: 1, total_amount: '1.00', percentage: 50 },
      { method: 'cash', currency: 'KES', count: 1, total_amount: '1.00', percentage: 50 },
    ]],
  ])('rejects malformed payment-method analytics: %s', async (_label, payload) => {
    get.mockResolvedValue({ data: payload });
    await expect(fetchPaymentMethodDistribution()).rejects.toThrow(
      'Invalid payment method distribution response',
    );
  });
});
