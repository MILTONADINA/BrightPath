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

vi.mock('@/hooks/useFees', () => ({ useFeeStats: () => ({ data: { currency: 'NGN' } }) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/finance/InvoicesTable', () => ({ default: ({ children, ...props }: any) => <div data-testid="invoicestable" {...props}>{children}</div> }));

vi.mock('@/components/finance/PaymentsTable', () => ({ default: ({ children, ...props }: any) => <div data-testid="paymentstable" {...props}>{children}</div> }));

vi.mock('@/components/finance/FeeStructuresTable', () => ({
  FeeStructuresTable: ({ children, ...props }: any) => <div data-testid="feestructurestable" {...props}>{children}</div>
}));

vi.mock('@/components/finance/CreateInvoiceDialog', () => ({ default: ({ children, ...props }: any) => <div data-testid="createinvoicedialog" {...props}>{children}</div> }));

vi.mock('@/components/finance/CreateFeeStructureDialog', () => ({
  CreateFeeStructureDialog: ({ feeCurrency }: any) => (
    <div data-testid="createfeestructuredialog" data-currency={feeCurrency?.currency ?? 'unavailable'} />
  ),
}));

vi.mock('@/components/finance/FinanceSummaryCards', () => ({
  FinanceSummaryCards: ({ children, ...props }: any) => <div data-testid="financesummarycards" {...props}>{children}</div>
}));

import FeesManagement from '@/pages/finance/FeesManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeesManagement', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<FeesManagement />);
    expect(container).toBeTruthy();
    expect(screen.getByTestId('createfeestructuredialog')).toHaveAttribute('data-currency', 'NGN');
  });
});
