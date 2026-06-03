import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('date-fns', () => ({
  format: (_date: Date, fmt: string) => fmt === 'MMM d, yyyy' ? 'Jan 1, 2024' : '2024-01-01',
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

import { TermsTable } from '@/components/academic/TermsTable';
import type { Term } from '@/types/database';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const sampleTerm: Term = {
  id: 't1',
  name: 'Term 1',
  number: 1,
  start_date: '2024-01-01',
  end_date: '2024-03-31',
  is_current: true,
  academic_year_id: 'ay1',
  tenant_id: 'ten1',
  created_at: '2024-01-01',
  updated_at: '2024-01-01',
} as any;

describe('TermsTable', () => {
  it('shows no academic years message when academicYears is empty', () => {
    wrap(
      <TermsTable
        terms={[]}
        academicYears={[]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('No Academic Years')).toBeInTheDocument();
  });

  it('shows no terms empty state when terms array is empty', () => {
    wrap(
      <TermsTable
        terms={[]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('No Terms')).toBeInTheDocument();
  });

  it('shows Add Term button when terms is empty but years exist', () => {
    wrap(
      <TermsTable
        terms={[]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('Add Term')).toBeInTheDocument();
  });

  it('calls onCreate when Add Term is clicked', () => {
    const onCreate = vi.fn();
    wrap(
      <TermsTable
        terms={[]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={onCreate}
      />
    );
    fireEvent.click(screen.getByText('Add Term'));
    expect(onCreate).toHaveBeenCalled();
  });

  it('renders terms in table', () => {
    wrap(
      <TermsTable
        terms={[sampleTerm]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    // "Term 1" appears in two cells: "Term 1" (number column) and name column
    expect(screen.getAllByText('Term 1').length).toBeGreaterThanOrEqual(1);
  });

  it('shows Current badge for current term', () => {
    wrap(
      <TermsTable
        terms={[{ ...sampleTerm, is_current: true }]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('Current')).toBeInTheDocument();
  });

  it('shows Inactive badge for non-current term', () => {
    wrap(
      <TermsTable
        terms={[{ ...sampleTerm, is_current: false }]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('shows no academic years message when academicYears is undefined', () => {
    wrap(
      <TermsTable
        terms={undefined}
        academicYears={undefined}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('No Academic Years')).toBeInTheDocument();
  });

  it('renders table headers when terms exist', () => {
    wrap(
      <TermsTable
        terms={[sampleTerm]}
        academicYears={[{ id: 'ay1' }]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(screen.getByText('Term')).toBeInTheDocument();
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });
});
