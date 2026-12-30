import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mutable query state so a single suite can exercise success / failure /
// disabled-query (undefined data, no error) without re-mocking the module.
const state = vi.hoisted(() => ({
  records: { data: { items: [] as unknown[], meta: { page: 1, limit: 50, total: 0, hasMore: false } } as unknown, isLoading: false, error: null as unknown, refetch: vi.fn() },
  studentsError: null as Error | null,
  refetchStudents: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/hooks/useMedicalRecords', () => ({
  useMedicalRecords: () => state.records,
  useCreateMedicalRecord: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useUpdateMedicalRecord: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useDeleteMedicalRecord: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [], isLoading: false, error: state.studentsError, refetch: state.refetchStudents })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: any) => (
    <div data-testid="errorstate">
      <span>{title}</span>
      <span>{message}</span>
      {retry && <button type="button" onClick={retry}>Retry</button>}
    </div>
  )
}));

vi.mock('@/pages/nurse/MedicalRecordFormDialog', () => ({
  MedicalRecordFormDialog: (props: any) => <div data-testid="MedicalRecordFormDialog">{props.children || 'MedicalRecordFormDialog'}</div>,
  MedicalFormData: (props: any) => <div data-testid="MedicalFormData">{props.children || 'MedicalFormData'}</div>
}));

import MedicalRecords from '@/pages/nurse/MedicalRecords';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  state.records = { data: { items: [], meta: { page: 1, limit: 50, total: 0, hasMore: false } }, isLoading: false, error: null, refetch: vi.fn() };
  state.studentsError = null;
  state.refetchStudents.mockReset();
});

describe('MedicalRecords', () => {
  it('shows the empty-state row, not an error, when the records page has no items', () => {
    wrap(<MedicalRecords />);
    expect(screen.getByText('No records found')).toBeTruthy();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  // Regression (#23): a failed medical-records fetch used to render the
  // "Records Database" card as bare column headers over an empty table body —
  // indistinguishable from "no student has any allergies or conditions on
  // file". The page must surface the failure, not an implicit empty cohort.
  it('shows an error state with a retry when the records query fails', () => {
    const refetch = vi.fn();
    state.records = { data: undefined, isLoading: false, error: new Error('boom'), refetch };

    wrap(<MedicalRecords />);

    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.getByText('Failed to load medical records')).toBeTruthy();
    // The dangerous reading — a silent, headers-only table — must be gone.
    expect(screen.queryByTestId('tablebody')).toBeNull();

    fireEvent.click(screen.getByText('Retry'));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(state.refetchStudents).toHaveBeenCalledTimes(1);
  });

  it('shows a retryable error instead of an empty student selector on directory failure', () => {
    state.studentsError = new Error('student directory unavailable');

    wrap(<MedicalRecords />);

    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByTestId('MedicalRecordFormDialog')).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    expect(state.refetchStudents).toHaveBeenCalledTimes(1);
    expect(state.records.refetch).toHaveBeenCalledTimes(1);
  });

  // Regression (#23): the query is `enabled: !!profile?.tenant_id`, so a
  // missing tenant context leaves data undefined with error === null and
  // isLoading === false. `undefined?.length === 0` is false, so the old
  // ternary fell to `undefined?.map()` and rendered NOTHING at all.
  it('shows the empty-state row when the records list is undefined without an error', () => {
    state.records = { data: undefined, isLoading: false, error: null, refetch: vi.fn() };

    wrap(<MedicalRecords />);

    expect(screen.queryByTestId('errorstate')).toBeNull();
    expect(screen.getByText('No records found')).toBeTruthy();
  });

  it('renders a record beyond the old 100-row ceiling with its server-projected identity', () => {
    state.records = {
      data: {
        items: [{
          id: 'mr101', student_id: 'student101', known_allergies: 'Peanuts',
          students: { id: 'student101', first_name: 'Amina', last_name: 'Diallo', admission_number: 'ADM-101' },
        }],
        meta: { page: 3, limit: 50, total: 101, hasMore: false },
      },
      isLoading: false, error: null, refetch: vi.fn(),
    };

    wrap(<MedicalRecords />);

    expect(screen.getByText('Amina Diallo')).toBeTruthy();
    expect(screen.getByText('ADM-101')).toBeTruthy();
    expect(screen.getByText('Peanuts')).toBeTruthy();
  });
});
