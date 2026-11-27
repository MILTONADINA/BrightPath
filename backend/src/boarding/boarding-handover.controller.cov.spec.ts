import { BoardingHandoverController } from './boarding-handover.controller';

jest.mock('./boarding-recipient-authorization.helper', () => ({
  createRecipientAuthorization: jest.fn(async () => ({ id: 'auth-1' })),
}));
jest.mock('./boarding-recipient-dispute.helper', () => ({
  disputeRecipientAuthorization: jest.fn(async () => ({ id: 'case-1' })),
}));
jest.mock('./boarding-handover.helper', () => ({
  recordHandover: jest.fn(async () => ({ id: 'hand-1' })),
}));

import { createRecipientAuthorization } from './boarding-recipient-authorization.helper';
import { disputeRecipientAuthorization } from './boarding-recipient-dispute.helper';
import { recordHandover } from './boarding-handover.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = {
  tenantWide: false,
  organizationIds: ['22222222-2222-4222-8222-222222222222'],
};

describe('BoardingHandoverController', () => {
  const prisma = { tag: 'prisma' };
  const controller = new BoardingHandoverController(prisma as never);
  const req = {
    user: { tenant_id: TENANT, sub: ACTOR },
    organizationScope: SCOPE,
  };

  it('records a recipient authorization for the caller scope', async () => {
    const data = { intent_id: 'idem-test-1', student_id: 's1' };
    await expect(
      controller.createRecipientAuthorization(data as never, req as never),
    ).resolves.toEqual({ id: 'auth-1' });
    expect(createRecipientAuthorization).toHaveBeenCalledWith(
      prisma,
      TENANT,
      ACTOR,
      data,
      SCOPE,
    );
  });

  it('opens a dispute for the authorization id', async () => {
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    const data = { intent_id: 'idem-test-2', reason: 'wrong person' };
    await expect(
      controller.disputeRecipientAuthorization(id, data as never, req as never),
    ).resolves.toEqual({ id: 'case-1' });
    expect(disputeRecipientAuthorization).toHaveBeenCalledWith(
      prisma,
      id,
      TENANT,
      ACTOR,
      data,
      SCOPE,
    );
  });
});
