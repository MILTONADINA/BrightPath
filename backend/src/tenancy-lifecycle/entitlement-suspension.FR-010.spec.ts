/**
 * Feature 36 FR-010 (BP-SAAS-SUSPEND-001, BP-SAAS-SUSPEND-AC-001,
 * BP-BLUEPRINT-0091-R01-AC-001): suspending dependent entitlements stops only
 * the mapped operations; retained paths stay; nothing is deleted; suspend and
 * lift are separate audited transitions; SUSPEND stays deny-by-default.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { EntitlementSuspensionService } from './entitlement-suspension.service';
import { evaluateLifecycleBoundary } from './lifecycle-boundary.helper';
import {
  DenyAllTenancyLifecycleGrants,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SUB = '33333333-3333-4333-8333-333333333333';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SECOND = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-12T12:00:00Z');

function makeDb(
  mapRows = [
    {
      map_version: 1,
      entitlement_key: 'messaging',
      operation_id: 'MESSAGE_SEND',
      state: 'approved',
    },
    {
      map_version: 1,
      entitlement_key: 'messaging',
      operation_id: 'MESSAGE_BROADCAST',
      state: 'approved',
    },
  ],
) {
  const suspensions: any[] = [];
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
    tenant_subscription: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.id === SUB && where.tenant_id === TENANT
            ? { id: SUB, status: 'active' }
            : null,
        ),
      ),
    },
    entitlement_operation_maps: {
      groupBy: jest.fn(({ where }) =>
        Promise.resolve(
          [
            ...new Set(
              mapRows
                .filter(
                  (r) =>
                    r.map_version === where.map_version &&
                    r.state === where.state &&
                    where.entitlement_key.in.includes(r.entitlement_key),
                )
                .map((r) => r.entitlement_key),
            ),
          ].map((entitlement_key) => ({ entitlement_key })),
        ),
      ),
      findMany: jest.fn(({ where }) =>
        Promise.resolve(
          mapRows.filter(
            (r) =>
              r.map_version === where.map_version &&
              r.state === where.state &&
              where.entitlement_key.in.includes(r.entitlement_key),
          ),
        ),
      ),
    },
    entitlement_suspension_events: {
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
    entitlement_suspensions: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          suspensions.find(
            (s) =>
              s.tenant_id === where.tenant_id &&
              s.subscription_id === where.subscription_id &&
              (where.id ? s.id === where.id : true) &&
              (where.state ? s.state === where.state : true),
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }) => {
        const row = {
          id: `s${suspensions.length + 1}`,
          lift_effective_at: null,
          lifted_by: null,
          ...data,
        };
        suspensions.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }) => {
        const row = suspensions.find(
          (s) =>
            s.id === where.id &&
            s.state === where.state &&
            s.version === where.version,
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
  const prisma: any = { $transaction: (fn: (t: any) => unknown) => fn(tx) };
  return { prisma, tx, suspensions, events, audits, deletes };
}

const suspendDto = (over: Record<string, unknown> = {}) => ({
  entitlement_keys: ['messaging'],
  map_version: 1,
  effective_at: '2026-11-12T12:00:00Z',
  reason: 'Entitlement dispute under review',
  intent_id: 'sus-1',
  ...over,
});

describe('FR-010 entitlement suspension', () => {
  it('BP-SAAS-SUSPEND-001 FR-010: stops only the mapped operations; unmapped and retained paths continue', async () => {
    const db = makeDb();
    const row = await new EntitlementSuspensionService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    ).suspend(TENANT, SUB, ACTOR, suspendDto(), NOW);
    expect(row.mapped_operations).toEqual([
      'MESSAGE_BROADCAST',
      'MESSAGE_SEND',
    ]);
    const state = { restrictions: [], cancellation: null, suspensions: [row] };
    const later = new Date('2026-11-12T13:00:00Z');
    expect(
      evaluateLifecycleBoundary(state, { operationId: 'MESSAGE_SEND' }, later)
        .verdict,
    ).toBe('deny');
    expect(
      evaluateLifecycleBoundary(
        state,
        { operationId: 'ATTENDANCE_MARK' },
        later,
      ).verdict,
    ).toBe('allow');
    for (const retained of [
      'billing_dispute',
      'export',
      'safety',
      'reconciliation',
      'recovery',
    ] as const) {
      expect(
        evaluateLifecycleBoundary(
          state,
          { operationId: 'MESSAGE_SEND', retained },
          later,
        ).verdict,
      ).toBe('allow_retained');
    }
  });

  it('BP-SAAS-SUSPEND-001 FR-010: refuses when no approved map version covers a key (deny by default)', async () => {
    const db = makeDb();
    await expect(
      new EntitlementSuspensionService(
        { requireOperatorAtEffect: async () => undefined },
        db.prisma,
      ).suspend(
        TENANT,
        SUB,
        ACTOR,
        suspendDto({ entitlement_keys: ['library'] }),
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ENTITLEMENT_OPERATION_MAP_UNAVAILABLE,
    });
    expect(db.suspensions).toHaveLength(0);
  });

  it('BP-SAAS-SUSPEND-001 FR-010: replay returns the same suspension; a reused intent with another request is refused', async () => {
    const db = makeDb();
    const svc = new EntitlementSuspensionService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    );
    const first = await svc.suspend(TENANT, SUB, ACTOR, suspendDto(), NOW);
    const again = await svc.suspend(TENANT, SUB, ACTOR, suspendDto(), NOW);
    expect(again.id).toBe(first.id);
    await expect(
      svc.suspend(
        TENANT,
        SUB,
        ACTOR,
        suspendDto({ reason: 'A different reason' }),
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
    expect(db.suspensions).toHaveLength(1);
  });

  it('BP-SAAS-SUSPEND-001 FR-010: lift is a separate audited transition; a concurrent loser sees the recorded state; nothing deleted', async () => {
    const db = makeDb();
    const svc = new EntitlementSuspensionService(
      { requireOperatorAtEffect: async () => undefined },
      db.prisma,
    );
    const row = await svc.suspend(TENANT, SUB, ACTOR, suspendDto(), NOW);
    const liftDto = {
      effective_at: '2026-11-13T12:00:00Z',
      reason: 'Dispute resolved',
      intent_id: 'lift-1',
    };
    // FR-008b AC2: the operator who suspended lifts nothing.
    await expect(
      svc.lift(TENANT, SUB, row.id, ACTOR, liftDto, NOW),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.OPERATION_NOT_PERMITTED },
    });
    expect(db.events.map((e) => e.transition)).toEqual(['suspend']);
    const lifted = await svc.lift(TENANT, SUB, row.id, SECOND, liftDto, NOW);
    expect(lifted.state).toBe('lifted');
    const loser = await svc.lift(
      TENANT,
      SUB,
      row.id,
      SECOND,
      { ...liftDto, intent_id: 'lift-2' },
      NOW,
    );
    expect(loser.state).toBe('lifted');
    expect(db.events.map((e) => e.transition)).toEqual(['suspend', 'lift']);
    expect(db.audits.map((a) => a.action)).toEqual([
      'ENTITLEMENT_SUSPEND',
      // Feature 36 FR-003: suspending bumps the tenant authority generation.
      'AUTHORITY_GENERATION_BUMP',
      'ENTITLEMENT_SUSPEND_LIFT',
    ]);
    expect(db.deletes).not.toHaveBeenCalled();
  });

  it('BP-SAAS-SUSPEND-001 FR-010: a foreign subscription id is a 404', async () => {
    const db = makeDb();
    await expect(
      new EntitlementSuspensionService(
        { requireOperatorAtEffect: async () => undefined },
        db.prisma,
      ).suspend(
        TENANT,
        '44444444-4444-4444-8444-444444444444',
        ACTOR,
        suspendDto(),
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  it('BP-SAAS-SUSPEND-001 FR-010: SUSPEND is disabled: the default grant source refuses before any effect', async () => {
    const authority = new TenancyLifecycleAuthority(
      new DenyAllTenancyLifecycleGrants(),
      new UnverifiedTenancyLifecycleStepUp(),
    );
    await expect(
      authority.assert(ACTOR, 'saas.suspend'),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
