import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

const mockFeeStructures = [
  { id: 'fs-1', name: 'Term 1 Tuition', amount: 15000, frequency: 'per_term', is_active: true },
  { id: 'fs-2', name: 'Lab Fee', amount: 2000, frequency: 'annual', is_active: false },
];

vi.mock('@/hooks/useFees', async () => {
  const actual = await vi.importActual('@/hooks/useFees');
  return {
    ...actual,
    useFeeStructures: () => ({
      feeStructures: mockFeeStructures,
      isLoading: false,
      createFeeStructure: vi.fn(),
      isCreating: false,
    }),
  };
});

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
  Skeleton: ({ sx }: any) => <div data-testid="skeleton" />,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span data-testid="delete-icon" /> }));
vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span data-testid="edit-icon" /> }));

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
    expect(screen.getByText('$15,000')).toBeInTheDocument();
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

  it('shows frequency in table', () => {
    wrap(<FeeStructuresTable searchQuery="" />);
    expect(screen.getByText('per_term')).toBeInTheDocument();
  });
});
