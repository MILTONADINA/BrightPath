import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const kcpeState = vi.hoisted(() => ({
  error: null as Error | null,
  progressLoading: false,
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/primary/useKCPEPrep', () => ({
  useKCPEPrep: () => ({
    students: [],
    modules: [{ id: 'm1', subject: 'mathematics', topic: 'Numbers', difficulty_level: 'easy' }],
    studentProgress: [],
    stats: undefined,
    isLoading: false,
    isModulesLoading: false,
    isStatsLoading: kcpeState.progressLoading,
    isStudentProgressLoading: kcpeState.progressLoading,
    error: kcpeState.error,
    refetch: vi.fn(),
    updateProgressMutation: { mutate: vi.fn(), isPending: false },
  }),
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/exams/PracticeTestList', () => ({
  PracticeTestList: ({ children, ...props }: any) => <div data-testid="practicetestlist" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import KCPEPrep from '@/pages/primary/KCPEPrep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('KCPEPrep', () => {
  it('INV-TRUTH-001: distinguishes a prep outage from zero modules', () => {
    kcpeState.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<KCPEPrep />);
    expect(getByTestId('read-error')).toBeTruthy();
    expect(queryByText('Total Modules')).toBeNull();
    kcpeState.error = null;
  });

  it('renders the stats tiles and each fetched module by topic', () => {
    const { getByText, queryByTestId } = wrap(<KCPEPrep />);
    expect(getByText('Total Modules')).toBeInTheDocument();
    expect(getByText('Numbers')).toBeInTheDocument();
    expect(queryByTestId('read-error')).toBeNull();
  });

  it('does not render loading progress as zero or not-started state', () => {
    kcpeState.progressLoading = true;
    wrap(<KCPEPrep />);

    expect(screen.getByText('Loading student progress...')).toBeInTheDocument();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('Start')).toBeNull();
    kcpeState.progressLoading = false;
  });
});
