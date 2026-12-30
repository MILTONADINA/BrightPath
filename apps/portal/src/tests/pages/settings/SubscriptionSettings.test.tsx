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

const entitlementState = vi.hoisted(() => ({
  error: null as Error | null,
  isKnown: true,
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({
  isLoading: false,
  hasEntitlement: () => true,
  entitlements: [],
  error: entitlementState.error,
  isKnown: entitlementState.isKnown,
  refetch: entitlementState.refetch,
}) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry: () => void }) => <button data-testid="error-state" onClick={retry}>unavailable</button>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

import SubscriptionSettings from '@/pages/settings/SubscriptionSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubscriptionSettings', () => {
  beforeEach(() => {
    entitlementState.error = null;
    entitlementState.isKnown = true;
    entitlementState.refetch.mockClear();
  });

  it('shows the verified no-subscription and no-features states when entitlements are known and empty', () => {
    const { getByText, queryByTestId } = wrap(<SubscriptionSettings />);
    expect(getByText('Current Plan')).toBeInTheDocument();
    expect(getByText('No Active Subscription')).toBeInTheDocument();
    expect(getByText('No features available. Subscribe to a plan to access features.')).toBeInTheDocument();
    expect(queryByTestId('error-state')).toBeNull();
  });

  it('renders an unavailable state instead of a no-plan decision on outage', () => {
    entitlementState.error = new Error('subscription unavailable');
    const { getByTestId, queryByText } = wrap(<SubscriptionSettings />);
    getByTestId('error-state').click();
    expect(entitlementState.refetch).toHaveBeenCalledTimes(1);
    expect(queryByText('No Active Subscription')).toBeNull();
  });
});
