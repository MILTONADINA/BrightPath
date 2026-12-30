import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const readState = vi.hoisted(() => ({
  offerings: {
    data: {
      data: [] as any[],
      meta: { total: 0, page: 1, limit: 25, hasMore: false },
      summary: { totalOfferings: 0, totalCredits: 0, totalEnrolled: 0, totalCapacity: 0 },
    },
    error: null as unknown,
    refetch: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCourseOfferingPage: () => ({ ...readState.offerings, isLoading: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import CourseOfferingsPage from '@/pages/tertiary/CourseOfferingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CourseOfferingsPage', () => {
  beforeEach(() => {
    readState.offerings.error = null;
    readState.offerings.data = {
      data: [],
      meta: { total: 0, page: 1, limit: 25, hasMore: false },
      summary: { totalOfferings: 0, totalCredits: 0, totalEnrolled: 0, totalCapacity: 0 },
    };
  });

  it('shows the verified-empty "No courses offered" state with zero totals when the period has no offerings', () => {
    const { getByText, queryByTestId } = wrap(<CourseOfferingsPage />);
    expect(getByText('No courses offered')).toBeInTheDocument();
    expect(getByText('Total Courses').parentElement?.parentElement?.textContent).toContain('0');
    expect(queryByTestId('error-state')).toBeNull();
  });

  it('keeps offering failures distinct from zero course facts', () => {
    readState.offerings.error = new Error('offerings unavailable');
    const { getByTestId, queryByText } = wrap(<CourseOfferingsPage />);
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Total Courses')).toBeNull();
  });

  it('renders authoritative period totals and exact lecturer/credit fields', () => {
    readState.offerings.data = {
      data: [{
        id: 'off-1',
        course_code: 'BIO201',
        course_name: 'Cell Biology',
        credit_hours: 4,
        instructor_name: 'Ama Mensah',
        current_enrollment: 31,
        max_enrollment: 40,
        schedule_details: 'Mon 09:00',
        venue: 'A1',
      }],
      meta: { total: 1, page: 1, limit: 25, hasMore: false },
      summary: { totalOfferings: 101, totalCredits: 404, totalEnrolled: 3100, totalCapacity: 4000 },
    };
    const { getByText } = wrap(<CourseOfferingsPage />);
    expect(getByText('BIO201')).toBeInTheDocument();
    expect(getByText('Ama Mensah')).toBeInTheDocument();
    expect(getByText('404')).toBeInTheDocument();
    expect(getByText('101')).toBeInTheDocument();
  });
});
