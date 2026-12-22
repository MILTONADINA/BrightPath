import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

import { TableToolbar } from '@/components/shared/TableToolbar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('TableToolbar', () => {
  it('renders no heading and an empty action area with no props', () => {
    const { container } = wrap(<TableToolbar />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(container.textContent).toBe('');
  });

  it('renders with a title', () => {
    wrap(<TableToolbar title="Staff List" />);
    expect(screen.getByText('Staff List')).toBeTruthy();
  });

  it('renders with search content', () => {
    wrap(<TableToolbar search={<input placeholder="Search..." />} />);
    expect(screen.getByPlaceholderText('Search...')).toBeTruthy();
  });

  it('renders with filters content', () => {
    wrap(<TableToolbar filters={<span>Filter by role</span>} />);
    expect(screen.getByText('Filter by role')).toBeTruthy();
  });

  it('renders with actions content', () => {
    wrap(<TableToolbar actions={<button>Add Staff</button>} />);
    expect(screen.getByText('Add Staff')).toBeTruthy();
  });

  it('renders all slots together', () => {
    wrap(
      <TableToolbar
        title="My Table"
        search={<input placeholder="Search..." />}
        filters={<span>Role Filter</span>}
        actions={<button>Export</button>}
      />
    );
    expect(screen.getByText('My Table')).toBeTruthy();
    expect(screen.getByPlaceholderText('Search...')).toBeTruthy();
    expect(screen.getByText('Role Filter')).toBeTruthy();
    expect(screen.getByText('Export')).toBeTruthy();
  });

  it('renders without title when title is not provided', () => {
    wrap(<TableToolbar actions={<button>Add</button>} />);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('applies a custom className to the toolbar root', () => {
    const { container } = wrap(<TableToolbar className="custom-toolbar" title="T" />);
    const root = container.querySelector('.custom-toolbar');
    expect(root).not.toBeNull();
    expect(root).toHaveTextContent('T');
  });
});
