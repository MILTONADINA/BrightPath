import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  contextSelectionDigest,
  IDENTITY_CONTEXT_SELECTION_FLAG_ENV,
  selectBoundContext,
} from './identity-context-selection.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL = '22222222-2222-4222-8222-222222222222';
const SESSION = '33333333-3333-4333-8333-333333333333';
const ORG = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INTENT = '44444444-4444-4444-8444-444444444444';
const ON = { [IDENTITY_CONTEXT_SELECTION_FLAG_ENV]: 'on' };
const ctx = {
  tenantId: TENANT,
  principalId: PRINCIPAL,
  sessionId: SESSION,
  now: new Date('2026-11-12T08:00:00Z'),
};
const uniqueError = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
const live = [{ role: 'teacher', organization_id: ORG }];
const body = { intent_id: INTENT, organization_id: ORG } as never;

function build(
  over: {
    findFirst?: jest.Mock;
    create?: jest.Mock;
    auditCreate?: jest.Mock;
  } = {},
) {
  const prisma = {
    identity_context_selections: {
      findFirst: over.findFirst ?? jest.fn().mockResolvedValue(null),
      create: over.create ?? jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: over.auditCreate ?? jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}

describe('bound context selection concurrency and failure handling', () => {
  it('answers the row a concurrent retry of the same intent committed first', async () => {
    const digest = contextSelectionDigest(PRINCIPAL, SESSION, ORG);
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'sel-1',
        tenant_id: TENANT,
        organization_id: ORG,
        request_digest: digest,
      });
    const prisma = build({
      findFirst,
      create: jest.fn().mockRejectedValue(uniqueError()),
    });
    const out = await selectBoundContext(
      { prisma: prisma as never, env: ON },
      ctx,
      live,
      body,
    );
    expect(out).toEqual({ tenant_id: TENANT, organization_id: ORG });
    expect(findFirst).toHaveBeenCalledTimes(2);
  });

  it('refuses a raced row with a different digest as an intent reuse conflict', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'sel-1',
        tenant_id: TENANT,
        organization_id: ORG,
        request_digest: 'different',
      });
    const prisma = build({
      findFirst,
      create: jest.fn().mockRejectedValue(uniqueError()),
    });
    await expect(
      selectBoundContext({ prisma: prisma as never, env: ON }, ctx, live, body),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('rethrows the unique violation when no committed twin can be found', async () => {
    const error = uniqueError();
    const prisma = build({ create: jest.fn().mockRejectedValue(error) });
    await expect(
      selectBoundContext({ prisma: prisma as never, env: ON }, ctx, live, body),
    ).rejects.toBe(error);
  });

  it('still denies, logging only the error class, when the denial audit write fails', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const prisma = build({
      auditCreate: jest.fn().mockRejectedValue(new TypeError('db down')),
    });
    await expect(
      selectBoundContext({ prisma: prisma as never, env: ON }, ctx, [], body),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    expect(warn).toHaveBeenCalledWith(
      'identity.context.denied log write failed: TypeError',
    );
    warn.mockRestore();
  });
});
