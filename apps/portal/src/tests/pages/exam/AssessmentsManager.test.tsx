import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const reads = vi.hoisted(() => ({ termsError: null as Error | null, assessmentsError: null as Error | null }));
vi.mock('@/hooks/useAssessmentsManager', () => ({
  useTermsForManager: () => ({ data: [], error: reads.termsError, refetch: vi.fn() }),
  useAssessmentsForManager: () => ({ data: [], isLoading: false, error: reads.assessmentsError, refetch: vi.fn() }),
  useCreateAssessment: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateAssessment: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteAssessment: () => ({ mutate: vi.fn(), isPending: false }),
  useBulkPublishAssessments: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="assessments-error">{title}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => <div data-testid="checkbox" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/exam/AssessmentFormDialog', () => ({
  AssessmentFormDialog: ({ children, ...props }: any) => <div data-testid="assessmentformdialog" {...props}>{children}</div>
}));

vi.mock('@/pages/exam/AssessmentsFilters', () => ({
  AssessmentsFilters: (props: any) => <div data-testid="AssessmentsFilters">{props.children || 'AssessmentsFilters'}</div>
}));

import AssessmentsManager from '@/pages/exam/AssessmentsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  reads.termsError = null;
  reads.assessmentsError = null;
});

describe('AssessmentsManager', () => {
  it('shows the No assessments found empty state with a Create Assessment action when both reads succeed empty', () => {
    const { getByText, queryByTestId } = wrap(<AssessmentsManager />);
    expect(getByText('No assessments found')).toBeInTheDocument();
    expect(getByText('Create Assessment')).toBeInTheDocument();
    expect(queryByTestId('assessments-error')).toBeNull();
  });

  it.each(['termsError', 'assessmentsError'] as const)('renders an error instead of an empty manager when %s is set', (read) => {
    reads[read] = new Error('offline');
    const { getByTestId, queryByText } = wrap(<AssessmentsManager />);
    expect(getByTestId('assessments-error')).toHaveTextContent('Failed to load assessments');
    expect(queryByText('No assessments found')).toBeNull();
    expect(queryByText('Create Assessment')).toBeNull();
  });
});
