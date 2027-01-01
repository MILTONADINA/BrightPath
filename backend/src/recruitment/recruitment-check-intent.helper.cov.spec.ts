import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { runCheckIntent } from './recruitment-check-intent.helper';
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
  scope: { tenantWide: false, organizationIds: ['org-1'] },
};
const intent = {
  intentId: 'idem-test-1',
  operation: 'check.record' as const,
  digest: 'digest-a',
};
const row = { id: 'chk-1', organization_id: 'org-1' };
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

describe('runCheckIntent race', () => {
  it('rethrows a non-unique failure', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(
      runCheckIntent(
        prisma as never,
        { logAwait: jest.fn() } as never,
        actor,
        intent,
        jest.fn(),
      ),
    ).rejects.toThrow('db down');
  });

  it('refuses when no winning check intent exists', async () => {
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
      recruitment_check_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await runCheckIntent(
      prisma as never,
      { logAwait: jest.fn() } as never,
      actor,
      intent,
      jest.fn(),
    ).catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    );
  });

  it('reloads the check inside the caller school scope', async () => {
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
      recruitment_check_intents: {
        findFirst: jest.fn().mockResolvedValue({
          operation: intent.operation,
          digest: intent.digest,
          check_id: row.id,
          actor_user_id: actor.userId,
        }),
      },
      recruitment_checks: { findFirst: jest.fn().mockResolvedValue(row) },
    };
    await expect(
      runCheckIntent(
        prisma as never,
        { logAwait: jest.fn() } as never,
        actor,
        intent,
        jest.fn(),
      ),
    ).resolves.toBe(row);
    expect(prisma.recruitment_checks.findFirst).toHaveBeenCalledWith({
      where: {
        id: row.id,
        tenant_id: 'tenant-1',
        organization_id: { in: ['org-1'] },
      },
    });
  });
});
