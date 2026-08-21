import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { studentQueryState, retryStudents } = vi.hoisted(() => ({
  studentQueryState: { current: {} as Record<string, unknown> },
  retryStudents: vi.fn(),
}));
let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [mockSearchParams, mockSetSearchParams], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => studentQueryState.current,
}));

vi.mock('@/components/fees/InvoiceDialog', () => ({
  CreateInvoiceDialog: (props: any) => props.open ? <div data-testid="CreateInvoiceDialog" /> : null,
}));

vi.mock('@/components/fees/BulkInvoiceDialog', () => ({
  BulkInvoiceDialog: (props: any) => props.open ? (
    <div data-testid="BulkInvoiceDialog" data-student-count={props.students.length}>
      {props.students[0]?.id}
    </div>
  ) : null,
}));

vi.mock('@/components/finance/InvoicesTable', () => ({
  default: (props: any) => (
    <div data-testid="InvoicesTable" data-status-filter={props.statusFilter ?? ''}>{props.children}</div>
  ),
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
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    mockSetSearchParams.mockClear();
    retryStudents.mockClear();
    studentQueryState.current = {
      data: [],
      isLoading: false,
      error: null,
      refetch: retryStudents,
    };
  });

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

  // R6-17: deep-link ?action=create must auto-open the create-invoice dialog.
  it('auto-opens the create-invoice dialog when ?action=create is present', () => {
    mockSearchParams = new URLSearchParams('action=create');
    const { getByTestId } = wrap(<FinanceInvoices />);
    expect(getByTestId('CreateInvoiceDialog')).toBeTruthy();
    // param stripped after handling
    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  it('does NOT auto-open the create dialog without a deep-link param', () => {
    const { queryByTestId } = wrap(<FinanceInvoices />);
    expect(queryByTestId('CreateInvoiceDialog')).toBeNull();
  });

  // R6-28: deep-link ?status=overdue must pre-filter the invoices list.
  it('forwards ?status=overdue to InvoicesTable as statusFilter', () => {
    mockSearchParams = new URLSearchParams('status=overdue');
    const { getByTestId } = wrap(<FinanceInvoices />);
    expect(getByTestId('InvoicesTable').getAttribute('data-status-filter')).toBe('overdue');
    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  it('passes no statusFilter when ?status is absent', () => {
    const { getByTestId } = wrap(<FinanceInvoices />);
    expect(getByTestId('InvoicesTable').getAttribute('data-status-filter')).toBe('');
  });

  it('shows a retryable error instead of presenting a student outage as no students', () => {
    studentQueryState.current = {
      data: undefined,
      isLoading: false,
      error: new Error('students offline'),
      refetch: retryStudents,
    };
    wrap(<FinanceInvoices />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Student data is unavailable for Bulk Billing',
    );
    expect(screen.queryByText('No students available for bulk billing.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^bulk billing$/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /retry student data/i }));
    expect(retryStudents).toHaveBeenCalledTimes(1);
  });

  it('preserves a genuine empty student result with an explicit empty message', () => {
    wrap(<FinanceInvoices />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('No students available for bulk billing.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^bulk billing$/i })).toBeDisabled();
  });

  it('keeps Bulk Billing enabled for a tagged successful student result', () => {
    studentQueryState.current = {
      data: [{ id: 'STUDENT-TAGGED-17' }],
      isLoading: false,
      error: null,
      refetch: retryStudents,
    };
    wrap(<FinanceInvoices />);

    const bulkButton = screen.getByRole('button', { name: /^bulk billing$/i });
    expect(bulkButton).toBeEnabled();
    fireEvent.click(bulkButton);
    expect(screen.getByTestId('BulkInvoiceDialog')).toHaveAttribute('data-student-count', '1');
    expect(screen.getByTestId('BulkInvoiceDialog')).toHaveTextContent('STUDENT-TAGGED-17');
  });
});
