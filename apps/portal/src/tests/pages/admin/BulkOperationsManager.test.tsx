import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const enrollMutate = vi.fn();
const invoiceMutate = vi.fn();
const promoteMutate = vi.fn();
const bulkReads = vi.hoisted(() => ({
  students: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  classes: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  grades: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  years: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  terms: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  fees: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  enrollments: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
}));

vi.mock('@/hooks/useBulkOperations', () => ({
  useBulkEnrollStudents: () => ({ mutate: enrollMutate, isPending: false }),
  useBulkGenerateInvoices: () => ({ mutate: invoiceMutate, isPending: false }),
  useBulkPromoteStudents: () => ({ mutate: promoteMutate, isPending: false }),
}));

vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => bulkReads.students,
}));
vi.mock('@/hooks/queries/useClasses', () => ({
  useClasses: () => bulkReads.classes,
  useGradeLevels: () => bulkReads.grades,
}));
vi.mock('@/hooks/useAcademicData/academic-years', () => ({
  useAcademicYears: () => bulkReads.years,
}));
vi.mock('@/hooks/useAcademicData/terms', () => ({
  useTerms: () => bulkReads.terms,
}));
vi.mock('@/hooks/useFees/fee-structures', () => ({
  useFeeStructures: () => bulkReads.fees,
}));
vi.mock('@/hooks/useEnrollments', () => ({
  useClassEnrollments: (classId: string) => ({
    ...bulkReads.enrollments,
    data: classId ? bulkReads.enrollments.data : [],
    error: classId ? bulkReads.enrollments.error : null,
  }),
}));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: (p: any) => <div data-testid="pageheader" {...p} /> }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="bulk-error">{title}<button onClick={retry}>Retry</button></div>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/label', () => ({ Label: ({ children }: any) => <label>{children}</label> }));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));
// Tabs render all panels so we can drive every tab without clicking triggers.
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <div>{children}</div>,
}));

import BulkOperationsManager from '@/pages/admin/BulkOperationsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Pick an option from a real MUI TextField-select by accessible name, scoped
// to one tab (all tab panels render simultaneously under the mocked Tabs).
function selectOption(scope: HTMLElement, name: RegExp, optionText: string) {
  fireEvent.mouseDown(within(scope).getByLabelText(name));
  const listbox = within(screen.getByRole('listbox'));
  fireEvent.click(listbox.getByText(optionText));
}

describe('BulkOperationsManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bulkReads.students = { data: [{ id: 'stu1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'A001' }], error: null, refetch: vi.fn() };
    bulkReads.classes = { data: [{ id: 'cls1', name: 'Grade 1A' }], error: null, refetch: vi.fn() };
    bulkReads.grades = { data: [{ id: 'grd1', name: 'Grade 1' }], error: null, refetch: vi.fn() };
    bulkReads.years = { data: [{ id: 'yr1', name: '2025/2026' }], error: null, refetch: vi.fn() };
    bulkReads.terms = { data: [{ id: 'trm1', name: 'Term 1', academic_year_id: 'yr1' }], error: null, refetch: vi.fn() };
    bulkReads.fees = { data: [{ id: 'fee1', name: 'Tuition' }], error: null, refetch: vi.fn() };
    bulkReads.enrollments = { data: [{ id: 'enr1', students: { admission_number: 'A001', profiles: { full_name: 'Ada Lovelace' } } }], error: null, refetch: vi.fn() };
  });

  it('fires bulk enroll with the full payload shape', () => {
    wrap(<BulkOperationsManager />);
    const tab = screen.getByTestId('tab-enroll');
    selectOption(tab, /Academic Year/i, '2025/2026');
    selectOption(tab, /^Class$/i, 'Grade 1A');
    selectOption(tab, /Grade Level/i, 'Grade 1');
    fireEvent.click(within(tab).getByLabelText(/Ada Lovelace/i));

    const btn = within(tab).getByRole('button', { name: /Perform bulk enrollment/i });
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);
    expect(enrollMutate).toHaveBeenCalledWith(
      { studentIds: ['stu1'], classSectionId: 'cls1', gradeLevelId: 'grd1', academicYearId: 'yr1' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('fires bulk invoice with the full payload shape', () => {
    wrap(<BulkOperationsManager />);
    const tab = screen.getByTestId('tab-invoice');
    selectOption(tab, /Term/i, 'Term 1');
    fireEvent.change(within(tab).getByLabelText(/Due Date/i), { target: { value: '2026-09-01' } });
    fireEvent.click(within(tab).getByLabelText(/Tuition/i));
    fireEvent.click(within(tab).getByLabelText(/Ada Lovelace/i));

    const btn = within(tab).getByRole('button', { name: /Generate bulk invoices/i });
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);
    expect(invoiceMutate).toHaveBeenCalledWith(
      { studentIds: ['stu1'], academicYearId: 'yr1', termId: 'trm1', feeStructureIds: ['fee1'], dueDate: '2026-09-01' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('fires bulk promote with the full payload shape', () => {
    wrap(<BulkOperationsManager />);
    const tab = screen.getByTestId('tab-promote');
    selectOption(tab, /Source Class/i, 'Grade 1A');
    // Enrollment checkbox appears once the source class loads enrollments.
    fireEvent.click(within(tab).getByLabelText(/Ada Lovelace \(A001\)/i));
    selectOption(tab, /New Class/i, 'Grade 1A');
    selectOption(tab, /New Grade Level/i, 'Grade 1');
    selectOption(tab, /New Academic Year/i, '2025/2026');

    const btn = within(tab).getByRole('button', { name: /Promote students in bulk/i });
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);
    expect(promoteMutate).toHaveBeenCalledWith(
      { enrollmentIds: ['enr1'], newClassSectionId: 'cls1', newGradeLevelId: 'grd1', newAcademicYearId: 'yr1' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it.each(['students', 'fees'] as const)('renders and retries a %s rejection before empty workflow selectors', (key) => {
    bulkReads[key].error = new Error(`${key} outage`);
    wrap(<BulkOperationsManager />);
    expect(screen.getByTestId('bulk-error')).toHaveTextContent('Bulk-operation data unavailable');
    expect(screen.queryByTestId('tab-enroll')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(bulkReads[key].refetch).toHaveBeenCalledTimes(1);
  });

  it('renders and retries an enrollment rejection after a source class is selected', () => {
    bulkReads.enrollments.error = new Error('enrollment outage');
    wrap(<BulkOperationsManager />);
    selectOption(screen.getByTestId('tab-promote'), /Source Class/i, 'Grade 1A');
    expect(screen.getByTestId('bulk-error')).toHaveTextContent('Bulk-operation data unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(bulkReads.enrollments.refetch).toHaveBeenCalledTimes(1);
  });

  it('B1230-AC7 bulk promotion offers no membership row', () => {
    bulkReads.enrollments.data = [
      ...bulkReads.enrollments.data,
      { id: 'mem1', record_kind: 'membership', students: { profiles: { full_name: 'Grace Hopper' } } },
    ];
    wrap(<BulkOperationsManager />);
    const tab = screen.getByTestId('tab-promote');
    selectOption(tab, /Source Class/i, 'Grade 1A');

    expect(within(tab).getByLabelText(/Ada Lovelace/i)).toBeInTheDocument();
    expect(within(tab).queryByLabelText(/Grace Hopper/i)).not.toBeInTheDocument();
  });
});
