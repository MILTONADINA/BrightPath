import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v1',
    assessment_id: A,
    learner_id: L1,
    version: 1,
    state: 'DRAFT',
    source: 'PORTAL',
    value: '40',
    value_status: 'ENTERED',
    max_value: '50',
    base_version: null,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: 'u1',
    acted_at: '2026-11-01T00:00:00.000Z',
    ...over,
  };
}

function refusal(status: number, code: string) {
  return {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: 'x', details: null } },
    },
  };
}

function renderEntry(latest: GradeVersionView | null = null, bulkEnabled = false) {
  api.get.mockResolvedValue({ data: { items: latest ? [latest] : [] } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithLeaveProbe(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
        latestVersions={latest ? [latest] : []}
        bulkAvailability={{ enabled: bulkEnabled, reason: 'test' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>
  );
}

const scoreInput = () => screen.findByLabelText('Score for Ama Mensah');
const saveButton = () => screen.getByRole('button', { name: 'Save draft for Ama Mensah' });

describe('G5.8 unsaved input: grade entry', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
    api.post.mockReset();
  });

  it('bulk Cancel warns, Stay keeps the preview, and discarded preview leaves unsaved scores guarded', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({
      data: {
        assessment_id: A,
        preview_digest: 'g58-preview',
        changes: [{ learner_id: L1, base_version: null, before: null, after: '42' }],
      },
    });
    renderEntry(null, true);
    await user.type(await scoreInput(), '42');
    await user.click(screen.getByRole('button', { name: 'Preview bulk change' }));
    expect(await screen.findByRole('table', { name: 'Bulk change preview' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('table', { name: 'Bulk change preview' })).toBeInTheDocument();
    expect(await scoreInput()).toHaveValue('42');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() =>
      expect(screen.queryByRole('table', { name: 'Bulk change preview' })).toBeNull()
    );
    expect(await scoreInput()).toHaveValue('42');
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.put).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('warns on in-app navigation with an unsaved score, and Stay keeps it', async () => {
    const user = userEvent.setup();
    renderEntry();
    await user.type(await scoreInput(), '42');

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await scoreInput()).toHaveValue('42');
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('Leave discards the unsaved score and navigates away', async () => {
    const user = userEvent.setup();
    renderEntry();
    await user.type(await scoreInput(), '42');

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    await user.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });

  it('a refused save keeps the typed score and shows the refusal; leaving still warns', async () => {
    const user = userEvent.setup();
    renderEntry();
    const input = await scoreInput();
    api.put.mockRejectedValue(refusal(403, 'GRADE.ASSIGNMENT.REQUIRED'));
    await user.type(input, '30');
    await user.click(saveButton());

    expect(await screen.findByTestId('assignment-changed')).toBeInTheDocument();
    expect(await scoreInput()).toHaveValue('30');

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('a saved score does not warn when leaving', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: version({ value: '30' }) });
    renderEntry();
    await user.type(await scoreInput(), '30');
    await user.click(saveButton());
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(saveButton()).toBeDisabled());

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
