import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({ id: 'a1' }), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/api/grades', () => ({
  fetchAssessmentWithRelations: vi.fn(),
  fetchAssessmentGradeScores: vi.fn()
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

// Feature 01: the page mounts GradeLifecycleReviewPanel, which reads the
// review queue through backendApi (the legacy GradeWorkflowActions is gone).
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn().mockRejectedValue(new Error('offline')), post: vi.fn() } }));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import AssessmentDetail from '@/pages/grades/AssessmentDetail';
import { fetchAssessmentWithRelations, fetchAssessmentGradeScores } from '@/lib/api/grades';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssessmentDetail', () => {
  beforeEach(() => {
    qc.clear();
    vi.clearAllMocks();
  });

  it('INV-CONTRACT-006: renders the backend pass aggregate without fetching a score page', async () => {
    vi.mocked(fetchAssessmentWithRelations).mockResolvedValueOnce({
      id: 'a1',
      name: 'Assessment One',
      type: 'exam',
      max_marks: 100,
      statistics: { count: 30, average: 0, highest: 0, lowest: 0, passRate: 0 },
    } as never);
    wrap(<AssessmentDetail />);
    expect(await screen.findByText('0/100')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('Server-calculated across 30 grades')).toBeTruthy();
    expect(fetchAssessmentGradeScores).not.toHaveBeenCalled();
  });
  it('assessments-11: a null pass rate renders as not configured, never as 0% or null%', async () => {
    vi.mocked(fetchAssessmentWithRelations).mockResolvedValueOnce({
      id: 'a1',
      name: 'Assessment One',
      type: 'exam',
      max_marks: 100,
      statistics: { count: 30, average: 10, highest: 20, lowest: 1, passRate: null, passThresholdConfigured: false },
    } as never);
    wrap(<AssessmentDetail />);
    expect(await screen.findByText('Pass threshold not configured')).toBeTruthy();
    expect(screen.queryByText('null%')).toBeNull();
    expect(screen.queryByText('0%')).toBeNull();
  });
  it('shows a spinner, requests the routed assessment id, then Assessment Not Found for a null result', async () => {
    vi.mocked(fetchAssessmentWithRelations).mockResolvedValueOnce(null as never);
    wrap(<AssessmentDetail />);
    expect(screen.getByTestId('loadingspinner')).toBeTruthy();
    expect(await screen.findByText('Assessment Not Found')).toBeTruthy();
    expect(fetchAssessmentWithRelations).toHaveBeenCalledExactlyOnceWith('a1');
    expect(screen.getByText('Back to Grades')).toBeTruthy();
  });

  it('distinguishes a failed read from not-found and offers Retry', async () => {
    vi.mocked(fetchAssessmentWithRelations).mockRejectedValueOnce(new Error('grades offline'));
    wrap(<AssessmentDetail />);
    expect(await screen.findByText("Couldn't load assessment")).toBeTruthy();
    expect(screen.getByText('grades offline')).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
    expect(screen.queryByText('Assessment Not Found')).toBeNull();
  });
});
