import { describe, it, expect, vi, beforeEach } from 'vitest';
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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const fetchPlans = vi.fn();
const fetchFeatures = vi.fn();
vi.mock('@/lib/api/platform', () => ({
  fetchPlanCatalog: () => fetchPlans(),
  fetchPlanFeatures: () => fetchFeatures(),
  deletePlanCatalogItem: vi.fn(),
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

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

import SubscriptionPlans from '@/pages/platform/SubscriptionPlans';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubscriptionPlans', () => {
  beforeEach(() => { fetchPlans.mockResolvedValue([]); fetchFeatures.mockResolvedValue([]); });
  it('shows the loading spinner, then the "No plans yet" empty state for an empty catalog', async () => {
    wrap(<SubscriptionPlans />);
    expect(screen.getByTestId('loadingspinner')).toHaveAttribute('text', 'Loading plans...');
    expect(await screen.findByText('No plans yet')).toBeInTheDocument();
    expect(screen.getByText('Subscription Plans')).toBeInTheDocument();
    expect(fetchPlans).toHaveBeenCalledTimes(1);
    expect(fetchFeatures).toHaveBeenCalledTimes(1);
  });

  it('shows each plan with its tier, trial, inactive badge and only its enabled features', async () => {
    fetchPlans.mockResolvedValue([
      { id: 'p1', display_name: 'Professional', tier_name: 'pro', description: 'For growing schools', monthly_price: 100, annual_price: 1000, trial_days: 14, is_active: false },
    ]);
    fetchFeatures.mockResolvedValue([
      { id: 'f1', plan_id: 'p1', feature_key: 'sms_messaging', is_enabled: true, limit_value: 500 },
      { id: 'f2', plan_id: 'p1', feature_key: 'hidden_feature', is_enabled: false, limit_value: null },
      { id: 'f3', plan_id: 'other', feature_key: 'other_plan_feature', is_enabled: true, limit_value: null },
    ]);
    wrap(<SubscriptionPlans />);
    expect(await screen.findByText('Professional')).toBeInTheDocument();
    expect(screen.getByText('pro')).toBeInTheDocument();
    expect(screen.getByText('For growing schools')).toBeInTheDocument();
    expect(screen.getByText('14 days')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('Features (1)')).toBeInTheDocument();
    expect(screen.getByText('sms_messaging')).toBeInTheDocument();
    expect(screen.getByText('500')).toBeInTheDocument();
    expect(screen.queryByText('hidden_feature')).not.toBeInTheDocument();
    expect(screen.queryByText('other_plan_feature')).not.toBeInTheDocument();
    expect(screen.queryByText('No plans yet')).not.toBeInTheDocument();
  });

  it.each([
    ['plans', fetchPlans],
    ['features', fetchFeatures],
  ])('surfaces a %s outage instead of a false plan catalog', async (_name, failingRead) => {
    failingRead.mockRejectedValueOnce(new Error('catalog offline'));
    wrap(<SubscriptionPlans />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('catalog offline');
    expect(screen.queryByText('Create Plan')).not.toBeInTheDocument();
  });
});
