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

const extraReads = vi.hoisted(() => ({
  activities: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  sessions: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  stats: { data: null as any, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useExtraCurricular', () => ({
  useActivities: () => extraReads.activities,
  useActivitySessions: () => extraReads.sessions,
  useActivitiesStats: () => extraReads.stats,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="errorstate">{title}<button onClick={retry}>Retry</button></div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import ExtraCurricularManager from '@/pages/admin/ExtraCurricularManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ExtraCurricularManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    extraReads.activities = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    extraReads.sessions = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    extraReads.stats = { data: null, isLoading: false, error: null, refetch: vi.fn() };
  });

  it('shows the manager header with the no-activities and no-upcoming-sessions empty states when all reads succeed empty', () => {
    wrap(<ExtraCurricularManager />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Extra-Curricular Manager');
    expect(screen.getByText('No activities')).toBeInTheDocument();
    expect(screen.getByText('No upcoming sessions')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it.each(['sessions', 'stats'] as const)('renders and retries a %s rejection before empty tabs/KPIs', (key) => {
    extraReads[key].error = new Error(`${key} outage`);
    wrap(<ExtraCurricularManager />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('Extra-curricular data unavailable');
    expect(screen.queryByTestId('tabs')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(extraReads[key].refetch).toHaveBeenCalledTimes(1);
  });
});
