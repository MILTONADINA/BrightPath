import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const hooks = vi.hoisted(() => ({
  children: [] as Array<Record<string, unknown>>,
  childrenArg: vi.fn(),
  assignmentsArg: vi.fn(),
  assignments: { data: [], isLoading: false, error: null, refetch: vi.fn() },
}));

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: (parentId: unknown) => {
    hooks.childrenArg(parentId);
    return { data: hooks.children, isLoading: false, error: null, refetch: vi.fn() };
  },
}));

vi.mock('@/hooks/useAssignments', () => ({
  useParentChildAssignments: (childId: unknown) => {
    hooks.assignmentsArg(childId);
    return hooks.assignments;
  },
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: vi.fn()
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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/pages/parent/ChildAssignmentStatsCards', () => ({
  ChildAssignmentStatsCards: (props: any) => <div data-testid="ChildAssignmentStatsCards">{props.children || 'ChildAssignmentStatsCards'}</div>
}));

vi.mock('@/pages/parent/ChildAssignmentCard', () => ({
  ChildAssignmentCard: (props: any) => <div data-testid="ChildAssignmentCard">{props.children || 'ChildAssignmentCard'}</div>
}));

import ChildAssignments from '@/pages/parent/ChildAssignments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ChildAssignments', () => {
  beforeEach(() => {
    hooks.childrenArg.mockClear();
    hooks.assignmentsArg.mockClear();
    hooks.children = [];
  });

  it('reads the parent\'s children and explains when none are linked', () => {
    wrap(<ChildAssignments />);
    expect(hooks.childrenArg).toHaveBeenCalledWith('u1');
    expect(screen.getByText('No linked children found')).toBeInTheDocument();
    expect(screen.queryByTestId('ChildAssignmentCard')).not.toBeInTheDocument();
  });

  it('selects the only child, reads that child\'s assignments and shows the empty assignment state', () => {
    hooks.children = [{ id: 'child-1', first_name: 'Ada', last_name: 'L' }];
    wrap(<ChildAssignments />);
    expect(hooks.assignmentsArg).toHaveBeenLastCalledWith('child-1');
    expect(screen.getByText('No assignments found')).toBeInTheDocument();
    expect(screen.queryByText('No linked children found')).not.toBeInTheDocument();
    // A single child needs no selector.
    expect(screen.queryByText('Select Child:')).not.toBeInTheDocument();
  });
});
