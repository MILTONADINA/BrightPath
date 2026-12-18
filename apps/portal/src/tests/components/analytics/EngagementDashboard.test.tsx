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

const eng = vi.hoisted(() => ({
  days: [] as number[],
  refetch: vi.fn(),
  state: {
    data: null as null | { logins: number; assignmentSubmissions: number; period: string },
    isLoading: true,
    error: null as Error | null,
  },
}));

vi.mock('@/hooks/useOnboardingAnalytics', () => ({
  useEngagementMetrics: (days: number) => {
    eng.days.push(days);
    return { ...eng.state, refetch: eng.refetch };
  },
}));

vi.mock('@/lib/utils/time', () => ({
  formatNumber: (n: number) => `n${n}`,
  calculatePercentageChange: vi.fn()
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: { error: Error; retry: () => void }) => (
    <div data-testid="errorstate">{error.message}<button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { EngagementDashboard } from '@/components/analytics/EngagementDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EngagementDashboard', () => {
  beforeEach(() => {
    eng.days.length = 0;
    eng.refetch.mockReset();
    eng.state = { data: null, isLoading: true, error: null };
  });

  it('requests the default 30-day window and shows the loading message', () => {
    const { getByText } = wrap(<EngagementDashboard />);
    expect(eng.days[0]).toBe(30);
    expect(getByText('Loading engagement data...')).toBeInTheDocument();
  });

  it('shows logins, submissions, their total and the server-stated window', () => {
    eng.state = { data: { logins: 120, assignmentSubmissions: 45, period: 'Last 30 days' }, isLoading: false, error: null };
    const { getByText } = wrap(<EngagementDashboard days={7} />);
    expect(eng.days[0]).toBe(7);
    const valueUnder = (label: string) => getByText(label).closest('[data-testid="card"]')?.querySelector('[data-testid="cardcontent"]')?.textContent;
    expect(valueUnder('Login events')).toBe('n120');
    expect(valueUnder('Assignment submissions')).toBe('n45');
    expect(valueUnder('Tracked events')).toBe('n165');
    expect(valueUnder('Reporting window')).toBe('Last 30 days');
  });

  it('shows a retryable error instead of zero metrics when the summary is missing', () => {
    eng.state = { data: null, isLoading: false, error: null };
    const { getByTestId, getByText, queryByText } = wrap(<EngagementDashboard />);
    expect(getByTestId('errorstate')).toHaveTextContent('Engagement summary unavailable');
    expect(queryByText('Login events')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(eng.refetch).toHaveBeenCalledTimes(1);
  });
});
