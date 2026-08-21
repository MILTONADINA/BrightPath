import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

import { ChildAssignmentStatsCards } from '@/pages/parent/ChildAssignmentStatsCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultStats = { total: 10, pending: 2, submitted: 3, graded: 4, overdue: 1 };

describe('ChildAssignmentStatsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ChildAssignmentStatsCards stats={defaultStats} />);
    expect(container).toBeTruthy();
  });

  it('displays total assignment count', () => {
    const { getByText } = wrap(<ChildAssignmentStatsCards stats={defaultStats} />);
    expect(getByText('10')).toBeTruthy();
  });

  it('displays overdue count', () => {
    const { getByText } = wrap(<ChildAssignmentStatsCards stats={defaultStats} />);
    expect(getByText('1')).toBeTruthy();
  });

  it('renders progress bar when total > 0', () => {
    const { getAllByTestId } = wrap(<ChildAssignmentStatsCards stats={defaultStats} />);
    expect(getAllByTestId('progress').length).toBeGreaterThan(0);
  });

  it('does not render progress bar when total is 0', () => {
    const stats = { total: 0, pending: 0, submitted: 0, graded: 0, overdue: 0 };
    const { queryAllByTestId } = wrap(<ChildAssignmentStatsCards stats={stats} />);
    expect(queryAllByTestId('progress').length).toBe(0);
  });
});
