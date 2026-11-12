/**
 * FR-014 (LB-07-ACADEMIC): a grade's submitter must not approve their own
 * grade; publication is to authorised staff only (no learner or guardian
 * audience); the mounted AssessmentDetail page offers no legacy
 * verify/reject/release path that bypasses the decision route. Portal half.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ id: 'a1' }) };
});
vi.mock('@/lib/api/grades', () => ({ fetchAssessmentWithRelations: vi.fn() }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: any) => <div>{children}</div> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div>loading</div> }));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/grades/GradeWorkflowActions', () => ({
  GradeWorkflowActions: () => <div data-testid="legacy-workflow-actions" />,
}));

import { backendApi } from '@/lib/api/backendApi';
import { fetchAssessmentWithRelations } from '@/lib/api/grades';
import AssessmentDetail from '@/pages/grades/AssessmentDetail';

function queueItem(actorIsPreparer: boolean) {
  return {
    learner_name: 'Yaw Darko',
    actor_is_preparer: actorIsPreparer,
    reviews: [],
    version: {
      id: 'v9', assessment_id: 'a1', learner_id: 'l9', version: 2, state: 'SUBMITTED', source: 'PORTAL',
      value: '12.0000', value_status: 'ENTERED', max_value: '20.0000', base_version: 1,
      supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
      reason: null, acted_by: 'teacher-3', acted_at: '2026-11-01T08:00:00.000Z',
    },
  };
}

function renderPage(actorIsPreparer: boolean) {
  vi.mocked(fetchAssessmentWithRelations).mockResolvedValue({
    id: 'a1', name: 'Mid-term Mathematics', type: 'exam', max_marks: 20, statistics: null,
  } as never);
  vi.mocked(backendApi.get).mockResolvedValue({
    data: {
      policy: { id: 'p1', version: 2, moderation_required: false },
      items: [queueItem(actorIsPreparer)],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
    },
  } as never);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter><AssessmentDetail /></MemoryRouter></QueryClientProvider>,
  );
}

describe('FR-014 separation of duties and staff-only audience (AssessmentDetail)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the review queue from the backend for the routed assessment', async () => {
    renderPage(false);
    await screen.findByTestId('configured-stages');
    expect(backendApi.get).toHaveBeenCalledWith(
      '/academic-publication/grades/review-queue',
      expect.objectContaining({ params: expect.objectContaining({ assessment_id: 'a1' }) }),
    );
  });

  it('does not mount the legacy verify/reject/release workflow', async () => {
    renderPage(false);
    await screen.findByTestId('configured-stages');
    expect(screen.queryByTestId('legacy-workflow-actions')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(verify|release|publish)/i })).not.toBeInTheDocument();
  });

  it('states the staff-only audience and offers no learner or guardian audience control', async () => {
    renderPage(false);
    expect(await screen.findByTestId('staff-only-notice')).toHaveTextContent(/no learner or guardian/i);
    expect(screen.queryByLabelText(/audience/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /guardian|parent|learner|student/i })).not.toBeInTheDocument();
  });

  it('the submitter cannot approve their own grade and is told why', async () => {
    renderPage(true);
    const approve = await screen.findByRole('button', { name: /approve/i });
    expect(approve).toBeDisabled();
    expect(screen.getByRole('button', { name: /^reject$/i })).toBeDisabled();
    expect(screen.getByTestId('approval-blocked-reason')).toHaveTextContent(/independent authorised approver/i);
  });

  it('nothing on the page posts to a legacy grade workflow route', async () => {
    renderPage(false);
    await screen.findByTestId('configured-stages');
    await waitFor(() => expect(backendApi.get).toHaveBeenCalled());
    expect(backendApi.post).not.toHaveBeenCalled();
    expect(backendApi.put).not.toHaveBeenCalled();
    expect(backendApi.patch).not.toHaveBeenCalled();
  });
});
