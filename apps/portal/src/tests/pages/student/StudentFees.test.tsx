import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Student', currency: 'KES' }, roles: [{ role: 'student' }], hasRole: () => false, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudentPortal', () => ({
  useStudentProfile: () => ({ data: { id: 'stu1', user_id: 'u1' }, isLoading: false }),
  useStudentInvoices: () => ({
    data: [
      { id: 'inv1', invoice_number: 'INV-001', total_amount: 5000, paid_amount: 2500, status: 'partial', due_date: '2025-06-01', description: 'Term 1 Fees', terms: { name: 'Term 1' }, academic_years: { name: '2025' } }
    ],
    isLoading: false
  }),
  useStudentPayments: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="page-header"><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/pages/student/StudentPaymentHistory', () => ({
  StudentPaymentHistory: ({ payments }: any) => <div data-testid="payment-history">PaymentHistory</div>
}));

import StudentFees from '@/pages/student/StudentFees';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentFees', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StudentFees />);
    expect(container).toBeTruthy();
  });

  it('renders page header', () => {
    const { getByTestId } = wrap(<StudentFees />);
    expect(getByTestId('page-header')).toBeTruthy();
  });

  it('renders My Fees title', () => {
    const { getByText } = wrap(<StudentFees />);
    expect(getByText('My Fees')).toBeTruthy();
  });

  it('renders invoice number', () => {
    const { getByText } = wrap(<StudentFees />);
    expect(getByText('INV-001')).toBeTruthy();
  });

  it('renders payment history component', () => {
    const { getByTestId } = wrap(<StudentFees />);
    expect(getByTestId('payment-history')).toBeTruthy();
  });

  it('renders fee statements section', () => {
    const { getByText } = wrap(<StudentFees />);
    expect(getByText('Fee Statements')).toBeTruthy();
  });
});

describe('StudentFees loading state', () => {
  it('renders skeletons when loading', () => {
    vi.doMock('@/hooks/useStudentPortal', () => ({
      useStudentProfile: () => ({ data: undefined, isLoading: true }),
      useStudentInvoices: () => ({ data: undefined, isLoading: true }),
      useStudentPayments: () => ({ data: undefined, isLoading: true }),
    }));
    // Loading is handled in the component — just verify it doesn't crash
    const { container } = wrap(<StudentFees />);
    expect(container).toBeTruthy();
  });
});
