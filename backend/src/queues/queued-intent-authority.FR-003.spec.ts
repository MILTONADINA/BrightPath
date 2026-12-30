/**
 * Feature 36 FR-003 / FR-001 / US-36.1 (BP-BLUEPRINT-0139-R01-AC-001):
 * revoke between queueing and initiation denies; after initiation preserves
 * reconciliation.
 *
 * Failing mutation: in queued-intent-authority.helper.ts, replace the body of
 * QueuedIntentAuthorityGate.admit with `return 'execute';` (or delete the
 * `admit` line in job-drain.service.ts runJob). The "revoke between queue and
 * effect" cases then execute the processor and fail.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  QUEUED_INTENT_AUTHORITY_KEY,
  QueuedIntentAuthorityGate,
  enqueueStampedJob,
  queuedPrincipalOf,
} from './queued-intent-authority.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';

const snapshot = (principalGeneration: bigint) => ({
  tenantId: TENANT,
  principalId: USER,
  tenantGeneration: 1n,
  principalGeneration,
});

function harness(opts: { current: bigint; grant?: boolean }) {
  const update = jest.fn().mockResolvedValue({});
  const create = jest.fn().mockResolvedValue({ id: 'job-1' });
  const findFirst = jest
    .fn()
    .mockResolvedValue(opts.grant === false ? null : { id: 'role-1' });
  const prisma = { job_queue: { update, create }, user_roles: { findFirst } };
  const generations = {
    assertCurrentAuthority: jest.fn(
      async (
        _p: unknown,
        _s: unknown,
        observed?: ReturnType<typeof snapshot>,
      ) => {
        if (observed && observed.principalGeneration !== opts.current) {
          throw new DomainException(
            ErrorCode.AUTHORITY_GENERATION_STALE,
            'stale',
          );
        }
        return snapshot(opts.current);
      },
    ),
  };
  const gate = new QueuedIntentAuthorityGate(
    prisma as never,
    generations as never,
  );
  return { gate, prisma, update, create, findFirst, generations };
}

describe('FR-003 queued intent authority (revocation between queue and effect)', () => {
  it('stamps a principal-bearing payload at enqueue', async () => {
    const h = harness({ current: 4n });
    await enqueueStampedJob(h.prisma as never, h.gate, {
      queue: 'import',
      name: 'process-import',
      payload: { userId: USER, tenantId: TENANT, entityType: 'students' },
      maxAttempts: 1,
      tenantId: TENANT,
    });
    const payload = h.create.mock.calls[0][0].data.payload;
    expect(payload[QUEUED_INTENT_AUTHORITY_KEY]).toEqual({
      principalId: USER,
      scope: { kind: 'tenant', tenantId: TENANT },
      generationStamp: '1.4',
    });
  });

  it('executes when nothing was revoked since queueing and the grant holds', async () => {
    const h = harness({ current: 4n });
    const payload = await h.gate.stampPayload({ userId: USER }, TENANT);
    await expect(
      h.gate.admit({
        id: 'job-1',
        queue: 'import',
        payload,
        tenant_id: TENANT,
      }),
    ).resolves.toBe('execute');
    expect(h.update).not.toHaveBeenCalled();
  });

  it('revoke between queue and effect denies before effect, permanently, without identifiers', async () => {
    const h = harness({ current: 4n });
    const payload = await h.gate.stampPayload({ userId: USER }, TENANT);
    const revoked = harness({ current: 5n }); // principal generation bumped
    await expect(
      revoked.gate.admit({
        id: 'job-1',
        queue: 'import',
        payload,
        tenant_id: TENANT,
      }),
    ).resolves.toBe('denied');
    const data = revoked.update.mock.calls[0][0].data;
    expect(data.status).toBe('failed');
    expect(data.last_error).toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);
    expect(JSON.stringify(data)).not.toContain(USER);
  });

  it('a withdrawn grant with an unchanged generation still denies', async () => {
    const h = harness({ current: 4n, grant: false });
    const payload = await h.gate.stampPayload({ userId: USER }, TENANT);
    await expect(
      h.gate.admit({
        id: 'job-1',
        queue: 'report',
        payload,
        tenant_id: TENANT,
      }),
    ).resolves.toBe('denied');
    expect(h.findFirst.mock.calls[0][0].where).toMatchObject({
      user_id: USER,
      tenant_id: TENANT,
    });
  });

  it('a principal job with no stamp is denied (missing stamp)', async () => {
    const h = harness({ current: 4n });
    await expect(
      h.gate.admit({
        id: 'job-1',
        queue: 'import',
        payload: { userId: USER },
        tenant_id: TENANT,
      }),
    ).resolves.toBe('denied');
  });

  it('an initiated effect goes to reconcile only: never re-executed or relabelled denied', async () => {
    const h = harness({ current: 5n });
    const payload = {
      to: 'a@example.test',
      initiatedBy: USER,
      [QUEUED_INTENT_AUTHORITY_KEY]: {
        principalId: USER,
        scope: { kind: 'tenant', tenantId: TENANT },
        generationStamp: '1.4',
      },
    };
    await expect(
      h.gate.admit(
        { id: 'job-1', queue: 'email', payload, tenant_id: TENANT },
        'initiated',
      ),
    ).resolves.toBe('reconcile_only');
    expect(h.update.mock.calls[0][0].data.status).toBe('dispatching');
    expect(h.generations.assertCurrentAuthority).not.toHaveBeenCalled();
  });

  it('system jobs without a principal keep their existing path', async () => {
    const h = harness({ current: 4n });
    expect(
      queuedPrincipalOf({ governance: { actorKind: 'otp', actorId: USER } }),
    ).toBeNull();
    await expect(
      h.gate.admit({
        id: 'job-1',
        queue: 'sms',
        payload: { to: '+1' },
        tenant_id: TENANT,
      }),
    ).resolves.toBe('execute');
  });

  it('a transient generation read failure is retried, not permanently denied', async () => {
    const h = harness({ current: 4n });
    const payload = await h.gate.stampPayload({ userId: USER }, TENANT);
    h.generations.assertCurrentAuthority.mockRejectedValueOnce(
      new DomainException(
        ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE,
        'unavailable',
      ),
    );
    await expect(
      h.gate.admit({
        id: 'job-1',
        queue: 'import',
        payload,
        tenant_id: TENANT,
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.update).not.toHaveBeenCalled();
  });
});
