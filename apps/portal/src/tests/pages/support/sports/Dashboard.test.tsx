import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));
vi.mock('@/lib/backend-api', () => ({
  backendApi: { request: vi.fn(async () => ({ data: { data: [], meta: { nextCursor: null } } })) },
}));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));
const teamsState = vi.hoisted(() => ({ teams: [] as any[] }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Sports data unavailable</button>,
}));

vi.mock('@/hooks/useSports', () => ({
  useSportsStats: () => ({ data: { teams: 3, athletes: 45, upcomingEvents: 2, recentWins: 5 }, isLoading: false, ...reads }),
  useSportsTeams: () => ({ data: teamsState.teams, isLoading: false, ...reads }),
  useSportsEvents: () => ({ data: [] }),
  useCreateSportsEvent: () => ({ mutate: vi.fn(), isPending: false }),
  useCreateSportsTeam: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabs-trigger" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

import SportsCoachDashboard from '@/pages/support/sports/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
  teamsState.teams = [];
});

describe('SportsCoachDashboard', () => {
  it('renders an outage instead of zero sports KPIs and an empty team list', () => {
    reads.error = new Error('sports offline');
    const { getByTestId, queryByText } = wrap(<SportsCoachDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(2);
    expect(queryByText('Active Teams')).toBeNull();
    expect(queryByText('No teams configured')).toBeNull();
  });

  it('renders the dashboard heading', () => {
    const { getByText } = wrap(<SportsCoachDashboard />);
    expect(getByText('Sports Coach Dashboard')).toBeTruthy();
  });

  it('only offers event fields that the backend persists', () => {
    const { getAllByText, getByText, queryByText } = wrap(<SportsCoachDashboard />);
    fireEvent.click(getAllByText('Schedule Event')[0]);
    expect(queryByText('Team')).toBeNull();
    expect(queryByText('Venue')).toBeNull();
    expect(getByText('Location')).toBeTruthy();
  });

  it('opens the New team form from the empty state', async () => {
    const { getByRole } = wrap(<SportsCoachDashboard />);
    fireEvent.click(getByRole('button', { name: 'New team' }));
    expect(await screen.findByRole('combobox', { name: 'Coach' })).toBeInTheDocument();
  });

  it('offers New team above a filled team list', async () => {
    teamsState.teams = [{ id: 't1', name: 'Lions FC', sport: 'football', category: null, tenant_id: 't1' }];
    const { getByRole } = wrap(<SportsCoachDashboard />);
    fireEvent.click(getByRole('button', { name: 'New team' }));
    expect(await screen.findByRole('combobox', { name: 'Coach' })).toBeInTheDocument();
  });
});
