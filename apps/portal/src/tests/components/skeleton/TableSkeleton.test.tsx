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

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: { children: React.ReactNode }) => <table data-testid="table">{children}</table>,
  TableBody: ({ children }: { children: React.ReactNode }) => <tbody>{children}</tbody>,
  TableCell: ({ children }: { children: React.ReactNode }) => <td>{children}</td>,
  TableHead: ({ children }: { children: React.ReactNode }) => <th>{children}</th>,
  TableHeader: ({ children }: { children: React.ReactNode }) => <thead>{children}</thead>,
  TableRow: ({ children }: { children: React.ReactNode }) => <tr>{children}</tr>,
}));

import { TableSkeleton } from '@/components/skeleton/TableSkeleton';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('TableSkeleton (skeleton/TableSkeleton)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TableSkeleton />);
    expect(container).toBeTruthy();
  });

  it('renders a table element', () => {
    wrap(<TableSkeleton />);
    expect(screen.getByTestId('table')).toBeTruthy();
  });

  it('renders correct number of skeleton cells for default 5 columns 10 rows', () => {
    wrap(<TableSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    // header: 5 + body: 10 * 5 = 55
    expect(skeletons.length).toBe(55);
  });

  it('renders correct skeleton count for custom columns and rows', () => {
    wrap(<TableSkeleton columns={3} rows={4} />);
    const skeletons = screen.getAllByTestId('skeleton');
    // header: 3 + body: 4 * 3 = 15
    expect(skeletons.length).toBe(15);
  });

  it('renders single column single row', () => {
    wrap(<TableSkeleton columns={1} rows={1} />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBe(2); // 1 header + 1 body
  });

  it('renders with only columns prop', () => {
    wrap(<TableSkeleton columns={2} />);
    const skeletons = screen.getAllByTestId('skeleton');
    // header: 2 + body: 10 * 2 = 22
    expect(skeletons.length).toBe(22);
  });

  it('renders with only rows prop', () => {
    wrap(<TableSkeleton rows={5} />);
    const skeletons = screen.getAllByTestId('skeleton');
    // header: 5 + body: 5 * 5 = 30
    expect(skeletons.length).toBe(30);
  });
});
