import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/components/fees/InvoiceDialog', () => ({
  CreateInvoiceDialog: (props: any) => props.open ? <div data-testid="CreateInvoiceDialog" /> : null,
}));

vi.mock('@/components/fees/BulkInvoiceDialog', () => ({
  BulkInvoiceDialog: (props: any) => props.open ? <div data-testid="BulkInvoiceDialog" /> : null,
}));

vi.mock('@/components/finance/InvoicesTable', () => ({
  default: (props: any) => <div data-testid="InvoicesTable">{props.children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

import FinanceInvoices from '@/pages/finance/FinanceInvoices';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinanceInvoices', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<FinanceInvoices />);
    expect(container).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<FinanceInvoices />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders InvoicesTable', () => {
    const { getByTestId } = wrap(<FinanceInvoices />);
    expect(getByTestId('InvoicesTable')).toBeTruthy();
  });

  it('renders New Invoice button', () => {
    const { getAllByTestId } = wrap(<FinanceInvoices />);
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });
});
