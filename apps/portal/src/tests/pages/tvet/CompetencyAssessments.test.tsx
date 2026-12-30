import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1', getCurrentOrganizationId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/pages/tvet/CompetencyAssessmentDialog', () => ({
  CompetencyAssessmentDialog: (props: any) => <div data-testid="CompetencyAssessmentDialog">{props.children || 'CompetencyAssessmentDialog'}</div>
}));

const tvet = vi.hoisted(() => ({
  state: { data: undefined as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useTvet', () => ({ useCompetencyAssessments: () => tvet.state }));
const programs = vi.hoisted(() => ({ data: [] }));
vi.mock('@/hooks/useAcademicData', () => ({ usePrograms: () => programs }));
const binding = vi.hoisted(() => ({ kind: 'unbound' }));
vi.mock('@/pages/tvet/competency-certification-panel.helpers', () => ({ useCertificationBinding: () => binding }));
vi.mock('@/pages/tvet/competency-certification-panel', () => ({
  CertificationAuthorityPanel: () => <div data-testid="cert-panel" />,
  CertificationText: () => <span>cert</span>,
  EvidenceText: ({ value }: { value: string | null }) => <span>{value ?? 'none'}</span>,
}));

import CompetencyAssessments from '@/pages/tvet/CompetencyAssessments';
import type { CompetencyAssessment } from '@/hooks/useTvet/types';

const ROW: CompetencyAssessment = {
  id: 'a1',
  student_id: 'st1',
  competency_unit_id: 'u1',
  assessment_date: '2026-03-04',
  theory_result: 'competent',
  practical_result: 'pending',
  overall_result: 'competent',
  students: { first_name: 'Ada', last_name: 'Obi' },
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CompetencyAssessments', () => {
  beforeEach(() => {
    Object.assign(tvet.state, { data: undefined, isLoading: false, error: null });
  });

  it('shows the header and a loading skeleton, not records, while assessments load', () => {
    tvet.state.isLoading = true;
    wrap(<CompetencyAssessments />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Competency Assessments');
    expect(screen.getByLabelText('Loading assessments')).toBeInTheDocument();
    expect(screen.queryByTestId('emptystate')).toBeNull();
  });

  it('shows the legacy-records empty state when no assessments are returned', () => {
    tvet.state.data = [];
    wrap(<CompetencyAssessments />);
    expect(screen.getByTestId('emptystate')).toHaveAttribute('title', 'No legacy assessment records');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('renders each legacy record row with learner, unit fallback and the stored-value caveat', () => {
    tvet.state.data = [ROW];
    wrap(<CompetencyAssessments />);
    expect(screen.getByRole('table', { name: 'Legacy assessment records' })).toBeInTheDocument();
    expect(screen.getByText('Ada Obi')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.getByText('Stored legacy value: competent (not a certification decision)')).toBeInTheDocument();
  });

  it('shows the load-failure state when the assessments query errors', () => {
    tvet.state.error = new Error('network down');
    wrap(<CompetencyAssessments />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(screen.queryByRole('table')).toBeNull();
  });
});
