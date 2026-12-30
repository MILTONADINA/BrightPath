/**
 * US-52.2 (BP-EXPORT-GENERATE-AC-001, FR-004..FR-007, FR-009 screens): an export is one
 * frozen, complete, authorized cohort. Portal checks: request dialog validity and
 * intent reuse, distinct status labels, state-gated actions, partial copy never says
 * complete, document stepper with text, distinct page states, flag OFF renders nothing
 * and makes no request. Written, not run (owner order 2026-11-10).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const mockPost = vi.fn();
const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: (...a: unknown[]) => mockPost(...a),
    get: (...a: unknown[]) => mockGet(...a),
  },
}));
vi.mock('@/lib/featureFlags', () => ({
  featureFlags: { isEnabled: vi.fn(async () => true) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '11111111-1111-4111-8111-111111111111' },
    getCurrentOrganizationId: () => '22222222-2222-4222-8222-222222222222',
  }),
}));

import { ExportRequestDialog, ROW_LIMIT_WARNING } from '@/components/exports/ExportRequestDialog';
import { ExportStatusDetails } from '@/pages/exports/ExportStatusPage';
import { partialExportCopy } from '@/pages/exports/ExportStatusPage.helpers';
import { ExportPageState } from '@/components/exports/ExportPageState';
import { exportPageStateFor } from '@/components/exports/ExportPageState.helpers';
import {
  COHORT_EXPORT_STATE_LABELS,
  allowedCohortExportActions,
} from '@/lib/cohort-exports/state-labels';
import { cohortExportRoutes } from '@/routes/exports.routes';
import { cohortExportPollInterval } from '@/hooks/useCohortExports';
import type { CohortExportJob } from '@/lib/cohort-exports/types';

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const baseJob: CohortExportJob = {
  id: '33333333-3333-4333-8333-333333333333',
  purpose: 'ADMINISTRATIVE_REPORT',
  catalogue_operation_id: 'export.administrative_report.request',
  state: 'READY',
  failure_reason: null,
  completeness: 'COMPLETE',
  cohort_row_count: 120,
  truncation_evidence: null,
  as_of: '2026-11-10T09:30:00.000Z',
  expires_at: '2999-01-01T00:00:00.000Z',
  state_age_seconds: 125,
  document_state: null,
  irreversibility_notice_key: 'export.retrieval.irreversible_notice',
};

beforeEach(() => {
  mockPost.mockReset();
  mockGet.mockReset();
  vi.unstubAllEnvs();
  vi.stubEnv('VITE_FF_COHORT_EXPORTS', 'true');
});

describe('US-52.2 flag gating', () => {
  it('registers no route and renders nothing when the flag is off', () => {
    vi.stubEnv('VITE_FF_COHORT_EXPORTS', '');
    expect(cohortExportRoutes()).toEqual([]);
    const { container } = wrap(
      <ExportRequestDialog open source="Students" filters={{}} onClose={() => undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('registers /exports and /exports/:id when the build gate is open', () => {
    expect(cohortExportRoutes().map((r) => r.path)).toEqual(['/exports', '/exports/:id']);
  });
});

describe('US-52.2 request dialog', () => {
  it('keeps Generate disabled until purpose and recipient are confirmed, then posts once with one intent', async () => {
    mockPost.mockResolvedValue({ data: { ...baseJob, state: 'REQUESTED' } });
    wrap(<ExportRequestDialog open source="Students" filters={{ current_status: 'active' }} onClose={() => undefined} />);
    const generate = await screen.findByRole('button', { name: 'Generate' });
    expect(generate).toBeDisabled();
    expect(screen.getByText(ROW_LIMIT_WARNING)).toBeInTheDocument();
    expect(screen.getByText(/Once downloaded, this file cannot be recalled/)).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByLabelText(/Purpose/));
    fireEvent.click(await screen.findByRole('option', { name: 'Administrative report' }));
    expect(generate).toBeDisabled();
    fireEvent.click(screen.getByLabelText('I confirm I am the recipient of this file'));
    expect(generate).toBeEnabled();
    fireEvent.click(generate);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe('/exports');
    expect(body).toMatchObject({
      purpose: 'ADMINISTRATIVE_REPORT',
      organization_id: '22222222-2222-4222-8222-222222222222',
      filters: { current_status: 'active' },
      format: 'csv',
      recipient_ids: ['11111111-1111-4111-8111-111111111111'],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('reuses the same intent id when the user retries after a failure', async () => {
    mockPost.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    mockPost.mockResolvedValueOnce({ data: baseJob });
    wrap(<ExportRequestDialog open source="Students" filters={{}} initialPurpose="ADMINISTRATIVE_REPORT" onClose={() => undefined} />);
    fireEvent.click(await screen.findByLabelText('I confirm I am the recipient of this file'));
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[0][1].intent_id).toBe(mockPost.mock.calls[1][1].intent_id);
  });
});

describe('US-52.2 status vocabulary and actions', () => {
  it('uses the seven spec labels', () => {
    expect(COHORT_EXPORT_STATE_LABELS.REQUESTED).toBe('Requested');
    expect(COHORT_EXPORT_STATE_LABELS.GENERATING).toBe('Preparing');
    expect(COHORT_EXPORT_STATE_LABELS.READY).toBe('Ready');
    expect(COHORT_EXPORT_STATE_LABELS.PARTIAL).toBe('Partly ready (limit reached)');
    expect(COHORT_EXPORT_STATE_LABELS.FAILED).toBe('Failed');
    expect(COHORT_EXPORT_STATE_LABELS.EXPIRED).toBe('Expired');
    expect(COHORT_EXPORT_STATE_LABELS.REVOKED_FOR_FUTURE_ACCESS).toBe('Access removed');
  });

  it('allows cancel only before READY and download/revoke only for READY or PARTIAL', () => {
    expect(allowedCohortExportActions({ state: 'GENERATING', expires_at: null })).toEqual({ cancel: true, download: false, revoke: false });
    expect(allowedCohortExportActions({ state: 'READY', expires_at: null })).toEqual({ cancel: false, download: true, revoke: true });
    expect(allowedCohortExportActions({ state: 'PARTIAL', expires_at: null })).toEqual({ cancel: false, download: true, revoke: true });
    expect(allowedCohortExportActions({ state: 'EXPIRED', expires_at: null })).toEqual({ cancel: false, download: false, revoke: false });
    expect(allowedCohortExportActions({ state: 'READY', expires_at: '2000-01-01T00:00:00Z' }).download).toBe(false);
  });

  it('shows status text with age through aria-live and hides disallowed actions', () => {
    wrap(<ExportStatusDetails job={{ ...baseJob, state: 'GENERATING' }} />);
    const status = screen.getByTestId('export-status-text');
    expect(status).toHaveTextContent('Status: Preparing. In this state for 2 min.');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Cancel export' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke access' })).toBeNull();
  });

  it('labels a partial export with its limit and never as complete', () => {
    const job = { ...baseJob, state: 'PARTIAL' as const, completeness: 'PARTIAL' as const, truncation_evidence: { cohort_row_count: 6000, rendered_row_count: 5000, row_cap: 5000 } };
    expect(partialExportCopy(job)).toBe('This export is partly ready because it reached the limit of 5,000 rows.');
    wrap(<ExportStatusDetails job={job} />);
    expect(screen.getByTestId('export-partial')).toBeInTheDocument();
    expect(screen.queryByText(/complete/i)).toBeNull();
  });

  it('renders the official-document stepper with text labels', () => {
    wrap(<ExportStatusDetails job={{ ...baseJob, state: 'VERIFIED', document_state: 'verified' }} />);
    for (const label of ['Requested', 'Source frozen', 'Generating', 'Verified', 'Issued']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getByTestId('export-document-step')).toHaveTextContent('Document step 4 of 5: Verified');
  });

  it('polls with backoff only while preparing', () => {
    expect(cohortExportPollInterval({ ...baseJob, state: 'GENERATING' }, 0)).toBe(3000);
    expect(cohortExportPollInterval({ ...baseJob, state: 'GENERATING' }, 10)).toBe(60000);
    expect(cohortExportPollInterval(baseJob, 0)).toBe(false);
  });
});

describe('US-52.2 distinct page states', () => {
  it('keeps loading, empty, error, offline and denied distinct', () => {
    expect(exportPageStateFor({ response: { status: 403, data: {} } }, true)).toBe('denied');
    expect(exportPageStateFor({ response: { status: 404, data: { error: { code: 'EXPORT.NOT_FOUND' } } } }, true)).toBe('denied');
    expect(exportPageStateFor({ response: { status: 500, data: {} } }, true)).toBe('error');
    expect(exportPageStateFor({ response: { status: 500, data: {} } }, false)).toBe('offline');
    const ids = ['loading', 'empty', 'error', 'offline', 'denied'] as const;
    for (const kind of ids) {
      const { unmount } = render(<ExportPageState kind={kind} />);
      expect(screen.getByTestId(`exports-${kind}`)).toBeInTheDocument();
      unmount();
    }
    render(<ExportPageState kind="empty" />);
    expect(screen.getByText('No exports yet')).toBeInTheDocument();
    render(<ExportPageState kind="offline" />);
    expect(screen.getByText(/nothing is saved on this device/)).toBeInTheDocument();
  });
});
