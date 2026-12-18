import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const researchQueries = vi.hoisted(() => ({
  projectsError: null as Error | null,
  staffError: null as Error | null,
  enrollmentsError: null as Error | null,
  refetchProjects: vi.fn(),
  refetchStaff: vi.fn(),
  refetchEnrollments: vi.fn(),
}));

vi.mock('@/hooks/useResearchProjects', () => ({
  useResearchProjects: () => ({ data: [], isLoading: false, error: researchQueries.projectsError, refetch: researchQueries.refetchProjects }),
  useStaffSupervisors: () => ({ data: [], isLoading: false, error: researchQueries.staffError, refetch: researchQueries.refetchStaff }),
  useProgramEnrollments: () => ({ data: [], isLoading: false, error: researchQueries.enrollmentsError, refetch: researchQueries.refetchEnrollments }),
  useSaveResearchProject: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteResearchProject: () => ({ mutate: vi.fn(), isPending: false }),
}));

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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: any) => <button data-testid="errorstate" onClick={retry}>Research data unavailable</button>,
}));

vi.mock('@/components/admin/ResearchProjectDialog', () => ({
  ResearchProjectDialog: () => <div data-testid="research-dialog" />,
  DeleteResearchProjectDialog: () => <div data-testid="delete-research-dialog" />,
}));

vi.mock('@/pages/admin/ResearchProjectStats', () => ({
  ResearchProjectStats: (props: any) => <div data-testid="ResearchProjectStats">{props.children || 'ResearchProjectStats'}</div>
}));

import ResearchProjects from '@/pages/admin/ResearchProjects';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  researchQueries.projectsError = null;
  researchQueries.staffError = null;
  researchQueries.enrollmentsError = null;
  researchQueries.refetchProjects.mockReset();
  researchQueries.refetchStaff.mockReset();
  researchQueries.refetchEnrollments.mockReset();
});

describe('ResearchProjects', () => {
  it('shows the Research Projects header and a "No research projects found" empty state when there are none', () => {
    const { getByTestId, getByText, queryByTestId } = wrap(<ResearchProjects />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Research Projects');
    expect(getByText('No research projects found')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it.each([
    ['projectsError', 'refetchProjects'],
    ['staffError', 'refetchStaff'],
    ['enrollmentsError', 'refetchEnrollments'],
  ] as const)('REGRESSION INV-TRUTH-001: guards a rejected %s read', (errorKey, refetchKey) => {
    researchQueries[errorKey] = new Error(`${errorKey} unavailable`);
    const { getByTestId, queryByText } = wrap(<ResearchProjects />);

    expect(getByTestId('errorstate')).toHaveTextContent('Research data unavailable');
    expect(queryByText('No research projects found')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(researchQueries[refetchKey]).toHaveBeenCalledTimes(1);
  });
});
