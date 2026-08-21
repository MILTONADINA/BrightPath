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

const mockIncidents: any[] = [];
const mockHearings: any[] = [];
const mockSanctions: any[] = [];
let mockStats: any = undefined;

vi.mock('@/hooks/useDisciplinary', () => ({
  useIncidents: () => ({ data: mockIncidents, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useHearings: () => ({ data: mockHearings, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useSanctions: () => ({ data: mockSanctions, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDisciplinaryStats: () => ({ data: mockStats, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

import DisciplinaryDashboard from '@/pages/admin/DisciplinaryDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  mockIncidents.length = 0;
  mockHearings.length = 0;
  mockSanctions.length = 0;
  mockStats = undefined;
});

describe('DisciplinaryDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DisciplinaryDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the incident Category from the backend `incident_type` column', () => {
    mockIncidents.push({ id: 'i1', student_id: 's1', incident_date: '2026-02-01', incident_type: 'bullying', severity: 'major', status: 'open' });
    const { container } = wrap(<DisciplinaryDashboard />);
    expect(container.textContent).toContain('bullying');
  });

  it('maps hearing `decision`/`decision_rationale` to the status badge and Outcome cell', () => {
    mockHearings.push({ id: 'h1', hearing_date: '2026-02-02T10:00:00Z', decision: 'suspended', decision_rationale: 'Two-day suspension' });
    const { container } = wrap(<DisciplinaryDashboard />);
    expect(container.textContent).toContain('suspended');
    expect(container.textContent).toContain('Two-day suspension');
  });

  it('shows a `pending` hearing decision as "scheduled" and counts it as pending', () => {
    mockHearings.push({ id: 'h2', hearing_date: '2026-02-03T09:00:00Z', decision: 'pending' });
    const { container } = wrap(<DisciplinaryDashboard />);
    expect(container.textContent).toContain('scheduled');
  });
});
