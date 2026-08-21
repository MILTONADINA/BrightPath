import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const mockSaveMutate = vi.fn();
vi.mock('@/hooks/usePlatformSettings', () => ({
  useUsageQuotasData: () => ({ data: null, isLoading: false, error: null }),
  useSavePlatformSettingsValue: () => ({ mutate: mockSaveMutate, isPending: false }),
}));

vi.mock('@/pages/platform/usageQuotasDefaults', () => ({
  DEFAULT_QUOTAS: [
    { plan_tier: 'starter', max_students: 100, max_staff: 10, max_storage_gb: 5, max_sms_monthly: 500, max_api_calls_daily: 1000 },
  ],
  getUsagePercent: vi.fn(() => 50),
  getUsageColor: vi.fn(() => 'text-green-600'),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

vi.mock('@/lib/api/platform', () => ({}));

import UsageQuotasManager from '@/pages/platform/UsageQuotasManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsageQuotasManager', () => {
  beforeEach(() => {
    mockSaveMutate.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<UsageQuotasManager />);
    expect(container).toBeTruthy();
  });

  it('renders the dashboard layout', () => {
    const { getByTestId } = wrap(<UsageQuotasManager />);
    expect(getByTestId('dashboardlayout')).toBeTruthy();
  });

  it('renders Usage Quotas heading', () => {
    const { getByText } = wrap(<UsageQuotasManager />);
    expect(getByText('Usage Quotas')).toBeTruthy();
  });

  it('renders Save Quotas button', () => {
    const { getByText } = wrap(<UsageQuotasManager />);
    expect(getByText('Save Quotas')).toBeTruthy();
  });

  it('renders tabs for Plan Quotas and Tenant Usage', () => {
    const { getAllByText } = wrap(<UsageQuotasManager />);
    expect(getAllByText('Plan Quotas').length).toBeGreaterThan(0);
    expect(getAllByText('Tenant Usage').length).toBeGreaterThan(0);
  });

  it('renders stat cards', () => {
    const { getByText } = wrap(<UsageQuotasManager />);
    expect(getByText('Total Tenants')).toBeTruthy();
    expect(getByText('Near Limit')).toBeTruthy();
    expect(getByText('Plan Tiers')).toBeTruthy();
  });

  it('saves with the { key: "plan_quotas", value } payload (not a bare mutate())', () => {
    // Regression: the button used to call saveMutation.mutate() with no args,
    // which threw a TypeError inside the mutationFn (params.key/value undefined).
    const { getByText } = wrap(<UsageQuotasManager />);
    fireEvent.click(getByText('Save Quotas'));
    expect(mockSaveMutate).toHaveBeenCalledTimes(1);
    const [payload] = mockSaveMutate.mock.calls[0];
    expect(payload).toMatchObject({ key: 'plan_quotas' });
    expect(Array.isArray(payload.value)).toBe(true);
  });
});
