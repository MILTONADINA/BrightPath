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

const usageState = vi.hoisted(() => ({ currentUsage: { storage_gb: 5, api_calls: null } as any }));
const planState = vi.hoisted(() => ({ parameters: { storage_gb: 20, api_calls: 250000 } as Record<string, number> }));
vi.mock('@/hooks/useUsageTracking', () => ({
  useUsageTracking: () => ({ currentUsage: usageState.currentUsage, isLoading: false, error: null, refetch: vi.fn() })
}));
vi.mock('@/hooks/usePlanFeatures', () => ({
  usePlanFeatures: () => ({ effectiveParameters: planState.parameters, isLoading: false })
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import UsageTrackingDashboard from '@/pages/admin/UsageTrackingDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsageTrackingDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<UsageTrackingDashboard />);
    expect(container).toBeTruthy();
  });

  it('uses plan quotas and preserves null API usage as not tracked (INV-TRUTH-002)', () => {
    planState.parameters = { storage_gb: 20, api_calls: 250000 };
    wrap(<UsageTrackingDashboard />);

    expect(screen.getByText('of 20 GB allocated')).toBeInTheDocument();
    expect(screen.getByText('Not tracked')).toBeInTheDocument();
    expect(screen.getByText('of 250,000 limit')).toBeInTheDocument();
    const progress = screen.getAllByTestId('progress');
    expect(progress).toHaveLength(1);
    expect(progress[0]).toHaveAttribute('value', '25');
  });

  it('renders an unresolved plan limit as an em dash without a fabricated bar', () => {
    planState.parameters = {};
    wrap(<UsageTrackingDashboard />);
    expect(screen.getByText('of — allocated')).toBeInTheDocument();
    expect(screen.getByText('of — limit')).toBeInTheDocument();
    expect(screen.queryByTestId('progress')).not.toBeInTheDocument();
  });
});
