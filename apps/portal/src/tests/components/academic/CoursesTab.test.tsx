import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/types/database', () => ({}));

const academicWire = vi.hoisted(() => ({
  coursesError: null as Error | null,
  programsError: null as Error | null,
}));

vi.mock('@/hooks/useAcademicData', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      const data = key === 'useCoursePage'
        ? {
            data: [{ id: 'c1', tenant_id: 't1', course_code: 'MAT101', course_name: 'Mathematics', credit_hours: 5, level: 2, programs: { id: 'p1', name: 'Primary' } }],
            meta: { total: 101, page: 1, limit: 25, hasMore: true },
          }
        : key === 'usePrograms'
          ? [{ id: 'p1', name: 'Primary', level: 'primary' }]
          : [];
      mocked[key] = () => ({
        data,
        isLoading: false,
        error: key === 'useCoursePage' ? academicWire.coursesError : key === 'usePrograms' ? academicWire.programsError : null,
        mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true,
        isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [],
        page: 1, pages: 1, hasNextPage: false,
      });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => <div data-testid="confirmationdialog" {...props}>{children}</div>
}));

import { CoursesTab } from '@/components/academic/CoursesTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CoursesTab', () => {
  it('renders CoursesTab without crashing', () => {
    const { container } = wrap(<CoursesTab />);
    expect(container).toBeTruthy();
  });

  it('renders course rows using backend field names (course_code/course_name/credit_hours/level)', () => {
    const { getByText } = wrap(<CoursesTab />);
    // The component must read the real DTO/response fields, not the legacy
    // code/name/credits keys (which are undefined on the API response).
    expect(getByText('MAT101')).toBeTruthy();
    expect(getByText('Mathematics')).toBeTruthy();
    // credit_hours = 5 and level = 2 surface in their columns
    expect(getByText('5')).toBeTruthy();
    expect(getByText('2')).toBeTruthy();
  });

  it('does not present a failed course read as an empty catalogue', () => {
    academicWire.coursesError = new Error('courses unavailable');
    wrap(<CoursesTab />);
    expect(screen.getByText('Courses unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No Courses')).toBeNull();
    academicWire.coursesError = null;
  });
});
