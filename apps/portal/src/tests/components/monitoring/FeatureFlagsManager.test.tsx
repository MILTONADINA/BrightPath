import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable mock return so each test can drive a different hook state
// (loading / undefined-data / empty-array / populated). This is what
// surfaces the R16-09 operator-precedence regression: the empty-state must
// render when `flags` is `undefined`, not only when it is an explicit `[]`.
const flagsState = vi.hoisted(() => ({
  current: { flags: undefined as unknown, isLoading: true, error: null as Error | null, refetch: vi.fn(), toggleFlag: vi.fn(), createFlag: vi.fn() },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTenantFeatureFlags', () => ({
  useTenantFeatureFlags: () => flagsState.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: { error: Error; retry: () => void }) => (
    <button onClick={retry}>{error.message}</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

import { FeatureFlagsManager } from '@/components/monitoring/FeatureFlagsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeatureFlagsManager', () => {
  beforeEach(() => {
    flagsState.current = { flags: undefined, isLoading: true, error: null, refetch: vi.fn(), toggleFlag: vi.fn(), createFlag: vi.fn() };
  });

  it('shows only a loading status while flags load', () => {
    wrap(<FeatureFlagsManager />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading feature flags...');
    expect(screen.queryByText('No feature flags configured')).toBeNull();
  });

  // R16-09 regression: `{!flags || flags.length === 0 && (<EmptyState/>)}`
  // mis-parses because && binds tighter than ||. When the data hook returns
  // `undefined` (its guaranteed state — useTenantFeatureFlags targets a route
  // the backend never exposes, and React Query leaves data undefined on
  // error), the buggy form short-circuits to the boolean `true` and React
  // renders nothing, suppressing the empty-state on the live /monitoring page.
  it('renders the empty-state when flags is undefined (not loading)', () => {
    flagsState.current = { flags: undefined, isLoading: false, error: null, refetch: vi.fn(), toggleFlag: vi.fn(), createFlag: vi.fn() };
    wrap(<FeatureFlagsManager />);
    expect(screen.getByText('No feature flags configured')).toBeTruthy();
  });

  it('renders the empty-state when flags is an empty array', () => {
    flagsState.current = { flags: [], isLoading: false, error: null, refetch: vi.fn(), toggleFlag: vi.fn(), createFlag: vi.fn() };
    wrap(<FeatureFlagsManager />);
    expect(screen.getByText('No feature flags configured')).toBeTruthy();
  });

  it('does NOT render the empty-state when flags are present', () => {
    flagsState.current = {
      flags: [{ id: 'f1', feature_key: 'beta', is_enabled: true, rollout_percentage: 50 }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      toggleFlag: vi.fn(),
      createFlag: vi.fn(),
    };
    wrap(<FeatureFlagsManager />);
    expect(screen.queryByText('No feature flags configured')).toBeNull();
  });

  it('renders a retryable failure instead of the configured-empty state', () => {
    const refetch = vi.fn();
    flagsState.current = { flags: undefined, isLoading: false, error: new Error('flags unavailable'), refetch, toggleFlag: vi.fn(), createFlag: vi.fn() };
    wrap(<FeatureFlagsManager />);
    expect(screen.getByText('flags unavailable')).toBeTruthy();
    expect(screen.queryByText('No feature flags configured')).toBeNull();
    screen.getByText('flags unavailable').click();
    expect(refetch).toHaveBeenCalled();
  });
});
