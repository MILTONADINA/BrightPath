import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { runOfferIntent } from './recruitment-offer-intent.helper';
import { offerIntentDigest } from './recruitment-offer-model.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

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
      $transaction: jest.fn().mockRejectedValue(p2002),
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
      $transaction: jest.fn().mockRejectedValue(p2002),
      recruitment_offer_operation_intents: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            operation: intent.operation,
            digest,
            offer_id: 'off-1',
          }),
      },
    };
    await expect(
      runOfferIntent(prisma as never, actor, intent, jest.fn(), replay),
    ).resolves.toEqual({ id: 'off-1' });
    expect(replay).toHaveBeenCalledWith(prisma, 'off-1');
  });
});
