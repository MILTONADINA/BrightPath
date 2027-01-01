import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { runOfferIntent } from './recruitment-offer-intent.helper';
import { offerIntentDigest } from './recruitment-offer-model.helper';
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
  operation: 'offer.issue',
  offerId: null,
  payload: { band: 'a' },
};
const digest = offerIntentDigest(
  intent.operation,
  intent.offerId,
  intent.payload,
);
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

describe('runOfferIntent race', () => {
  it('rethrows a non-unique failure', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(
      runOfferIntent(prisma as never, actor, intent, jest.fn(), jest.fn()),
    ).rejects.toThrow('db down');
  });

  it('refuses when the winning offer intent is missing', async () => {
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
      recruitment_offer_operation_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const error = await runOfferIntent(
      prisma as never,
      actor,
      intent,
      jest.fn(),
      jest.fn(),
    ).catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
    );
  });

  it('replays the offer the winning intent produced', async () => {
    const replay = jest.fn().mockResolvedValue({ id: 'off-1' });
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
      recruitment_offer_operation_intents: {
        findFirst: jest.fn().mockResolvedValue({
          operation: intent.operation,
          digest,
          offer_id: 'off-1',
          actor_user_id: actor.userId,
        }),
      },
      recruitment_offers: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
      },
    };
    await expect(
      runOfferIntent(prisma as never, actor, intent, jest.fn(), replay),
    ).resolves.toEqual({ id: 'off-1' });
    expect(replay).toHaveBeenCalledWith(prisma, 'off-1');
  });
});
