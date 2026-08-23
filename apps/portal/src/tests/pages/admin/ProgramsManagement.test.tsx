import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const saveMutate = vi.fn();
const deleteMutate = vi.fn();
const programQueries = vi.hoisted(() => ({
  programsError: null as Error | null,
  countsError: null as Error | null,
  refetchPrograms: vi.fn(),
  refetchCounts: vi.fn(),
}));
const programsData = [
  {
    id: 'prog-1',
    program_code: 'BSC-CS',
    program_name: 'BSc Computer Science',
    program_type: 'degree',
    faculty: 'Science',
    department: 'CS',
    duration_years: 4,
    credit_hours_required: 120,
    description: 'desc',
    is_active: true,
    created_at: '2026-01-01',
  },
];

vi.mock('@/hooks/useProgramsManagement', () => ({
  useProgramsWithDetails: () => ({ data: programsData, isLoading: false, error: programQueries.programsError, refetch: programQueries.refetchPrograms }),
  useProgramEnrollmentCounts: () => ({ data: {}, isLoading: false, error: programQueries.countsError, refetch: programQueries.refetchCounts }),
  useSaveProgram: () => ({ mutate: saveMutate, isPending: false }),
  useDeleteProgram: () => ({ mutate: deleteMutate }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: any) => <button data-testid="errorstate" onClick={retry}>Programs unavailable</button>,
}));

// Capture the props handed to ProgramDialog so we can drive onSubmit directly.
let lastDialogProps: any = null;
vi.mock('@/components/admin/ProgramDialog', () => ({
  ProgramDialog: (props: any) => {
    lastDialogProps = props;
    return <div data-testid="programdialog" />;
  },
}));

vi.mock('@/components/admin/ProgramDialog.constants', () => ({
  programTypes: [{ value: 'degree', label: 'Degree' }],
}));

// Capture ProgramsTable props so we can invoke onEdit with a real program.
let lastTableProps: any = null;
vi.mock('@/pages/admin/ProgramsStatsCards', () => ({
  ProgramsStatsCards: (props: any) => <div data-testid="ProgramsStatsCards">{props.children || 'ProgramsStatsCards'}</div>
}));

vi.mock('@/pages/admin/ProgramsTable', () => ({
  ProgramsTable: (props: any) => {
    lastTableProps = props;
    return <div data-testid="ProgramsTable" />;
  },
}));

import ProgramsManagement from '@/pages/admin/ProgramsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ProgramsManagement', () => {
  beforeEach(() => {
    saveMutate.mockClear();
    deleteMutate.mockClear();
    lastDialogProps = null;
    lastTableProps = null;
    programQueries.programsError = null;
    programQueries.countsError = null;
    programQueries.refetchPrograms.mockReset();
    programQueries.refetchCounts.mockReset();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ProgramsManagement />);
    expect(container).toBeTruthy();
  });

  it('submits create with the { data, existingId } mutation shape (existingId undefined)', () => {
    wrap(<ProgramsManagement />);
    // No program selected -> create branch.
    lastDialogProps.onSubmit();
    expect(saveMutate).toHaveBeenCalledTimes(1);
    const arg = saveMutate.mock.calls[0][0];
    expect(arg).toHaveProperty('data');
    expect(arg.existingId).toBeUndefined();
    // The form data must carry the snake_case contract keys (not camelCase).
    expect(arg.data).toHaveProperty('program_code');
    expect(arg.data).toHaveProperty('program_name');
    expect(arg.data).toHaveProperty('duration_years');
    expect(arg.data).toHaveProperty('is_active');
  });

  it('submits edit with existingId set to the selected program id (PATCH branch)', () => {
    wrap(<ProgramsManagement />);
    // Open the edit dialog for an existing program (state update -> re-render).
    act(() => {
      lastTableProps.onEdit(programsData[0]);
    });
    expect(lastDialogProps.isEditing).toBe(true);
    lastDialogProps.onSubmit();
    expect(saveMutate).toHaveBeenCalledTimes(1);
    const arg = saveMutate.mock.calls[0][0];
    expect(arg.existingId).toBe('prog-1');
    expect(arg.data.program_code).toBe('BSC-CS');
  });

  it.each([
    ['programsError', 'refetchPrograms'],
    ['countsError', 'refetchCounts'],
  ] as const)('REGRESSION INV-TRUTH-001: guards a rejected %s read', (errorKey, refetchKey) => {
    programQueries[errorKey] = new Error(`${errorKey} unavailable`);
    const { getByTestId, queryByTestId } = wrap(<ProgramsManagement />);

    expect(getByTestId('errorstate')).toHaveTextContent('Programs unavailable');
    expect(queryByTestId('ProgramsStatsCards')).toBeNull();
    fireEvent.click(getByTestId('errorstate'));
    expect(programQueries[refetchKey]).toHaveBeenCalledTimes(1);
  });
});
