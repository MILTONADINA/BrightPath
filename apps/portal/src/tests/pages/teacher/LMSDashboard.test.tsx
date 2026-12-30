import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const lmsApi = vi.hoisted(() => ({ stats: vi.fn().mockResolvedValue({}), assignments: vi.fn().mockResolvedValue([]), forums: vi.fn().mockResolvedValue([]) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
// FR-001: the LMS materials capability is enabled for these content tests.
vi.mock('@/hooks/useLmsCapabilities', () => ({
  useLmsCapabilities: () => ({ data: ['materials'], isSuccess: true, isPending: false, isError: false, refetch: vi.fn() }),
  useLmsCapability: (capability: string) => ({ isCapabilityEnabled: capability === 'materials', isSuccess: true, isPending: false, isError: false, refetch: vi.fn() }),
}));


vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: { getLMSStats: (...a: unknown[]) => lmsApi.stats(...a), getRecentLMSAssignments: (...a: unknown[]) => lmsApi.assignments(...a), getForumActivity: (...a: unknown[]) => lmsApi.forums(...a) }
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/pages/teacher/LMSStatsCards', () => ({
  LMSStatsCards: (props: any) => <div data-testid="LMSStatsCards">{props.children || 'LMSStatsCards'}</div>
}));

import LMSDashboard from '@/pages/teacher/LMSDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LMSDashboard', () => {
  it('INV-TRUTH-001: distinguishes an assignments outage from no recent assignments', async () => { lmsApi.assignments.mockRejectedValueOnce(new Error('offline')); const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const { findByTestId, queryByText } = render(<QueryClientProvider client={localQc}><MemoryRouter><LMSDashboard /></MemoryRouter></QueryClientProvider>); expect(await findByTestId('read-error')).toBeTruthy(); expect(queryByText('Recent Assignments')).toBeNull(); });
  it('loads stats, recent assignments and forum activity for the signed-in teacher and tenant, then shows the empty assignments state', async () => {
    lmsApi.stats.mockClear(); lmsApi.assignments.mockClear(); lmsApi.forums.mockClear();
    const { findByText, getByTestId, queryByTestId } = wrap(<LMSDashboard />);
    expect(await findByText('No assignments yet')).toBeInTheDocument();
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'LMS Dashboard');
    expect(lmsApi.stats).toHaveBeenCalledWith('u1', 't1');
    expect(lmsApi.assignments).toHaveBeenCalledWith('u1', 't1');
    expect(lmsApi.forums).toHaveBeenCalledWith('u1', 't1');
    expect(queryByTestId('read-error')).toBeNull();
  });
});
