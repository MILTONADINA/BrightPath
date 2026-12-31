/**
 * List A BP-ATTENDANCE-CORRECT-001 on the configured marking screen: each
 * committed mark offers "Correct with reason" against the commit the server
 * returned, at the version the server holds. It is absent until the live
 * projection admits the operation.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommittedRegister } from '@/pages/attendance/configured/CommittedRegister';
import { committedMarkRows } from '@/pages/attendance/configured/committed-mark-rows';
import { emittable } from '@/tests/support/capability-stand-in';

const admitted = vi.hoisted(() => new Set<string>());
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => (id ? emittable(admitted).has(id) : false),
  // The record may be read on the projection duty; correcting needs its own.
  useCapabilityProjection: () => ({
    status: 'ready',
    admitted: new Set([...admitted, 'BP-ATTENDANCE-PROJECTION-001']),
  }),
}));
vi.mock('@/lib/api/backendApi', async () => ({
  ...(await vi.importActual<typeof import('@/lib/api/backendApi')>('@/lib/api/backendApi')),
  backendApi: http,
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: http }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

const COMMIT = { commit_id: '33333333-3333-4333-8333-333333333333' };
const SESSION = '22222222-2222-4222-8222-222222222222';
const A = '44444444-4444-4444-8444-444444444444';
const B = '55555555-5555-4555-8555-555555555555';
const record = (status: string, version: number) => ({
  data: {
    ...COMMIT,
    committed_at: '2026-12-22T08:00:00.000Z',
    entry_count: 1,
    marks: {
      data: [{ learner_id: A, committed_status: 'ABSENT', current_status: status, version_no: version }],
      meta: { hasMore: false, nextCursor: null },
    },
  },
});

describe('committed marks correction (BP-ATTENDANCE-CORRECT-001)', () => {
  beforeEach(() => {
    admitted.clear();
    http.get.mockReset().mockResolvedValue(record('ABSENT', 1));
    http.post.mockReset();
  });

  it('builds version-1 rows of the commit from the marks it carried, skipping unmarked learners', () => {
    expect(committedMarkRows(COMMIT, [A, B], { [A]: 'ABSENT', [B]: 'UNMARKED' })).toEqual([
      { commit_id: COMMIT.commit_id, learner_id: A, version_no: 1, status: 'ABSENT' },
    ]);
  });

  it('offers no correction until the projection admits the operation', async () => {
    render(<CommittedRegister sessionId={SESSION} learners={[A]} />);
    expect(await screen.findByTestId('committed-mark-version')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  it('appends a reasoned correction to the commit at version 1 and shows the server version', async () => {
    admitted.add('BP-ATTENDANCE-CORRECT-001');
    http.post.mockImplementation(async () => {
      http.get.mockResolvedValue(record('PRESENT', 2));
      return { data: { commit_id: COMMIT.commit_id, learner_id: A, version_no: 2, status: 'PRESENT' } };
    });
    render(<CommittedRegister sessionId={SESSION} learners={[A]} />);
    expect((await screen.findByTestId('committed-mark-version')).textContent).toBe('Absent, version 1');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Correct with reason' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Corrected status' }));
    await user.click(await screen.findByRole('option', { name: 'Present' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
      target: { value: 'Arrived after roll call' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [url, body] = http.post.mock.calls[0];
    expect(url).toBe(`/attendance/commits/${COMMIT.commit_id}/corrections`);
    expect(body).toMatchObject({ learner_id: A, base_version_no: 1, status: 'PRESENT', reason: 'Arrived after roll call' });
    await waitFor(() =>
      expect(screen.getByTestId('committed-mark-version').textContent).toBe('Present, version 2'),
    );
  });
});
