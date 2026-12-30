import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  statsResult: { data: [] as unknown, isLoading: false, error: null as unknown, refetch: vi.fn() },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudentStats', () => ({
  useStudentStats: () => h.statsResult,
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import StudentStatsDashboard from '@/pages/student/StudentStatsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentStatsDashboard', () => {
  beforeEach(() => {
    h.statsResult.error = null;
    h.statsResult.isLoading = false;
    h.statsResult.data = [];
  });

  it('before a student ID is entered, prompts for one and shows no statistics or error', () => {
    const { getByTestId, getByRole, queryByText, queryByTestId } = wrap(<StudentStatsDashboard />);
    expect(getByTestId('input')).toHaveValue('');
    expect(getByRole('heading', { level: 3, name: 'Enter Student ID' })).toBeInTheDocument();
    expect(queryByText('Assessments')).toBeNull();
    expect(queryByTestId('error-state')).toBeNull();
  });

  it('renders a retryable error instead of zero statistics when the read fails', () => {
    h.statsResult.error = new Error('statistics unavailable');
    const { getByTestId, queryByText } = wrap(<StudentStatsDashboard />);
    fireEvent.change(getByTestId('input'), { target: { value: 'student-1' } });
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Assessments')).toBeNull();
  });
});

it('renders backend subject average and count without losing the measured values', () => {
  h.statsResult.error = null;
  h.statsResult.isLoading = false;
  h.statsResult.data = {
    totalAssessments: 7, averagePercentage: 81.25, passRate: 100,
    trend: 'stable', trendPercentage: 0,
    subjectStats: [{ code: 'MTH', name: 'Mathematics', average: 81.25, count: 7, grade: 'A' }],
  };
  const { getByTestId, getByText, getAllByText } = wrap(<StudentStatsDashboard />);
  fireEvent.change(getByTestId('input'), { target: { value: 'student-1' } });
  expect(getByText('Mathematics')).toBeTruthy();
  expect(getAllByText('81.3%')).toHaveLength(2);
  expect(getAllByText('7')).toHaveLength(2);
});
