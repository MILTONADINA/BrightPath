import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const statsHook = vi.hoisted(() => {
  const state = { data: null, isLoading: true, error: null as Error | null };
  return { state, useStudentStats: vi.fn((..._args: Array<string | undefined>) => state) };
});
vi.mock('@/hooks/useStudentStats', () => ({ useStudentStats: statsHook.useStudentStats }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { StudentStatsCard } from '@/components/grades/StudentStatsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentStatsCard', () => {
  it('requests stats for the student/class/term and shows only the spinner while loading', () => {
    Object.assign(statsHook.state, { isLoading: true, error: null });
    wrap(<StudentStatsCard studentId="s1" classId="c1" termId="t9" />);
    expect(statsHook.useStudentStats).toHaveBeenCalledWith('s1', 'c1', 't9');
    expect(screen.getByTestId('loadingspinner')).toBeInTheDocument();
    expect(screen.queryByText('Average Score')).toBeNull();
  });

  it('shows the failure alert when the stats query errors', () => {
    Object.assign(statsHook.state, { isLoading: false, error: new Error('boom') });
    wrap(<StudentStatsCard studentId="s1" />);
    expect(screen.getByText('Failed to load student statistics')).toBeInTheDocument();
    expect(screen.queryByTestId('loadingspinner')).toBeNull();
  });

  it('shows the empty-data alert when no stats are returned', () => {
    Object.assign(statsHook.state, { isLoading: false, error: null });
    wrap(<StudentStatsCard studentId="s1" />);
    expect(screen.getByText('No assessment data available yet')).toBeInTheDocument();
  });
});
