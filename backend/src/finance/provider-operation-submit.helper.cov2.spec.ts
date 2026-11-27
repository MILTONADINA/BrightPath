import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  admitProviderOperation,
  operationInputDigest,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { digestInputs } from './provider-money-messages-identity.helper';
import {
  auditOperation,
  findEffect,
  findIntentByIntentId,
  insertIntentWithEffect,
  loadExactDecisions,
} from './provider-operation-store.helper';
import { submitProviderOperation } from './provider-operation-submit.helper';

jest.mock('./provider-operation-store.helper', () => ({
  auditOperation: jest.fn(),
  findEffect: jest.fn(),
  findIntentByIntentId: jest.fn(),
  insertIntentWithEffect: jest.fn(),
  loadExactDecisions: jest.fn(),
}));
jest.mock('./provider-operation-records.helper', () => ({
  insertOperationRecord: jest.fn().mockResolvedValue(undefined),
}));
jest.mock(
  '../common/graph-provider-money-messages-identity-policy-helper',
  () => ({
    ...jest.requireActual(
      '../common/graph-provider-money-messages-identity-policy-helper',
    ),
    admitProviderOperation: jest.fn(),
  }),
);

const actor = { tenantId: 'tenant-1', userId: 'user-1' } as never;
const command = {
  operation: 'PAYOUT',
  intentId: 'idem-test-1',
  organizationId: 'org-1',
  provider: 'mpesa',
  accountRef: '11111111-1111-4111-8111-111111111111',
  environment: 'sandbox',
  country: 'ke',
  amountMinor: '100',
  currency: 'kes',
  payerId: 'payer-1',
  recipientRef: '22222222-2222-4222-8222-222222222222',
  obligationRef: 'ob-1',
};
const prompt = { ...command, operation: 'PROMPT' };
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
const digestOf = (c: typeof command) =>
  operationInputDigest(digestInputs(c as never));

function mkPrisma(over: Record<string, unknown> = {}) {
  return {
    operation_intents: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn({})),
    ...over,
  };
}
const run = (prisma: unknown, c: unknown = command) =>
  submitProviderOperation(
    prisma as never,
    actor,
    c as never,
    new Date('2026-11-01T00:00:00.000Z'),
  );

beforeEach(() => {
  (findIntentByIntentId as jest.Mock).mockReset().mockResolvedValue(null);
  (findEffect as jest.Mock).mockReset();
  (loadExactDecisions as jest.Mock).mockReset().mockResolvedValue([]);
  (auditOperation as jest.Mock).mockReset().mockResolvedValue(undefined);
  (insertIntentWithEffect as jest.Mock)
    .mockReset()
    .mockResolvedValue({ intent: { id: 'int-1' }, effect: { id: 'eff-1' } });
  (admitProviderOperation as jest.Mock)
    .mockReset()
    .mockReturnValue({ outcome: 'allow', decisionId: 'dec-1' });
});

describe('submitProviderOperation guards and replay', () => {
  it('refuses a reference that looks like a card number before any lookup', async () => {
    await expect(
      run(mkPrisma(), { ...command, obligationRef: '4111111111111111' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(findIntentByIntentId).not.toHaveBeenCalled();
  });

  it('returns the original intent and effect for an identical retry', async () => {
    const intent = {
      id: 'int-1',
      input_digest: digestOf(command),
      operation: 'PAYOUT',
    };
    (findIntentByIntentId as jest.Mock).mockResolvedValue(intent);
    (findEffect as jest.Mock).mockResolvedValue({ id: 'eff-1' });
    await expect(run(mkPrisma())).resolves.toEqual({
      intent,
      effect: { id: 'eff-1' },
      replayed: true,
    });
    expect(insertIntentWithEffect).not.toHaveBeenCalled();
  });

  it('conflicts when the intent_id was used with different inputs', async () => {
    (findIntentByIntentId as jest.Mock).mockResolvedValue({
      id: 'int-1',
      input_digest: 'different',
      operation: 'PAYOUT',
    });
    await expect(run(mkPrisma())).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_INTENT_CONFLICT,
    });
  });

  it('404s a replay whose effect row is gone', async () => {
    (findIntentByIntentId as jest.Mock).mockResolvedValue({
      id: 'int-1',
      input_digest: digestOf(command),
      operation: 'PAYOUT',
    });
    (findEffect as jest.Mock).mockResolvedValue(null);
    await expect(run(mkPrisma())).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
    });
  });
});

describe('submitProviderOperation admission and create', () => {
  it('audits a denial and writes no intent', async () => {
    (admitProviderOperation as jest.Mock).mockReturnValue({
      outcome: 'deny',
      reason: 'provider_account_mismatch',
    });
    const prisma = mkPrisma();
    await expect(run(prisma)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_ACCOUNT_MISMATCH,
    });
    expect(auditOperation).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        action: 'operation.admission.denied',
        outcome: 'provider_account_mismatch',
        intentRef: null,
      }),
    );
    expect(insertIntentWithEffect).not.toHaveBeenCalled();
  });

  it('creates the intent with upper-cased country and currency and audits it', async () => {
    await expect(run(mkPrisma())).resolves.toMatchObject({
      intent: { id: 'int-1' },
      replayed: false,
    });
    expect(
      (insertIntentWithEffect as jest.Mock).mock.calls[0][1],
    ).toMatchObject({
      country: 'KE',
      currency: 'KES',
      amountMinor: 100n,
      decisionId: 'dec-1',
      requestedBy: 'user-1',
    });
    expect(auditOperation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'operation.intent.created',
        intentRef: 'int-1',
        outcome: 'REQUESTED',
      }),
    );
  });

  it('stores a null currency for a tokenize request', async () => {
    await run(mkPrisma(), {
      ...command,
      operation: 'TOKENIZE',
      amountMinor: null,
      currency: null,
    });
    expect(
      (insertIntentWithEffect as jest.Mock).mock.calls[0][1],
    ).toMatchObject({ currency: null, amountMinor: null });
  });

  it('refuses a second prompt while one is pending', async () => {
    const prisma = mkPrisma({
      operation_intents: {
        findFirst: jest.fn().mockResolvedValue({ id: 'pending-1' }),
      },
    });
    await expect(run(prisma, prompt)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_PROMPT_PENDING,
    });
    expect(
      prisma.operation_intents.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      operation: 'PROMPT',
      organization_id: 'org-1',
      payer_id: 'payer-1',
    });
    expect(insertIntentWithEffect).not.toHaveBeenCalled();
  });
});

describe('submitProviderOperation unique-insert race', () => {
  it('returns the winner of the race when the same intent was stored', async () => {
    const prisma = mkPrisma({
      $transaction: jest.fn().mockRejectedValue(unique()),
    });
    const intent = {
      id: 'int-1',
      input_digest: digestOf(command),
      operation: 'PAYOUT',
    };
    (findIntentByIntentId as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(intent);
    (findEffect as jest.Mock).mockResolvedValue({ id: 'eff-1' });
    await expect(run(prisma)).resolves.toMatchObject({
      replayed: true,
      intent,
    });
  });

  it('reports a pending prompt when a prompt race has no matching intent', async () => {
    const prisma = mkPrisma({
      $transaction: jest.fn().mockRejectedValue(unique()),
    });
    await expect(run(prisma, prompt)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_PROMPT_PENDING,
    });
  });

  it('rethrows a unique violation for a non-prompt with no winner, and other errors as-is', async () => {
    const u = unique();
    await expect(
      run(mkPrisma({ $transaction: jest.fn().mockRejectedValue(u) })),
    ).rejects.toBe(u);
    const boom = new Error('db down');
    await expect(
      run(mkPrisma({ $transaction: jest.fn().mockRejectedValue(boom) })),
    ).rejects.toBe(boom);
  });
});
