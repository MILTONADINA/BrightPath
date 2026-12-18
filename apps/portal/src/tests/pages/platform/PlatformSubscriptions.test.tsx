import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const navigateSpy = vi.fn();
let currentSearch = new URLSearchParams();
const auth = vi.hoisted(() => ({ role: 'platform_admin' }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: auth.role }],
    hasRole: (role: string) => auth.role === role,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateSpy,
    useParams: () => ({}),
    useSearchParams: () => [currentSearch, vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

const summary = vi.hoisted(() => ({ value: null as unknown, error: null as Error | null }));
vi.mock('@/lib/api/platform', () => ({
  fetchPlatformSubscriptionSummary: () => summary.error ? Promise.reject(summary.error) : Promise.resolve(summary.value),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

import PlatformSubscriptions from '@/pages/platform/PlatformSubscriptions';

// A FRESH client per render: the query key is constant, so a shared client
// replays the first test's cached payload into every later one.
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('PlatformSubscriptions', () => {
  beforeEach(() => {
    navigateSpy.mockClear();
    currentSearch = new URLSearchParams();
    summary.error = null;
    auth.role = 'platform_admin';
  });

  it('shows the page heading with loading placeholders, not zero figures, while the summary is pending', async () => {
    summary.value = { planMix: [{ tier: 'trial', count: 4 }], renewalsThisMonth: 5, activeTenants: 4 };
    wrap(<PlatformSubscriptions />);
    expect(screen.getByRole('heading', { level: 1, name: 'Subscriptions & Entitlements' })).toBeInTheDocument();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.getByTestId('renewals-this-month')).toHaveTextContent('…');
    expect(await screen.findByText('Trial')).toBeInTheDocument();
    expect(screen.getByTestId('renewals-this-month')).toHaveTextContent('5');
    expect(screen.queryByText('Loading…')).toBeNull();
  });

  it('does not show the billing-issues banner without ?filter=issues', () => {
    wrap(<PlatformSubscriptions />);
    expect(screen.queryByTestId('billing-issues-alert')).toBeNull();
  });

  // R6-28 regression: the platform dashboard's "View All Payment Issues"
  // drill-down lands here with ?filter=issues; the page must acknowledge it.
  it('surfaces a billing-issues banner when ?filter=issues is present', () => {
    currentSearch = new URLSearchParams('filter=issues');
    wrap(<PlatformSubscriptions />);
    expect(screen.getByTestId('billing-issues-alert')).toBeInTheDocument();
  });

  it('routes the billing-issues banner CTA to the revenue dashboard', () => {
    currentSearch = new URLSearchParams('filter=issues');
    wrap(<PlatformSubscriptions />);
    fireEvent.click(screen.getByText('View overdue tenants'));
    expect(navigateSpy).toHaveBeenCalledWith('/platform-admin/revenue');
  });

  it('keeps vendor subscription access read-only', () => {
    auth.role = 'vendor';
    wrap(<PlatformSubscriptions />);

    expect(screen.getByText('Read-only subscription access')).toBeInTheDocument();
    expect(screen.queryByText('Manage Features')).not.toBeInTheDocument();
  });

  it('preserves platform-admin entitlement management', () => {
    wrap(<PlatformSubscriptions />);
    expect(screen.getByText('Manage Features')).toBeInTheDocument();
  });

  // The plan mix (12 / 45 / 128) and renewal pipeline (28) were literals typed
  // into the JSX under headings that assert measurement, and the component
  // issued no query at all — every deployment saw the same four numbers.
  describe('REGRESSION: figures come from the platform, not the JSX', () => {
    it('renders the real tier mix', async () => {
      summary.value = {
        planMix: [
          { tier: 'basic', count: 7 },
          { tier: 'enterprise', count: 2 },
        ],
        renewalsThisMonth: 3,
        activeTenants: 9,
      };
      wrap(<PlatformSubscriptions />);
      expect(await screen.findByText('7')).toBeTruthy();
      expect(screen.getByText('Enterprise')).toBeTruthy();
      expect(screen.getByTestId('renewals-this-month').textContent).toBe('3');
      const body = document.body.textContent || '';
      expect(body).not.toContain('128');
      expect(body).not.toContain('45');
    });

    it('renders an honest empty state rather than invented counts', async () => {
      summary.value = { planMix: [], renewalsThisMonth: 0, activeTenants: 0 };
      wrap(<PlatformSubscriptions />);
      expect(await screen.findByTestId('plan-mix-empty')).toBeTruthy();
    });
  });

  it('surfaces a summary outage instead of empty plan mix and zero renewals', async () => {
    summary.error = new Error('summary offline');
    wrap(<PlatformSubscriptions />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('summary offline');
    expect(screen.queryByTestId('renewals-this-month')).not.toBeInTheDocument();
  });
});
