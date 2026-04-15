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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useSubscriptionBilling', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({
        generateInvoice: { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false },
        data: null, isLoading: false, error: null, mutate: vi.fn(), isPending: false, refetch: vi.fn(),
      });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/lib/api/owner', () => ({
  fetchActivePlanInstances: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <span data-testid="selectvalue" {...props} />,
}));

import { GenerateInvoiceDialog } from '@/components/owner/billing/GenerateInvoiceDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GenerateInvoiceDialog', () => {
  it('does not render when open is false', () => {
    const { queryByTestId } = wrap(
      <GenerateInvoiceDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows dialog title when open', () => {
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Generate Subscription Invoice')).toBeTruthy();
  });

  it('shows Plan Instance label', () => {
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Plan Instance')).toBeTruthy();
  });

  it('shows Billing Period Start label', () => {
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Billing Period Start')).toBeTruthy();
  });

  it('shows Billing Period End label', () => {
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Billing Period End')).toBeTruthy();
  });

  it('shows Generate Invoice submit button', () => {
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Generate Invoice')).toBeTruthy();
  });

  it('shows cancel button', () => {
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange when cancel clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <GenerateInvoiceDialog open={true} onOpenChange={onOpenChange} />
    );
    getByText('Cancel').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
