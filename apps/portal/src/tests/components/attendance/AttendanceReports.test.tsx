import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) }
}));

vi.mock('@/lib/constants/attendance', () => ({
  ATTENDANCE_STATUS_VALUES: { PRESENT: 'present', ABSENT: 'absent', LATE: 'late' },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

const mockDownloadText = vi.fn();
vi.mock('@/lib/utils/download', () => ({
  downloadText: (...args: unknown[]) => mockDownloadText(...args),
}));

vi.mock('@/lib/spreadsheet-safe', () => ({
  neutralizeSpreadsheetValue: (v: unknown) =>
    typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { AttendanceReports } from '@/components/attendance/AttendanceReports';

const makeWrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (ui: React.ReactElement) => render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AttendanceReports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } });
  });

  it('shows a skeleton while the report loads, then the "Attendance report unavailable" error when the read fails', async () => {
    mockGet.mockRejectedValue(new Error('denied'));
    makeWrap()(<AttendanceReports />);
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    expect(await screen.findByText('Attendance report unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No attendance data found')).not.toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/exams/completeness/class-sections');
  });

  it('unwraps the paginated { data, meta } records envelope when grouping', async () => {
    // GET /attendance/records paginates: the post-interceptor shape is
    // { data, meta }. A bare `?.forEach` on that object would NOT short-circuit
    // (it is truthy) and throw — the component must read the inner array.
    mockGet.mockImplementation((url: string) => {
      if (typeof url === 'string' && url.startsWith('/attendance/records')) {
        return Promise.resolve({
          data: {
            data: [
              {
                attendance_entries: [
                  { student_id: 's1', status: 'present', students: { id: 's1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM-1' } },
                  { student_id: 's1', status: 'absent', students: { id: 's1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM-1' } },
                ],
              },
            ],
            meta: { total: 1, page: 1, limit: 100, hasMore: false },
          },
        });
      }
      // class-sections list
      return Promise.resolve({ data: [] });
    });

    makeWrap()(<AttendanceReports />);

    // The grouped student row renders → the unwrap reached the inner array
    // instead of throwing on the { data, meta } object.
    await waitFor(() => expect(screen.getByText('Ada Lovelace')).toBeInTheDocument());
    expect(screen.getByText('ADM-1')).toBeInTheDocument();
  });

  it('walks every attendance-record page before computing student totals', async () => {
    const recordPages: number[] = [];
    mockGet.mockImplementation((url: string, config?: { params?: { page?: number } }) => {
      if (url === '/attendance/records') {
        const page = config?.params?.page ?? 1;
        recordPages.push(page);
        return Promise.resolve({
          data: {
            data: [{
              attendance_entries: [{
                student_id: 's1',
                status: page === 1 ? 'present' : 'late',
                students: {
                  id: 's1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'ADM-1',
                },
              }],
            }],
            meta: { total: 2, page, limit: 1, hasMore: page === 1 },
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    makeWrap()(<AttendanceReports />);

    await waitFor(() => expect(screen.getByText('50%')).toBeInTheDocument());
    expect(recordPages).toEqual([1, 2]);
  });

  it('does not render a no-op "Detailed" report-type option', () => {
    mockGet.mockResolvedValue({ data: [] });
    makeWrap()(<AttendanceReports />);
    expect(screen.queryByText('Detailed')).not.toBeInTheDocument();
  });

  it('disables Export when there are no rows and never downloads', async () => {
    mockGet.mockImplementation((url: string) => {
      if (typeof url === 'string' && url.startsWith('/attendance/records')) {
        return Promise.resolve({ data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } });
      }
      return Promise.resolve({ data: [] });
    });
    const { container } = makeWrap()(<AttendanceReports />);
    const exportBtn = await waitFor(() =>
      screen.getByText('Export').closest('button') as HTMLButtonElement
    );
    expect(exportBtn).toBeDisabled();
    exportBtn.click();
    expect(mockDownloadText).not.toHaveBeenCalled();
    expect(container).toBeTruthy();
  });

  it('exports a CSV with header + rows, neutralizing formula injection and quoting commas', async () => {
    mockGet.mockImplementation((url: string) => {
      if (typeof url === 'string' && url.startsWith('/attendance/records')) {
        return Promise.resolve({
          data: {
            data: [
              {
                attendance_entries: [
                  { student_id: 's1', status: 'present', students: { id: 's1', first_name: 'Smith,', last_name: 'John', admission_number: '=CMD()' } },
                  { student_id: 's1', status: 'late', students: { id: 's1', first_name: 'Smith,', last_name: 'John', admission_number: '=CMD()' } },
                ],
              },
            ],
            meta: { total: 1, page: 1, limit: 100, hasMore: false },
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    makeWrap()(<AttendanceReports />);
    const exportBtn = await waitFor(() =>
      screen.getByText('Export').closest('button') as HTMLButtonElement
    );
    await waitFor(() => expect(exportBtn).not.toBeDisabled());
    exportBtn.click();

    expect(mockDownloadText).toHaveBeenCalledTimes(1);
    const [csv, filename, mime] = mockDownloadText.mock.calls[0];
    expect(mime).toBe('text/csv');
    expect(filename).toMatch(/^attendance-report-\d{4}-\d{2}-\d{2}\.csv$/);
    // formula-injection neutralized (leading '=' prefixed with quote) and the
    // resulting value still wrapped because it begins with the neutralizing quote
    expect(csv).toContain("'=CMD()");
    // embedded comma in the name is RFC-4180 quoted
    expect(csv).toContain('"Smith, John"');
    // header present
    expect(csv).toContain('Admission No.,Student Name,Present');
  });
});
