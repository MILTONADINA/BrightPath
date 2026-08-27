import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const mockUpgradeMutate = vi.fn();
const queryState = vi.hoisted(() => ({
  currentPlanError: null as Error | null,
  plansError: null as Error | null,
  refetchCurrentPlan: vi.fn(),
  refetchPlans: vi.fn(),
  upgradeData: undefined as undefined | {
    kind: 'checkout';
    invoice_id: string;
    amount: string;
    currency: string;
    client_secret: string;
    publishable_key: string;
  },
  resetUpgrade: vi.fn(),
}));

// R11-12: the plan list must populate from usePlanDefinitions and the Upgrade
// button must dispatch the real upgrade with the plan_catalog UUID (planId).
const mockPlans = [
  { id: 'plan-free-uuid', tier: 'free', name: 'Free', description: 'Starter', monthly_price: '0.00', yearly_price: '0.00', plan_entitlements: [{ id: 'e1', feature_key: 'reports', limit_value: null, is_enabled: true }] },
  { id: 'plan-std-uuid', tier: 'standard', name: 'Standard', description: 'Growing schools', monthly_price: '29.00', yearly_price: '348.00', plan_entitlements: [{ id: 'e2', feature_key: 'finance', limit_value: null, is_enabled: true }] },
];

vi.mock('@/hooks/usePlanGating', () => ({
  useTenantPlan: () => ({ data: { id: 'sub1', plan_tier: 'free' }, isLoading: false, error: queryState.currentPlanError, refetch: queryState.refetchCurrentPlan }),
}));

vi.mock('@/hooks/usePlanSelection', () => ({
  usePlanDefinitions: () => ({ data: mockPlans, isLoading: false, error: queryState.plansError, refetch: queryState.refetchPlans }),
  useUpgradePlan: () => ({ mutate: mockUpgradeMutate, isPending: false, data: queryState.upgradeData, reset: queryState.resetUpgrade }),
}));

vi.mock('@/components/payments/StripeProvider', () => ({
  StripeProvider: ({ children, clientSecret, publishableKey }: any) => (
    <div data-testid="stripe-provider" data-secret={clientSecret} data-key={publishableKey}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/payments/StripeCardForm', () => ({
  StripeCardForm: ({ amount, currency }: any) => (
    <div data-testid="stripe-card-form">{`${currency} ${amount}`}</div>
  ),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (n: number) => `$${n}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button onClick={retry}>Retry plans</button> }));

import PlanSelection from '@/pages/PlanSelection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PlanSelection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryState.currentPlanError = null;
    queryState.plansError = null;
    queryState.upgradeData = undefined;
  });

  it('renders a plan card for every plan definition (list populates)', () => {
    wrap(<PlanSelection />);
    // "Free" appears as the plan name, the price cell, and the "Start Free"
    // button, so match all occurrences; "Standard" is the plan-name title.
    expect(screen.getAllByText('Free').length).toBeGreaterThan(0);
    expect(screen.getByText('Standard')).toBeTruthy();
  });

  it('dispatches the upgrade with the plan UUID (planId), not the tier string', () => {
    wrap(<PlanSelection />);
    // The current plan is "free", so the Standard card shows an enabled
    // "Upgrade" button.
    const upgradeBtn = screen.getByText('Upgrade');
    fireEvent.click(upgradeBtn);
    expect(mockUpgradeMutate).toHaveBeenCalledWith({
      planId: 'plan-std-uuid',
      planTier: 'standard',
      billingCycle: 'monthly',
    });
  });

  it.each(['currentPlanError', 'plansError'] as const)('blocks false plan choices and retries both reads when %s is set', (failedRead) => {
    queryState[failedRead] = new Error('plans unavailable');
    wrap(<PlanSelection />);
    expect(screen.queryByText('Standard')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry plans' }));
    expect(queryState.refetchCurrentPlan).toHaveBeenCalledOnce();
    expect(queryState.refetchPlans).toHaveBeenCalledOnce();
  });

  it('renders provider checkout only after the server returns a durable invoice quote', () => {
    queryState.upgradeData = {
      kind: 'checkout',
      invoice_id: 'invoice-1',
      amount: '125.00',
      currency: 'KES',
      client_secret: 'secret-1',
      publishable_key: 'pk-1',
    };

    wrap(<PlanSelection />);

    expect(screen.getByText('Complete plan payment')).toBeTruthy();
    expect(screen.getByTestId('stripe-card-form').textContent).toBe('KES 125.00');
    expect(screen.getByTestId('stripe-provider').dataset.secret).toBe(
      'secret-1',
    );
  });
});
