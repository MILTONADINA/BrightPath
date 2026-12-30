import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const activityReads = vi.hoisted(() => ({
  activities: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  stats: { data: null as any, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useExtraCurricular', () => ({
  useActivities: () => activityReads.activities,
  useActivitiesStats: () => activityReads.stats,
  useCreateActivity: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="errorstate">{title}<button onClick={retry}>Retry</button></div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/CreateActivityDialog', () => ({
  CreateActivityDialog: (props: any) => <div data-testid="CreateActivityDialog">{props.children || 'CreateActivityDialog'}</div>
}));

import ExtraCurricularActivities from '@/pages/admin/ExtraCurricularActivities';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ExtraCurricularActivities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    activityReads.activities = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    activityReads.stats = { data: null, isLoading: false, error: null, refetch: vi.fn() };
  });

  it('shows the page header, the KPI labels and the no-activities message for an empty school', () => {
    activityReads.stats.data = { totalActivities: 0, activeActivities: 0, totalParticipation: 0, upcomingSessions: 0 };
    wrap(<ExtraCurricularActivities />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Extra-Curricular Activities');
    expect(screen.getByText('Total Activities')).toBeInTheDocument();
    expect(screen.getByText('No activities found')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('shows the measured activity KPIs from the stats read', () => {
    activityReads.stats.data = { totalActivities: 14, activeActivities: 11, totalParticipation: 312, upcomingSessions: 6 };
    wrap(<ExtraCurricularActivities />);
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('11')).toBeInTheDocument();
    expect(screen.getByText('312')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
  });

  it('renders and retries a stats rejection before zero activity KPIs', () => {
    activityReads.stats.error = new Error('stats outage');
    wrap(<ExtraCurricularActivities />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('Activity data unavailable');
    expect(screen.queryByText('Total Activities')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(activityReads.stats.refetch).toHaveBeenCalledTimes(1);
  });
});
