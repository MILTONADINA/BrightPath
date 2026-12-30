import { recordManualObservation } from './work-leave-time.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

const entry = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(1),
  staff_id: STAFF_ID,
  direction: 'IN' as const,
  work_date: '2026-03-02',
  observed_at: '2026-03-02T07:45:00Z',
  uncertainty_seconds: 900,
  entry_reason: 'Paper sign-in sheet',
  ...over,
});

describe('FR-005 manual entry records who, source and uncertainty with correction history', () => {
  it('records entered_by, the source note and the uncertainty', async () => {
    const f = fakeDeps();
    const out = await recordManualObservation(f.deps, actor, entry());
    expect(out).toMatchObject({
      source: 'MANUAL',
      entered_by: actor.actorUserId,
      entry_reason: 'Paper sign-in sheet',
      uncertainty_seconds: 900,
      corrects_id: null,
    });
    expect(auditedTypes(f.audit)).toContain('time.observation.recorded');
  });

  it('a correction is a new linked observation; the original is never updated', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findFirst.mockImplementation(
      async (a: { where: { id?: string } }) =>
        a.where.id ? { id: uuid(9) } : null,
    );
    const out = await recordManualObservation(
      f.deps,
      actor,
      entry({ intent_id: uuid(2), corrects_id: uuid(9) }),
    );
    expect(out.corrects_id).toBe(uuid(9));
    expect(f.prisma.time_observations.updateMany).not.toHaveBeenCalled();
    expect(auditedTypes(f.audit)).toContain('time.observation.corrected');
  });

  it('refuses without the manual capability', async () => {
    const f = fakeDeps({ granted: false });
    await expect(
      recordManualObservation(f.deps, actor, entry()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
  });

  it('a replay with a different body is the shared idempotency conflict', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findFirst.mockResolvedValue({
      request_digest: 'other',
    });
    await expect(
      recordManualObservation(f.deps, actor, entry()),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });
});
