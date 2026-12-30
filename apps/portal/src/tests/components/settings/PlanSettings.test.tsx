import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useUsageTracking', () => ({
  useUsageTracking: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

const plan = vi.hoisted(() => ({ value: null as Record<string, unknown> | null, error: null as Error | null }));

vi.mock('@/lib/api/settings', () => ({
  fetchActivePlanInstance: vi.fn(async () => {
    if (plan.error) throw plan.error;
    return plan.value;
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="plan-error">{title}</div>,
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ children, ...props }: any) => <div data-testid="separator" {...props}>{children}</div>
}));

vi.mock('@/components/settings/UpgradeRequestDialog', () => ({
  UpgradeRequestDialog: (props: any) => <div data-testid="UpgradeRequestDialog">{props.children || 'UpgradeRequestDialog'}</div>
}));

import { fetchActivePlanInstance } from '@/lib/api/settings';
import { PlanSettings } from '@/components/settings/PlanSettings';

// A per-render client: a shared one would carry one test's plan into the next.
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
  >
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  plan.value = null;
  plan.error = null;
});

describe('PlanSettings', () => {
  it('shows the loading message, then the plan card with Request Upgrade after the plan read resolves', async () => {
    vi.mocked(fetchActivePlanInstance).mockClear();
    wrap(<PlanSettings />);
    expect(screen.getByText('Loading plan information...')).toBeInTheDocument();
    expect(await screen.findByText('Request Upgrade')).toBeInTheDocument();
    expect(fetchActivePlanInstance).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Your current subscription plan')).toBeInTheDocument();
    expect(screen.queryByTestId('plan-error')).toBeNull();
  });

  it('renders an outage instead of relabelling a paid tenant as Free Plan', async () => {
    plan.error = new Error('billing unavailable');
    wrap(<PlanSettings />);
    await waitFor(() => expect(screen.getByTestId('plan-error')).toHaveTextContent('Failed to load plan information'));
    expect(screen.queryByText('Free Plan')).toBeNull();
    expect(screen.queryByText('active')).toBeNull();
  });

  /**
   * `plan_definitions` has monthly_price/yearly_price and NO currency column,
   * so this card had nothing to label the price with and printed a "KES"
   * literal — for all 54 markets. The unit lives on the tenant
   * (`tenants.currency`, VarChar(3) DEFAULT 'KES') and now travels with the
   * payload.
   */
  it("REGRESSION: prices the plan in the TENANT's currency, not a KES literal", async () => {
    plan.value = {
      id: 'pi-1',
      tenant_id: 't1',
      status: 'active',
      cadence: 'monthly',
      monthly_price: 50000,
      currency: 'NGN',
      start_date: '2026-01-01',
    };
    wrap(<PlanSettings />);
    await waitFor(() => expect(screen.getByText(/50,000/)).toBeTruthy());
    expect(document.body.textContent).toContain('₦ 50,000');
    expect(document.body.textContent).not.toContain('KES');
  });

  it('falls back to KES only when the payload carries no unit', async () => {
    plan.value = {
      id: 'pi-2',
      tenant_id: 't1',
      status: 'active',
      cadence: 'monthly',
      monthly_price: 1000,
      start_date: '2026-01-01',
    };
    wrap(<PlanSettings />);
    await waitFor(() => expect(screen.getByText(/1,000/)).toBeTruthy());
    expect(document.body.textContent).toContain('KSh 1,000');
  });

  /**
   * "(save 15%)" was a literal beside every annual price. Nothing compared the
   * annual price with twelve monthly ones, so it was printed for a plan at no
   * discount at all — and for one that was DEARER annually.
   */
  it('REGRESSION: states the saving it actually computes', async () => {
    plan.value = {
      id: 'pi-3',
      tenant_id: 't1',
      status: 'active',
      cadence: 'annual',
      monthly_price: 1000,
      annual_price: 10800, // 12 x 1000 = 12,000 -> a real 10% saving
      currency: 'KES',
      start_date: '2026-01-01',
    };
    wrap(<PlanSettings />);
    await waitFor(() => expect(screen.getByText(/10,800/)).toBeTruthy());
    expect(document.body.textContent).toContain('(save 10%)');
    expect(document.body.textContent).not.toContain('15%');
  });

  it('REGRESSION: says nothing when the annual price is no cheaper', async () => {
    plan.value = {
      id: 'pi-4',
      tenant_id: 't1',
      status: 'active',
      cadence: 'annual',
      monthly_price: 1000,
      annual_price: 13000, // DEARER than paying monthly
      currency: 'KES',
      start_date: '2026-01-01',
    };
    wrap(<PlanSettings />);
    await waitFor(() => expect(screen.getByText(/13,000/)).toBeTruthy());
    expect(document.body.textContent).not.toContain('save');
  });
});
