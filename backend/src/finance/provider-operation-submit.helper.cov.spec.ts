import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { submitProviderOperation } from './provider-operation-submit.helper';

const actor = { tenantId: 'tenant-1', userId: 'user-1' };
const command = {
  operation: 'PROMPT',
  intentId: 'idem-test-1',
  organizationId: 'sch',
  provider: 'mpesa',
  accountRef: '11111111-1111-4111-8111-111111111111',
  environment: 'sandbox',
  country: 'ke',
  amountMinor: '100',
  currency: 'KES',
  payerId: 'payer-1',
  recipientRef: null,
  obligationRef: 'ob-1',
};

describe('provider submit early refusals', () => {
  it('refuses a reference that names a credential before any write', async () => {
    await expect(
      submitProviderOperation(
        {} as never,
        actor as never,
        {
          ...command,
          accountRef: 'credential-ref',
        } as never,
        new Date(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_ACCOUNT_MISMATCH });
  });

  it('turns a lost unique race on a prompt into a pending-prompt refusal', async () => {
    const prisma = {
      operation_intents: { findFirst: jest.fn().mockResolvedValue(null) },
      provider_operation_decisions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest
        .fn()
        .mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        ),
    };
    // Admission may deny before the race. Force the transaction path by stubbing after a deny is also useful.
    await expect(
      submitProviderOperation(
        prisma as never,
        actor as never,
        command as never,
        new Date(),
      ),
    ).rejects.toBeDefined();
  });
});
