/**
 * Feature 36 FR-022 (BP-TENANT-RESTRICT-001, BP-TENANT-RESTRICT-AC-001):
 * restrict and lift are separate operator transitions with explicit effective
 * times, their own reason, intent and audit fact; nothing is deleted.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TenantRestrictionService } from './tenant-restriction.service';
import { restrictionCovers } from './tenant-restriction.helper';
import {
  DenyAllTenancyLifecycleGrants,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-11-10T12:00:00Z');

function makeDb() {
  const restrictions: any[] = [];
  const events: any[] = [];
  const audits: any[] = [];
  const deletes = jest.fn();
  const tx: any = {
    // Feature 36 FR-003/FR-004 (499c70952): the transition bumps the tenant
    // authority generation in-tx; every other raw read is the tenant lock.
    $queryRaw: jest.fn((q: { sql: string }) =>
      Promise.resolve(
        q.sql.includes('authority_generations')
          ? [{ generation: 1n }]
          : [{ id: TENANT }],
      ),
    ),
    tenant_restriction_events: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(
          events.find(
            (e) => e.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }) => {
        events.push(data);
        return Promise.resolve(data);
      }),
    },
    tenant_restrictions: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          restrictions.find(
            (r) =>
              r.tenant_id === where.tenant_id &&
              (where.id ? r.id === where.id : true) &&
              (where.state ? r.state === where.state : true),
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }) => {
        const row = {
          id: `r${restrictions.length + 1}`,
          lift_effective_at: null,
          ...data,
        };
        restrictions.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }) => {
        const row = restrictions.find(
          (r) =>
            r.id === where.id &&
            r.state === where.state &&
            r.version === where.version,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, { ...data, version: row.version + 1 });
        return Promise.resolve({ count: 1 });
      }),
      delete: deletes,
      deleteMany: deletes,
    },
    audit_logs: {
      create: jest.fn(({ data }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  const prisma: any = { $transaction: (fn: any) => fn(tx) };
  return { prisma, tx, restrictions, events, audits, deletes };
}

const restrictDto = (over: Record<string, unknown> = {}) => ({
  kind: 'restrict' as const,
  effective_at: '2026-11-11T00:00:00Z',
  reason: 'containment',
  intent_id: 'i-restrict-1',
  ...over,
});

describe('FR-022 tenant restrict and lift', () => {
  it('records a restriction at the explicit effective time with its own audit fact', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    const row = await svc.restrict(TENANT, ACTOR, restrictDto(), NOW);
    expect(row.effective_at.toISOString()).toBe('2026-11-11T00:00:00.000Z');
    expect(db.events).toEqual([
      expect.objectContaining({
        transition: 'restrict',
        reason: 'containment',
      }),
    ]);
    expect(db.audits[0]).toEqual(
      expect.objectContaining({ action: 'TENANT_RESTRICT', tenant_id: TENANT }),
    );
    expect(db.tx.$queryRaw).toHaveBeenCalled();
  });

  it('never backdates a past effective time', async () => {
    const db = makeDb();
    const row = await new TenantRestrictionService(db.prisma).restrict(
      TENANT,
      ACTOR,
      restrictDto({ effective_at: '2020-01-01T00:00:00Z' }),
      NOW,
    );
    expect(row.effective_at).toEqual(NOW);
  });

  it('a replayed intent returns the same restriction; a reused intent with a different request is refused', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    const first = await svc.restrict(TENANT, ACTOR, restrictDto(), NOW);
    const again = await svc.restrict(TENANT, ACTOR, restrictDto(), NOW);
    expect(again.id).toBe(first.id);
    expect(db.restrictions).toHaveLength(1);
    await expect(
      svc.restrict(TENANT, ACTOR, restrictDto({ reason: 'other reason' }), NOW),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
  });

  it('refuses a second in-force restriction with a typed conflict', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    await svc.restrict(TENANT, ACTOR, restrictDto(), NOW);
    await expect(
      svc.restrict(TENANT, ACTOR, restrictDto({ intent_id: 'i-2' }), NOW),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_RESTRICTION_CONFLICT });
  });

  it('lift is a separate transition at an explicit time; nothing is deleted', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    const r = await svc.restrict(TENANT, ACTOR, restrictDto(), NOW);
    const lifted = await svc.lift(
      TENANT,
      r.id,
      ACTOR,
      {
        effective_at: '2026-11-20T00:00:00Z',
        reason: 'resolved',
        intent_id: 'i-lift-1',
      },
      NOW,
    );
    expect(lifted.state).toBe('lifted');
    expect(db.events.map((e) => e.transition)).toEqual(['restrict', 'lift']);
    expect(db.audits.map((a) => a.action)).toEqual([
      'TENANT_RESTRICT',
      // Feature 36 FR-003: restricting bumps the tenant authority generation.
      'AUTHORITY_GENERATION_BUMP',
      'TENANT_RESTRICT_LIFT',
    ]);
    expect(db.deletes).not.toHaveBeenCalled();
    expect(restrictionCovers(lifted, new Date('2026-11-15T00:00:00Z'))).toBe(
      true,
    );
    expect(restrictionCovers(lifted, new Date('2026-11-21T00:00:00Z'))).toBe(
      false,
    );
  });

  it('a lift scheduled before the effective time cancels the restriction', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    const r = await svc.restrict(
      TENANT,
      ACTOR,
      restrictDto({ effective_at: '2026-12-01T00:00:00Z' }),
      NOW,
    );
    expect(restrictionCovers(r, NOW)).toBe(false);
    const lifted = await svc.lift(
      TENANT,
      r.id,
      ACTOR,
      {
        effective_at: '2026-11-15T00:00:00Z',
        reason: 'not needed',
        intent_id: 'i-lift-2',
      },
      NOW,
    );
    expect(lifted.state).toBe('cancelled');
    expect(restrictionCovers(lifted, new Date('2026-12-02T00:00:00Z'))).toBe(
      false,
    );
  });

  it('a concurrent lift loser receives the recorded state and writes no second fact', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    const r = await svc.restrict(TENANT, ACTOR, restrictDto(), NOW);
    db.tx.tenant_restrictions.updateMany.mockResolvedValueOnce({ count: 0 });
    const out = await svc.lift(
      TENANT,
      r.id,
      ACTOR,
      {
        effective_at: '2026-11-20T00:00:00Z',
        reason: 'race',
        intent_id: 'i-lift-3',
      },
      NOW,
    );
    expect(out.state).toBe('in_force');
    expect(db.events.filter((e) => e.transition === 'lift')).toHaveLength(0);
  });

  it('operator transitions are disabled until a grant and a step-up exist (deny by default)', async () => {
    const authority = new TenancyLifecycleAuthority(
      new DenyAllTenancyLifecycleGrants(),
      new UnverifiedTenancyLifecycleStepUp(),
    );
    await expect(
      authority.assert(ACTOR, 'tenant.restrict'),
    ).rejects.toBeInstanceOf(DomainException);
    const granted = new TenancyLifecycleAuthority(
      { isGranted: () => Promise.resolve(true) },
      new UnverifiedTenancyLifecycleStepUp(),
    );
    await expect(
      granted.assert(ACTOR, 'tenant.restrict.lift'),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
    });
  });
});

describe('BP-TENANT-RESTRICT-001 FR-022 restrict and lift are two operator transitions', () => {
  it('BP-TENANT-RESTRICT-001 FR-022: restrict then lift at explicit times, each with its own operation event, reason and audit fact, deleting nothing, operator-only by default', async () => {
    const db = makeDb();
    const svc = new TenantRestrictionService(db.prisma);
    const r = await svc.restrict(
      TENANT,
      ACTOR,
      restrictDto({ reason: 'containment' }),
      NOW,
    );
    expect(r.effective_at.toISOString()).toBe('2026-11-11T00:00:00.000Z');
    const lifted = await svc.lift(
      TENANT,
      r.id,
      ACTOR,
      {
        effective_at: '2026-11-20T00:00:00Z',
        reason: 'resolved',
        intent_id: 'i-lift-22',
      },
      NOW,
    );
    expect(lifted.state).toBe('lifted');
    expect(db.events.map((e) => [e.transition, e.reason])).toEqual([
      ['restrict', 'containment'],
      ['lift', 'resolved'],
    ]);
    expect(
      db.audits
        .map((a) => a.action)
        .filter((a) => a.startsWith('TENANT_RESTRICT')),
    ).toEqual(['TENANT_RESTRICT', 'TENANT_RESTRICT_LIFT']);
    expect(db.deletes).not.toHaveBeenCalled();
    expect(restrictionCovers(lifted, new Date('2026-11-15T00:00:00Z'))).toBe(
      true,
    );
    expect(restrictionCovers(lifted, new Date('2026-11-21T00:00:00Z'))).toBe(
      false,
    );
    const denied = new TenancyLifecycleAuthority(
      new DenyAllTenancyLifecycleGrants(),
      new UnverifiedTenancyLifecycleStepUp(),
    );
    await expect(
      denied.assert(ACTOR, 'tenant.restrict'),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      denied.assert(ACTOR, 'tenant.restrict.lift'),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
