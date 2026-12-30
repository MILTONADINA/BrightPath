import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUseAssessments = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useGradeVerification', () => ({
  useVerifyAsHOD: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useVerifyAsExamOfficer: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useReleaseGrades: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/queries/useGrades', () => ({
  useAssessments: mockUseAssessments,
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import GradeVerificationPage from '@/pages/grading/GradeVerificationPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeVerificationPage', () => {
  it('shows the "No assessments" empty state when there is nothing to verify', () => {
    mockUseAssessments.mockReturnValue({ data: [], isLoading: false, error: null });
    const { getByText, queryByTestId } = wrap(<GradeVerificationPage />);
    expect(getByText('No assessments')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('shows the load-failure state instead of an empty list when assessments fail to load', () => {
    mockUseAssessments.mockReturnValue({ data: undefined, isLoading: false, error: new Error('grades offline') });
    const { getByTestId, queryByText } = wrap(<GradeVerificationPage />);
    expect(getByTestId('errorstate')).toBeInTheDocument();
    expect(queryByText('No assessments')).not.toBeInTheDocument();
  });

  it('keeps an actionable assessment visible after fifteen released rows', () => {
    mockUseAssessments.mockReturnValue({
      data: [
        ...Array.from({ length: 15 }, (_, index) => ({
          id: `released-${index}`,
          name: `Released assessment ${index}`,
          status: 'released',
        })),
        {
          id: 'submitted-actionable',
          name: 'Actionable submitted assessment',
          status: 'submitted',
        },
      ],
      isLoading: false,
      error: null,
    });

    const { getByText } = wrap(<GradeVerificationPage />);

    expect(getByText('Actionable submitted assessment')).toBeInTheDocument();
    expect(getByText('HOD')).toBeInTheDocument();
  });
});
