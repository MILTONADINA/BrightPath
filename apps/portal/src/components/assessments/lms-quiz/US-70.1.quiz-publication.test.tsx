/**
 * US-70.1 (feature 70, FR-001, BP-BLUEPRINT-0657-AC-001) portal half: staff quiz list and the
 * Publish readiness dialog. Behaviour test; written, not yet run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockStepUp = vi.fn();
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ requestStepUp: (...args: unknown[]) => mockStepUp(...args) }),
}));
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111' }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

import LmsQuizSection from './LmsQuizSection';
import LmsQuizPublishDialog from './LmsQuizPublishDialog';
import { fetchLmsQuizPage, toLmsQuizError } from './lmsQuizApi';
import {
  allChecksPass,
  readinessFromRefusal,
  uncheckedReadiness,
  type LmsQuizReadiness,
  type LmsQuizSummary,
} from './lmsQuizTypes';

const ORG = '11111111-1111-4111-8111-111111111111';
const QUIZ: LmsQuizSummary = {
  quiz_id: '22222222-2222-4222-8222-222222222222',
  publication_id: '33333333-3333-4333-8333-333333333333',
  version_no: 1,
  window_opens_at: '2026-11-20T05:00:00.000Z',
  window_closes_at: '2026-11-20T14:00:00.000Z',
};

function envelopeError(code: string, status: number, details?: unknown) {
  return { response: { status, data: { success: false, data: null, error: { code, message: 'x', details } } } };
}

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function allPass(cohortSize: number): LmsQuizReadiness {
  const r = readinessFromRefusal([]);
  return { ...r, cohortSize };
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockStepUp.mockReset();
});

describe('US-70.1 deny by default', () => {
  it('shows a neutral "not available" state when the operation is disabled', async () => {
    mockGet.mockRejectedValue(envelopeError('RELEASE_AUTHORITY_UNAVAILABLE', 503));
    wrap(<LmsQuizSection />);
    expect(await screen.findByText('This area is not available.')).toBeInTheDocument();
    expect(screen.queryByText('Published quizzes')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Publish new version/ })).not.toBeInTheDocument();
  });

  it('hides on a not-found denial with the identical neutral copy (no existence leak)', async () => {
    mockGet.mockRejectedValue(envelopeError('NOT_FOUND', 404));
    wrap(<LmsQuizSection />);
    expect(await screen.findByText('This area is not available.')).toBeInTheDocument();
  });

  it('treats a malformed success body as not available', async () => {
    mockGet.mockResolvedValue({ data: { success: true, data: [] } });
    wrap(<LmsQuizSection />);
    expect(await screen.findByText('This area is not available.')).toBeInTheDocument();
  });
});

describe('US-70.1 staff quiz list', () => {
  it('shows the empty state on an affirmative empty page', async () => {
    mockGet.mockResolvedValue({ data: { success: true, data: { items: [], next_cursor: null } } });
    wrap(<LmsQuizSection />);
    expect(await screen.findByText('No quizzes available.')).toBeInTheDocument();
  });

  it('lists status and window only, scoped to the school, keyset-limited', async () => {
    mockGet.mockResolvedValue({ data: { success: true, data: { items: [QUIZ], next_cursor: null } } });
    wrap(<LmsQuizSection />);
    expect(await screen.findByText('Status: Published (version 1)')).toBeInTheDocument();
    const [path, config] = mockGet.mock.calls[0];
    expect(path).toBe('/lms/quizzes');
    expect(config.params).toEqual({ organization_id: ORG, limit: 25 });
  });

  it('never asks for more than 100 rows and passes the cursor', async () => {
    mockGet.mockResolvedValue({ data: { data: { items: [], next_cursor: null } } });
    await fetchLmsQuizPage(ORG, QUIZ.publication_id, 500);
    expect(mockGet.mock.calls[0][1].params).toEqual({ organization_id: ORG, limit: 100, after: QUIZ.publication_id });
  });
});

describe('US-70.1 errors are discriminated by code, never HTTP status', () => {
  it('maps by envelope code regardless of status', () => {
    expect(toLmsQuizError(envelopeError('LMS.QUIZ.NOT_PUBLISHABLE', 503)).kind).toBe('not_publishable');
    expect(toLmsQuizError(envelopeError('RELEASE_AUTHORITY_UNAVAILABLE', 422)).kind).toBe('denied');
    expect(toLmsQuizError(envelopeError('STALE_BASE_VERSION', 400)).kind).toBe('stale');
    expect(toLmsQuizError({ message: 'Network Error' }).kind).toBe('indeterminate');
  });

  it('keeps every refusal reason, including a class outside the five', () => {
    const r = readinessFromRefusal([
      { class: 'accessibility', detail: 'MISSING_ACCESSIBLE_ALTERNATIVE', ref: 'q-4' },
      { class: 'policy', detail: 'POLICY_NOT_APPROVED', ref: 'timing' },
      { class: 'mode', detail: 'MODE_NOT_APPROVED', ref: 'proctoring' },
    ]);
    expect(r.checks.accessibility.state).toBe('fail');
    expect(r.checks.policy.state).toBe('fail');
    expect(r.checks.window.state).toBe('pass');
    expect(r.extraReasons).toHaveLength(1);
    expect(allChecksPass(r)).toBe(false);
  });
});

function renderDialog(overrides: Partial<React.ComponentProps<typeof LmsQuizPublishDialog>> = {}) {
  const onPublished = vi.fn();
  const onClose = vi.fn();
  wrap(
    <LmsQuizPublishDialog
      open
      quiz={QUIZ}
      organizationId={ORG}
      timezone="Africa/Nairobi"
      context={{ baseVersion: 3, calendarVersionId: '44444444-4444-4444-8444-444444444444' }}
      readiness={allPass(28)}
      onClose={onClose}
      onPublished={onPublished}
      {...overrides}
    />,
  );
  return { onPublished, onClose };
}

function fillWindow() {
  fireEvent.change(screen.getByLabelText('Opens (school time)'), { target: { value: '2026-11-20T08:00' } });
  fireEvent.change(screen.getByLabelText('Closes (school time)'), { target: { value: '2026-11-20T17:00' } });
}

describe('US-70.1 Publish dialog', () => {
  it('keeps Publish disabled while readiness is not checked and the context is unknown', () => {
    renderDialog({ readiness: uncheckedReadiness(), context: null });
    fillWindow();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(screen.getAllByText(/Not checked/)).toHaveLength(5);
  });

  it('keeps Publish disabled when the school time zone is not set', () => {
    renderDialog({ timezone: null });
    fillWindow();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('confirms cohort size and school-local window, then publishes with one intent as both keys', async () => {
    mockPost.mockResolvedValue({ data: { data: { id: 'p', quiz_id: QUIZ.quiz_id, version_no: 2, cohort_size: 28 } } });
    const { onPublished } = renderDialog();
    fillWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    const body = screen.getByTestId('lms-quiz-confirm-body').textContent ?? '';
    expect(body).toContain('28 learners');
    expect(body).toContain('Africa/Nairobi');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    await waitFor(() => expect(onPublished).toHaveBeenCalled());
    const [path, payload, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/lms/quizzes/${QUIZ.quiz_id}/publish`);
    expect(payload).toMatchObject({
      organization_id: ORG,
      base_version: 3,
      window_opens_local: '2026-11-20T08:00',
      window_closes_local: '2026-11-20T17:00',
      timezone: 'Africa/Nairobi',
    });
    expect(config.headers['Idempotency-Key']).toBe(payload.intent_id);
  });

  it('shows every failing reason from QUIZ_NOT_PUBLISHABLE and focuses the error summary', async () => {
    mockPost.mockRejectedValue(
      envelopeError('LMS.QUIZ.NOT_PUBLISHABLE', 422, {
        reasons: [
          { class: 'accessibility', detail: 'MISSING_ACCESSIBLE_ALTERNATIVE', ref: 'q-4' },
          { class: 'policy', detail: 'POLICY_NOT_APPROVED', ref: 'timing' },
        ],
      }),
    );
    renderDialog();
    fillWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    });
    const summary = await screen.findByTestId('lms-quiz-error-summary');
    await waitFor(() => expect(summary).toHaveFocus());
    expect(screen.getByText(/MISSING_ACCESSIBLE_ALTERNATIVE/)).toBeInTheDocument();
    expect(screen.getByText(/POLICY_NOT_APPROVED/)).toBeInTheDocument();
    expect(screen.getByText(/Accessibility/).parentElement?.textContent).toContain('Failed');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('asks for the second factor when the server requires it, then sends the same request again', async () => {
    mockPost.mockRejectedValueOnce(envelopeError('SECURITY.STEP_UP.REQUIRED', 403));
    mockPost.mockResolvedValueOnce({ data: { data: { id: 'p', cohort_size: 28 } } });
    mockStepUp.mockResolvedValue(true);
    const { onPublished } = renderDialog();
    fillWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    await waitFor(() => expect(onPublished).toHaveBeenCalled());
    expect(mockStepUp).toHaveBeenCalledWith('ROLE_GRANT');
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('asks for the second factor when the sign-in policy refuses, then sends the same request again', async () => {
    mockPost.mockRejectedValueOnce(envelopeError('MFA_REQUIRED', 403));
    mockPost.mockResolvedValueOnce({ data: { data: { id: 'p', cohort_size: 28 } } });
    mockStepUp.mockResolvedValue(true);
    const { onPublished } = renderDialog();
    fillWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    await waitFor(() => expect(onPublished).toHaveBeenCalled());
    expect(mockStepUp).toHaveBeenCalledWith('ROLE_GRANT');
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('sends nothing more when the second factor is not given', async () => {
    mockPost.mockRejectedValue(envelopeError('SECURITY.STEP_UP.REQUIRED', 403));
    mockStepUp.mockResolvedValue(false);
    renderDialog();
    fillWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    expect(await screen.findByTestId('lms-quiz-error-summary')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('reuses the intent only after an indeterminate outcome', async () => {
    mockPost.mockRejectedValueOnce({ message: 'Network Error' });
    mockPost.mockResolvedValueOnce({ data: { data: { id: 'p', cohort_size: 28 } } });
    renderDialog();
    fillWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    await screen.findByText(/could not confirm the publication/);
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('meets the 48px touch target on its actions', () => {
    renderDialog();
    const publish = screen.getByRole('button', { name: 'Publish' });
    expect(getComputedStyle(publish).minHeight).toBe('48px');
  });
});
