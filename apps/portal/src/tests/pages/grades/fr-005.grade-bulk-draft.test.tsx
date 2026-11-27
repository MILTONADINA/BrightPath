/**
 * FR-005 (BP-GRADE-BULK-DRAFT-001) and SC-007: the bulk grade-draft control is
 * absent unless the server reports the operation enabled, and no ungated bulk
 * write is reachable from the grade entry page.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import gradeEntrySource from '@/pages/grades/GradeEntry.tsx?raw';
import {
  BULK_DRAFT_OPERATIONS,
  resolveBulkDraftAvailability,
} from '@/components/grades/lifecycle-entry/bulk-draft-availability';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';
import { previewBulkGradeDraft } from '@/lib/api/academic-publication/grade-drafts';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error" /> }));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';

function renderEntry(enabled: boolean) {
  api.get.mockResolvedValue({ data: { items: [] } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
        latestVersions={[]}
        bulkAvailability={{ enabled, reason: 'test' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe('FR-005 bulk grade draft is deny-by-default', () => {
  beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });

  it('is unavailable when the server reports nothing', () => {
    expect(resolveBulkDraftAvailability(null).enabled).toBe(false);
    expect(resolveBulkDraftAvailability(undefined).enabled).toBe(false);
    expect(resolveBulkDraftAvailability({}).enabled).toBe(false);
  });

  it('is unavailable unless both preview and confirm are reported enabled', () => {
    expect(resolveBulkDraftAvailability({ enabledOperations: [BULK_DRAFT_OPERATIONS[0]] }).enabled).toBe(false);
    expect(resolveBulkDraftAvailability({ enabledOperations: [...BULK_DRAFT_OPERATIONS] }).enabled).toBe(true);
  });

  it('renders no bulk control while disabled', async () => {
    renderEntry(false);
    await screen.findByLabelText('Score for Ama Mensah');
    expect(screen.queryByTestId('bulk-draft-panel')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /bulk/i })).not.toBeInTheDocument();
  });

  it('renders the bulk control only when enabled', async () => {
    renderEntry(true);
    expect(await screen.findByTestId('bulk-draft-panel')).toBeInTheDocument();
  });

  it('the grade entry page uses no legacy ungated bulk path and stays deny-by-default', () => {
    expect(gradeEntrySource).not.toMatch(/BulkGradeEntrySheet/);
    expect(gradeEntrySource).not.toMatch(/bulk-grade-writes/);
    expect(gradeEntrySource).toMatch(/resolveBulkDraftAvailability\(null\)/);
  });

  it('the preview call carries explicit entries only (no transform formula, no zero default)', async () => {
    api.post.mockResolvedValue({ data: { assessment_id: A, changes: [], preview_digest: 'd' } });
    await previewBulkGradeDraft(A, [{ learner_id: L1, value: '12' }]);
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe(`/academic-publication/grades/drafts/${A}/bulk-transform/preview`);
    expect(body).toEqual({ entries: [{ learner_id: L1, value: '12' }] });
  });
});
