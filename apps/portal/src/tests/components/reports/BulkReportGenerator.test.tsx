import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

interface Row { id: string; name: string }
interface QueryState { data: Row[] | undefined; isLoading: boolean; isSuccess: boolean; error: Error | null; refetch: () => void }

const state = vi.hoisted(() => ({
  classes: undefined as unknown,
  terms: undefined as unknown,
  get: vi.fn(),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => state.classes,
  useTerms: () => state.terms,
}));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: state.get } }));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 'tn1' } }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BulkReportGenerator } from '@/components/reports/BulkReportGenerator';

const renderBulk = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BulkReportGenerator />
    </QueryClientProvider>,
  );

const q = (over: Partial<QueryState>): QueryState => ({
  data: undefined, isLoading: false, isSuccess: false, error: null, refetch: vi.fn(), ...over,
});

describe('BulkReportGenerator', () => {
  beforeEach(() => {
    state.get.mockReset();
    state.get.mockImplementation(async (url: string) =>
      url.startsWith('/queues/jobs/')
        ? { data: { jobId: 'job-1', status: 'processing' } }
        : { data: { jobId: 'job-1', message: 'queued' } },
    );
    state.classes = q({ data: [{ id: 'c1', name: 'Grade 4 East' }], isSuccess: true });
    state.terms = q({ data: [{ id: 't1', name: 'Term 1' }], isSuccess: true });
  });

  it('shows the selector loading status while classes or terms load', () => {
    state.classes = q({ isLoading: true });
    renderBulk();
    expect(screen.getByRole('status')).toHaveTextContent('Loading bulk report selectors…');
  });

  it('shows the class-section outage and keeps generation disabled when classes fail', () => {
    state.classes = q({ error: new Error('down') });
    renderBulk();
    expect(screen.getByText('Class sections unavailable')).toBeInTheDocument();
    expect(screen.getByText('Classes could not be loaded for bulk reports.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate All Report Cards/ })).toBeDisabled();
  });

  it('shows the verified-empty message when no class sections exist', () => {
    state.classes = q({ data: [], isSuccess: true });
    renderBulk();
    expect(screen.getByRole('status')).toHaveTextContent('No class sections are available for bulk reports.');
  });

  it('keeps generation disabled until both a class and a term are chosen', () => {
    renderBulk();
    expect(screen.getByText('Bulk Report Card Generator')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate All Report Cards/ })).toBeDisabled();
    expect(state.get).not.toHaveBeenCalled();
  });

  it('queues the server bulk route for the chosen class and term and follows the job', async () => {
    renderBulk();
    const [classSelect, termSelect] = screen.getAllByRole('combobox');
    fireEvent.mouseDown(classSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'Grade 4 East' }));
    fireEvent.mouseDown(termSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'Term 1' }));
    const button = screen.getByRole('button', { name: /Generate All Report Cards/ });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() =>
      expect(state.get).toHaveBeenCalledWith('/report-cards/class/c1/bulk?termId=t1'),
    );
    await waitFor(() => expect(state.get).toHaveBeenCalledWith('/queues/jobs/job-1/result'));
    expect(screen.queryByLabelText('Attendance Records')).not.toBeInTheDocument();
    expect(state.get.mock.calls.flat().join(' ')).not.toContain('report-card-data');
  });
});
