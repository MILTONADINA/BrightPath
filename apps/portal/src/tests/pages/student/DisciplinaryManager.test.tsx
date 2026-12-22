import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const disc = vi.hoisted(() => ({
  incidents: [] as unknown[],
  hearings: [] as unknown[],
  sanctions: [] as unknown[],
  stats: null as null | { totalIncidents: number; activeSanctions: number; pendingHearings: number },
  incidentsError: null as Error | null,
  isLoading: false,
}));

vi.mock('@/hooks/useDisciplinary', () => ({
  useIncidents: () => ({ data: disc.incidents, isLoading: disc.isLoading, error: disc.incidentsError }),
  useHearings: () => ({ data: disc.hearings, isLoading: false, error: null }),
  useSanctions: () => ({ data: disc.sanctions, isLoading: false, error: null }),
  useDisciplinaryStats: () => ({ data: disc.stats, isLoading: false, error: null }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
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

import DisciplinaryManager from '@/pages/student/DisciplinaryManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DisciplinaryManager', () => {
  beforeEach(() => {
    disc.incidents = [];
    disc.hearings = [];
    disc.sanctions = [];
    disc.stats = null;
    disc.incidentsError = null;
    disc.isLoading = false;
  });

  it('with no records shows the three empty states and "0 incidents"', () => {
    const { getAllByTestId, getByText } = wrap(<DisciplinaryManager />);
    expect(getAllByTestId('emptystate').map((e) => e.getAttribute('title'))).toEqual([
      'No incidents', 'No hearings', 'No sanctions',
    ]);
    expect(getByText('0 incidents')).toBeTruthy();
  });

  it('lists an incident with its student, category and severity, and shows the stats tile values', () => {
    disc.incidents = [{
      id: 'inc-1', incident_date: '2026-03-04', category: 'Bullying', severity: 'high', status: 'resolved',
      students: { first_name: 'Ada', last_name: 'Obi' },
    }];
    disc.stats = { totalIncidents: 7, activeSanctions: 2, pendingHearings: 3 };
    const { getByText, getAllByTestId } = wrap(<DisciplinaryManager />);
    expect(getByText('Ada Obi')).toBeTruthy();
    expect(getByText('Bullying')).toBeTruthy();
    expect(getByText('high')).toBeTruthy();
    expect(getByText('resolved')).toBeTruthy();
    expect(getByText('1 incidents')).toBeTruthy();
    const tile = (label: string) => getByText(label, { selector: '[data-testid="cardtitle"]' })
      .closest('[data-testid="card"]')?.querySelector('[data-testid="cardcontent"]')?.textContent;
    expect(tile('Total Incidents')).toBe('7');
    expect(tile('Pending Hearings')).toBe('3');
    expect(tile('Active Sanctions')).toBe('2');
    expect(getAllByTestId('emptystate').map((e) => e.getAttribute('title'))).toEqual(['No hearings', 'No sanctions']);
  });

  it('when a read fails shows the load-failure state instead of empty lists', () => {
    disc.incidentsError = new Error('offline');
    const { getByTestId, queryByTestId } = wrap(<DisciplinaryManager />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load disciplinary records');
    expect(queryByTestId('emptystate')).toBeNull();
  });

  it('while loading shows a progress indicator only', () => {
    disc.isLoading = true;
    const { getByRole, queryByTestId } = wrap(<DisciplinaryManager />);
    expect(getByRole('progressbar')).toBeTruthy();
    expect(queryByTestId('emptystate')).toBeNull();
    expect(queryByTestId('pageheader')).toBeNull();
  });
});
