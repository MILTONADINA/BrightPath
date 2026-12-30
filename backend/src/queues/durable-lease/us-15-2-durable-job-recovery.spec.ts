/**
 * US-15.2 — Recover durable jobs without duplicate effects.
 * Scenario BP-DURABLE-JOB-EFFECT-AC-001: the worker holding the lease dies
 * mid-effect, a second instance claims after expiry, and the original
 * worker's late completion arrives. Scenario BP-BLUEPRINT-0074-AC-001 is
 * proven by the adverse-persistence mutation cases (fr-004 spec) over the
 * same lease and audit-chain code.
 */
import { buildAdversePersistenceFixture } from '../../common/fixtures/adverse-persistence/two-tenant-fixture';
import { createDurableProcessStore } from '../../common/fixtures/adverse-persistence/durable-process-store';
import { ErrorCode } from '../../common/errors';
import { runExternalEffectOnce } from '../../audit/integrity/audit-preattempt.helper';
import {
  claimExpiredGeneration,
  completeLease,
  DEFAULT_LEASE_DEPS,
} from './durable-lease.helper';
import {
  DurableLeaseService,
  type LeasedEffect,
} from './durable-lease.service';

const T0 = new Date('2026-11-12T08:00:00Z');
const at = (ms: number) => ({
  ...DEFAULT_LEASE_DEPS,
  now: () => new Date(T0.getTime() + ms),
});

function world() {
  const f = buildAdversePersistenceFixture();
  const store = createDurableProcessStore(f);
  const s3 = f.tenantB.s3;
  store.tables.job_queue.rows.push({
    id: 'job-sms-1',
    queue: 'sms',
    name: 'send-sms',
    payload: {},
    status: 'pending',
    attempts: 0,
    max_attempts: 3,
    run_after: T0,
    locked_at: null,
    lease_token: null,
    lease_expires_at: null,
    claimed_by: null,
    effect_id: null,
    tenant_id: s3.tenantId,
    organization_id: s3.organizationId,
  });
  const service = new DurableLeaseService(store.db as never);
  const sent: string[] = [];
  const effect = (
    probeStatus: 'SUCCEEDED' | 'FAILED' | 'UNKNOWN',
  ): LeasedEffect => ({
    operation: 'sms.send',
    intentId: 'intent-sms-1',
    principalType: 'SERVICE',
    principalId: 'worker',
    dispatch: async (effectId) => {
      sent.push(effectId);
      return { kind: 'SUCCEEDED' };
    },
    probe: async () => ({ status: probeStatus }),
  });
  return {
    f,
    store,
    s3,
    service,
    sent,
    effect,
    job: () => store.tables.job_queue.rows[0],
  };
}

describe('US-15.2 durable job recovery without duplicate effects', () => {
  it('BP-DURABLE-JOB-EFFECT-AC-001: dead worker -> expired generation reclaimed, authority rechecked, same effect reconciled once, stale completion loses', async () => {
    const { store, s3, service, sent, effect, job } = world();
    // Worker 1 claims and dies after initiating the effect (response never seen).
    const dead = (await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w1',
      60_000,
      at(0),
    ))!;
    await runExternalEffectOnce(
      store.db as never,
      {
        tenantId: s3.tenantId,
        organizationId: s3.organizationId,
        effectId: dead.effectId,
        intentId: 'intent-sms-1',
        operation: 'sms.send',
        principalType: 'SERVICE',
        principalId: 'worker',
      },
      async (effectId) => {
        sent.push(effectId);
        throw new Error('worker killed mid-effect');
      },
      async () => ({ status: 'UNKNOWN' }),
    );
    // Before expiry no one else may claim.
    expect(
      await claimExpiredGeneration(
        store.db as never,
        'sms',
        'w2',
        60_000,
        at(30_000),
      ),
    ).toBeNull();
    // After expiry worker 2 claims ONLY the expired generation.
    const next = (await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w2',
      60_000,
      at(61_000),
    ))!;
    expect(next).toMatchObject({ recovered: true, effectId: dead.effectId });
    const actorCheck = jest.fn(async () => true);
    const outcome = await service.runLeasedEffect(
      next,
      effect('SUCCEEDED'),
      actorCheck,
    );
    expect(actorCheck).toHaveBeenCalledWith(next);
    expect(outcome).toBe('completed');
    // The effect was reconciled through the provider status, never dispatched twice.
    expect(sent).toEqual([dead.effectId]);
    expect(store.tables.audit_preattempts.rows).toEqual([
      expect.objectContaining({ effect_id: dead.effectId, state: 'SUCCEEDED' }),
    ]);
    // The original worker's late completion loses compare-and-set.
    await expect(
      completeLease(store.db as never, dead, 'failed', 'late'),
    ).rejects.toMatchObject({ code: ErrorCode.JOB_LEASE_STALE });
    expect(job()).toMatchObject({ status: 'completed', claimed_by: 'w2' });
  });

  it('revoked authority between generations blocks the job instead of resuming the effect', async () => {
    const { f, store, service, sent, effect, job } = world();
    await claimExpiredGeneration(store.db as never, 'sms', 'w1', 60_000, at(0));
    store.tables.organizations.rows.find(
      (o) => o.id === f.tenantB.s3.organizationId,
    )!.is_active = false;
    const next = (await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w2',
      60_000,
      at(61_000),
    ))!;
    expect(
      await service.runLeasedEffect(
        next,
        effect('SUCCEEDED'),
        async () => true,
      ),
    ).toBe('blocked');
    expect(sent).toEqual([]);
    expect(job()).toMatchObject({
      status: 'blocked',
      last_error: 'authority_revoked:SCHOOL_INACTIVE',
    });
  });

  it('an actor whose authority was withdrawn is not resumed (deny by default without a check)', async () => {
    const { store, service, sent, effect } = world();
    const lease = (await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w1',
      60_000,
      at(0),
    ))!;
    expect(await service.runLeasedEffect(lease, effect('SUCCEEDED'))).toBe(
      'blocked',
    );
    expect(sent).toEqual([]);
  });

  it('an indeterminate effect is released for later reconciliation, never recorded as success', async () => {
    const { store, s3, service, sent, effect, job } = world();
    const dead = (await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w1',
      60_000,
      at(0),
    ))!;
    await runExternalEffectOnce(
      store.db as never,
      {
        tenantId: s3.tenantId,
        organizationId: s3.organizationId,
        effectId: dead.effectId,
        intentId: 'intent-sms-1',
        operation: 'sms.send',
        principalType: 'SERVICE',
        principalId: 'worker',
      },
      async () => {
        throw new Error('timeout');
      },
      async () => ({ status: 'UNKNOWN' }),
    );
    const next = (await claimExpiredGeneration(
      store.db as never,
      'sms',
      'w2',
      60_000,
      at(61_000),
    ))!;
    expect(
      await service.runLeasedEffect(next, effect('UNKNOWN'), async () => true),
    ).toBe('released');
    expect(job().status).toBe('pending');
    expect(sent).toEqual([]);
  });
});
