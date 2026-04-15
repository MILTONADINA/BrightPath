import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return { ...actual };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...p }: any) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} {...p}>{children}</button>
  ),
}));

import { SubscriptionPlanCard } from '@/components/parents/SubscriptionPlanCard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const activePlan = {
  id: 'plan1',
  status: 'active',
  cadence: 'monthly',
  monthly_price: 15000,
  annual_price: 150000,
  effective_date: '2024-01-01T00:00:00Z',
  end_date: null,
  template_snapshot: {
    name: 'Professional Plan',
    features: {
      analytics: true,
      api_access: false,
      priority_support: true,
      max_classes: 50,
    },
    parameters: {
      max_students: 500,
      max_storage: { limit: '50GB' },
    },
  },
};

const trialPlan = { ...activePlan, status: 'trial', end_date: '2024-03-31T00:00:00Z' };
const suspendedPlan = { ...activePlan, status: 'suspended' };
const annualPlan = { ...activePlan, cadence: 'annual' };

describe('SubscriptionPlanCard', () => {
  it('renders without crashing', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows plan name from template snapshot', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Professional Plan')).toBeTruthy();
  });

  it('shows Current subscription plan description', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Current subscription plan')).toBeTruthy();
  });

  it('shows status badge', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('active')).toBeTruthy();
  });

  it('shows trial status badge', () => {
    render(wrap(<SubscriptionPlanCard plan={trialPlan} />));
    const badge = screen.getByText('trial');
    expect(badge.getAttribute('data-variant')).toBe('secondary');
  });

  it('shows suspended status badge as destructive', () => {
    render(wrap(<SubscriptionPlanCard plan={suspendedPlan} />));
    const badge = screen.getByText('suspended');
    expect(badge.getAttribute('data-variant')).toBe('destructive');
  });

  it('shows monthly price for monthly cadence', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText(/15,000/)).toBeTruthy();
  });

  it('shows annual price for annual cadence', () => {
    render(wrap(<SubscriptionPlanCard plan={annualPlan} />));
    expect(screen.getByText(/150,000/)).toBeTruthy();
  });

  it('shows cadence label', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('monthly')).toBeTruthy();
  });

  it('shows Started date label', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Started:')).toBeTruthy();
  });

  it('shows end date when set', () => {
    render(wrap(<SubscriptionPlanCard plan={trialPlan} />));
    expect(screen.getByText('Ends:')).toBeTruthy();
  });

  it('does not show end date when null', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.queryByText('Ends:')).toBeNull();
  });

  it('shows Plan Features heading', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Plan Features')).toBeTruthy();
  });

  it('shows features from template snapshot', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('analytics')).toBeTruthy();
    expect(screen.getByText('priority support')).toBeTruthy();
  });

  it('shows Usage Limits heading when parameters exist', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Usage Limits')).toBeTruthy();
  });

  it('shows View Plan Details button', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('View Plan Details')).toBeTruthy();
  });

  it('shows KES prefix', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText(/KES/)).toBeTruthy();
  });
});
