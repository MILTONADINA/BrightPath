/**
 * US-87.11 Reports are exact, suppressed for small cohorts and never falsely
 * complete (BP-BLUEPRINT-0576-AC-001). Written, not run (owner order 2026-11-10).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));

import ExamReportsPage from '../ExamReportsPage';
import { formatReportCell, isReportComplete, SUPPRESSED_TEXT } from '../report-format';

describe('US-87.11 exam reports', () => {
  it('renders a suppressed cell as "Suppressed (small group)" and never its value', () => {
    expect(formatReportCell({ value: null, suppressed: true })).toBe(SUPPRESSED_TEXT);
    expect(formatReportCell({ value: 3, suppressed: true })).toBe(SUPPRESSED_TEXT);
    expect(formatReportCell({ value: 12, suppressed: false })).toBe('12');
  });

  it('labels a report complete only when the backend says complete', () => {
    expect(isReportComplete({ completeness: 'complete' })).toBe(true);
    expect(isReportComplete({ completeness: 'page_only' })).toBe(false);
  });

  it('shows scope, source version, denominator and a partial banner for a page-only report', async () => {
    get.mockResolvedValueOnce({
      data: {
        report_kind: 'registration',
        scope: { tenant_id: 't', level: 'tenant' },
        source_version: { watermark: '2026-11-12T09:00:00.000Z', suppression_policy_version: 2 },
        denominator: 40,
        completeness: 'page_only',
        suppression: { min_cohort_size: 5 },
        rows: [
          { status: 'APPROVED', count: { value: 36, suppressed: false } },
          { status: 'REFUSED', count: { value: null, suppressed: true } },
        ],
      },
    });
    render(<ExamReportsPage />);
    expect(await screen.findByText('Partial report')).toBeInTheDocument();
    expect(screen.queryByText('Complete report')).toBeNull();
    expect(screen.getByText(/Denominator: 40/)).toBeInTheDocument();
    expect(screen.getByText(/Suppression policy/)).toBeInTheDocument();
    expect(screen.getByText(SUPPRESSED_TEXT)).toBeInTheDocument();
  });

  it('shows the non-disclosing denied notice on 403', async () => {
    get.mockRejectedValueOnce(
      Object.assign(new Error('forbidden'), {
        isAxiosError: true,
        response: { status: 403, data: { error: { code: 'FORBIDDEN' } }, headers: { 'x-request-id': 'req-1' } },
      }),
    );
    render(<ExamReportsPage />);
    expect(await screen.findByText('Access denied')).toBeInTheDocument();
  });
});
