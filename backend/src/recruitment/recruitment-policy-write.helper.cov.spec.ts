import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  runPolicyIntent,
  type PolicyIntent,
} from './recruitment-policy-write.helper';
import { policyIntentDigest } from './recruitment-policy-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('./recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
}));

const actor: RequisitionActor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  scope: { tenantWide: true, organizationIds: [] },
};
const intent: PolicyIntent = {
  intentId: 'idem-test-1',
  operation: 'policy.publish',
  policyId: 'pol-1',
  payload: { v: 1 },
};
const digest = policyIntentDigest(
  intent.operation,
  intent.policyId,
  intent.payload,
);
const row = { id: 'pol-1', organization_id: 'org-1' };
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });
const audit = { logAwait: jest.fn() };

describe('runPolicyIntent race', () => {
  it('rethrows a non-unique failure', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(
      runPolicyIntent(
        prisma as never,
        audit as never,
        actor,
        intent,
        jest.fn(),
      ),
    ).rejects.toThrow('db down');
  });

  it('refuses when the unique winner cannot be read', async () => {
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
      recruitment_policy_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await runPolicyIntent(
      prisma as never,
      audit as never,
      actor,
      intent,
      jest.fn(),
    ).catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    );
  });

  it('reloads the policy the winning intent published', async () => {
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
      recruitment_policy_intents: {
        findFirst: jest.fn().mockResolvedValue({
          operation: intent.operation,
          digest,
          policy_id: row.id,
          actor_user_id: actor.userId,
        }),
      },
      recruitment_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(row),
      },
    };
    await expect(
      runPolicyIntent(
        prisma as never,
        audit as never,
        actor,
        intent,
        jest.fn(),
      ),
    ).resolves.toBe(row);
  });
});
