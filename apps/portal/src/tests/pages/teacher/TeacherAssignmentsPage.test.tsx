import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
let assignmentsError: Error | null = null;
const assignmentsHook = vi.hoisted(() => ({ calls: [] as unknown[] }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/hooks/useAssignments', () => ({
  useTeacherAssignments: (filters: unknown) => { assignmentsHook.calls.push(filters); return { data: [], isLoading: false, error: assignmentsError, refetch: vi.fn() }; },
  usePublishAssignment: () => ({ mutateAsync: vi.fn() }), useCloseAssignment: () => ({ mutateAsync: vi.fn() }), useDeleteAssignment: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/pages/teacher/AssignmentCard', () => ({
  AssignmentCard: (props: any) => <div data-testid="AssignmentCard">{props.children || 'AssignmentCard'}</div>
}));

import TeacherAssignments from '@/pages/teacher/TeacherAssignmentsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TeacherAssignments', () => {
  it('INV-TRUTH-001: distinguishes an assignments outage from zero assignments', () => { assignmentsError = new Error('offline'); const { getByTestId, queryByText } = wrap(<TeacherAssignments />); expect(getByTestId('read-error')).toBeTruthy(); expect(queryByText('Assignments')).toBeNull(); assignmentsError = null; });
  it('requests unfiltered assignments and shows the no-assignments state with a create action', () => {
    assignmentsHook.calls.length = 0;
    const { getByText, queryByTestId } = wrap(<TeacherAssignments />);
    expect(assignmentsHook.calls[0]).toEqual({ status: undefined, courseId: undefined });
    expect(getByText('No assignments found')).toBeInTheDocument();
    expect(getByText('Create Your First Assignment')).toBeInTheDocument();
    expect(queryByTestId('read-error')).toBeNull();
  });
});
