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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useVendorSubscriptions', () => ({
  useVendorSubscriptions: () => ({
    plans: [],
    addons: [],
    isLoading: false,
    formData: { name: '', description: '', tier: 'free', price_monthly: 0, price_annually: 0, features: [], limits: {}, is_active: true },
    setFormData: vi.fn(),
    addonFormData: { name: '', description: '', addon_type: 'capacity', base_price: '', unit: '' },
    setAddonFormData: vi.fn(),
    createPlanOpen: false,
    setCreatePlanOpen: vi.fn(),
    editPlanOpen: false,
    createAddonOpen: false,
    setCreateAddonOpen: vi.fn(),
    deleteConfirmOpen: false,
    setDeleteConfirmOpen: vi.fn(),
    planToDelete: null,
    setPlanToDelete: vi.fn(),
    handleCreatePlan: vi.fn(),
    handleUpdatePlan: vi.fn(),
    handleDeletePlan: vi.fn(),
    openEditDialog: vi.fn(),
    closeDialogs: vi.fn(),
    resetAddonForm: vi.fn(),
  }),
}));

vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-value={value}>{children}</button>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (p: any) => <textarea {...p} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/shared/ConfirmDialog', () => ({ ConfirmDialog: () => null }));
vi.mock('@/components/platform/VendorPlanDialog', () => ({ VendorPlanDialog: () => null }));
vi.mock('@/lib/utils', () => ({ formatCurrency: (amount: number, currency: string) => `${currency} ${amount}` }));
vi.mock('@/lib/api/financial', () => ({}));

import VendorSubscriptionManagement from '@/pages/VendorSubscriptionManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('VendorSubscriptionManagement', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<VendorSubscriptionManagement />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    wrap(<VendorSubscriptionManagement />);
    expect(screen.getByText('Subscription Management')).toBeTruthy();
  });

  it('renders inside dashboard layout', () => {
    wrap(<VendorSubscriptionManagement />);
    expect(screen.getByTestId('dashboard-layout')).toBeTruthy();
  });

  it('shows empty plans message when no plans', () => {
    wrap(<VendorSubscriptionManagement />);
    expect(screen.getByText('No subscription plans yet. Create your first plan!')).toBeTruthy();
  });
});
