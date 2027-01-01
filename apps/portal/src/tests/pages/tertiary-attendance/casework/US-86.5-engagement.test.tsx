/**
 * US-86.5 (BP-BLUEPRINT-0538-AC-001): engagement inference is separate,
 * approved and contestable. The panel stays "not available" without an
 * approved model or a published output, renders only minimum-cohort
 * published output with source completeness, counts suppressed output as
 * sent for human review, and never labels an academic consequence.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

import { EngagementPanel } from '@/pages/tertiary-attendance/casework';
import { caseworkApi } from '@/lib/api/tertiary-attendance-casework-api';
import { UUID, apiError, emptyMeta, fill } from './casework-test-utils';

const published = {
  id: 'e1', cohort_key: 'CS-101-A', cohort_size: 40, source_complete: true, published: true,
  indicator: { suggestion: 'check in about recent sessions' }, interpretation: 'Fewer recorded sessions than the group pattern.',
  suppression: null, human_review: false, contestation_state: 'NONE',
};
const suppressed = {
  id: 'e2', cohort_key: 'CS-101-B', cohort_size: 4, source_complete: true, published: false,
  indicator: null, interpretation: null, suppression: 'below_minimum_cohort', human_review: true, contestation_state: 'NONE',
};
const approvedModel = { model_version: 'v3', purpose: 'learner support outreach' };

function load() {
  fill('Approved model version', UUID.a);
  fireEvent.click(screen.getByRole('button', { name: 'Show suggestions' }));
}

describe('US-86.5 engagement panel', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('caps the page size at 100 and passes the approved model version', async () => {
    get.mockResolvedValue({ data: { model: null, data: [], meta: emptyMeta, decides_academic_consequence: false } });
    await caseworkApi.engagement({ model_rule_id: UUID.a, limit: 500 });
    expect(get).toHaveBeenCalledWith('/tertiary/analytics/engagement', { params: { model_rule_id: UUID.a, limit: 100 } });
  });

  it('shows "not available" when no approved model backs the output', async () => {
    get.mockResolvedValue({ data: { model: null, data: [published], meta: emptyMeta, decides_academic_consequence: false } });
    render(<EngagementPanel />);
    load();
    expect(await screen.findByTestId('engagement-not-available')).toBeInTheDocument();
    expect(screen.queryByTestId('engagement-item-e1')).not.toBeInTheDocument();
  });

  it('shows "not available" when every output is suppressed', async () => {
    get.mockResolvedValue({ data: { model: approvedModel, data: [suppressed], meta: emptyMeta, decides_academic_consequence: false } });
    render(<EngagementPanel />);
    load();
    expect(await screen.findByTestId('engagement-not-available')).toBeInTheDocument();
    expect(screen.getByTestId('engagement-withheld')).toHaveTextContent('1 group(s) withheld and sent for human review.');
  });

  it('renders only published minimum-cohort output with source completeness and a contest action', async () => {
    get.mockResolvedValue({
      data: { model: approvedModel, data: [published, suppressed], meta: emptyMeta, decides_academic_consequence: false },
    });
    render(<EngagementPanel />);
    load();
    expect(await screen.findByTestId('engagement-item-e1')).toBeInTheDocument();
    expect(screen.queryByTestId('engagement-item-e2')).not.toBeInTheDocument();
    expect(screen.getByText('Source records complete')).toBeInTheDocument();
    expect(screen.getByText(/never decide anything about a learner/)).toBeInTheDocument();
    const contest = screen.getByRole('button', { name: 'Contest this' });
    expect(contest).toBeDisabled();
    expect(document.body.textContent).not.toMatch(/\b(ineligible|eligible|barred|at risk of failing|exclusion)\b/i);
  });

  it('enables the contest action only when a host passes a handler', async () => {
    const onContest = vi.fn();
    get.mockResolvedValue({ data: { model: approvedModel, data: [published], meta: emptyMeta, decides_academic_consequence: false } });
    render(<EngagementPanel onContest={onContest} />);
    load();
    fireEvent.click(await screen.findByRole('button', { name: 'Contest this' }));
    expect(onContest).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));
  });

  it('shows "not enabled for your institution" and typed errors with a correlation id', async () => {
    get.mockRejectedValueOnce(apiError('RELEASE_AUTHORITY_UNAVAILABLE'));
    const { unmount } = render(<EngagementPanel />);
    load();
    expect(await screen.findByTestId('casework-not-enabled')).toBeInTheDocument();
    unmount();
    get.mockRejectedValueOnce(apiError('TERTIARY_ATTENDANCE.POLICY.MISSING', 'req-5'));
    render(<EngagementPanel />);
    load();
    expect(await screen.findByText('Reference for support: req-5')).toBeInTheDocument();
  });

  it('J149 distinguishes not measured from a withheld group', async () => {
    get.mockResolvedValue({ data: { model: approvedModel, data: [], meta: emptyMeta } });
    render(<EngagementPanel />);
    load();
    expect(await screen.findByText('Not measured')).toBeInTheDocument();
    expect(screen.queryByTestId('engagement-withheld')).not.toBeInTheDocument();
  });

  it('J149 displays aggregate counts only, not ranking fields or suppressed totals', async () => {
    const indicator = { measured: true, sessions: 7, learner_rank: 1, states_withheld: true, recorded_marks: 91 };
    get.mockResolvedValue({ data: { model: approvedModel, data: [{ ...published, indicator }], meta: emptyMeta } });
    render(<EngagementPanel />);
    load();
    expect(await screen.findByText('sessions: 7')).toBeInTheDocument();
    expect(screen.queryByText(/learner rank|recorded marks/i)).not.toBeInTheDocument();
    fill('Approved model version', UUID.b);
    expect(screen.queryByText('sessions: 7')).not.toBeInTheDocument();
  });

  it('shows the empty state before loading', () => {
    render(<EngagementPanel />);
    expect(screen.getByTestId('casework-empty')).toBeInTheDocument();
  });
});
