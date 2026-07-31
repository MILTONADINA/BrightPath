import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table data-testid="table">{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div data-testid="reject-dialog">{children}</div> : null,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <h3>{children}</h3>,
  AlertDialogDescription: ({ children }: any) => <p>{children}</p>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children }: any) => <button>{children}</button>,
  AlertDialogAction: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, id, ...props }: any) => (
    <textarea id={id} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

import { ExeatRequestsSection } from '@/components/admin/boarding/ExeatRequestsSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseProps = {
  exeatRequests: [],
  isLoading: false,
  onApprove: vi.fn(),
  onOpenRejectDialog: vi.fn(),
  approvePending: false,
  rejectPending: false,
  rejectDialogOpen: false,
  setRejectDialogOpen: vi.fn(),
  rejectionReason: '',
  setRejectionReason: vi.fn(),
  onConfirmReject: vi.fn(),
};

const mockExeat = {
  id: 'ex1',
  student_id: 's1',
  departure_date: '2024-01-10T12:00:00.000Z',
  expected_return_date: '2024-01-15T12:00:00.000Z',
  reason: 'Family event',
  status: 'pending',
  students: { first_name: 'John', last_name: 'Doe', admission_number: 'ADM001' },
};

const canonicalMappedExeat = {
  id: 'ex-canonical',
  student_id: 'student-2',
  departure_date: '2024-02-10T12:00:00.000Z',
  expected_return_date: '2024-02-15T12:00:00.000Z',
  reason: 'Medical appointment',
  status: 'pending',
  students: { first_name: 'Amina', last_name: 'Njoroge' },
};

describe('ExeatRequestsSection', () => {
  it('renders loading spinner when isLoading is true', () => {
    const { getByTestId } = wrap(<ExeatRequestsSection {...baseProps} isLoading={true} />);
    expect(getByTestId('loading-spinner')).toBeTruthy();
  });

  it('renders empty state when no requests', () => {
    const { getByText } = wrap(<ExeatRequestsSection {...baseProps} />);
    expect(getByText(/No pending exeat requests/i)).toBeTruthy();
  });

  it('renders table when requests exist', () => {
    const { getByTestId } = wrap(
      <ExeatRequestsSection {...baseProps} exeatRequests={[mockExeat]} />
    );
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders the canonical mapped student, dates, and actions without crashing', () => {
    expect(() =>
      wrap(
        <ExeatRequestsSection
          {...baseProps}
          exeatRequests={[canonicalMappedExeat]}
        />,
      ),
    ).not.toThrow();

    expect(screen.getByText('Amina Njoroge')).toBeTruthy();
    expect(screen.getByText('Feb 10, 2024')).toBeTruthy();
    expect(screen.getByText('Feb 15, 2024')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Deny' })).toBeTruthy();
  });

  it('renders a safe fallback for malformed mapped dates', () => {
    wrap(
      <ExeatRequestsSection
        {...baseProps}
        exeatRequests={[
          {
            ...canonicalMappedExeat,
            departure_date: 'not-a-date',
            expected_return_date: '',
          },
        ]}
      />,
    );

    expect(screen.getAllByText('Date unavailable')).toHaveLength(2);
  });

  it('renders student name in table row', () => {
    const { getByText } = wrap(
      <ExeatRequestsSection {...baseProps} exeatRequests={[mockExeat]} />
    );
    expect(getByText('John Doe')).toBeTruthy();
  });

  it('renders every pending request returned by the bounded backend roster', () => {
    const requests = Array.from({ length: 11 }, (_, index) => ({
      ...mockExeat,
      id: `ex-${index + 1}`,
      reason: `Reason ${index + 1}`,
      students: {
        ...mockExeat.students,
        first_name: `Student ${index + 1}`,
        admission_number: `ADM${index + 1}`,
      },
    }));

    wrap(<ExeatRequestsSection {...baseProps} exeatRequests={requests} />);

    expect(screen.getByText('Student 11 Doe')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(11);
  });

  it('calls onApprove when Approve button clicked', () => {
    const onApprove = vi.fn();
    const { getByText } = wrap(
      <ExeatRequestsSection {...baseProps} exeatRequests={[mockExeat]} onApprove={onApprove} />
    );
    fireEvent.click(getByText('Approve'));
    expect(onApprove).toHaveBeenCalledWith(mockExeat);
  });

  it('calls onOpenRejectDialog when Deny button clicked', () => {
    const onOpenRejectDialog = vi.fn();
    const { getByText } = wrap(
      <ExeatRequestsSection {...baseProps} exeatRequests={[mockExeat]} onOpenRejectDialog={onOpenRejectDialog} />
    );
    fireEvent.click(getByText('Deny'));
    expect(onOpenRejectDialog).toHaveBeenCalledWith(mockExeat);
  });

  it('renders reject dialog when rejectDialogOpen is true', () => {
    const { getByTestId } = wrap(
      <ExeatRequestsSection {...baseProps} rejectDialogOpen={true} />
    );
    expect(getByTestId('reject-dialog')).toBeTruthy();
  });

  it('renders Pending Exeat Requests heading', () => {
    const { getByText } = wrap(<ExeatRequestsSection {...baseProps} />);
    expect(getByText('Pending Exeat Requests')).toBeTruthy();
  });
});
