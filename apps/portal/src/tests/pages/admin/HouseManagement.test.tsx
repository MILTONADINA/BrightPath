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

// Backend leaderboard shape: { house, totalPoints }[] — the page must read the
// nested house fields and surface totalPoints (not the always-0 stored column).
const leaderboardData = [
  { house: { id: 'h1', name: 'Red House', color: '#ff0000', points_total: 0 }, totalPoints: 42 },
  { house: { id: 'h2', name: 'Blue House', color: '#0000ff', points_total: 0 }, totalPoints: 17 },
];

const houseReads = vi.hoisted(() => ({
  houses: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  leaderboard: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useHouses: () => houseReads.houses,
  useHouseLeaderboard: () => houseReads.leaderboard,
  useCreateHouse: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import HouseManagement from '@/pages/admin/HouseManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HouseManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    houseReads.houses = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    houseReads.leaderboard = { data: leaderboardData, isLoading: false, error: null, refetch: vi.fn() };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<HouseManagement />);
    expect(container).toBeTruthy();
  });

  it('surfaces nested house names and computed totalPoints from the leaderboard', () => {
    const { getByText, getAllByText } = wrap(<HouseManagement />);
    // House names come from entry.house.name (not a flat house.name)
    expect(getAllByText(/Red House/).length).toBeGreaterThan(0);
    expect(getAllByText(/Blue House/).length).toBeGreaterThan(0);
    // Points come from entry.totalPoints, surfaced as points_total (not the 0 column)
    expect(getByText('42')).toBeTruthy();
    expect(getByText('17')).toBeTruthy();
  });

  it('renders and retries a leaderboard rejection before zero-point standings', () => {
    houseReads.leaderboard = { data: [], isLoading: false, error: new Error('leaderboard outage'), refetch: vi.fn() };
    wrap(<HouseManagement />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('House data unavailable');
    expect(screen.queryByText('House Leaderboard')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(houseReads.leaderboard.refetch).toHaveBeenCalledTimes(1);
  });
});
