/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt") for the
 * grade correction dialog (FR-010, BP-GRADE-CORRECT-001, POST
 * /academic-publication/grade-versions/:versionId/corrections). The same three
 * assertions as `pages/attendance/g52-commit-receipt.test.tsx`:
 *
 * - no "correction appended" state before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "Outcome unknown", never
 *   appended, and the retry sends the SAME intent id as the Idempotency-Key;
 * - closing and reopening the dialog (tab loss) never shows the correction as
 *   appended and does not keep unsent input.
 *
 * Real dialog; only the HTTP client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { CorrectGradeDialog } from '@/components/grades/lifecycle-publication/CorrectGradeDialog';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const V1 = '33333333-3333-4333-8333-333333333333';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: V1,
    assessment_id: A,
    learner_id: L1,
    version: 1,
    state: 'PUBLISHED',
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

const CORRECTED = version({
  id: 'v2',
  version: 2,
  state: 'SUBMITTED',
  value: '45',
  reason: 'Marks re-added',
});

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const onCorrected = vi.fn();

function renderDialog() {
  return render(
    <CorrectGradeDialog open version={version()} onClose={vi.fn()} onCorrected={onCorrected} />
  );
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Corrected value/), '45');
  await user.type(screen.getByLabelText(/^Reason for correction/), 'Marks re-added');
  await user.click(screen.getByRole('button', { name: 'Append correction' }));
}

describe('G5.2 grade correction: appended only with a server receipt', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
    api.post.mockReset();
    onCorrected.mockReset();
  });

  it('shows no appended state while the correction awaits its 2xx, then the server receipt', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: GradeVersionView }>();
    api.post.mockReturnValueOnce(reply.promise);
    renderDialog();
    await fillAndSubmit(user);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('correction-appended')).toBeNull();
    expect(screen.queryByText(/Outcome unknown/)).toBeNull();
    expect(onCorrected).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Append correction' })).toBeDisabled();

    await act(async () => {
      reply.resolve({ data: CORRECTED });
    });
    expect(await screen.findByTestId('correction-appended')).toHaveTextContent(
      'Correction appended as version 2 (submitted).'
    );
    expect(onCorrected).toHaveBeenCalledWith(expect.objectContaining({ id: 'v2', version: 2 }));
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])(
    'leaves %s as an outcome unknown, never appended, and the retry reuses the same intent',
    async (_name, failure) => {
      const user = userEvent.setup();
      api.post.mockRejectedValueOnce(failure()).mockResolvedValueOnce({ data: CORRECTED });
      renderDialog();
      await fillAndSubmit(user);

      expect(await screen.findByText(/Outcome unknown/)).toBeInTheDocument();
      expect(screen.queryByTestId('correction-appended')).toBeNull();
      expect(onCorrected).not.toHaveBeenCalled();

      await user.click(screen.getByRole('button', { name: 'Retry correction' }));
      expect(await screen.findByTestId('correction-appended')).toBeInTheDocument();
      expect(onCorrected).toHaveBeenCalledTimes(1);

      expect(api.post).toHaveBeenCalledTimes(2);
      const [first, second] = api.post.mock.calls;
      expect(second[1]).toEqual(first[1]);
      expect(second[1].intent_id).toBe(first[1].intent_id);
      expect(first[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
      expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    }
  );

  it('a tab loss while the correction is in flight never comes back as appended or keeps unsent input', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: GradeVersionView }>();
    api.post.mockReturnValueOnce(reply.promise);
    const first = renderDialog();
    await fillAndSubmit(user);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));

    first.unmount(); // the tab closes or reloads while the response is in flight
    await act(async () => {
      reply.resolve({ data: CORRECTED });
    });

    renderDialog();
    expect(screen.queryByTestId('correction-appended')).toBeNull();
    expect(screen.queryByText(/Outcome unknown/)).toBeNull();
    expect(screen.getByLabelText(/^Corrected value/)).toHaveValue('');
    expect(screen.getByLabelText(/^Reason for correction/)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Append correction' })).toBeEnabled();
  });
});
