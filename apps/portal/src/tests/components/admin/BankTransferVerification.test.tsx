import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const toastHook = vi.hoisted(() => ({ value: { toast: vi.fn() } }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => toastHook.value }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: string, currency: string) => `${currency} ${amount}`,
}));

const bt = vi.hoisted(() => ({ load: vi.fn(), verify: vi.fn() }));
vi.mock('@/lib/api/bank-transfer', () => ({
  loadBankTransferRequests: bt.load,
  verifyBankTransferRequest: bt.verify,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/admin/bankTransferStatusBadge', () => ({
  getTransferStatusBadge: (props: any) => <div data-testid="getTransferStatusBadge">{props.children || 'getTransferStatusBadge'}</div>
}));

import { BankTransferVerification } from '@/components/admin/BankTransferVerification';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const row = {
  id: 'bt1',
  reference_number: 'REF-889',
  amount: '15000.00',
  currency: 'KES',
  invoice_number: 'INV-42',
  destination_account: { account_name: 'Equity School Account' },
  status: 'pending',
  created_at: '2026-06-01T08:00:00Z',
};

describe('BankTransferVerification', () => {
  beforeEach(() => {
    bt.load.mockReset();
    bt.verify.mockReset();
  });

  it('loads the first page of pending transfers and lists each with amount, invoice and destination', async () => {
    bt.load.mockResolvedValue({ data: [row], meta: { next_cursor: null } });
    const { findByText, getByText, queryByText } = wrap(<BankTransferVerification />);
    expect(await findByText('REF-889')).toBeInTheDocument();
    expect(bt.load).toHaveBeenCalledTimes(1);
    expect(bt.load).toHaveBeenCalledWith({ status: 'pending', search: '', cursor: undefined });
    expect(getByText('KES 15000.00')).toBeInTheDocument();
    expect(getByText('INV-42')).toBeInTheDocument();
    expect(getByText('Equity School Account')).toBeInTheDocument();
    expect(queryByText('Load older transfers')).toBeNull();
  });

  it('shows the no-requests row for an empty page', async () => {
    bt.load.mockResolvedValue({ data: [], meta: { next_cursor: null } });
    const { findByText } = wrap(<BankTransferVerification />);
    expect(await findByText('No bank transfer requests found')).toBeInTheDocument();
  });

  it('appends the next page using the server cursor', async () => {
    bt.load
      .mockResolvedValueOnce({ data: [row], meta: { next_cursor: 'c-2' } })
      .mockResolvedValueOnce({ data: [{ ...row, id: 'bt2', reference_number: 'REF-001' }], meta: { next_cursor: null } });
    const { findByText, getByText } = wrap(<BankTransferVerification />);
    fireEvent.click(await findByText('Load older transfers'));
    expect(await findByText('REF-001')).toBeInTheDocument();
    expect(getByText('REF-889')).toBeInTheDocument();
    expect(bt.load).toHaveBeenLastCalledWith({ status: 'pending', search: '', cursor: 'c-2' });
  });
});
