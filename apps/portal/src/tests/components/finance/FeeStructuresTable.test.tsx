import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// New contract: useFeeStructures() returns a react-query result object
// ({ data, isLoading, isError, refetch }), data rows carry `billing_frequency`
// (not `frequency`), and per-row Edit/Delete are wired to real handlers.
const mockFeeStructures = [
  { id: 'fs-1', name: 'Term 1 Tuition', amount: 15000, billing_frequency: 'per_term', is_active: true },
  { id: 'fs-2', name: 'Lab Fee', amount: 2000, billing_frequency: 'annual', is_active: false },
];

const mockDeleteMutate = vi.fn();
const mockRefetch = vi.fn();

let feeQueryResult: any = {
  data: mockFeeStructures,
  isLoading: false,
  isError: false,
  refetch: mockRefetch,
};

vi.mock('@/hooks/useFees', async () => {
  const actual = await vi.importActual('@/hooks/useFees');
  return {
    ...actual,
    useFeeStructures: () => feeQueryResult,
    useFeeStats: () => ({ data: { currency: 'NGN' } }),
    useDeleteFeeStructure: () => ({
      mutate: mockDeleteMutate,
      isPending: false,
    }),
  };
});

// The wired component opens an EditFeeStructureDialog; mock it so we can assert
// the dialog receives the row selected by the Edit button without pulling in
// the full form stack.
vi.mock('@/components/finance/EditFeeStructureDialog', () => ({
  EditFeeStructureDialog: ({ open, feeStructure, feeCurrency }: any) =>
    open ? (
      <div
        data-testid="edit-dialog"
        data-fee-id={feeStructure?.id}
        data-currency={feeCurrency?.kind === 'single' ? feeCurrency.currency : 'unavailable'}
      >
        Editing {feeStructure?.name}
      </div>
    ) : null,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, role, 'aria-label': ariaLabel }: any) => (
    <table role={role} aria-label={ariaLabel}>{children}</table>
  ),
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel, size, variant }: any) => (
    <button onClick={onClick} aria-label={ariaLabel} data-size={size} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => (open ? <div data-testid="delete-dialog">{children}</div> : null),
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogAction: ({ children, onClick, ...p }: any) => (
    <button onClick={onClick} {...p}>{children}</button>
  ),
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ title, actionLabel, onAction }: any) => (
    <div data-testid="empty-state">
      <span>{title}</span>
      {actionLabel ? <button onClick={onAction}>{actionLabel}</button> : null}
    </div>
  ),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span data-testid="delete-icon" /> }));
vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span data-testid="edit-icon" /> }));
vi.mock('@mui/icons-material/ErrorOutline', () => ({ default: () => <span data-testid="error-icon" /> }));

import { FeeStructuresTable } from '@/components/finance/FeeStructuresTable';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('FeeStructuresTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    feeQueryResult = {
      data: mockFeeStructures,
      isLoading: false,
      isError: false,
      refetch: mockRefetch,
    };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<FeeStructuresTable searchQuery="" />);
    expect(container).toBeTruthy();
  });

  it('shows Name column header', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Name')).toBeInTheDocument();
  });

  it('shows Amount column header', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Amount')).toBeInTheDocument();
  });

  it('shows Frequency column header', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Frequency')).toBeInTheDocument();
  });

  it('shows Status column header', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  it('shows Actions column header', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Actions')).toBeInTheDocument();
  });

  it('renders fee structure names', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Term 1 Tuition')).toBeInTheDocument();
    expect(screen.getByText('Lab Fee')).toBeInTheDocument();
  });

  it('renders fee structure amounts', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('₦ 15,000')).toBeInTheDocument();
  });

  it('shows Active badge for active structures', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('shows Inactive badge for inactive structures', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('filters by search query', () => {
    wrap(<FeeStructuresTable searchQuery="Tuition" />);
    expect(screen.getByText('Term 1 Tuition')).toBeInTheDocument();
    expect(screen.queryByText('Lab Fee')).not.toBeInTheDocument();
  });

  it('shows empty state when no structures match search', () => {
    wrap(<FeeStructuresTable searchQuery="nonexistent" />);
    expect(screen.getByText(/No fee structures found/i)).toBeInTheDocument();
  });

  it('renders edit and delete buttons for each row', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    const editButtons = screen.getAllByTestId('edit-icon');
    expect(editButtons.length).toBe(mockFeeStructures.length);
  });

  it('renders the billing frequency as a human label (not the raw enum)', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    // billing_frequency 'per_term' must render via BILLING_FREQUENCIES label.
    expect(screen.getByText('Per Term')).toBeInTheDocument();
    expect(screen.getByText('Annual')).toBeInTheDocument();
    expect(screen.queryByText('per_term')).not.toBeInTheDocument();
  });

  it('opens the edit dialog with the selected row when Edit is clicked', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.queryByTestId('edit-dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Edit Term 1 Tuition'));
    const dialog = screen.getByTestId('edit-dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('data-fee-id', 'fs-1');
    expect(dialog).toHaveAttribute('data-currency', 'NGN');
  });

  it('opens a confirm dialog and fires the delete mutation on confirm', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.queryByTestId('delete-dialog')).not.toBeInTheDocument();
    // Clicking the row Delete button stages the row for deletion (opens dialog).
    fireEvent.click(screen.getByLabelText('Delete Term 1 Tuition'));
    expect(screen.getByTestId('delete-dialog')).toBeInTheDocument();
    expect(mockDeleteMutate).not.toHaveBeenCalled();
    // Confirming inside the dialog fires the real delete mutation with the row id.
    fireEvent.click(screen.getByText('Delete'));
    expect(mockDeleteMutate).toHaveBeenCalledTimes(1);
    expect(mockDeleteMutate.mock.calls[0][0]).toBe('fs-1');
  });

  it('renders an honest empty state when the API returns no rows', () => {
    feeQueryResult = { data: [], isLoading: false, isError: false, refetch: mockRefetch };
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText(/No fee structures found/i)).toBeInTheDocument();
    expect(screen.queryByText('Term 1 Tuition')).not.toBeInTheDocument();
  });

  it('renders a retryable error state when the query errors', () => {
    feeQueryResult = { data: [], isLoading: false, isError: true, refetch: mockRefetch };
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    expect(screen.getByText(/Couldn't load fee structures/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('renders loading skeletons while fetching', () => {
    feeQueryResult = { data: undefined, isLoading: true, isError: false, refetch: mockRefetch };
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });
});
