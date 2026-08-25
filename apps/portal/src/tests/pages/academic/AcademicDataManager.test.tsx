import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const academicState = { error: null as Error | null };
const coursePageState = {
  data: [{ id: 'course-101', course_name: 'Advanced Physics', course_code: 'PHY901', credit_hours: 4 }],
  meta: { total: 101, page: 6, limit: 20, hasMore: false },
};

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [], isLoading: false, error: academicState.error, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useTerms: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  usePrograms: () => ({
    data: [{ id: 'program-1', name: 'Bachelor of Education', code: 'BED', duration_years: '4.0' }],
    isLoading: false,
    error: null,
  }),
  useCoursePage: () => ({ data: coursePageState, isLoading: false, error: null, refetch: vi.fn() }),
  useCourseCount: () => ({ data: 101, isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import AcademicDataManager from '@/pages/academic/AcademicDataManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AcademicDataManager', () => {
  it('INV-TRUTH-001: distinguishes an academic outage from empty years', () => { academicState.error = new Error('offline'); wrap(<AcademicDataManager />); expect(screen.getByTestId('errorstate')).toBeTruthy(); expect(screen.queryByText('Academic Years')).toBeNull(); academicState.error = null; });
  it('renders without crashing', () => {
    const { container } = wrap(<AcademicDataManager />);
    expect(container).toBeTruthy();
  });

  it('renders the Decimal duration_years value returned for programs', () => {
    wrap(<AcademicDataManager />);

    expect(screen.getByText('4 years')).toBeTruthy();
  });

  it('keeps row 101 visible while the overall course KPI remains authoritative', () => {
    wrap(<AcademicDataManager />);
    expect(screen.getByText('Advanced Physics')).toBeTruthy();
    expect(screen.getByText('Page 6 of 6')).toBeTruthy();
    expect(screen.getByText('101')).toBeTruthy();
  });
});
