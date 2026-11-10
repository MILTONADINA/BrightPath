import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value, disabled }: any) => (
    <div data-testid="select">
      <select value={value} disabled={disabled} onChange={e => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <span data-testid="loading-spinner" />,
}));

vi.mock('@mui/icons-material/Description', () => ({ default: () => <svg /> }));

import { StatementDialog } from '@/components/finance/StatementDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const students = [
  { id: 'stu-1', admission_number: 'ADM001', profiles: { full_name: 'Alice Wanjiku' } },
  { id: 'stu-2', admission_number: 'ADM002', profiles: { full_name: 'Bob Otieno' } },
];

// A REAL ledger. Totals are per currency (FR-033): the scalar totals are present
// only for exactly one currency, and each row is named by the server.
const statementData = {
  invoices: [
    { status: 'partial', currency: 'KES', total_amount: 6000, paid_amount: 4000 },
    { status: 'pending', currency: 'KES', total_amount: 4000, paid_amount: 3000 },
  ],
  payments: [{}],
  summary: {
    totalInvoiced: '10000.00',
    totalPaid: '7000.00',
    totalOutstanding: '3000.00',
    byCurrency: [
      { currency: 'KES', totalInvoiced: '10000.00', totalPaid: '7000.00', totalOutstanding: '3000.00' },
    ],
  },
};

const baseProps = {
  open: true,
  onOpenChange: vi.fn(),
  students,
  selectedStudent: '',
  onStudentChange: vi.fn(),
  isLoadingStudents: false,
  studentsError: null,
  onRetryStudents: vi.fn(),
  isLoadingStatement: false,
  statementError: null,
  onRetryStatement: vi.fn(),
  statementData: null,
  isGeneratingStatement: false,
  onGenerate: vi.fn(),
};

describe('StatementDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(<StatementDialog {...baseProps} open={false} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<StatementDialog {...baseProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Generate Student Account Statement title', () => {
    wrap(<StatementDialog {...baseProps} />);
    expect(screen.getByText('Generate Student Account Statement')).toBeTruthy();
  });

  it('renders student select options', () => {
    wrap(<StatementDialog {...baseProps} />);
    expect(screen.getByText(/Alice Wanjiku/)).toBeTruthy();
    expect(screen.getByText(/Bob Otieno/)).toBeTruthy();
  });

  it('renders a retryable student-list error instead of a silent empty selector', () => {
    const onRetryStudents = vi.fn();
    wrap(<StatementDialog {...baseProps} students={undefined} studentsError={new Error('student outage')} onRetryStudents={onRetryStudents} />);

    expect(screen.getByText('Student list unavailable')).toBeInTheDocument();
    expect(screen.getByText('Unable to load students for statements.')).toBeInTheDocument();
    expect(screen.queryByText('No students available.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry students' }));
    expect(onRetryStudents).toHaveBeenCalledTimes(1);
    expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(true);
  });

  it('preserves a successful empty student list as an explicit empty state', () => {
    wrap(<StatementDialog {...baseProps} students={[]} />);

    expect(screen.getByText('No students available.')).toBeInTheDocument();
    expect(screen.queryByText('Student list unavailable')).not.toBeInTheDocument();
    expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(false);
  });

  it('shows loading spinner when loading statement for selected student', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="stu-1" isLoadingStatement={true} />);
    expect(screen.getByTestId('loading-spinner')).toBeTruthy();
  });

  it('renders a retryable statement error and keeps generation disabled', () => {
    const onRetryStatement = vi.fn();
    wrap(
      <StatementDialog
        {...baseProps}
        selectedStudent="stu-1"
        statementError={new Error('ledger outage')}
        onRetryStatement={onRetryStatement}
      />
    );

    expect(screen.getByText('Statement unavailable')).toBeInTheDocument();
    expect(screen.getByText("Unable to load this student's ledger.")).toBeInTheDocument();
    expect(screen.queryByText('Account Summary')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry statement' }));
    expect(onRetryStatement).toHaveBeenCalledTimes(1);
    expect((screen.getByRole('button', { name: /generate statement/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows account summary when statementData available and student selected', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="stu-1" statementData={statementData} />);
    expect(screen.getByText('Account Summary')).toBeTruthy();
  });

  it('shows total invoiced amount', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="stu-1" statementData={statementData} />);
    expect(screen.getByText(/10,000/)).toBeTruthy();
  });

  it('shows total paid amount', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="stu-1" statementData={statementData} />);
    expect(screen.getByText(/7,000/)).toBeTruthy();
  });

  it('shows outstanding amount', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="stu-1" statementData={statementData} />);
    expect(screen.getByText(/3,000/)).toBeTruthy();
  });

  it('shows invoice and payment counts', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="stu-1" statementData={statementData} />);
    expect(screen.getByText(/2 invoices/)).toBeTruthy();
    expect(screen.getByText(/1 payment/)).toBeTruthy();
  });

  it('calls onGenerate when Generate Statement button clicked', () => {
    const onGenerate = vi.fn();
    wrap(
      <StatementDialog
        {...baseProps}
        selectedStudent="stu-1"
        statementData={statementData}
        onGenerate={onGenerate}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /generate statement/i }));
    expect(onGenerate).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<StatementDialog {...baseProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('disables generate button when isGeneratingStatement', () => {
    wrap(
      <StatementDialog
        {...baseProps}
        selectedStudent="stu-1"
        statementData={statementData}
        isGeneratingStatement={true}
      />
    );
    const btn = screen.getByRole('button', { name: /generating/i });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('disables generate button when no student selected', () => {
    wrap(<StatementDialog {...baseProps} selectedStudent="" statementData={statementData} />);
    const btn = screen.getByRole('button', { name: /generate statement/i });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  // FR-033: each currency keeps its own unit; currencies are never summed.
  describe('per-currency totals (BP-STATEMENT-VIEW-001 FR-033)', () => {
    const mixedData = {
      ...statementData,
      invoices: [
        { status: 'pending', currency: 'KES', total_amount: 6000, paid_amount: 4000 },
        { status: 'pending', currency: 'NGN', total_amount: 4000, paid_amount: 3000 },
      ],
      summary: {
        totalInvoiced: null,
        totalPaid: null,
        totalOutstanding: null,
        byCurrency: [
          { currency: 'KES', totalInvoiced: '6000.00', totalPaid: '4000.00', totalOutstanding: '2000.00' },
          { currency: 'NGN', totalInvoiced: '4000.00', totalPaid: '3000.00', totalOutstanding: '1000.00' },
        ],
      },
    };

    it('names the single currency in the scalar-backed summary', () => {
      const { container } = wrap(
        <StatementDialog {...baseProps} selectedStudent="stu-1" statementData={statementData} />,
      );
      expect(container.textContent).toContain('KSh 10,000');
      expect(container.textContent).toContain('KES');
    });

    it('renders one totals block per currency with each amount in its own unit', () => {
      const { container } = wrap(
        <StatementDialog {...baseProps} selectedStudent="stu-1" statementData={mixedData} />,
      );
      expect(container.textContent).toContain('KES');
      expect(container.textContent).toContain('NGN');
      expect(container.textContent).toContain('KSh 6,000');
      expect(container.textContent).toContain('4,000');
    });

    it('never sums mixed currencies into one figure', () => {
      const { container } = wrap(
        <StatementDialog {...baseProps} selectedStudent="stu-1" statementData={mixedData} />,
      );
      expect(container.textContent).not.toContain('10,000');
      expect(container.textContent).not.toContain('Mixed currencies');
    });

    it('states that there are no owing invoices when no currency is present', () => {
      const empty = {
        ...statementData,
        invoices: [],
        summary: { totalInvoiced: null, totalPaid: null, totalOutstanding: null, byCurrency: [] },
      };
      const { container } = wrap(
        <StatementDialog {...baseProps} selectedStudent="stu-1" statementData={empty} />,
      );
      expect(container.textContent).toContain('No owing invoices.');
    });
  });
});
