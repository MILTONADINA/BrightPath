import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

import { StudentPaymentHistory } from '@/pages/student/StudentPaymentHistory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentPaymentHistory', () => {
  it('shows "No payment history found." and no table when payments have not loaded', () => {
    const { getByText, queryByTestId } = wrap(<StudentPaymentHistory payments={undefined} fallbackCurrency={undefined} />);
    expect(getByText('No payment history found.')).toBeTruthy();
    expect(queryByTestId('table')).toBeNull();
  });

  it('shows the same empty state for an empty payment list', () => {
    const { getByText, queryByTestId } = wrap(<StudentPaymentHistory payments={[]} fallbackCurrency="KES" />);
    expect(getByText('No payment history found.')).toBeTruthy();
    expect(queryByTestId('tablerow')).toBeNull();
  });

  it('renders invoice number, invoice notes and the payment_date (not created_at)', () => {
    const payments = [{
      id: 'p1',
      amount: 5000,
      description: '',
      payment_date: '2026-07-01',
      created_at: '2026-01-15',
      payment_method: 'mpesa',
      payment_reference: 'REF123',
      status: 'completed',
      invoices: { invoice_number: 'INV-0007', notes: 'Term 2 fees' },
    }] as any;
    const { getByText } = wrap(<StudentPaymentHistory payments={payments} fallbackCurrency="KES" />);
    expect(getByText('INV-0007')).toBeTruthy();
    expect(getByText('Term 2 fees')).toBeTruthy();
    // Date column reflects payment_date, not created_at.
    expect(getByText('Jul 1, 2026')).toBeTruthy();
  });

  // payments.payment_date is `DateTime @db.Date` (backend/prisma/schema.prisma:3562),
  // which Prisma serialises to UTC midnight. The rendered day must be the day
  // that was banked, not the viewer's timezone's version of it.
  it('renders the Prisma @db.Date wire value on its own calendar day', () => {
    const payments = [{
      id: 'p2',
      amount: '5000.00',
      description: '',
      payment_date: '2026-07-01T00:00:00.000Z',
      created_at: '2026-01-15T22:30:00.000Z',
      payment_method: 'mpesa',
      payment_reference: 'REF456',
      status: 'completed',
    }] as any;
    const { getByText } = wrap(<StudentPaymentHistory payments={payments} fallbackCurrency="KES" />);
    expect(getByText('Jul 1, 2026')).toBeInTheDocument();
  });
});
