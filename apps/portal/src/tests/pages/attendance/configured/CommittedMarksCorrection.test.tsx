/**
 * List A BP-ATTENDANCE-CORRECT-001 on the configured marking screen: after a
 * commit, each committed mark offers "Correct with reason" bound to the
 * catalogue id, against the commit the server returned, at version 1. It is
 * absent until the live projection admits the operation.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommittedMarksCorrection } from '@/pages/attendance/configured/CommittedMarksCorrection';
import { committedMarkRows } from '@/pages/attendance/configured/committed-mark-rows';
import { emittable } from '@/tests/support/capability-stand-in';

const admitted = new Set<string>();
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => (id ? emittable(admitted).has(id) : false),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const COMMIT = { commit_id: '33333333-3333-4333-8333-333333333333' };
const A = '44444444-4444-4444-8444-444444444444';
const B = '55555555-5555-4555-8555-555555555555';

describe('committed marks correction (BP-ATTENDANCE-CORRECT-001)', () => {
  beforeEach(() => admitted.clear());

  it('builds version-1 rows of the commit from the marks it carried, skipping unmarked learners', () => {
    expect(committedMarkRows(COMMIT, [A, B], { [A]: 'ABSENT', [B]: 'UNMARKED' })).toEqual([
      { commit_id: COMMIT.commit_id, learner_id: A, version_no: 1, status: 'ABSENT' },
    ]);
  });

  it('offers no correction until the projection admits the operation', () => {
    render(<CommittedMarksCorrection commit={COMMIT} learners={[A]} marks={{ [A]: 'ABSENT' }} />);
    expect(screen.getByText('Committed marks')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  it('appends a reasoned correction to the commit at version 1 and shows the server version', async () => {
    admitted.add('BP-ATTENDANCE-CORRECT-001');
    const post = vi.fn().mockResolvedValue({
      data: { commit_id: COMMIT.commit_id, learner_id: A, version_no: 2, status: 'PRESENT' },
    });
    render(<CommittedMarksCorrection commit={COMMIT} learners={[A]} marks={{ [A]: 'ABSENT' }} http={{ post }} />);
    expect(screen.getByTestId('committed-mark-version').textContent).toBe('Absent, version 1');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Correct with reason' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Corrected status' }));
    await user.click(await screen.findByRole('option', { name: 'Present' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
      target: { value: 'Arrived after roll call' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0];
    expect(url).toBe(`/attendance/commits/${COMMIT.commit_id}/corrections`);
    expect(body).toMatchObject({ learner_id: A, base_version_no: 1, status: 'PRESENT', reason: 'Arrived after roll call' });
    await waitFor(() =>
      expect(screen.getByTestId('committed-mark-version').textContent).toBe('Present, version 2'),
    );
  });
});
