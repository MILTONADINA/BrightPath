import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/admin/ProgramDialog', () => ({
  programTypes: [
    { value: 'bachelors', label: 'Bachelor\'s Degree' },
    { value: 'masters', label: 'Master\'s Degree' },
    { value: 'doctorate', label: 'Doctorate' },
  ],
}));
vi.mock('@/hooks/useProgramsManagement', () => ({}));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...p }: any) => <table data-testid="table" {...p}>{children}</table>,
  TableBody: ({ children, ...p }: any) => <tbody data-testid="tablebody" {...p}>{children}</tbody>,
  TableCell: ({ children, ...p }: any) => <td data-testid="tablecell" {...p}>{children}</td>,
  TableHead: ({ children, ...p }: any) => <th data-testid="tablehead" {...p}>{children}</th>,
  TableHeader: ({ children, ...p }: any) => <thead data-testid="tableheader" {...p}>{children}</thead>,
  TableRow: ({ children, ...p }: any) => <tr data-testid="tablerow" {...p}>{children}</tr>,
}));

import { ProgramsTable } from '@/pages/admin/ProgramsTable';
import type { ProgramDetail } from '@/hooks/useProgramsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockPrograms: ProgramDetail[] = [
  {
    id: 'p1',
    program_code: 'CS101',
    program_name: 'Computer Science',
    program_type: 'bachelors',
    duration_years: 4,
    is_active: true,
    faculty: 'Engineering',
  } as ProgramDetail,
];

describe('ProgramsTable', () => {
  it('renders empty state when no programs', () => {
    const { getByText } = wrap(
      <ProgramsTable
        programs={[]}
        enrollmentCounts={undefined}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(getByText('No programs found')).toBeTruthy();
  });

  it('renders Create Your First Program button when empty', () => {
    const { getByText } = wrap(
      <ProgramsTable
        programs={[]}
        enrollmentCounts={undefined}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(getByText('Create Your First Program')).toBeTruthy();
  });

  it('renders table with programs', () => {
    const { getByText } = wrap(
      <ProgramsTable
        programs={mockPrograms}
        enrollmentCounts={{ p1: 42 }}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(getByText('CS101')).toBeTruthy();
    expect(getByText('Computer Science')).toBeTruthy();
  });

  it('renders enrollment count for a program', () => {
    const { getByText } = wrap(
      <ProgramsTable
        programs={mockPrograms}
        enrollmentCounts={{ p1: 42 }}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    expect(getByText('42')).toBeTruthy();
  });
});
