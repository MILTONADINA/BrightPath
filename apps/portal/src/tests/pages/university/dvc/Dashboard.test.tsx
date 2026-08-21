import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test DVC' }, roles: [{ role: 'dvc' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

const dvcState = vi.hoisted(() => ({
  error: null as Error | null,
  research: [] as Array<Record<string, unknown>>,
  theses: [] as Array<Record<string, unknown>>,
}));
const dvcQuery = (data: unknown) => ({ data, isLoading: false, error: dvcState.error, refetch: vi.fn() });
vi.mock('@/hooks/useUniversity', () => ({
  useDVCStats: () => dvcQuery({ faculties: 5, departments: 20, researchProjects: 0, thesisSubmissions: 0 }),
  useDVCFaculties: () => dvcQuery([]),
  useResearchProjects: () => dvcQuery(dvcState.research),
  useThesisSubmissions: () => dvcQuery(dvcState.theses),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ title }: any) => <div>{title}</div> }));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '2026-01-01'
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, ...props }: any) => <div data-testid="tabs" data-value={value} {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" {...props} />
}));

import DVCDashboard from '@/pages/university/dvc/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DVCDashboard', () => {
  beforeEach(() => { dvcState.error = null; dvcState.research = []; dvcState.theses = []; });

  it('renders without crashing', () => {
    const { container } = wrap(<DVCDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders a failed dependency distinctly from authoritative empty metrics', () => {
    dvcState.error = new Error('DVC API offline');
    wrap(<DVCDashboard />);
    expect(screen.getByText('Failed to load DVC dashboard')).toBeTruthy();
    expect(screen.queryByText('DVC Academic Dashboard')).toBeNull();
  });

  it('routes a research-only pending queue to the research tab', () => {
    dvcState.research = [{ id: 'research-tag', status: 'pending', title: 'Research Tagged' }];
    wrap(<DVCDashboard />);
    fireEvent.click(screen.getByText('Review Research (1)'));
    expect(screen.getByTestId('tabs').getAttribute('data-value')).toBe('research');
    expect(screen.queryByText(/Review Theses/)).toBeNull();
  });

  it('preserves separate actions for a mixed research and thesis queue', () => {
    dvcState.research = [{ id: 'research-tag', status: 'submitted', title: 'Research Tagged' }];
    dvcState.theses = [{ id: 'thesis-tag', status: 'under_review', title: 'Thesis Tagged' }];
    wrap(<DVCDashboard />);
    expect(screen.getByText('Review Research (1)')).toBeTruthy();
    fireEvent.click(screen.getByText('Review Theses (1)'));
    expect(screen.getByTestId('tabs').getAttribute('data-value')).toBe('thesis');
  });

  it('does not publish fabricated quality-assurance metrics', () => {
    wrap(<DVCDashboard />);
    expect(screen.getByText(/Quality metrics are unavailable/)).toBeTruthy();
    expect(screen.queryByText('87%')).toBeNull();
    expect(screen.queryByText('92%')).toBeNull();
    expect(screen.queryByText('4.2/5')).toBeNull();
    expect(screen.queryByText('156')).toBeNull();
  });

  it('renders DVC Academic Dashboard heading', () => {
    const { getByText } = wrap(<DVCDashboard />);
    expect(getByText('DVC Academic Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<DVCDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<DVCDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows no faculties state when no faculties configured', () => {
    const { getByText } = wrap(<DVCDashboard />);
    expect(getByText('No faculties configured')).toBeTruthy();
  });
});
