import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) }
}));

vi.mock('@/lib/constants/attendance', () => ({
  ATTENDANCE_STATUS_VALUES: { PRESENT: 'present', ABSENT: 'absent', LATE: 'late' },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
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

  it('renders AttendanceReports without crashing', () => {
    const { container } = makeWrap()(<AttendanceReports />);
    expect(container).toBeTruthy();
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
              { student_id: 's1', status: 'present', students: { admission_number: 'ADM-1', profiles: { full_name: 'Ada Lovelace' } } },
              { student_id: 's1', status: 'absent', students: { admission_number: 'ADM-1', profiles: { full_name: 'Ada Lovelace' } } },
            ],
            meta: { total: 2, page: 1, limit: 25, hasMore: false },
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
});
