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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
} from '@/components/ui/table';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Table', () => {
  it('renders body rows and cells with table semantics', () => {
    wrap(
      <Table>
        <TableBody><TableRow><TableCell>data</TableCell></TableRow></TableBody>
      </Table>
    );
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(1);
    expect(screen.getByRole('cell', { name: 'data' })).toBeInTheDocument();
  });

  it('renders a <table> element', () => {
    const { container } = wrap(
      <Table><TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody></Table>
    );
    expect(container.querySelector('table')).toBeTruthy();
  });

  it('renders caption when provided', () => {
    wrap(
      <Table caption="Student grades">
        <TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody>
      </Table>
    );
    expect(screen.getByText('Student grades')).toBeTruthy();
  });
});

describe('TableHeader', () => {
  it('renders <thead>', () => {
    const { container } = wrap(
      <Table>
        <TableHeader><TableRow><TableHead>Name</TableHead></TableRow></TableHeader>
        <TableBody><TableRow><TableCell>Alice</TableCell></TableRow></TableBody>
      </Table>
    );
    expect(container.querySelector('thead')).toBeTruthy();
  });
});

describe('TableBody', () => {
  it('renders <tbody>', () => {
    const { container } = wrap(
      <Table>
        <TableBody><TableRow><TableCell>Body cell</TableCell></TableRow></TableBody>
      </Table>
    );
    expect(container.querySelector('tbody')).toBeTruthy();
  });
});

describe('TableFooter', () => {
  it('renders <tfoot>', () => {
    const { container } = wrap(
      <Table>
        <TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody>
        <TableFooter><TableRow><TableCell>Total</TableCell></TableRow></TableFooter>
      </Table>
    );
    expect(container.querySelector('tfoot')).toBeTruthy();
    expect(screen.getByText('Total')).toBeTruthy();
  });
});

describe('TableRow', () => {
  it('renders <tr>', () => {
    const { container } = wrap(
      <Table><TableBody><TableRow><TableCell>Row</TableCell></TableRow></TableBody></Table>
    );
    expect(container.querySelector('tr')).toBeTruthy();
  });
});

describe('TableHead', () => {
  it('renders <th>', () => {
    const { container } = wrap(
      <Table>
        <TableHeader><TableRow><TableHead>Header</TableHead></TableRow></TableHeader>
        <TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody>
      </Table>
    );
    expect(container.querySelector('th')).toBeTruthy();
    expect(screen.getByText('Header')).toBeTruthy();
  });
});

describe('TableCell', () => {
  it('renders <td>', () => {
    const { container } = wrap(
      <Table><TableBody><TableRow><TableCell>Cell data</TableCell></TableRow></TableBody></Table>
    );
    expect(container.querySelector('td')).toBeTruthy();
    expect(screen.getByText('Cell data')).toBeTruthy();
  });
});

describe('TableCaption', () => {
  it('renders caption element', () => {
    wrap(
      <Table>
        <TableCaption>A list of students</TableCaption>
        <TableBody><TableRow><TableCell>x</TableCell></TableRow></TableBody>
      </Table>
    );
    expect(screen.getByText('A list of students')).toBeTruthy();
  });
});

describe('Full Table', () => {
  it('renders complete table structure', () => {
    wrap(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Score</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Alice</TableCell>
            <TableCell>95</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Bob</TableCell>
            <TableCell>80</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell>Average</TableCell>
            <TableCell>87.5</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    );
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('Average')).toBeTruthy();
  });
});
