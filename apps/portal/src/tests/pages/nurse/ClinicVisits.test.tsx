import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const studentState = vi.hoisted(() => ({
  error: null as Error | null,
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [{ id: 'student-1', first_name: 'Amina', last_name: 'Njeri', admission_number: 'ADM-1' }], isLoading: false, error: studentState.error, refetch: studentState.refetch })
}));

const h = vi.hoisted(() => ({
  visits: {
    data: [] as unknown[] | undefined,
    isLoading: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  createMutate: vi.fn(),
}));

vi.mock('@/hooks/useClinicVisits', () => ({
  useClinicVisits: () => h.visits,
  useCreateClinicVisit: () => ({ data: [], isLoading: false, error: null, mutate: h.createMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  CreateClinicVisitInput: vi.fn()
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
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
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div data-testid="errorstate">
      <span>{title}</span>
      <button type="button" onClick={retry}>Retry</button>
    </div>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <div data-testid="table">{children}</div>,
  TableBody: ({ children }: any) => <div data-testid="tablebody">{children}</div>,
  TableCell: ({ children }: any) => <div>{children}</div>,
  TableHead: ({ children }: any) => <div>{children}</div>,
  TableHeader: ({ children }: any) => <div>{children}</div>,
  TableRow: ({ children }: any) => <div>{children}</div>,
}));

import ClinicVisits from '@/pages/nurse/ClinicVisits';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ClinicVisits', () => {
  beforeEach(() => {
    h.visits.data = [];
    h.visits.isLoading = false;
    h.visits.error = null;
    h.visits.refetch = vi.fn();
    studentState.error = null;
    studentState.refetch.mockReset();
    h.createMutate.mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it('renders the empty-log row when there are genuinely no visits', () => {
    const { getByText, queryByTestId } = wrap(<ClinicVisits />);
    expect(getByText(/No visits/i)).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  // Regression: the failed query fell through to the table, which rendered
  // column headers over an empty body — on a clinical log that reads as "no
  // student has been seen", not "we could not check".
  it('shows a retryable error state instead of a blank visit log on failure', () => {
    h.visits.error = new Error('gateway down');
    const { getByTestId, queryByTestId, getByText } = wrap(<ClinicVisits />);
    expect(getByTestId('errorstate')).toBeTruthy();
    expect(queryByTestId('tablebody')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(h.visits.refetch).toHaveBeenCalledTimes(1);
    expect(studentState.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows a retryable error instead of an empty student selector on directory failure', () => {
    studentState.error = new Error('student directory unavailable');
    const { getByTestId, queryByText, getByText } = wrap(<ClinicVisits />);

    expect(getByTestId('errorstate')).toBeTruthy();
    expect(queryByText('Select Student')).toBeNull();
    fireEvent.click(getByText('Retry'));
    expect(studentState.refetch).toHaveBeenCalledTimes(1);
    expect(h.visits.refetch).toHaveBeenCalledTimes(1);
  });

  // `visits` is undefined while the query is disabled (no tenant context yet),
  // and `undefined?.length === 0` is FALSE, so the empty row was skipped and
  // `undefined?.map()` rendered nothing at all.
  it('still shows the empty-log row when the list is undefined without an error', () => {
    h.visits.data = undefined;
    const { getByText, queryByTestId } = wrap(<ClinicVisits />);
    expect(getByText(/No visits/i)).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('labels the unfiltered dataset as history and renders each visit date', () => {
    h.visits.data = [{
      id: 'visit-1', student_id: 'student-1', visit_date: '2026-08-22',
      visit_time: '09:15:00', complaint: 'Headache', status: 'discharged',
    }];
    const { getByText, queryByText } = wrap(<ClinicVisits />);
    expect(getByText('Visit History')).toBeTruthy();
    expect(getByText('Aug 22, 2026')).toBeTruthy();
    expect(queryByText('Daily Log')).toBeNull();
  });

  it('stamps the visit day and wall clock from the same tenant-zone instant', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T22:30:00.000Z'));
    const { container, getByPlaceholderText, getByRole } = wrap(<ClinicVisits />);

    fireEvent.change(container.querySelector('select')!, {
      target: { value: 'student-1' },
    });
    fireEvent.change(getByPlaceholderText('Symptoms or complaint'), {
      target: { value: 'Headache' },
    });
    fireEvent.click(getByRole('button', { name: 'Log Visit' }));

    // R121-34 — INV-TIME-001/003: 22:30Z is 01:30 on Aug 22 in Nairobi.
    expect(h.createMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        visit_date: '2026-08-22',
        visit_time: '01:30',
      }),
      expect.any(Object),
    );
  });
});
