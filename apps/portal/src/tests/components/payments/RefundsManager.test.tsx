import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const auth = vi.hoisted(() => ({ roles: [] as string[] }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: auth.roles,
    hasRole: (role: string) => auth.roles.includes(role),
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

// RefundsManager calls useToast() without importing it — inject into globalThis
(globalThis as any).useToast = () => ({ toast: vi.fn() });

vi.mock('@/hooks/queries/usePayments', () => ({
  useRefunds: vi.fn(() => ({ data: undefined, isLoading: false })),
  useApproveRefund: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useRejectRefund: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useProcessRefund: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

import { RefundsManager } from '@/components/payments/RefundsManager';
import { useRefunds, useApproveRefund, useRejectRefund, useProcessRefund } from '@/hooks/queries/usePayments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockRefunds = [
  {
    id: 'ref-1',
    student: { full_name: 'Alice Mwangi' },
    payment: { reference: 'PAY-001' },
    currency: 'KES',
    amount: 5000,
    reason: 'Duplicate payment',
    status: 'pending',
    created_at: '2024-01-15T10:00:00Z',
  },
  {
    id: 'ref-2',
    student: { full_name: 'Bob Odhiambo' },
    payment: { reference: 'PAY-002' },
    currency: 'KES',
    amount: 3000,
    reason: 'Overpayment',
    status: 'approved',
    created_at: '2024-01-10T10:00:00Z',
  },
];

describe('RefundsManager', () => {
  afterEach(() => {
    // Restore the module-factory default so a test that installs its own
    // implementation cannot leak into the next one.
    (useRefunds as any).mockImplementation(() => ({ data: undefined, isLoading: false }));
    auth.roles = [];
  });

  it('renders the card', () => {
    wrap(<RefundsManager />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Refund Management title', () => {
    wrap(<RefundsManager />);
    expect(screen.getByText('Refund Management')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<RefundsManager />);
    expect(screen.getByText('Process and track refund requests')).toBeTruthy();
  });

  it('shows loading spinner when isLoading is true', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: undefined, isLoading: true } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('Loading refunds...')).toBeTruthy();
  });

  it('shows empty state when no refunds', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [], isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('No refund requests')).toBeTruthy();
  });

  it('does not claim the refund list is empty when no response has arrived', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({
      data: undefined,
      isLoading: false,
      isError: false,
    } as any);
    wrap(<RefundsManager />);
    // Absent data is not proof of zero rows — it must not read as "no work".
    expect(screen.queryByText('No refund requests')).toBeNull();
    expect(screen.getByText('Loading refunds...')).toBeTruthy();
  });

  it('REGRESSION: renders a failed refund load as an error, never as "No refund requests"', () => {
    const refetch = vi.fn();
    vi.mocked(useRefunds).mockReturnValueOnce({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Request failed with status code 500'),
      refetch,
    } as any);
    wrap(<RefundsManager />);

    expect(screen.getByText('Failed to load refund requests')).toBeTruthy();
    expect(screen.getByText('Request failed with status code 500')).toBeTruthy();
    expect(screen.queryByText('No refund requests')).toBeNull();
  });

  it('REGRESSION: offers a working retry when the refund load fails', () => {
    const refetch = vi.fn();
    vi.mocked(useRefunds).mockReturnValueOnce({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network Error'),
      refetch,
    } as any);
    wrap(<RefundsManager />);

    expect(refetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('PRESERVATION: a confirmed-empty successful page still renders the empty state', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as any);
    wrap(<RefundsManager />);

    expect(screen.getByText('No refund requests')).toBeTruthy();
    expect(screen.queryByText('Failed to load refund requests')).toBeNull();
  });

  it('PRESERVATION: a successful non-empty page still renders actionable refund rows', () => {
    auth.roles = ['admin'];
    vi.mocked(useRefunds).mockReturnValueOnce({
      data: mockRefunds,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as any);
    wrap(<RefundsManager />);

    expect(mockRefunds.length).toBeGreaterThan(0);
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.getByText('KSh 5,000')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy();
    expect(screen.queryByText('No refund requests')).toBeNull();
    expect(screen.queryByText('Failed to load refund requests')).toBeNull();
  });

  it('renders refund rows when data is available', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: mockRefunds, isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('Alice Mwangi')).toBeTruthy();
    expect(screen.getByText('Bob Odhiambo')).toBeTruthy();
  });

  it('renders payment references', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: mockRefunds, isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('PAY-001')).toBeTruthy();
    expect(screen.getByText('PAY-002')).toBeTruthy();
  });

  it('renders amount with currency', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: mockRefunds, isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('KSh 5,000')).toBeTruthy();
  });

  it('renders table headers', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: mockRefunds, isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('Student')).toBeTruthy();
    expect(screen.getByText('Amount')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });

  it('shows Approve and Reject buttons for pending refunds', () => {
    auth.roles = ['principal'];
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[0]], isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('Approve')).toBeTruthy();
    expect(screen.getByText('Reject')).toBeTruthy();
  });

  it('does not show action buttons for approved refunds', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[1]], isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.queryByText('Approve')).toBeNull();
    expect(screen.queryByText('Reject')).toBeNull();
    expect(screen.queryByText('Process')).toBeNull();
  });

  it('lets an admin execute the approved refund accounting transition exactly once', () => {
    const mockMutate = vi.fn();
    auth.roles = ['admin'];
    vi.mocked(useProcessRefund).mockReturnValueOnce({ mutate: mockMutate, isPending: false } as any);
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[1]], isLoading: false } as any);
    wrap(<RefundsManager />);

    expect(screen.getByText('KSh 3,000')).toBeTruthy();
    screen.getByRole('button', { name: 'Process' }).click();
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith('ref-2');
    auth.roles = [];
  });

  it('preserves pending approval actions without exposing Process early', () => {
    auth.roles = ['admin'];
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[0]], isLoading: false } as any);
    wrap(<RefundsManager />);

    expect(screen.getByText('KSh 5,000')).toBeTruthy();
    expect(screen.getAllByRole('button').filter((button) =>
      ['Approve', 'Reject'].includes(button.textContent ?? ''),
    )).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Process' })).toBeNull();
    auth.roles = [];
  });

  it('calls approveRefund.mutate when Approve is clicked', () => {
    auth.roles = ['admin'];
    const mockMutate = vi.fn();
    vi.mocked(useApproveRefund).mockReturnValueOnce({ mutate: mockMutate, isPending: false } as any);
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[0]], isLoading: false } as any);
    wrap(<RefundsManager />);
    screen.getByText('Approve').click();
    expect(mockMutate).toHaveBeenCalledWith('ref-1');
  });

  it('calls rejectRefund.mutate when Reject is clicked', () => {
    auth.roles = ['principal'];
    const mockMutate = vi.fn();
    vi.mocked(useRejectRefund).mockReturnValueOnce({ mutate: mockMutate, isPending: false } as any);
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[0]], isLoading: false } as any);
    wrap(<RefundsManager />);
    screen.getByText('Reject').click();
    expect(mockMutate).toHaveBeenCalledWith('ref-1');
  });

  it('shows reason in table', () => {
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[0]], isLoading: false } as any);
    wrap(<RefundsManager />);
    expect(screen.getByText('Duplicate payment')).toBeTruthy();
  });

  it('loads the next server page so refunds beyond the first 25 remain actionable', () => {
    auth.roles = ['admin'];
    const firstPage = Array.from({ length: 25 }, (_, index) => ({
      ...mockRefunds[0],
      id: `recent-${index}`,
      student: { full_name: `Recent Student ${index}` },
    }));
    const olderPendingRefund = {
      ...mockRefunds[0],
      id: 'older-pending',
      student: { full_name: 'Older Pending Student' },
    };

    (useRefunds as any).mockImplementation(
      (params?: { page: number; limit: number }) => ({
        data: params?.page === 2 ? [olderPendingRefund] : firstPage,
        isLoading: false,
      }),
    );

    wrap(<RefundsManager />);

    expect(useRefunds).toHaveBeenLastCalledWith({ page: 1, limit: 25 });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(useRefunds).toHaveBeenLastCalledWith({ page: 2, limit: 25 });
    expect(screen.getByText('Older Pending Student')).toBeTruthy();
    expect(screen.getByText('Approve')).toBeTruthy();
  });

  it('does not offer finance users an approval transition the backend rejects', () => {
    auth.roles = ['finance'];
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[0]], isLoading: false } as any);
    wrap(<RefundsManager />);

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
    expect(screen.getByText(/Awaiting approval by an administrator or principal/)).toBeTruthy();
  });

  it('preserves finance authority to process an already approved refund', () => {
    auth.roles = ['finance'];
    vi.mocked(useRefunds).mockReturnValueOnce({ data: [mockRefunds[1]], isLoading: false } as any);
    wrap(<RefundsManager />);

    expect(screen.getByRole('button', { name: 'Process' })).toBeTruthy();
  });
});
