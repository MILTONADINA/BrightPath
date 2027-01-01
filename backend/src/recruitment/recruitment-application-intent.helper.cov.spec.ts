import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { runApplicationIntent } from './recruitment-application-intent.helper';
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
const intent = {
  intentId: 'idem-test-1',
  operation: 'application.withdraw' as const,
  applicationId: 'app-1',
  digest: 'digest-a',
};
const row = {
  id: 'app-1',
  requisition_id: 'req-1',
  requisition_revision: 1,
  version: 2,
  fields: {},
  duplicate_review_flag: false,
  status: 'withdrawn',
  submitted_at: new Date('2026-11-01T00:00:00.000Z'),
  withdrawn_at: new Date('2026-11-02T00:00:00.000Z'),
};
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

describe('runApplicationIntent race', () => {
  it('rethrows a non-unique failure', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(
      runApplicationIntent(
        prisma as never,
        { logAwait: jest.fn() } as never,
        actor,
        intent,
        jest.fn(),
      ),
    ).rejects.toThrow('db down');
  });

  it('refuses when the winning application intent is missing', async () => {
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
      recruitment_application_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await runApplicationIntent(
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

  it('projects the application the winning intent wrote', async () => {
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
      recruitment_application_intents: {
        findFirst: jest.fn().mockResolvedValue({
          operation: intent.operation,
          digest: intent.digest,
          application_id: row.id,
          actor_user_id: actor.userId,
        }),
      },
      recruitment_applications: { findFirst: jest.fn().mockResolvedValue(row) },
    };
    const out = await runApplicationIntent(
      prisma as never,
      { logAwait: jest.fn() } as never,
      actor,
      intent,
      jest.fn(),
    );
    expect(out.id).toBe('app-1');
    expect(out.status).toBe('withdrawn');
    expect(out.withdrawn_at).toBe('2026-11-02T00:00:00.000Z');
  });
});
