/**
 * BPB-LMS-QUIZ-JOURNEY D4 anchor (feature 70, US-70.1, BP-BLUEPRINT-0657-AC-001), portal half:
 * the quiz section mounted in AssessmentsManagement and the publish dialog it opens.
 * Behaviour test; written, not yet run (owner order 2026-11-10).
 *
 * Release 1 has no route that supplies a pre-publish readiness verdict or the publish context
 * (draft base version, calendar version), so the page keeps Publish disabled (deny by default).
 * The page part proves that state; the dialog part drives the same component the page mounts with
 * a supplied context to prove the 422 and replay handling the page will show once those sources
 * exist (open question recorded for s70).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ORG = '11111111-1111-4111-8111-111111111111';
const QUIZ_ID = '22222222-2222-4222-8222-222222222222';
const Q4 = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4';

const mockGet = vi.fn();
const mockPost = vi.fn();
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
// Sibling panels of the page have their own data sources; they are out of this journey.
vi.mock('@/components/assessments/AssessmentsTable', () => ({ default: () => <div>assessments-table</div> }));
vi.mock('@/components/assessments/GradesTable', () => ({ default: () => <div>grades-table</div> }));
vi.mock('@/components/assessments/CreateAssessmentDialog', () => ({ default: () => null }));
vi.mock('@/components/assessments/AssessmentStats', () => ({ default: () => null }));

import AssessmentsManagement from './AssessmentsManagement';
import LmsQuizPublishDialog from '@/components/assessments/lms-quiz/LmsQuizPublishDialog';
import { readinessFromRefusal, type LmsQuizSummary } from '@/components/assessments/lms-quiz/lmsQuizTypes';

const SUMMARY: LmsQuizSummary = {
  quiz_id: QUIZ_ID,
  publication_id: '33333333-3333-4333-8333-333333333333',
  version_no: 1,
  window_opens_at: '2026-11-20T05:00:00.000Z',
  window_closes_at: '2026-11-20T14:00:00.000Z',
};

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

function envelopeError(code: string, status: number, details?: unknown) {
  return { response: { status, data: { success: false, data: null, error: { code, message: 'x', details } } } };
}

const REFUSAL = envelopeError('LMS.QUIZ.NOT_PUBLISHABLE', 422, {
  reasons: [
    { class: 'accessibility', detail: 'MISSING_ACCESSIBLE_ALTERNATIVE', ref: Q4 },
    { class: 'policy', detail: 'POLICY_NOT_APPROVED', ref: 'timing' },
  ],
});

function renderDialog() {
  const onPublished = vi.fn();
  const readiness = { ...readinessFromRefusal([]), cohortSize: 28 };
  render(
    <QueryClientProvider client={client()}>
      <LmsQuizPublishDialog
        open
        quiz={SUMMARY}
        organizationId={ORG}
        timezone="Africa/Nairobi"
        context={{ baseVersion: 3, calendarVersionId: '44444444-4444-4444-8444-444444444444' }}
        readiness={readiness}
        onClose={vi.fn()}
        onPublished={onPublished}
      />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Opens (school time)'), { target: { value: '2026-11-20T08:00' } });
  fireEvent.change(screen.getByLabelText('Closes (school time)'), { target: { value: '2026-11-20T17:00' } });
  return { onPublished };
}

async function confirmPublish() {
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));
  });
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

describe('BPB-LMS-QUIZ-JOURNEY D4 joined journey', () => {
  it('BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy', async () => {
    // Render AssessmentsManagement and open the quiz section from its tab.
    mockGet.mockResolvedValue({ data: { success: true, data: { items: [SUMMARY], next_cursor: null } } });
    const page = render(
      <QueryClientProvider client={client()}>
        <MemoryRouter initialEntries={['/assessments']}>
          <AssessmentsManagement />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('tab', { name: /Quizzes/ }));
    expect(await screen.findByText('Published quizzes')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/lms/quizzes', { params: { organization_id: ORG, limit: 25 } });
    fireEvent.click(screen.getByRole('button', { name: `Publish new version of quiz ${QUIZ_ID.slice(0, 8)}` }));
    const dialog = await screen.findByRole('dialog');
    // Without a readiness verdict and publish context the page never publishes (deny by default),
    // so no learner attempt or version can be allocated from here.
    expect(within(dialog).getByText(/Readiness cannot be checked here yet/)).toBeInTheDocument();
    expect(within(dialog).getByText(/draft version and school calendar version are not available/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('Opens (school time)'), { target: { value: '2026-11-20T08:00' } });
    fireEvent.change(within(dialog).getByLabelText('Closes (school time)'), { target: { value: '2026-11-20T17:00' } });
    expect(within(dialog).getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(mockPost).not.toHaveBeenCalled();
    expect(screen.queryByText(/Published to/)).not.toBeInTheDocument();
    page.unmount();

    // When publication is requested and the server answers 422 LMS.QUIZ.NOT_PUBLISHABLE, the
    // inaccessible question and the unapproved policy are both named and no success is shown.
    mockPost.mockRejectedValueOnce(REFUSAL);
    const refused = renderDialog();
    await confirmPublish();
    const summary = await screen.findByTestId('lms-quiz-error-summary');
    expect(summary).toHaveTextContent('The quiz cannot be published yet.');
    expect(screen.getByText(/MISSING_ACCESSIBLE_ALTERNATIVE/)).toBeInTheDocument();
    expect(screen.getAllByText(Q4).length).toBeGreaterThan(0);
    expect(screen.getByText(/POLICY_NOT_APPROVED/)).toBeInTheDocument();
    expect(screen.getAllByText('timing').length).toBeGreaterThan(0);
    expect(screen.getByText(/Accessibility/).parentElement?.textContent).toContain('Failed');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(refused.onPublished).not.toHaveBeenCalled();
    expect(screen.queryByText(/Published to/)).not.toBeInTheDocument();
    const [path, refusedBody, refusedConfig] = mockPost.mock.calls[0];
    expect(path).toBe(`/lms/quizzes/${QUIZ_ID}/publish`);
    expect(refusedConfig.headers['Idempotency-Key']).toBe(refusedBody.intent_id);
    // The client never sends a cohort: the server derives it.
    expect(Object.keys(refusedBody)).not.toContain('cohort');
    cleanup();

    // A repeat after a lost response reuses the intent and the replay returns the same version.
    const publication = { id: 'pub-2', quiz_id: QUIZ_ID, version_no: 2, cohort_size: 28 };
    mockPost.mockReset();
    mockPost.mockRejectedValueOnce({ message: 'Network Error' });
    mockPost.mockResolvedValueOnce({ data: { success: true, data: publication } });
    const replayed = renderDialog();
    await confirmPublish();
    await screen.findByText(/could not confirm the publication/);
    expect(replayed.onPublished).not.toHaveBeenCalled();
    await confirmPublish();
    await waitFor(() => expect(replayed.onPublished).toHaveBeenCalledTimes(1));
    expect(replayed.onPublished).toHaveBeenCalledWith(publication);
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
    expect(mockPost.mock.calls[1][2].headers['Idempotency-Key']).toBe(mockPost.mock.calls[0][2].headers['Idempotency-Key']);
    expect(mockPost.mock.calls[1][1]).toEqual(mockPost.mock.calls[0][1]);
  });
});
