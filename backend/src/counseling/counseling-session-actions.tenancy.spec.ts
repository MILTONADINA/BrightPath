// INV-TENANCY-001: an unguarded session transition (follow-up scheduling)
// writes with the tenant predicate on the update itself, so a foreign
// tenant's counseling session id is never written.
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { assertSessionExists } from './counseling.helpers';

jest.mock('./counseling.helpers', () => ({
  ...jest.requireActual('./counseling.helpers'),
  assertSessionExists: jest.fn(() => Promise.resolve()),
  composeSession: jest.fn((_p: unknown, row: unknown) => Promise.resolve(row)),
}));

function service(sessionTenant: string) {
  const store = scopedRowStore('counseling_sessions', [
    { id: 'S1', tenant_id: sessionTenant, follow_up_required: false },
  ]);
  const svc = new CounselingSessionActionsService({
    counseling_sessions: store,
  } as never);
  return { store, svc };
}

describe('CounselingSessionActionsService tenant predicate (INV-TENANCY-001)', () => {
  it('schedules a follow-up on the caller tenant session', async () => {
    const { store, svc } = service('tenant-a');
    await svc.scheduleFollowUp('tenant-a', 'S1', '2026-12-31');
    expect(assertSessionExists).toHaveBeenCalledWith(
      expect.anything(),
      'tenant-a',
      'S1',
    );
    expect(store.update.mock.calls[0][0].where).toEqual({
      id: 'S1',
      tenant_id: 'tenant-a',
    });
    expect(store.rows[0].follow_up_required).toBe(true);
  });

  it('never writes another tenant session with the same id', async () => {
    const { store, svc } = service('tenant-b');
    await expect(
      svc.scheduleFollowUp('tenant-a', 'S1', '2026-12-31'),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(store.rows[0].follow_up_required).toBe(false);
  });
});
