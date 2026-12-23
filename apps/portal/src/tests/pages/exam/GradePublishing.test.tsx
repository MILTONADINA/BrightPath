import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  sendNotification: vi.fn().mockResolvedValue(undefined),
  updateStatus: vi.fn().mockResolvedValue(undefined),
  assessments: [] as Array<Record<string, unknown>>,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useGrades', () => ({
  useAssessments: () => ({ data: h.assessments, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useUpdateAssessmentStatus: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: h.updateStatus, isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useNotifications', () => ({
  useSendGradeReleaseNotification: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: h.sendNotification, isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/admin', () => ({
  fetchTerms: vi.fn()
}));

vi.mock('@/lib/api/classes', () => ({
  fetchClasses: vi.fn()
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/pages/exam/GradePublishingTable', () => ({
  VerifiedAssessmentsTable: (props: any) => (
    <button data-testid="select-a1" onClick={() => props.onToggleSelect('a1')}>select</button>
  ),
  RecentlyPublished: (props: any) => <div data-testid="RecentlyPublished">{props.children || 'RecentlyPublished'}</div>
}));

vi.mock('@/pages/exam/PublishGradesDialog', () => ({
  PublishGradesDialog: (props: any) => (
    <button data-testid="do-publish" onClick={() => props.onPublish()}>publish</button>
  )
}));

import GradePublishing from '@/pages/exam/GradePublishing';
import { toast } from 'sonner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradePublishing', () => {
  it('counts verified, released and draft/submitted/pending/unset assessments into the three stat tiles', () => {
    h.assessments = [
      { id: 'v1', name: 'V1', status: 'verified' },
      { id: 'v2', name: 'V2', status: 'verified' },
      { id: 'r1', name: 'R1', status: 'released' },
      { id: 'd1', name: 'D1', status: 'draft' },
      { id: 's1', name: 'S1', status: 'submitted' },
      { id: 'n1', name: 'N1' },
    ];
    const { getByText, queryByText } = wrap(<GradePublishing />);
    const tile = (label: string) => getByText(label).closest('.MuiPaper-root')?.textContent;
    expect(tile('Ready to Publish')).toBe('Ready to Publish2');
    expect(tile('Published')).toBe('Published1');
    expect(tile('Still Pending')).toBe('Still Pending3');
    expect(queryByText(/Publish Selected/)).toBeNull();
    h.assessments = [];
  });

  it('sends the subject name as courseName in the grade-release notification', async () => {
    h.sendNotification.mockClear();
    h.updateStatus.mockClear();
    // Backend populates `subjects` (not `courses`) on assessments.
    h.assessments = [
      {
        id: 'a1',
        name: 'Midterm Exam',
        status: 'verified',
        subjects: { name: 'Mathematics' },
        courses: undefined,
        classes: { name: 'Grade 5A' },
      },
    ];
    const { getByTestId } = wrap(<GradePublishing />);
    fireEvent.click(getByTestId('select-a1'));
    fireEvent.click(getByTestId('do-publish'));

    await waitFor(() => expect(h.sendNotification).toHaveBeenCalledTimes(1));
    expect(h.sendNotification).toHaveBeenCalledWith(
      expect.objectContaining({ courseName: 'Mathematics', className: 'Grade 5A' }),
    );
  });

  it('does not claim notifications were sent when the backend reaches zero recipients', async () => {
    h.sendNotification.mockReset().mockResolvedValue({ notifiedCount: 0 });
    h.updateStatus.mockReset().mockResolvedValue(undefined);
    vi.mocked(toast.success).mockClear();
    h.assessments = [{
      id: 'a1',
      name: 'Midterm Exam',
      status: 'verified',
      subjects: { name: 'Mathematics' },
      classes: { name: 'Grade 5A' },
    }];

    const { getByTestId } = wrap(<GradePublishing />);
    fireEvent.click(getByTestId('select-a1'));
    fireEvent.click(getByTestId('do-publish'));

    await waitFor(() => expect(h.updateStatus).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith(
      '1 assessment(s) published; no notification recipients were reached',
    );
    expect(toast.success).not.toHaveBeenCalledWith(
      expect.stringContaining('notifications sent'),
    );
  });
});
