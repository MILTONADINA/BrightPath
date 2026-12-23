import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/owner', () => ({
  fetchTenantPlanCode: vi.fn(),
  fetchUsageMetrics: vi.fn(),
  fetchLatestUsageSnapshot: vi.fn()
}));

vi.mock('@/lib/features/usageTracking', () => ({
  getUsageSummary: vi.fn()
}));

vi.mock('@/lib/features/planMatrix', () => ({
  getPlanLimit: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="usage-error">{title}</div>,
}));

import { UsageMetricsCard } from '@/components/owner/usage/UsageMetricsCard';
import { fetchTenantPlanCode, fetchUsageMetrics, fetchLatestUsageSnapshot } from '@/lib/api/owner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  qc.clear();
  vi.mocked(fetchTenantPlanCode).mockReset().mockResolvedValue(null);
});

describe('UsageMetricsCard', () => {
  it('reads the tenant plan and, with no plan, shows No usage data available without fetching usage', async () => {
    const { findByText, queryByTestId } = wrap(<UsageMetricsCard organizationId="id1" />);
    expect(await findByText('No usage data available')).toBeInTheDocument();
    await waitFor(() => expect(fetchTenantPlanCode).toHaveBeenCalledTimes(1));
    expect(fetchUsageMetrics).not.toHaveBeenCalled();
    expect(fetchLatestUsageSnapshot).not.toHaveBeenCalled();
    expect(queryByTestId('usage-error')).toBeNull();
  });

  it('renders an error instead of no usage data when the plan-code read fails', async () => {
    vi.mocked(fetchTenantPlanCode).mockRejectedValue(new Error('plan lookup failed'));
    const { getByTestId, queryByText } = wrap(<UsageMetricsCard organizationId="id1" />);
    await waitFor(() => expect(getByTestId('usage-error')).toHaveTextContent('Failed to load usage metrics'));
    expect(queryByText('No usage data available')).toBeNull();
  });
});
