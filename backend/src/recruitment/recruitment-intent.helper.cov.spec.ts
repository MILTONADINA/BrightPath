import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { runRecruitmentIntent } from './recruitment-intent.helper';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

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
const intent = {
  intentId: 'idem-test-1',
  operation: 'requisition.create',
  payload: { purpose: 'teach' },
};
const digest = intentDigest(intent.operation, null, intent.payload);
const row = { id: 'req-1', organization_id: 'org-1', tenant_id: 'tenant-1' };
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

describe('runRecruitmentIntent race', () => {
  it('rethrows an error that is not a unique violation', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(
      runRecruitmentIntent(prisma as never, actor, intent, jest.fn()),
    ).rejects.toThrow('db down');
  });

  it('refuses a unique violation that has no winning intent', async () => {
    const prisma = {
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(p2002)
        .mockImplementation(function (
          this: unknown,
          work: (tx: unknown) => unknown,
        ) {
          return work(this);
        }),
      recruitment_operation_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await runRecruitmentIntent(
      prisma as never,
      actor,
      intent,
      jest.fn(),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
    );
  });

  it('returns the requisition the winning intent wrote', async () => {
    const prisma = {
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(p2002)
        .mockImplementation(function (
          this: unknown,
          work: (tx: unknown) => unknown,
        ) {
          return work(this);
        }),
      recruitment_operation_intents: {
        findFirst: jest.fn().mockResolvedValue({
          operation: intent.operation,
          digest,
          requisition_id: row.id,
          actor_user_id: actor.userId,
        }),
      },
      recruitment_requisitions: { findFirst: jest.fn().mockResolvedValue(row) },
    };
    await expect(
      runRecruitmentIntent(prisma as never, actor, intent, jest.fn()),
    ).resolves.toBe(row);
    expect(prisma.recruitment_requisitions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: row.id, tenant_id: 'tenant-1' }),
      }),
    );
  });
});
