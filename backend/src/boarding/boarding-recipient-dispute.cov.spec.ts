import { disputeRecipientAuthorization } from './boarding-recipient-dispute.helper';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';

jest.mock('./boarding-student-lock.helper', () => ({
  lockLiveBoardingStudent: jest.fn().mockResolvedValue(undefined),
}));

const INPUT = { intent_id: 'intent-1', reason: 'forged' } as never;

function build(over: {
  replay?: unknown;
  auth?: unknown;
  moved?: { count: number };
}) {
  const tx = {
    boarding_handover_disputes: {
      findFirst: jest.fn().mockResolvedValue(over.replay ?? null),
      create: jest.fn(),
    },
    boarding_recipient_authorizations: {
      findFirst: jest.fn().mockResolvedValue(over.auth ?? null),
      updateMany: jest.fn().mockResolvedValue(over.moved ?? { count: 1 }),
    },
  };
  const prisma = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { tx, prisma: prisma as never };
}

const active = {
  id: 'a1',
  student_id: 's1',
  organization_id: 'o1',
  status: 'active',
};

describe('disputeRecipientAuthorization refusals', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses an intent reused for a different authorization', async () => {
    const { prisma, tx } = build({
      replay: { recipient_authorization_id: 'other', reason: 'forged' },
    });
    await expect(
      disputeRecipientAuthorization(prisma, 'a1', 't1', 'u1', INPUT),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'INTENT_CONFLICT' }),
    });
    expect(
      tx.boarding_recipient_authorizations.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('refuses an authorization that is not currently active', async () => {
    const { prisma, tx } = build({ auth: { ...active, status: 'revoked' } });
    await expect(
      disputeRecipientAuthorization(prisma, 'a1', 't1', 'u1', INPUT),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'RECIPIENT_NOT_AUTHORIZED' }),
    });
    expect(lockLiveBoardingStudent).toHaveBeenCalledWith(tx, 's1', 't1');
    expect(
      tx.boarding_recipient_authorizations.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('refuses when a concurrent dispute already moved the authorization', async () => {
    const { prisma, tx } = build({ auth: active, moved: { count: 0 } });
    await expect(
      disputeRecipientAuthorization(prisma, 'a1', 't1', 'u1', INPUT),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ALREADY_DISPUTED' }),
    });
    expect(tx.boarding_handover_disputes.create).not.toHaveBeenCalled();
    expect(
      tx.boarding_recipient_authorizations.updateMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', status: 'active' }),
      }),
    );
  });
});
