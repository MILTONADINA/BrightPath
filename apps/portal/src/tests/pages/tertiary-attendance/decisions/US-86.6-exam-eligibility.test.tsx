/**
 * US-86.6 (BP-BLUEPRINT-0539-AC-001): exam eligibility is an explicit,
 * versioned decision state from the backend. The portal never computes it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  TERTIARY_ELIGIBILITY_STATES,
  type TertiaryExamEligibility,
} from '@/lib/api/tertiary-attendance-decisions-api';
import {
  ExamEligibilityPanel,
  ExamEligibilityView,
  STALE_PROMPT,
} from '@/pages/tertiary-attendance/decisions/ExamEligibilityPanel';
import { ELIGIBILITY_SOURCE_TEXT, ELIGIBILITY_STATE_DISPLAY } from '@/pages/tertiary-attendance/decisions/EligibilityStateChip.helpers';
import { DENIED_TEXT, EMPTY_TEXT } from '@/pages/tertiary-attendance/decisions/TertiaryPanelStates';

const L = '11111111-1111-4111-8111-111111111111';
const E = '33333333-3333-4333-8333-333333333333';
const R = '44444444-4444-4444-8444-444444444444';
const context = { learnerId: L, cohortId: '', examRef: E, examVersion: 4, ruleId: R, sessionPolicyId: '' };

const result = (over: Partial<TertiaryExamEligibility> = {}): TertiaryExamEligibility => ({
  exam_ref: E,
  exam_version: 4,
  learner_id: L,
  state: 'PENDING',
  source: 'decision',
  decision_id: '55555555-5555-4555-8555-555555555555',
  exception_id: null,
  ...over,
});

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('US-86.6 exam eligibility', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it.each(TERTIARY_ELIGIBILITY_STATES)('renders the backend state %s as text plus icon', (state) => {
    const { container } = render(<ExamEligibilityView result={result({ state })} />);
    const chip = screen.getByTestId(`eligibility-state-${state}`);
    expect(chip).toHaveTextContent(ELIGIBILITY_STATE_DISPLAY[state].label);
    expect(chip.querySelector('svg')).not.toBeNull();
    expect(container.textContent).not.toMatch(/%/);
  });

  it('keeps an open appeal as APPEALED, never silently ineligible', () => {
    render(<ExamEligibilityView result={result({ state: 'APPEALED' })} />);
    expect(screen.getByTestId('eligibility-state-APPEALED')).toBeInTheDocument();
    expect(screen.queryByTestId('eligibility-state-INELIGIBLE')).toBeNull();
  });

  it('shows a programme without an attendance requirement as eligible on that dimension', () => {
    render(<ExamEligibilityView result={result({ state: 'ELIGIBLE', source: 'not_required', decision_id: null })} />);
    expect(screen.getByTestId('eligibility-source')).toHaveTextContent(ELIGIBILITY_SOURCE_TEXT.not_required);
  });

  it('shows "No decisions yet" when no decision was recorded', () => {
    render(<ExamEligibilityView result={result({ source: 'no_decision', decision_id: null })} />);
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
  });

  it('reads only the backend eligibility endpoint for the exact exam version (no client computation)', async () => {
    api.get.mockResolvedValue({ data: result({ state: 'UNDER_REVIEW' }) });
    render(wrap(<ExamEligibilityPanel context={context} />));
    await waitFor(() => expect(screen.getByTestId('eligibility-state-UNDER_REVIEW')).toBeInTheDocument());
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith(`/tertiary/exams/${E}/eligibility`, {
      params: { learner_id: L, exam_version: 4, rule_id: R },
    });
  });

  it('shows a reload prompt on a stale answer and reloads on request', async () => {
    api.get
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'TERTIARY_ATTENDANCE.BASE.STALE' } } } })
      .mockResolvedValueOnce({ data: result({ state: 'OVERRIDDEN' }) });
    render(wrap(<ExamEligibilityPanel context={context} />));
    await waitFor(() => expect(screen.getByTestId('stale-reload')).toHaveTextContent(STALE_PROMPT));
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    await waitFor(() => expect(screen.getByTestId('eligibility-state-OVERRIDDEN')).toBeInTheDocument());
  });

  it('does not disclose whether the record exists when access is denied', async () => {
    api.get.mockRejectedValue({ response: { status: 404, data: { error: { code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND' } } } });
    render(wrap(<ExamEligibilityPanel context={context} />));
    await waitFor(() => expect(screen.getByTestId('panel-denied')).toHaveTextContent(DENIED_TEXT));
  });

  it('asks for the full exam context before making any request', () => {
    render(wrap(<ExamEligibilityPanel context={{ ...context, examVersion: null }} />));
    expect(api.get).not.toHaveBeenCalled();
  });
});
