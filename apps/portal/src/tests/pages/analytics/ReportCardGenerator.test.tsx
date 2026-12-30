import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const backendGet = vi.fn(async (url: string, ..._rest: unknown[]) => {
  if (url === '/academic/terms') {
    return {
      data: [
        { id: '11111111-1111-1111-1111-111111111111', name: 'Term 1' },
        { id: '22222222-2222-2222-2222-222222222222', name: 'Term 2' },
      ],
    };
  }
  if (url === '/classes') {
    return { data: [{ id: 'class-1', name: 'Grade 1A' }] };
  }
  return { data: [] };
});

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (url: string, ...rest: unknown[]) => backendGet(url, ...rest) }
}));

const fetchClassEnrollmentsWithDetails = vi.fn(async (..._args: unknown[]) => [] as any[]);
vi.mock('@/lib/api/enrollments/core', () => ({
  fetchClassEnrollmentsWithDetails: (...args: any[]) =>
    fetchClassEnrollmentsWithDetails(...args),
}));

vi.mock('@/lib/api/grades/core', () => ({
  generateReportCard: vi.fn(),
}));

vi.mock('@/lib/utils/download', () => ({
  downloadFile: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/pages/analytics/ReportCardTemplatePreview', () => ({
  ReportCardTemplatePreview: (props: any) => <div data-testid="ReportCardTemplatePreview">{props.children || 'ReportCardTemplatePreview'}</div>
}));

import ReportCardGenerator from '@/pages/analytics/ReportCardGenerator';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('ReportCardGenerator', () => {
  beforeEach(() => {
    backendGet.mockClear();
    fetchClassEnrollmentsWithDetails.mockClear();
  });

  it('shows the generator heading and class/term pickers, and loads classes from GET /classes', async () => {
    const { getByRole, getByText, getAllByText, getByTestId } = wrap(<ReportCardGenerator />);
    expect(getByRole('heading', { level: 1, name: 'Report Card Generator' })).toBeInTheDocument();
    // Card title + the generate action share the label; the action is disabled until class and term are picked.
    expect(getAllByText('Generate Report Cards')).toHaveLength(2);
    expect(getByTestId('button')).toHaveAttribute('disabled');
    expect(getByText('Class Section')).toBeInTheDocument();
    expect(getByText('Term')).toBeInTheDocument();
    await waitFor(() => {
      expect(backendGet).toHaveBeenCalledWith('/classes');
    });
  });

  it('loads real tenant terms from the backend (not hardcoded placeholder ids)', async () => {
    wrap(<ReportCardGenerator />);
    // Term dropdown is data-driven: it must query the real backend terms route
    // so a genuine term UUID is sent to the canonical report-card endpoint.
    await waitFor(() => {
      expect(backendGet).toHaveBeenCalledWith('/academic/terms');
    });
  });

  it('never hits the broken GET /enrollments envelope route for the class roster', async () => {
    wrap(<ReportCardGenerator />);
    // The roster must be fetched via the bare-array /enrollments/class/:id/detailed
    // helper (which sends classSectionId + unwraps the array), NOT the paginated
    // GET /enrollments route with a mis-named class_section_id query param.
    await waitFor(() => {
      expect(backendGet).toHaveBeenCalledWith('/academic/terms');
    });
    const enrollmentsCalls = backendGet.mock.calls.filter(
      ([url]) => url === '/enrollments',
    );
    expect(enrollmentsCalls).toHaveLength(0);
    // With no class selected (enabled: false), the roster fetcher must not fire.
    expect(fetchClassEnrollmentsWithDetails).not.toHaveBeenCalled();
  });
});
