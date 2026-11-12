/**
 * US-01.5: with bulk drafts enabled, the teacher previews exact learner
 * before/after values, confirms deliberately, can undo before submission, and
 * a stale preview refuses. Blanks never become zero.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BulkDraftPanel } from '@/components/grades/lifecycle-entry/BulkDraftPanel';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const L2 = '33333333-3333-4333-8333-333333333333';
const learners = [{ learnerId: L1, label: 'Ama Mensah' }, { learnerId: L2, label: 'Kofi Boateng' }];

const preview = {
  assessment_id: A,
  preview_digest: 'digest-1',
  changes: [
    { learner_id: L1, base_version: null, before: null, after: '12' },
    { learner_id: L2, base_version: 2, before: '30', after: '31.5' },
  ],
};

function renderPanel(onApplied = vi.fn()) {
  render(
    <BulkDraftPanel
      assessmentId={A}
      maxValue="50"
      learners={learners}
      entries={[{ learner_id: L1, value: '12' }, { learner_id: L2, value: '31.5' }, { learner_id: 'blank', value: null }]}
      onApplied={onApplied}
    />,
  );
  return onApplied;
}

describe('US-01.5 explicitly confirmed bulk grade-draft change', () => {
  beforeEach(() => { api.post.mockReset(); api.put.mockReset(); });

  it('previews exact learners with before/after values and never sends blanks', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: preview });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'Preview bulk change' }));
    expect(await screen.findByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('Not entered')).toBeInTheDocument();
    expect(screen.getByText('31.5')).toBeInTheDocument();
    const sent = api.post.mock.calls[0][1].entries as { value: string | null }[];
    expect(sent).toHaveLength(2);
    expect(sent.every((e) => e.value !== null && e.value !== '0')).toBe(true);
  });

  it('requires an explicit confirmation and binds the preview digest and intent', async () => {
    const user = userEvent.setup();
    const views = [
      { learner_id: L1, version: 1, value: '12' },
      { learner_id: L2, version: 3, value: '31.5' },
    ];
    api.post.mockResolvedValueOnce({ data: preview }).mockResolvedValueOnce({ data: { assessment_id: A, versions: views } });
    const onApplied = renderPanel();
    await user.click(screen.getByRole('button', { name: 'Preview bulk change' }));
    const apply = await screen.findByRole('button', { name: 'Apply as drafts' });
    expect(apply).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(apply);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [url, body, config] = api.post.mock.calls[1];
    expect(url).toBe(`/academic-publication/grades/drafts/${A}/bulk-transform`);
    expect(body.preview_digest).toBe('digest-1');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(onApplied).toHaveBeenCalledWith(views);
    expect(await screen.findByText(/pending, not published/)).toBeInTheDocument();
  });

  it('can undo before submission by restoring the previous values as new drafts', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: preview })
      .mockResolvedValueOnce({ data: { assessment_id: A, versions: [{ learner_id: L1, version: 1 }, { learner_id: L2, version: 3 }] } });
    api.put.mockImplementation((_url: string, body: { value: string | null }) => Promise.resolve({ data: { learner_id: 'x', version: 9, value: body.value } }));
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'Preview bulk change' }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Apply as drafts' }));
    await user.click(await screen.findByRole('button', { name: 'Undo bulk change' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    const bodies = api.put.mock.calls.map((c) => c[1]);
    expect(bodies).toContainEqual(expect.objectContaining({ base_version: 1, value: null }));
    expect(bodies).toContainEqual(expect.objectContaining({ base_version: 3, value: '30' }));
  });

  it('refuses a stale preview and applies nothing', async () => {
    const user = userEvent.setup();
    const onApplied = vi.fn();
    api.post
      .mockResolvedValueOnce({ data: preview })
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'GRADE.BULK.PREVIEW_STALE' } } } });
    renderPanel(onApplied);
    await user.click(screen.getByRole('button', { name: 'Preview bulk change' }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Apply as drafts' }));
    expect(await screen.findByText(/Nothing was applied; preview again/)).toBeInTheDocument();
    expect(onApplied).not.toHaveBeenCalled();
  });

  it('cancel discards the preview without any write', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: preview });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'Preview bulk change' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Kofi Boateng')).not.toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.put).not.toHaveBeenCalled();
  });
});
