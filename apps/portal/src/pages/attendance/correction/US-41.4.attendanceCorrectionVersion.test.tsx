/**
 * US-41.4 (AC BP-UX-STATUS-CORRECTION-AC-001) on attendance: after commit
 * (and well past any undo timer) the mark still offers "Correct with reason";
 * a committed correction offers no undo, keeps the prior version visible,
 * and the next correction is a new attempt against the appended version.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AttendanceCommittedMarks } from './AttendanceCommittedMarks';
import { markAfterCorrection, correctableMarkFrom } from './attendanceCorrectionPayload';
import { COMMIT_ID, LEARNER_ID } from './testHarness';

const admitted = new Set<string>();
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => (id ? admitted.has(id) : false),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const OP = 'test.attendance.mark.correct';
const row = { commit_id: COMMIT_ID, learner_id: LEARNER_ID, version_no: 1, status: 'ABSENT' };

async function correct(reason: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Correct with reason' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), { target: { value: reason } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
  return dialog;
}

describe('US-41.4 attendance corrections append versions', () => {
  beforeEach(() => {
    admitted.clear();
    admitted.add(OP);
  });

  it('stays available beyond any undo timer and never offers undo', async () => {
    vi.useFakeTimers();
    render(<AttendanceCommittedMarks rows={[row]} operationId={OP} http={{ post: vi.fn() }} />);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole('button', { name: 'Correct with reason' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
    vi.useRealTimers();
  });

  it('appends version 2, keeps the prior shown, and corrects version 2 next', async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce({ data: { ...row, version_no: 2, status: 'PRESENT' } })
      .mockResolvedValueOnce({ data: { ...row, version_no: 3, status: 'EXCUSED' } });
    render(<AttendanceCommittedMarks rows={[row]} operationId={OP} http={{ post }} />);
    const dialog = await correct('Arrived after roll call');
    await waitFor(() => expect(within(dialog).getByTestId('correction-committed')).toBeInTheDocument());
    expect(within(dialog).queryByRole('button', { name: /undo/i })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByTestId('committed-mark-version')).toHaveTextContent('Present, version 2'));

    await correct('Parent note received');
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const first = post.mock.calls[0][1];
    const second = post.mock.calls[1][1];
    expect(second.base_version_no).toBe(2);
    expect(second.intent_id).not.toBe(first.intent_id);
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).not.toBe(post.mock.calls[0][2].headers['Idempotency-Key']);
  });

  it('keeps the old base when the response does not prove a newer version', () => {
    const mark = correctableMarkFrom(row)!;
    expect(markAfterCorrection(mark, { version_no: 1, status: 'PRESENT', commit_id: COMMIT_ID, learner_id: LEARNER_ID })).toBeNull();
    expect(markAfterCorrection(mark, { ok: true })).toBeNull();
    expect(markAfterCorrection(mark, { success: true, data: { ...row, version_no: 2, status: 'PRESENT' } })?.versionNo).toBe(2);
  });
});
