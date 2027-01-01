import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { replayApplicationIntent } from './recruitment-application-write.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

const actor: RequisitionActor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  scope: { tenantWide: true, organizationIds: [] },
};

function codeOf(error: unknown): string {
  return error instanceof DomainException ? error.code : 'OTHER';
}

describe('replayApplicationIntent', () => {
  it('refuses when the winning intent row is missing', async () => {
    const prisma = {
      recruitment_application_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await replayApplicationIntent(
      prisma as never,
      actor,
      'idem-test-1',
      'digest-a',
    ).catch((e: unknown) => e);
    expect(codeOf(error)).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
  });

  it('refuses when the stored digest is a different request', async () => {
    const prisma = {
      recruitment_application_intents: {
        findFirst: jest.fn().mockResolvedValue({
          digest: 'other',
          application_id: 'app-1',
          actor_user_id: actor.userId,
        }),
      },
    };
    const error = await replayApplicationIntent(
      prisma as never,
      actor,
      'idem-test-1',
      'digest-a',
    ).catch((e: unknown) => e);
    expect(codeOf(error)).toBe(
      ErrorCode.RECRUITMENT_APPLICATION_REPLAY_MISMATCH,
    );
  });

  it('reloads the winning application for the same digest, scoped to the tenant', async () => {
    const row = { id: 'app-1', tenant_id: 'tenant-1' };
    const prisma = {
      recruitment_application_intents: {
        findFirst: jest.fn().mockResolvedValue({
          digest: 'digest-a',
          application_id: 'app-1',
          actor_user_id: actor.userId,
        }),
      },
      recruitment_applications: { findFirst: jest.fn().mockResolvedValue(row) },
    };
    await expect(
      replayApplicationIntent(
        prisma as never,
        actor,
        'idem-test-1',
        'digest-a',
      ),
    ).resolves.toBe(row);
    expect(prisma.recruitment_applications.findFirst).toHaveBeenCalledWith({
      where: { id: 'app-1', tenant_id: 'tenant-1' },
    });
  });
});
