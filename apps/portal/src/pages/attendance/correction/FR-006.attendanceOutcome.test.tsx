/**
 * FR-006 (BP-UX-STATE-MODEL-001, AC BP-UX-STATE-MODEL-AC-002) on attendance
 * reads: side states are chosen by the registered `code` only. Two failures
 * with the same HTTP status but different codes render different safe
 * actions; the message text is never read.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { listQueryViewState, readFailureCode } from '@/components/states/view-state';
import AttendanceSessionDetail from '../AttendanceSessionDetail';
import { platformError, renderAt } from './testHarness';

const fetchAttendanceSession = vi.fn();
vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceSession: (id: string) => fetchAttendanceSession(id),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => false,
}));

const failed = (error: unknown) =>
  listQueryViewState({ requested: true, pending: false, error, items: null, complete: null });

describe('FR-006 attendance read outcomes by code', () => {
  it('reads the code from either envelope shape and never from the message', () => {
    expect(readFailureCode(platformError('AUTH.AUTHORITY.REVOKED'))).toBe('AUTH.AUTHORITY.REVOKED');
    expect(readFailureCode({ response: { data: { code: 'CLIENT.VERSION.UNSUPPORTED' } } })).toBe('CLIENT.VERSION.UNSUPPORTED');
    expect(readFailureCode(new Error('AUTH.AUTHORITY.REVOKED'))).toBeNull();
  });

  it('maps each side-state code to its own state and safe action', () => {
    const rows = [
      ['AUTH.SESSION.REQUIRED', 'sign_in_required'],
      ['AUTH.AUTHORITY.REVOKED', 'locked_revoked'],
      ['RELEASE.OPERATION.DISABLED', 'disabled'],
      ['CLIENT.VERSION.UNSUPPORTED', 'update_required'],
      ['PROVIDER.SERVICE.DEGRADED', 'provider_degraded'],
    ] as const;
    const actions = new Set<string>();
    for (const [code, state] of rows) {
      const view = failed(platformError(code));
      expect(view.state).toBe(state);
      actions.add(view.safeAction);
    }
    expect(actions.size).toBe(rows.length);
  });

  it('does not collapse two same-status (503) codes into one action', () => {
    const disabled = failed(platformError('RELEASE_AUTHORITY_UNAVAILABLE', 503));
    const degraded = failed(platformError('PROVIDER.SERVICE.DEGRADED', 503));
    expect(disabled.safeAction).not.toBe(degraded.safeAction);
  });

  it('an unknown code on a read is a re-readable error, and a transport failure is too', () => {
    expect(failed(platformError('SOMETHING.NEW')).state).toBe('error');
    expect(failed(new Error('Network Error')).state).toBe('error');
  });

  it('locks the session screen on a revoked read: no register content is mounted', async () => {
    fetchAttendanceSession.mockRejectedValue(platformError('AUTH.AUTHORITY.REVOKED'));
    renderAt('/attendance/session/s-1', '/attendance/session/:id', <AttendanceSessionDetail />);
    await waitFor(() => expect(screen.getByTestId('view-state-panel')).toHaveAttribute('data-state', 'locked_revoked'));
    expect(screen.queryByText('Summary')).toBeNull();
  });
});
