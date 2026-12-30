import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const fetchSnapshot = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useGradeScaleSnapshot', () => ({
  useGradeScaleSnapshot: () => ({ fetchSnapshot }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="errorstate">{title}</div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => (
    <div data-testid="pageheader" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <div data-testid="carddescription" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => (
    <div data-testid="table" {...props}>
      {children}
    </div>
  ),
  TableBody: ({ children, ...props }: any) => (
    <div data-testid="tablebody" {...props}>
      {children}
    </div>
  ),
  TableCell: ({ children, ...props }: any) => (
    <div data-testid="tablecell" {...props}>
      {children}
    </div>
  ),
  TableHead: ({ children, ...props }: any) => (
    <div data-testid="tablehead" {...props}>
      {children}
    </div>
  ),
  TableHeader: ({ children, ...props }: any) => (
    <div data-testid="tableheader" {...props}>
      {children}
    </div>
  ),
  TableRow: ({ children, ...props }: any) => (
    <div data-testid="tablerow" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

import GradeScaleSnapshotPage from '@/pages/grading/GradeScaleSnapshotPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => {
  qc.clear();
  fetchSnapshot.mockReset().mockResolvedValue([]);
});

describe('GradeScaleSnapshotPage', () => {
  it('shows a spinner, reads the "current" snapshot, then shows the empty-scale message for no bands', async () => {
    const { getByRole, findByText, queryByTestId } = wrap(<GradeScaleSnapshotPage />);
    expect(getByRole('progressbar')).toBeTruthy();
    expect(await findByText('No grade scale configured')).toBeTruthy();
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(fetchSnapshot).toHaveBeenCalledWith('current');
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('renders an error instead of a zero-grade scale when the snapshot read rejects', async () => {
    fetchSnapshot.mockRejectedValue(new Error('offline'));
    const { getByTestId, queryByText } = wrap(<GradeScaleSnapshotPage />);
    await waitFor(() =>
      expect(getByTestId('errorstate')).toHaveTextContent('Failed to load grade scale')
    );
    expect(queryByText('No grade scale configured')).toBeNull();
    expect(queryByText('Grades')).toBeNull();
  });

  it('does not infer a pass mark from the floor of the failure band', async () => {
    fetchSnapshot.mockResolvedValue([
      { grade: 'A', min_score: 80, max_score: 100, points: 4, description: 'Excellent' },
      { grade: 'F', min_score: 0, max_score: 49, points: 0, description: 'Fail' },
    ]);

    const { findByText } = wrap(<GradeScaleSnapshotPage />);

    const passMarkCard = (await findByText('Pass Mark')).closest('[data-testid="card"]');
    expect(passMarkCard).toHaveTextContent('Unavailable');
    expect(passMarkCard).not.toHaveTextContent('0%');
  });
});
