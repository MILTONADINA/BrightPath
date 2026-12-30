import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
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

vi.mock('@/hooks/usePlatform', () => ({
  useBulkTenants: () => ({
    data: [
      { id: 't1', name: 'Tenant One', level: 'primary', subscription_tier: 'starter' },
      { id: 't2', name: 'Tenant Two', level: 'secondary', subscription_tier: 'professional' },
    ],
    isLoading: false,
    error: null,
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    refetch: vi.fn(),
  })
}));

const bulkEmailTenants = vi.fn().mockResolvedValue({ tenantsTargeted: 1, recipients: 2, queued: 1 });
const bulkUpgradeTenantPlan = vi.fn().mockResolvedValue({ upgraded: 1 });
const bulkRolloutFeature = vi.fn().mockResolvedValue({ affected: 1 });
vi.mock('@/lib/api/platform', () => ({
  bulkEmailTenants: (...args: unknown[]) => bulkEmailTenants(...args),
  bulkUpgradeTenantPlan: (...args: unknown[]) => bulkUpgradeTenantPlan(...args),
  bulkRolloutFeature: (...args: unknown[]) => bulkRolloutFeature(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => <div data-testid="checkbox" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ onValueChange, value }: any) => (
    <select data-testid="select" value={value} onChange={(event) => onValueChange(event.target.value)}>
      <option value="all">All</option>
      <option value="primary">Primary</option>
      <option value="secondary">Secondary</option>
      <option value="starter">Starter</option>
      <option value="professional">Professional</option>
    </select>
  ),
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

let lastTabsProps: any = null;
vi.mock('@/pages/platform/BulkOperationsTabs', () => ({
  BulkOperationsTabs: (props: any) => {
    lastTabsProps = props;
    return <div data-testid="BulkOperationsTabs">{props.children || 'BulkOperationsTabs'}</div>;
  }
}));

import BulkTenantOperations from '@/pages/platform/BulkTenantOperations';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

import { act, waitFor } from '@testing-library/react';

describe('BulkTenantOperations', () => {
  it('lists both tenants, Select All selects every visible tenant and Deselect clears them', async () => {
    bulkEmailTenants.mockClear();
    const { getByText, getByRole } = wrap(<BulkTenantOperations />);
    expect(getByRole('heading', { level: 1, name: 'Bulk Operations' })).toBeTruthy();
    expect(getByText('Tenant One')).toBeTruthy();
    expect(getByText('Tenant Two')).toBeTruthy();
    expect(lastTabsProps.selectedCount).toBe(0);

    fireEvent.click(getByText('Select All'));
    expect(lastTabsProps.selectedCount).toBe(2);
    await act(async () => {
      lastTabsProps.onEmailSubjectChange('S');
      lastTabsProps.onEmailBodyChange('B');
    });
    await act(async () => {
      lastTabsProps.onSendEmail();
    });
    await waitFor(() => expect(bulkEmailTenants).toHaveBeenCalledWith(['t1', 't2'], 'S', 'B'));

    fireEvent.click(getByText('Deselect'));
    expect(lastTabsProps.selectedCount).toBe(0);
  });

  it('wires Send Email to the real bulk-email backend call (no setTimeout fake)', async () => {
    bulkEmailTenants.mockClear();
    wrap(<BulkTenantOperations />);
    await act(async () => {
      lastTabsProps.onEmailSubjectChange('Hi');
      lastTabsProps.onEmailBodyChange('Body');
    });
    await act(async () => {
      lastTabsProps.onSendEmail();
    });
    await waitFor(() => expect(bulkEmailTenants).toHaveBeenCalledWith([], 'Hi', 'Body'));
  });

  it('wires Upgrade Plan to the real bulk-plan backend call', async () => {
    bulkUpgradeTenantPlan.mockClear();
    wrap(<BulkTenantOperations />);
    await act(async () => {
      lastTabsProps.onTargetPlanChange('professional');
    });
    await act(async () => {
      lastTabsProps.onUpgradePlan();
    });
    await waitFor(() => expect(bulkUpgradeTenantPlan).toHaveBeenCalledWith([], 'professional'));
  });

  it('wires Enable Feature to the real bulk-feature backend call', async () => {
    bulkRolloutFeature.mockClear();
    wrap(<BulkTenantOperations />);
    await act(async () => {
      lastTabsProps.onSelectedFeatureChange('newDashboard');
    });
    await act(async () => {
      lastTabsProps.onRolloutFeature();
    });
    await waitFor(() => expect(bulkRolloutFeature).toHaveBeenCalledWith([], 'newDashboard', true));
  });

  it('clears hidden selections when the tenant filters change', async () => {
    bulkEmailTenants.mockClear();
    const { getAllByTestId, getByText, queryByText } = wrap(<BulkTenantOperations />);
    const planFilter = getAllByTestId('select')[0];

    fireEvent.change(planFilter, { target: { value: 'starter' } });
    fireEvent.click(getByText('Tenant One').closest('[role="button"]')!);
    expect(lastTabsProps.selectedCount).toBe(1);

    fireEvent.change(planFilter, { target: { value: 'professional' } });
    expect(queryByText('Tenant One')).not.toBeInTheDocument();
    expect(lastTabsProps.selectedCount).toBe(0);

    await act(async () => {
      lastTabsProps.onEmailSubjectChange('Filtered update');
      lastTabsProps.onEmailBodyChange('Visible tenants only');
    });
    await act(async () => {
      lastTabsProps.onSendEmail();
    });

    await waitFor(() => {
      expect(bulkEmailTenants).toHaveBeenCalledWith(
        [],
        'Filtered update',
        'Visible tenants only',
      );
    });
  });

  it('filters canonical tenant rows by subscription_tier', () => {
    const { getAllByTestId, getByText, queryByText } = wrap(<BulkTenantOperations />);
    const planFilter = getAllByTestId('select')[0];

    fireEvent.change(planFilter, { target: { value: 'professional' } });

    expect(getByText('Tenant Two')).toBeTruthy();
    expect(queryByText('Tenant One')).not.toBeInTheDocument();
  });
});
