import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useSubscriptionForm', () => ({
  useSubscriptionForm: () => ({
    plans: [],
    addons: [],
    isLoading: false,
    formData: {
      name: '', description: '', tier: 'starter', base_price: '', currency: 'KES',
      billing_cycle: 'monthly', max_institutions: '', max_students: '', max_staff: '',
      max_storage_gb: '', base_countries: 'KE', pricing_tiers: '[]',
    },
    setFormData: vi.fn(),
    addonFormData: {
      name: '', description: '', addon_type: 'capacity', base_price: '',
      currency: 'KES', billing_cycle: 'monthly', unit: '',
    },
    setAddonFormData: vi.fn(),
    createPlanOpen: false,
    setCreatePlanOpen: vi.fn(),
    editPlanOpen: false,
    setEditPlanOpen: vi.fn(),
    createAddonOpen: false,
    setCreateAddonOpen: vi.fn(),
    deleteConfirmOpen: false,
    setDeleteConfirmOpen: vi.fn(),
    setPlanToDelete: vi.fn(),
    createPlan: { isPending: false },
    updatePlan: { isPending: false },
    createAddon: { isPending: false },
    handleCreatePlan: vi.fn(),
    handleUpdatePlan: vi.fn(),
    handleDeletePlan: vi.fn(),
    handleCreateAddon: vi.fn(),
    openEditDialog: vi.fn(),
  }),
}));

vi.mock('@/components/platform/PlanSelector', () => ({
  PlanSelector: ({ plans, isLoading, onCreatePlan }: any) => (
    <div data-testid="plan-selector">
      <button onClick={onCreatePlan}>Create Plan</button>
      {isLoading ? 'Loading...' : `Plans: ${plans?.length ?? 0}`}
    </div>
  ),
}));

vi.mock('@/components/platform/BillingHistory', () => ({
  BillingHistory: ({ addons, onCreateAddon }: any) => (
    <div data-testid="billing-history">
      <button onClick={onCreateAddon}>Create Add-on</button>
      {`Addons: ${addons?.length ?? 0}`}
    </div>
  ),
}));

vi.mock('@/components/platform/SubscriptionStatus', () => ({
  PlanFormDialog: ({ open, title }: any) => open ? <div data-testid="plan-form-dialog">{title}</div> : null,
  AddonFormDialog: ({ open }: any) => open ? <div data-testid="addon-form-dialog">Addon Dialog</div> : null,
}));

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({ open, title }: any) => open ? <div data-testid="confirm-dialog">{title}</div> : null,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, defaultValue, ...props }: any) => (
    <div data-testid="tabs" data-default={defaultValue} {...props}>{children}</div>
  ),
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => (
    <button data-testid={`tab-${value}`} {...props}>{children}</button>
  ),
  TabsContent: ({ children, value, ...props }: any) => (
    <div data-testid={`tab-content-${value}`} {...props}>{children}</div>
  ),
}));

import { SubscriptionManager } from '@/components/platform/SubscriptionManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('SubscriptionManager', () => {
  it('renders without crashing', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it('renders the tabs list', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByTestId('tabs-list')).toBeTruthy();
  });

  it('renders Subscription Plans tab trigger', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByText('Subscription Plans')).toBeTruthy();
  });

  it('renders Add-ons tab trigger', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByText('Add-ons')).toBeTruthy();
  });

  it('renders PlanSelector in plans tab', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByTestId('plan-selector')).toBeTruthy();
  });

  it('renders BillingHistory in addons tab', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByTestId('billing-history')).toBeTruthy();
  });

  it('does not render PlanFormDialog when createPlanOpen is false', () => {
    wrap(<SubscriptionManager />);
    expect(screen.queryByTestId('plan-form-dialog')).toBeNull();
  });

  it('does not render AddonFormDialog when createAddonOpen is false', () => {
    wrap(<SubscriptionManager />);
    expect(screen.queryByTestId('addon-form-dialog')).toBeNull();
  });

  it('does not render ConfirmDialog when deleteConfirmOpen is false', () => {
    wrap(<SubscriptionManager />);
    expect(screen.queryByTestId('confirm-dialog')).toBeNull();
  });

  it('renders plans count from hook', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByText('Plans: 0')).toBeTruthy();
  });

  it('renders addons count from hook', () => {
    wrap(<SubscriptionManager />);
    expect(screen.getByText('Addons: 0')).toBeTruthy();
  });

  it('tabs has plans as default value', () => {
    wrap(<SubscriptionManager />);
    const tabs = screen.getByTestId('tabs');
    expect(tabs.getAttribute('data-default')).toBe('plans');
  });
});
