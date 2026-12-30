import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

const detail = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/pages/student/hooks/useStudentAssignmentDetail', () => ({ useStudentAssignmentDetail: () => detail.current }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="assignment-error">{title}</div>,
}));

vi.mock('@/pages/student/StudentAssignmentInfo', () => ({
  StudentAssignmentInfo: (props: any) => <div data-testid="StudentAssignmentInfo">{props.children || 'StudentAssignmentInfo'}</div>,
  StudentAssignmentSidebar: (props: any) => <div data-testid="StudentAssignmentSidebar">{props.children || 'StudentAssignmentSidebar'}</div>
}));

vi.mock('@/pages/student/StudentAssignmentSubmission', () => ({
  StudentAssignmentSubmission: (props: any) => <div data-testid="StudentAssignmentSubmission">{props.children || 'StudentAssignmentSubmission'}</div>
}));

vi.mock('@/pages/student/StudentAssignmentFeedback', () => ({
  StudentAssignmentFeedback: (props: any) => <div data-testid="StudentAssignmentFeedback">{props.children || 'StudentAssignmentFeedback'}</div>
}));

import StudentAssignmentDetail from '@/pages/student/StudentAssignmentDetail';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  detail.current = {
    navigate: vi.fn(), assignment: null, submission: null, isLoading: false,
    readError: null, refetch: vi.fn(),
  };
});

describe('StudentAssignmentDetail', () => {
  it('shows Assignment not found with a Back to Assignments action that navigates to the list', () => {
    const navigate = vi.fn();
    detail.current = { ...detail.current, navigate };
    const { getByText, queryByTestId } = wrap(<StudentAssignmentDetail />);
    expect(getByText('Assignment not found')).toBeTruthy();
    expect(queryByTestId('StudentAssignmentSubmission')).toBeNull();
    fireEvent.click(getByText('Back to Assignments'));
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/student/assignments');
  });

  it('shows only the spinner while the assignment loads', () => {
    detail.current = { ...detail.current, isLoading: true };
    const { getByTestId, queryByText } = wrap(<StudentAssignmentDetail />);
    expect(getByTestId('loadingspinner')).toBeTruthy();
    expect(queryByText('Assignment not found')).toBeNull();
  });

  it('renders an error instead of assignment-not-found when a submission read fails', () => {
    detail.current = { ...detail.current, readError: new Error('draft unavailable') };
    const { getByTestId, queryByText } = wrap(<StudentAssignmentDetail />);
    expect(getByTestId('assignment-error')).toHaveTextContent('Failed to load assignment');
    expect(queryByText('Assignment not found')).toBeNull();
  });
});
