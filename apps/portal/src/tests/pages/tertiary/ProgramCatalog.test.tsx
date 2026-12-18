import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

type ProgramRow = { id: string; name: string; code: string; level: string; duration_years?: number; total_credits?: number; department?: string; description?: string };

const pg = vi.hoisted(() => ({
  data: undefined as ProgramRow[] | undefined,
  isLoading: false,
  error: null as Error | null,
  args: [] as unknown[][],
}));

vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  usePrograms: (...args: unknown[]) => {
    pg.args.push(args);
    return { data: pg.data, isLoading: pg.isLoading, error: pg.error };
  },
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import ProgramCatalog from '@/pages/tertiary/ProgramCatalog';

const renderIt = () => render(<MemoryRouter><ProgramCatalog /></MemoryRouter>);

const countFor = (title: string) => screen.getByText(title).parentElement?.nextElementSibling;

beforeEach(() => {
  pg.data = [];
  pg.isLoading = false;
  pg.error = null;
  pg.args = [];
});

describe('ProgramCatalog', () => {
  it('shows only a progress indicator while programs load', () => {
    pg.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Program Catalog')).not.toBeInTheDocument();
  });

  it('shows the load failure instead of an empty catalogue when the query errors', () => {
    pg.error = new Error('programs offline');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No Programs Available')).not.toBeInTheDocument();
  });

  it('requests all programs unscoped and shows the empty catalogue with zero totals', () => {
    renderIt();
    expect(pg.args[0]).toEqual([]);
    expect(screen.getByText('No Programs Available')).toBeInTheDocument();
    expect(countFor('Total Programs')).toHaveTextContent('0');
  });

  it('lists each program and counts distinct levels and departments', () => {
    pg.data = [
      { id: 'p1', name: 'BSc Computer Science', code: 'BSC-CS', level: 'undergraduate', duration_years: 4, total_credits: 160, department: 'Computing' },
      { id: 'p2', name: 'MSc Data Science', code: 'MSC-DS', level: 'postgraduate', department: 'Computing', description: 'Advanced analytics' },
      { id: 'p3', name: 'BA Economics', code: 'BA-ECO', level: 'undergraduate', department: 'Economics' },
    ];
    renderIt();
    expect(screen.getByText('BSc Computer Science')).toBeInTheDocument();
    expect(screen.getByText('MSC-DS')).toBeInTheDocument();
    expect(screen.getByText('4 years')).toBeInTheDocument();
    expect(screen.getByText('160 credits')).toBeInTheDocument();
    expect(screen.getByText('Advanced analytics')).toBeInTheDocument();
    expect(countFor('Total Programs')).toHaveTextContent('3');
    expect(countFor('Program Levels')).toHaveTextContent('2');
    expect(countFor('Departments')).toHaveTextContent('2');
    expect(screen.queryByText('No Programs Available')).not.toBeInTheDocument();
  });
});
