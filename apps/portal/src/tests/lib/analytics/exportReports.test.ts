import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/utils/download', () => ({
  downloadText: vi.fn(),
  downloadDayLabel: () => '2026-11-20',
}));

vi.mock('@/lib/api/analytics', () => ({
  getOnboardingFunnelData: vi.fn(),
  fetchEngagementMetrics: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentAnalytics: vi.fn(),
}));

import { downloadText } from '@/lib/utils/download';
import * as analyticsApi from '@/lib/api/analytics';
import { fetchPaymentAnalytics } from '@/lib/api/financial';
import {
  buildFunnelCsv,
  buildEngagementCsv,
  buildPaymentCsv,
  exportFunnelReport,
  exportEngagementReport,
  exportPaymentReport,
} from '@/lib/analytics/exportReports';

const funnelData = {
  total_started: 100,
  overall_completion_rate: 62.5,
  avg_completion_time: 900,
  step_completion: [
    { step_name: 'signup', step_order: 1, completed: 100, abandoned: 0, avg_time_spent: 60, conversion_rate: 100 },
    { step_name: 'verify', step_order: 2, completed: 80, abandoned: 20, avg_time_spent: 120, conversion_rate: 80 },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('analytics CSV builders', () => {
  it('builds a funnel CSV with a header row and one row per step', () => {
    const csv = buildFunnelCsv(funnelData);
    const lines = csv.replace(/^\uFEFF/, '').split('\n');
    expect(lines[0]).toBe('Step,Order,Completed,Abandoned,Avg Time (s),Conversion Rate (%)');
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe('verify,2,80,20,120,80');
  });

  it('neutralizes spreadsheet formula injection in cell values', () => {
    const csv = buildFunnelCsv({
      ...funnelData,
      step_completion: [
        { step_name: '=cmd()', step_order: 1, completed: 1, abandoned: 0, avg_time_spent: 0, conversion_rate: 0 },
      ],
    });
    expect(csv).toContain("'=cmd()");
  });

  it('builds engagement and payment CSVs from real data shapes', () => {
    const eng = buildEngagementCsv({ logins: 10, assignmentSubmissions: 8, period: '30d' });
    expect(eng).toContain('Period,Login Events,Assignment Submissions,Tracked Events');
    expect(eng).toContain('30d,10,8,18');

    const pay = buildPaymentCsv({
      currency: 'KES',
      total_collected: '0.00', total_pending: '0.00', total_overdue: '0.00', collection_rate: 0, avg_payment_time_days: 0,
      payment_method_breakdown: [{ method: 'M-Pesa', amount: '5000.00', count: 12 }],
    });
    expect(pay).toContain('Payment Method,Currency,Amount,Transaction Count');
    expect(pay).toContain('M-Pesa,KES,5000.00,12');
  });
});

describe('report exporters', () => {
  it('exportFunnelReport downloads a CSV when data exists', async () => {
    vi.mocked(analyticsApi.getOnboardingFunnelData).mockResolvedValue(funnelData);
    await exportFunnelReport('tenant-1', new Date('2026-06-01'), new Date('2026-06-30'));
    expect(downloadText).toHaveBeenCalledTimes(1);
    const [content, filename, mime] = vi.mocked(downloadText).mock.calls[0];
    expect(content).toContain('Step,Order');
    expect(filename).toMatch(/^onboarding-funnel-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(mime).toBe('text/csv');
  });

  it('exportFunnelReport throws (and does not download) when no data', async () => {
    vi.mocked(analyticsApi.getOnboardingFunnelData).mockResolvedValue(null);
    await expect(
      exportFunnelReport('tenant-1', new Date(), new Date()),
    ).rejects.toThrow(/no onboarding funnel data/i);
    expect(downloadText).not.toHaveBeenCalled();
  });

  it('exportEngagementReport exports the canonical summary response', async () => {
    vi.mocked(analyticsApi.fetchEngagementMetrics).mockResolvedValue({ logins: 2, assignmentSubmissions: 3, period: '30d' });
    await exportEngagementReport(30);
    expect(downloadText).toHaveBeenCalledWith(expect.stringContaining('30d,2,3,5'), expect.stringMatching(/^user-engagement-/), 'text/csv');
  });

  it('exportPaymentReport downloads a CSV', async () => {
    vi.mocked(fetchPaymentAnalytics).mockResolvedValue({
      currency: 'USD',
      total_collected: '0.00', total_pending: '0.00', total_overdue: '0.00', collection_rate: 0, avg_payment_time_days: 0,
      payment_method_breakdown: [{ method: 'Card', amount: '100.00', count: 1 }],
    });
    await exportPaymentReport();
    expect(downloadText).toHaveBeenCalledTimes(1);
    expect(vi.mocked(downloadText).mock.calls[0][1]).toMatch(/^payment-report-/);
  });
});
