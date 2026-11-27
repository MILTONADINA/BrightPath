/**
 * FR-008 (BP-UX-STATUS-CORRECTION-001, AC BP-UX-STATUS-CORRECTION-AC-001) on
 * attendance: a committed mark offers "Correct with reason" against
 * POST /attendance/commits/:id/corrections with exactly the
 * CorrectAttendanceMarkDto fields, an Idempotency-Key and a body intent_id.
 * Deny by default: no bound operation id, or an unadmitted one, or a row
 * without correction facts renders no action.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AttendanceMarkCorrection } from './AttendanceMarkCorrection';
import { AttendanceCommittedMarks } from './AttendanceCommittedMarks';
import {
  ATTENDANCE_MARK_CORRECTION_OPERATION_ID,
  attendanceCorrectionPayload,
  correctableMarkFrom,
} from './attendanceCorrectionPayload';
import { COMMIT_ID, LEARNER_ID } from './testHarness';

const admitted = new Set<string>();
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => (id ? admitted.has(id) : false),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const OP = 'test.attendance.mark.correct';
const row = { commit_id: COMMIT_ID, learner_id: LEARNER_ID, version_no: 1, status: 'ABSENT' };
const mark = correctableMarkFrom(row, 'Amina K.')!;

describe('FR-008 attendance correct with reason', () => {
  beforeEach(() => admitted.clear());

  it('ships bound to list A BP-ATTENDANCE-CORRECT-001, so nothing renders until that id is admitted', () => {
    expect(ATTENDANCE_MARK_CORRECTION_OPERATION_ID).toBe('BP-ATTENDANCE-CORRECT-001');
    admitted.add(OP);
    render(<AttendanceMarkCorrection mark={mark} />);
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  it('renders the default-bound action once the projection admits BP-ATTENDANCE-CORRECT-001', () => {
    admitted.add('BP-ATTENDANCE-CORRECT-001');
    render(<AttendanceMarkCorrection mark={mark} />);
    expect(screen.getByRole('button', { name: 'Correct with reason' })).toBeTruthy();
  });

  it('is absent when the bound operation is not admitted', () => {
    render(<AttendanceMarkCorrection mark={mark} operationId={OP} />);
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  it('refuses legacy rows that carry status only (no commit id or version)', () => {
    expect(correctableMarkFrom({ status: 'present' })).toBeNull();
    expect(correctableMarkFrom({ ...row, version_no: 0 })).toBeNull();
    expect(correctableMarkFrom({ ...row, status: 'LATE' })).toBeNull();
    admitted.add(OP);
    const { container } = render(<AttendanceCommittedMarks rows={[{ status: 'present' }]} operationId={OP} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('sends only the DTO fields plus intent_id and reason, with an Idempotency-Key', async () => {
    admitted.add(OP);
    const post = vi.fn().mockResolvedValue({
      data: { commit_id: COMMIT_ID, learner_id: LEARNER_ID, version_no: 2, status: 'PRESENT', reason: 'Arrived late' },
    });
    render(<AttendanceMarkCorrection mark={mark} operationId={OP} http={{ post }} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Correct with reason' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Corrected status' }));
    await user.click(await screen.findByRole('option', { name: 'Present' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
      target: { value: '  Arrived after roll call  ' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/attendance/commits/${COMMIT_ID}/corrections`);
    expect(Object.keys(body).sort()).toEqual(['base_version_no', 'intent_id', 'learner_id', 'reason', 'status']);
    expect(body).toMatchObject({ learner_id: LEARNER_ID, base_version_no: 1, status: 'PRESENT', reason: 'Arrived after roll call' });
    expect(config.headers['Idempotency-Key']).toEqual(expect.any(String));
    expect(body.intent_id).toEqual(expect.any(String));
  });

  it('builds the payload from the shown version, never a guessed one', () => {
    expect(attendanceCorrectionPayload({ ...mark, versionNo: 3 }, 'EXCUSED')).toEqual({
      learner_id: LEARNER_ID,
      base_version_no: 3,
      status: 'EXCUSED',
    });
  });
});
