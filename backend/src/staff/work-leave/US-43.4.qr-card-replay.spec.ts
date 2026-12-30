import { Prisma } from '@prisma/client';
import { recordCardObservation } from './work-leave-capture.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.4 QR and card capture cannot be replayed or reassigned', () => {
  const read = {
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    direction: 'IN' as const,
    work_date: '2026-03-02',
    card_ref: 'CARD-77',
    read_id: 'read-000001',
    device_time: '2026-03-02T07:40:00Z',
  };

  it('a concurrent replay of the same read id loses on the nonce key and creates no second event', async () => {
    const f = fakeDeps({
      ports: { card: { currentHolder: async () => STAFF_ID } },
    });
    f.prisma.capture_capabilities.findFirst.mockResolvedValue({
      id: uuid(3),
      enabled: true,
      impact_assessment_id: null,
      accessible_alternative_id: null,
    });
    f.prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      recordCardObservation(f.deps, actor, read),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
  });

  it('the same intent replayed returns the stored observation (no second event)', async () => {
    const f = fakeDeps({
      ports: { card: { currentHolder: async () => STAFF_ID } },
    });
    f.prisma.capture_capabilities.findFirst.mockResolvedValue({
      id: uuid(3),
      enabled: true,
      impact_assessment_id: null,
      accessible_alternative_id: null,
    });
    const { requestDigest } = jest.requireActual('./work-leave-access.helper');
    f.prisma.time_observations.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string } }) =>
        a.where.intent_id
          ? {
              id: uuid(9),
              staff_id: STAFF_ID,
              source: 'CARD',
              direction: 'IN',
              observed_at: new Date(),
              work_date: new Date('2026-03-02'),
              uncertainty_seconds: 0,
              state: 'ACCEPTED',
              corrects_id: null,
              entered_by: actor.actorUserId,
              entry_reason: null,
              device_skew_ms: 5,
              created_at: new Date(),
              request_digest: requestDigest(read),
            }
          : null,
    );
    const out = await recordCardObservation(f.deps, actor, read);
    expect(out.id).toBe(uuid(9));
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
  });
});
