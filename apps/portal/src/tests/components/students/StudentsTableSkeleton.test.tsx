import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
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

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ ...props }: any) => <div data-testid="skeleton" {...props} />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="skeleton-card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children }: any) => <td>{children}</td>,
}));

import { StudentsTableSkeleton } from '@/components/students/StudentsTableSkeleton';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('StudentsTableSkeleton', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders table skeleton by default', () => {
    wrap(<StudentsTableSkeleton />);
    expect(screen.getByTestId('table')).toBeTruthy();
  });

  it('renders skeleton elements in table mode', () => {
    wrap(<StudentsTableSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders 5 rows by default in table mode', () => {
    wrap(<StudentsTableSkeleton />);
    const rows = screen.getAllByRole('row');
    // 1 header row + 5 body rows = 6 total
    expect(rows.length).toBe(6);
  });

  it('renders custom count rows in table mode', () => {
    wrap(<StudentsTableSkeleton count={3} />);
    const rows = screen.getAllByRole('row');
    // 1 header row + 3 body rows = 4
    expect(rows.length).toBe(4);
  });

  it('renders mobile card skeleton when isMobile=true', () => {
    wrap(<StudentsTableSkeleton isMobile={true} />);
    const cards = screen.getAllByTestId('skeleton-card');
    expect(cards.length).toBe(5);
  });

  it('renders custom count cards in mobile mode', () => {
    wrap(<StudentsTableSkeleton isMobile={true} count={3} />);
    const cards = screen.getAllByTestId('skeleton-card');
    expect(cards.length).toBe(3);
  });

  it('does not render table in mobile mode', () => {
    wrap(<StudentsTableSkeleton isMobile={true} />);
    expect(screen.queryByTestId('table')).toBeNull();
  });

  it('does not render mobile cards in desktop mode', () => {
    wrap(<StudentsTableSkeleton isMobile={false} />);
    expect(screen.queryByTestId('skeleton-card')).toBeNull();
  });

  it('renders skeleton cells in each table row', () => {
    wrap(<StudentsTableSkeleton count={1} />);
    // header skeletons (7) + 1 row * 7 cells' skeletons + inner skeletons
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThan(7);
  });

  it('renders skeleton elements inside mobile cards', () => {
    wrap(<StudentsTableSkeleton isMobile={true} count={1} />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });
});
