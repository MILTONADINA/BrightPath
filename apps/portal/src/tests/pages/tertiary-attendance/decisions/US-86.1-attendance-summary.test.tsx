/**
 * US-86.1 (BP-BLUEPRINT-0530-AC-001): a percentage creates no eligibility,
 * warning or bar by itself; a decision is reasoned, idempotent and linked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  classifyTertiaryError,
  recordTertiaryEligibilityDecision,
  type TertiaryEligibilityDecision,
  type TertiaryProjection,
} from '@/lib/api/tertiary-attendance-decisions-api';
import {
  AttendanceSummaryPanel,
  AttendanceSummaryView,
  NOT_YET_MEASURABLE,
  POLICY_MISSING_TEXT,
} from '@/pages/tertiary-attendance/decisions/AttendanceSummaryPanel';
import {
  buildDecisionInput,
  EMPTY_ELIGIBILITY_DRAFT,
  validateEligibilityDraft,
} from '@/pages/tertiary-attendance/decisions/eligibility-form-helper';
import { HistoryTable } from '@/pages/tertiary-attendance/decisions/DecisionHistoryDialog';
import {
  DENIED_TEXT,
  NOT_ENABLED_TEXT,
  PanelError,
} from '@/pages/tertiary-attendance/decisions/TertiaryPanelStates';

const L = '11111111-1111-4111-8111-111111111111';
const C = '22222222-2222-4222-8222-222222222222';
const E = '33333333-3333-4333-8333-333333333333';
const R = '44444444-4444-4444-8444-444444444444';

const projection = (over: Partial<TertiaryProjection> = {}): TertiaryProjection => ({
  learner_id: L,
  cohort_id: C,
  status_counts: { present: 12, absent: 2 },
  denominator: 14,
  is_complete: true,
  projection_version: 'abcdef0123456789',
  signal: null,
  ...over,
});

const decision = (over: Partial<TertiaryEligibilityDecision> = {}): TertiaryEligibilityDecision => ({
  id: '55555555-5555-4555-8555-555555555555',
  learner_id: L,
  exam_ref: E,
  exam_version: 1,
  rule_id: R,
  projection_version: 'abcdef',
  numerator: 12,
  denominator: 14,
  version_no: 1,
  state: 'INELIGIBLE',
  kind: 'DECISION',
  reason: 'Below the approved rule',
  notice_reference: null,
  appeal_window_ends: null,
  override_expires: null,
  supersedes_id: null,
  decided_by: '66666666-6666-4666-8666-666666666666',
  created_at: '2026-11-01T10:00:00.000Z',
  ...over,
});

const apiError = (code: string, status: number) => ({
  response: { status, data: { success: false, error: { code } }, headers: { 'x-request-id': 'req-123' } },
});

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const context = { learnerId: L, cohortId: C, examRef: E, examVersion: 1, ruleId: R, sessionPolicyId: '' };

describe('US-86.1 attendance summary and eligibility decisions', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('shows numerator and denominator with completeness and never a percentage', () => {
    const { container } = render(<AttendanceSummaryView projection={projection()} />);
    expect(screen.getByText('12 of 14 sessions recorded')).toBeInTheDocument();
    expect(screen.getByText('2 of 14 sessions recorded')).toBeInTheDocument();
    expect(screen.getByTestId('completeness')).toHaveTextContent('All sessions in this cohort are committed');
    expect(container.textContent).not.toMatch(/%|percent/i);
  });

  it('reads "Not yet measurable" for a zero denominator', () => {
    render(<AttendanceSummaryView projection={projection({ status_counts: {}, denominator: 0, is_complete: false })} />);
    expect(screen.getAllByText(NOT_YET_MEASURABLE).length).toBeGreaterThan(0);
  });

  it('states that a missing rule creates no decision, warning or bar', () => {
    render(<AttendanceSummaryView projection={projection({ signal: 'policy_missing' })} />);
    expect(screen.getByTestId('policy-missing')).toHaveTextContent(POLICY_MISSING_TEXT);
  });

  it('sends the same value as Idempotency-Key header and body intent_id', async () => {
    api.post.mockResolvedValue({ data: decision() });
    const input = buildDecisionInput(
      { ...EMPTY_ELIGIBILITY_DRAFT, state: 'INELIGIBLE', reason: 'Below rule' },
      context,
      projection(),
      null,
    );
    expect(input).not.toBeNull();
    await recordTertiaryEligibilityDecision('77777777-7777-4777-8777-777777777777', input!);
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe('/tertiary/attendance/eligibility-decisions');
    expect(body.intent_id).toBe('77777777-7777-4777-8777-777777777777');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(body.base_version).toBe(0);
    expect(body.projection_version).toBe('abcdef0123456789');
    expect(body).not.toHaveProperty('supersedes_id');
  });

  it('requires a reason, and an override requires a linked supersedes version and a future expiry', () => {
    const now = new Date('2026-11-12T00:00:00Z');
    expect(validateEligibilityDraft({ ...EMPTY_ELIGIBILITY_DRAFT, state: 'ELIGIBLE' }, null, now).reason).toBeTruthy();
    const override = { ...EMPTY_ELIGIBILITY_DRAFT, kind: 'OVERRIDE' as const, state: 'OVERRIDDEN' as const, reason: 'Medical' };
    expect(validateEligibilityDraft(override, null, now).kind).toBeTruthy();
    expect(validateEligibilityDraft(override, decision(), now).overrideExpires).toBeTruthy();
    const ok = { ...override, overrideExpires: '2026-12-01T09:00' };
    expect(validateEligibilityDraft(ok, decision(), now)).toEqual({});
    const body = buildDecisionInput(ok, context, projection(), decision({ version_no: 3 }));
    expect(body?.supersedes_id).toBe(decision().id);
    expect(body?.base_version).toBe(3);
    expect(body?.override_expires).toBeTruthy();
  });

  it('shows the append-only chain with supersedes links', () => {
    const v1 = decision();
    const v2 = decision({ id: '88888888-8888-4888-8888-888888888888', version_no: 2, kind: 'CORRECTION', state: 'PENDING', supersedes_id: v1.id });
    render(<HistoryTable rows={[v1, v2]} />);
    expect(screen.getByTestId('history-row-2')).toHaveTextContent('Supersedes v1');
    expect(screen.getByTestId('history-row-1')).toHaveTextContent('First version');
  });

  it('discriminates errors by code, never by HTTP status', () => {
    expect(classifyTertiaryError(apiError('RELEASE.OPERATION.DISABLED', 404)).kind).toBe('disabled');
    expect(classifyTertiaryError(apiError('RELEASE_AUTHORITY_UNAVAILABLE', 503)).kind).toBe('disabled');
    expect(classifyTertiaryError(apiError('TERTIARY_ATTENDANCE.BASE.STALE', 400)).kind).toBe('stale');
    expect(classifyTertiaryError(apiError('SOMETHING_NEW', 409)).kind).toBe('unknown');
    expect(classifyTertiaryError(apiError('TERTIARY_ATTENDANCE.EVIDENCE.PENDING', 409)).correlationId).toBe('req-123');
  });

  it('uses one non-disclosing denied message for capability and not-found answers', () => {
    const { unmount } = render(<PanelError error={apiError('TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED', 403)} />);
    expect(screen.getByTestId('panel-denied')).toHaveTextContent(DENIED_TEXT);
    unmount();
    render(<PanelError error={apiError('TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND', 404)} />);
    expect(screen.getByTestId('panel-denied')).toHaveTextContent(DENIED_TEXT);
  });

  it('shows a typed error with its code and correlation id', () => {
    render(<PanelError error={apiError('TERTIARY_ATTENDANCE.EVIDENCE.PENDING', 409)} />);
    expect(screen.getByTestId('panel-error')).toHaveTextContent('TERTIARY_ATTENDANCE.EVIDENCE.PENDING');
    expect(screen.getByTestId('panel-error')).toHaveTextContent('req-123');
  });

  it('shows the not-enabled state when the release does not admit the operation', async () => {
    api.get.mockRejectedValue(apiError('RELEASE_AUTHORITY_UNAVAILABLE', 503));
    render(wrap(<AttendanceSummaryPanel context={context} />));
    await waitFor(() => expect(screen.getByTestId('panel-disabled')).toHaveTextContent(NOT_ENABLED_TEXT));
    expect(api.get).toHaveBeenCalledWith('/tertiary/attendance/projections', {
      params: { learner_id: L, cohort_id: C },
    });
  });

  it('shows a skeleton while loading', () => {
    api.get.mockReturnValue(new Promise(() => undefined));
    render(wrap(<AttendanceSummaryPanel context={context} />));
    expect(screen.getByTestId('panel-skeleton')).toBeInTheDocument();
  });
});
