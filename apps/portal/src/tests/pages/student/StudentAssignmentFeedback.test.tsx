import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

import { StudentAssignmentFeedback } from '@/pages/student/StudentAssignmentFeedback';
import type { StudentAssignmentView, StudentSubmissionView } from '@/pages/student/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const assignment: StudentAssignmentView = {
  id: 'a1',
  title: 'Essay',
  status: 'published',
  assignment_type: 'homework',
  due_date: '2026-11-01',
  total_points: 50,
  allow_late_submission: false,
  allow_resubmission: true,
};

const submission = (overrides: Partial<StudentSubmissionView>): StudentSubmissionView => ({
  id: 's1',
  status: 'graded',
  score: null,
  grade: null,
  feedback: null,
  ...overrides,
});

const renderFeedback = (props: Partial<React.ComponentProps<typeof StudentAssignmentFeedback>>) =>
  wrap(
    <StudentAssignmentFeedback
      assignment={assignment}
      submission={null}
      isOverdue={false}
      isClosed={false}
      canSubmit={true}
      {...props}
    />
  );

describe('StudentAssignmentFeedback', () => {
  it('shows the graded score out of total points, the letter grade and teacher feedback', () => {
    const { getByText, queryByText } = renderFeedback({
      submission: submission({ status: 'graded', score: 42, grade: 'A-', feedback: 'Strong argument.' }),
    });
    expect(getByText('Graded')).toBeInTheDocument();
    expect(getByText('42/50')).toBeInTheDocument();
    expect(getByText('A-')).toBeInTheDocument();
    expect(getByText('Teacher Feedback')).toBeInTheDocument();
    expect(getByText('Strong argument.')).toBeInTheDocument();
    expect(queryByText('Revision Required')).not.toBeInTheDocument();
  });

  it('asks for a revision when a submission is returned and resubmission is allowed', () => {
    const { getByText, queryByText } = renderFeedback({ submission: submission({ status: 'returned' }) });
    expect(getByText('Returned for Revision')).toBeInTheDocument();
    expect(getByText('Revision Required')).toBeInTheDocument();
    expect(queryByText('Teacher Feedback')).not.toBeInTheDocument();
  });

  it('explains a closed assignment when the student cannot submit', () => {
    const { getByText } = renderFeedback({ canSubmit: false, isClosed: true });
    expect(getByText('This assignment is closed and no longer accepting submissions.')).toBeInTheDocument();
  });

  it('explains an overdue assignment that disallows late submissions', () => {
    const { getByText } = renderFeedback({ canSubmit: false, isOverdue: true });
    expect(getByText('This assignment is past due and late submissions are not allowed.')).toBeInTheDocument();
  });

  it('renders nothing while the student can still submit and has no graded submission', () => {
    const { container } = renderFeedback({});
    expect(container).toBeEmptyDOMElement();
  });
});
