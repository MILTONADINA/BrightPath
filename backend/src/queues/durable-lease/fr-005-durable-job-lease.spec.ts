/**
 * FR-005 (BP-DURABLE-JOB-EFFECT-001): durable jobs carry bounded recoverable
 * effect state; after a leased job's worker dies another instance claims only
 * the expired generation, revalidates authority and reconciles the same
 * effect, and a stale worker's completion does not win compare-and-set.
 */
import { buildAdversePersistenceFixture } from '../../common/fixtures/adverse-persistence/two-tenant-fixture';
import { createDurableProcessStore } from '../../common/fixtures/adverse-persistence/durable-process-store';
import { ErrorCode } from '../../common/errors';
import {
  blockLease,
  claimExpiredGeneration,
  completeLease,
  DEFAULT_LEASE_DEPS,
  extendLease,
  releaseLease,
  revalidateLeaseAuthority,
} from './durable-lease.helper';

const T0 = new Date('2026-11-12T08:00:00Z');
const at = (ms: number) => ({
  ...DEFAULT_LEASE_DEPS,
  now: () => new Date(T0.getTime() + ms),
});

function setup(extra: Record<string, unknown> = {}) {
  const f = buildAdversePersistenceFixture();
  const store = createDurableProcessStore(f);
  store.tables.job_queue.rows.push({
    id: 'job-1',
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
    tenant_id: f.tenantB.tenantId,
    organization_id: f.tenantB.s2.organizationId,
    ...extra,
  });
  const claim = (worker: string, ms: number) =>
    claimExpiredGeneration(store.db as never, 'sms', worker, 60_000, at(ms));
  return { f, store, claim, job: () => store.tables.job_queue.rows[0] };
}

describe('FR-005 durable job lease', () => {
  it('a live generation is never claimable by another instance', async () => {
    const { claim } = setup();
    expect(await claim('w1', 0)).not.toBeNull();
    expect(await claim('w2', 30_000)).toBeNull();
  });

  it('only the expired generation is claimed, with a new fencing token and the same effect_id', async () => {
    const { claim, job } = setup();
    const g1 = await claim('w1', 0);
    const g2 = await claim('w2', 61_000);
    expect(g2).toMatchObject({
      recovered: true,
      effectId: g1!.effectId,
      attempts: 2,
    });
    expect(g2!.leaseToken).not.toBe(g1!.leaseToken);
    expect(job()).toMatchObject({
      claimed_by: 'w2',
      lease_token: g2!.leaseToken,
      effect_id: g1!.effectId,
    });
  });

  it('of two racing claimers exactly one wins the generation', async () => {
    const { claim } = setup();
    const results = await Promise.all([claim('w1', 0), claim('w2', 0)]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("a stale worker's completion, release, block and extend all lose CAS", async () => {
    const { claim, store, job } = setup();
    const stale = (await claim('w1', 0))!;
    await claim('w2', 61_000);
    for (const op of [
      () => completeLease(store.db as never, stale, 'completed'),
      () => releaseLease(store.db as never, stale, 1000, 'retry'),
      () => blockLease(store.db as never, stale, 'x'),
      () => extendLease(store.db as never, stale, 60_000, at(62_000)),
    ]) {
      await expect(op()).rejects.toMatchObject({
        code: ErrorCode.JOB_LEASE_STALE,
      });
    }
    expect(job()).toMatchObject({ status: 'processing', claimed_by: 'w2' });
  });

  it('the current generation completes exactly once', async () => {
    const { claim, store, job } = setup();
    const lease = (await claim('w1', 0))!;
    await completeLease(store.db as never, lease, 'completed');
    expect(job().status).toBe('completed');
    await expect(
      completeLease(store.db as never, lease, 'completed'),
    ).rejects.toMatchObject({ code: ErrorCode.JOB_LEASE_STALE });
  });

  it('a released job is reclaimed later under a new token but keeps its effect_id', async () => {
    const { claim, store } = setup();
    const g1 = (await claim('w1', 0))!;
    await releaseLease(
      store.db as never,
      g1,
      5_000,
      'effect_indeterminate',
      at(1_000),
    );
    expect(await claim('w2', 2_000)).toBeNull();
    const g2 = await claim('w2', 6_001);
    expect(g2!.effectId).toBe(g1.effectId);
  });

  describe('authority revalidation before resume', () => {
    it('passes for an active tenant and school with an authorized actor', async () => {
      const { claim, store } = setup();
      const lease = (await claim('w1', 0))!;
      expect(
        await revalidateLeaseAuthority(
          store.db as never,
          lease,
          async () => true,
        ),
      ).toBe('OK');
    });

    it('denies by default when no actor check is supplied', async () => {
      const { claim, store } = setup();
      const lease = (await claim('w1', 0))!;
      expect(await revalidateLeaseAuthority(store.db as never, lease)).toBe(
        'ACTOR_UNAUTHORIZED',
      );
    });

    it('denies a suspended tenant, a deactivated school and a school of another tenant', async () => {
      const { f, claim, store } = setup();
      const lease = (await claim('w1', 0))!;
      store.tables.organizations.rows.find(
        (o) => o.id === f.tenantB.s2.organizationId,
      )!.is_active = false;
      expect(
        await revalidateLeaseAuthority(
          store.db as never,
          lease,
          async () => true,
        ),
      ).toBe('SCHOOL_INACTIVE');
      expect(
        await revalidateLeaseAuthority(
          store.db as never,
          { ...lease, organizationId: f.tenantA.s1.organizationId },
          async () => true,
        ),
      ).toBe('SCHOOL_INACTIVE');
      store.tables.tenants.rows.find(
        (t) => t.id === f.tenantB.tenantId,
      )!.is_active = false;
      expect(
        await revalidateLeaseAuthority(
          store.db as never,
          lease,
          async () => true,
        ),
      ).toBe('TENANT_INACTIVE');
    });

    it('denies a tenant-less job (no catalogued global queue yet)', async () => {
      const { claim, store } = setup({
        tenant_id: null,
        organization_id: null,
      });
      const lease = (await claim('w1', 0))!;
      expect(
        await revalidateLeaseAuthority(
          store.db as never,
          lease,
          async () => true,
        ),
      ).toBe('TENANT_SCOPE_MISSING');
    });
  });
});
