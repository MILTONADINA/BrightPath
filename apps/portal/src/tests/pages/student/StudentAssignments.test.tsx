import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  assignmentsResult: {
    data: [] as any[], isLoading: false, error: null as unknown, refetch: vi.fn(),
  },
  getStudentProfile: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const assignmentsHookArg = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useAssignments', () => ({
  useStudentAssignmentsHook: (studentId: unknown) => {
    assignmentsHookArg(studentId);
    return h.assignmentsResult;
  },
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: { getStudentProfile: h.getStudentProfile },
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/pages/student/StudentAssignmentStatsCards', () => ({
  StudentAssignmentStatsCards: (props: any) => <div data-testid="StudentAssignmentStatsCards">{props.children || 'StudentAssignmentStatsCards'}</div>
}));

vi.mock('@/pages/student/StudentAssignmentCard', () => ({
  StudentAssignmentCard: (props: any) => <div data-testid="StudentAssignmentCard">{props.children || 'StudentAssignmentCard'}</div>
}));

import StudentAssignments from '@/pages/student/StudentAssignments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentAssignments', () => {
  beforeEach(() => {
    qc.clear();
    h.assignmentsResult.error = null;
    h.assignmentsResult.data = [];
    h.getStudentProfile.mockReset().mockResolvedValue({ id: 'student-1' });
  });

  it('loads the caller\'s student profile, scopes assignments to it and shows the empty list state', async () => {
    assignmentsHookArg.mockClear();
    const { findByText, queryByTestId } = wrap(<StudentAssignments />);
    expect(await findByText('No assignments found')).toBeInTheDocument();
    expect(h.getStudentProfile).toHaveBeenCalledWith('u1');
    expect(assignmentsHookArg).toHaveBeenLastCalledWith('student-1');
    expect(queryByTestId('StudentAssignmentCard')).not.toBeInTheDocument();
    expect(queryByTestId('error-state')).not.toBeInTheDocument();
  });

  it('renders a retryable error instead of profile-not-found when the profile read fails', async () => {
    h.getStudentProfile.mockRejectedValue(new Error('profile unavailable'));
    const { findByTestId, queryByText } = wrap(<StudentAssignments />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Student profile not found')).toBeNull();
  });

  it('keeps assignment failures distinct from a genuine empty assignment list', async () => {
    h.assignmentsResult.error = new Error('assignments unavailable');
    const { findByTestId, queryByText } = wrap(<StudentAssignments />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('No assignments found')).toBeNull();
  });
});
