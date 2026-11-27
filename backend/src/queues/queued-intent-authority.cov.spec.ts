jest.mock('../tenancy-lifecycle/revocation-replay.helper', () => ({
  ...jest.requireActual('../tenancy-lifecycle/revocation-replay.helper'),
  assertQueuedIntentAuthority: jest.fn(),
  stampQueuedIntent: jest.fn(async () => 'stamp-1'),
}));

import { UnauthorizedException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertQueuedIntentAuthority,
  stampQueuedIntent,
} from '../tenancy-lifecycle/revocation-replay.helper';
import {
  QUEUED_INTENT_AUTHORITY_KEY,
  QueuedIntentAuthorityGate,
  enqueueStampedJob,
  queuedPrincipalOf,
} from './queued-intent-authority.helper';

const U = '11111111-1111-4111-8111-111111111111';
const O = '22222222-2222-4222-8222-222222222222';
const T = '33333333-3333-4333-8333-333333333333';

function gateWith(roleRow: unknown = { id: 'r' }) {
  const prisma = {
    user_roles: { findFirst: jest.fn(async () => roleRow) },
    job_queue: { update: jest.fn() },
  };
  return {
    gate: new QueuedIntentAuthorityGate(prisma as never, {} as never),
    prisma,
  };
}
const stamped = (scope: unknown, over: Record<string, unknown> = {}) => ({
  userId: U,
  [QUEUED_INTENT_AUTHORITY_KEY]: {
    principalId: U,
    generationStamp: 'g',
    scope,
    ...over,
  },
});
const job = (payload: unknown, tenant: string | null = T) => ({
  id: 'j1',
  queue: 'import',
  payload,
  tenant_id: tenant,
});

beforeEach(() => jest.clearAllMocks());

describe('queuedPrincipalOf', () => {
  it('reads the producer fields and only trusts route governance actors with a uuid', () => {
    expect(queuedPrincipalOf(null)).toBeNull();
    expect(queuedPrincipalOf([U])).toBeNull();
    expect(queuedPrincipalOf({ initiatedBy: U })).toBe(U);
    expect(queuedPrincipalOf({ userId: 'not-a-uuid' })).toBeNull();
    expect(
      queuedPrincipalOf({ governance: { actorKind: 'route', actorId: U } }),
    ).toBe(U);
    expect(
      queuedPrincipalOf({ governance: { actorKind: 'route', actorId: 'x' } }),
    ).toBeNull();
    expect(
      queuedPrincipalOf({ governance: { actorKind: 'otp', actorId: U } }),
    ).toBeNull();
  });
});

describe('stampPayload', () => {
  it('leaves a system payload untouched and refuses a principal payload with no tenant', async () => {
    const { gate } = gateWith();
    const system = { to: 'a@b.c' };
    expect(await gate.stampPayload(system, T)).toBe(system);
    await expect(gate.stampPayload({ userId: U }, null)).rejects.toMatchObject({
      code: ErrorCode.AUTHORITY_INTENT_REVOKED,
    });
    expect(stampQueuedIntent).not.toHaveBeenCalled();
  });

  it('stamps a leaf scope when a school is named and a tenant scope otherwise', async () => {
    const { gate } = gateWith();
    const leaf = (await gate.stampPayload(
      { userId: U, schoolId: O },
      T,
    )) as Record<string, { scope: unknown; generationStamp: string }>;
    expect(leaf[QUEUED_INTENT_AUTHORITY_KEY]).toMatchObject({
      scope: { kind: 'leaf', tenantId: T, organizationId: O },
      generationStamp: 'stamp-1',
    });
    const tenant = (await gate.stampPayload({ userId: U }, T)) as Record<
      string,
      { scope: unknown }
    >;
    expect(tenant[QUEUED_INTENT_AUTHORITY_KEY].scope).toEqual({
      kind: 'tenant',
      tenantId: T,
    });
  });
});

describe('admit', () => {
  it('executes a system job and denies (permanent failure) every malformed or foreign envelope', async () => {
    const { gate, prisma } = gateWith();
    expect(await gate.admit(job({ to: 'x' }))).toBe('execute');
    const bad = [
      { userId: U },
      stamped(null),
      stamped({ kind: 'tenant' }),
      stamped({ kind: 'leaf', tenantId: T }),
      stamped({ kind: 'other', tenantId: T }),
      stamped({ kind: 'tenant', tenantId: 'other-tenant' }),
      stamped({ kind: 'tenant', tenantId: T }, { principalId: 'someone-else' }),
    ];
    for (const payload of bad)
      expect(await gate.admit(job(payload))).toBe('denied');
    expect(prisma.job_queue.update).toHaveBeenCalledTimes(bad.length);
    expect(prisma.job_queue.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'j1' },
        data: expect.objectContaining({ status: 'failed' }),
      }),
    );
    expect(assertQueuedIntentAuthority).not.toHaveBeenCalled();
  });

  it('maps the decision kinds, moving an in-flight effect to manual reconciliation', async () => {
    const { gate, prisma } = gateWith();
    const payload = stamped({ kind: 'leaf', tenantId: T, organizationId: O });
    (assertQueuedIntentAuthority as jest.Mock)
      .mockResolvedValueOnce({ kind: 'execute' })
      .mockResolvedValueOnce({ kind: 'already_settled' })
      .mockResolvedValueOnce({ kind: 'reconcile_only' });
    expect(await gate.admit(job(payload))).toBe('execute');
    expect(await gate.admit(job(payload))).toBe('already_settled');
    expect(await gate.admit(job(payload), 'dispatching' as never)).toBe(
      'reconcile_only',
    );
    expect(prisma.job_queue.update).toHaveBeenCalledWith({
      where: { id: 'j1' },
      data: { status: 'dispatching', updated_at: expect.any(Date) },
    });
  });

  it('re-reads the grant with tenant and school predicates, and a leaf grant may be tenant-wide', async () => {
    const { gate, prisma } = gateWith(null);
    (assertQueuedIntentAuthority as jest.Mock).mockImplementation(
      async (_g, _e, held: () => Promise<boolean>) => ({
        kind: (await held()) ? 'execute' : 'denied',
      }),
    );
    await gate.admit(
      job(stamped({ kind: 'leaf', tenantId: T, organizationId: O })),
    );
    expect(prisma.user_roles.findFirst).toHaveBeenLastCalledWith({
      where: {
        user_id: U,
        tenant_id: T,
        OR: [{ organization_id: O }, { organization_id: null }],
      },
      select: { id: true },
    });
    await gate.admit(job(stamped({ kind: 'tenant', tenantId: T })));
    expect(prisma.user_roles.findFirst).toHaveBeenLastCalledWith({
      where: { user_id: U, tenant_id: T },
      select: { id: true },
    });
    (assertQueuedIntentAuthority as jest.Mock).mockReset();
  });

  it('denies on a decided revocation but rethrows a transient failure so the drain retries', async () => {
    const { gate, prisma } = gateWith();
    const payload = stamped({ kind: 'tenant', tenantId: T });
    (assertQueuedIntentAuthority as jest.Mock).mockRejectedValueOnce(
      new UnauthorizedException(),
    );
    expect(await gate.admit(job(payload))).toBe('denied');
    const boom = new Error('db down');
    (assertQueuedIntentAuthority as jest.Mock).mockRejectedValueOnce(boom);
    await expect(gate.admit(job(payload))).rejects.toBe(boom);
    expect(prisma.job_queue.update).toHaveBeenCalledTimes(1);
  });
});

describe('enqueueStampedJob', () => {
  it('stores the stamped payload under the tenant, treating a non-uuid tenant as none', async () => {
    const create = jest.fn(async () => ({ id: 'row1' }));
    const gate = {
      stampPayload: jest.fn(async (p: unknown) => ({
        ...(p as object),
        stamped: true,
      })),
    };
    const base = {
      queue: 'import',
      name: 'n',
      payload: { a: 1 },
      maxAttempts: 3,
    };
    expect(
      await enqueueStampedJob({ job_queue: { create } } as never, gate, {
        ...base,
        tenantId: T,
      }),
    ).toEqual({ id: 'row1' });
    expect(create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        payload: { a: 1, stamped: true },
        tenant_id: T,
        max_attempts: 3,
      }),
      select: { id: true },
    });
    await enqueueStampedJob({ job_queue: { create } } as never, gate, {
      ...base,
      tenantId: 'junk',
    });
    expect(gate.stampPayload).toHaveBeenLastCalledWith({ a: 1 }, null);
  });
});
