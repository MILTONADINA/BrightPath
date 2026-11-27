/**
 * Feature 36 FR-023 (BP-TENANT-RESTRICT-001, BP-TENANT-RESTRICT-AC-001,
 * BP-BLUEPRINT-0091-R02-AC-001): at the boundary new dependent effects stop,
 * the closed retained paths stay least-privilege and audited, an initiated
 * provider effect is held indeterminate and only dispute, export, safety and
 * reconciliation continue; nothing is deleted.
 */
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import {
  INITIATED_EFFECT_CONTINUATIONS,
  LIFECYCLE_RETAINED_PATHS,
  evaluateLifecycleBoundary,
  initiatedEffectMayContinue,
  markInitiatedEffectIndeterminate,
} from './lifecycle-boundary.helper';
import {
  LifecycleBoundary,
  LifecycleBoundaryGuard,
} from './lifecycle-boundary.guard';
import { RETAINED_CLASS_TO_CATALOGUE } from './lifecycle-boundary.helper';
import type {
  RetainedPathGrantPort,
  RetainedPathPolicyPort,
} from './revocation-effect.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const AT = new Date('2026-11-12T12:00:00Z');
const restricted = {
  restrictions: [
    {
      id: 'r1',
      state: 'in_force',
      effective_at: new Date('2026-11-12T10:00:00Z'),
      lift_effective_at: null,
    },
  ],
  suspensions: [],
  cancellation: null,
};

function guardFor(
  meta: unknown,
  state: any = restricted,
  tenantId: string | null = TENANT,
  ports: {
    policy?: RetainedPathPolicyPort;
    grants?: RetainedPathGrantPort;
  } = {},
) {
  const audits: any[] = [];
  const prisma: any = {
    // 499c70952: the guard resolves the principal's tenant lifecycle itself.
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    tenant_restrictions: {
      findMany: jest.fn().mockResolvedValue(state.restrictions),
    },
    entitlement_suspensions: {
      findMany: jest.fn().mockResolvedValue(state.suspensions),
    },
    tenant_cancellations: {
      findFirst: jest.fn().mockResolvedValue(state.cancellation),
    },
    audit_logs: {
      create: jest.fn(({ data }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(meta),
  } as unknown as Reflector;
  const ctx: any = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'actor', tenant_id: tenantId } }),
    }),
  };
  return {
    guard: new LifecycleBoundaryGuard(
      reflector,
      prisma,
      ports.policy,
      ports.grants,
    ),
    ctx,
    audits,
  };
}

describe('FR-023 lifecycle boundary', () => {
  it('a restriction stops new dependent effects with TENANT.RESTRICTED and audits the denial', async () => {
    const { guard, ctx, audits } = guardFor({
      operationId: 'FEE_INVOICE_ISSUE',
    });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: ErrorCode.TENANT_RESTRICTED,
    });
    expect(audits[0]).toMatchObject({
      action: 'LIFECYCLE_BOUNDARY_DENIED',
      resource_id: 'r1',
    });
  });

  // 499c70952 (FR-004 least privilege): a retained class is admitted only when
  // RETAINED_PATH_POLICY and RETAINED_PATH_GRANTS both authorize it; `security`
  // has no catalogue entry yet and stays refused (retained-path-auth.FR-023).
  it('every retained class stays available under restriction and each use is audited', async () => {
    const policy: RetainedPathPolicyPort = {
      activePolicy: jest.fn(async (_tenant, path) => ({
        policy_ref: `pol-${path}`,
        purpose: path,
        retain_until: new Date(Date.now() + 86_400_000),
      })) as RetainedPathPolicyPort['activePolicy'],
    };
    const grants: RetainedPathGrantPort = {
      isGranted: jest.fn(async () => true),
    };
    expect(Array.from(LIFECYCLE_RETAINED_PATHS).length).toBeGreaterThan(0);
    for (const retained of LIFECYCLE_RETAINED_PATHS) {
      const { guard, ctx, audits } = guardFor(
        { operationId: 'DATA_EXPORT', retained },
        restricted,
        TENANT,
        { policy, grants },
      );
      if (RETAINED_CLASS_TO_CATALOGUE[retained] === null) {
        await expect(guard.canActivate(ctx)).rejects.toMatchObject({
          code: ErrorCode.TENANT_RESTRICTED,
        });
        expect(audits[0]).toMatchObject({
          action: 'LIFECYCLE_BOUNDARY_DENIED',
        });
        continue;
      }
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(audits[0]).toMatchObject({
        action: 'LIFECYCLE_RETAINED_PATH_USED',
      });
    }
  });

  it('a retained class without an approved policy and grant is denied under restriction (deny by default)', async () => {
    const { guard, ctx, audits } = guardFor({
      operationId: 'DATA_EXPORT',
      retained: 'export',
    });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: ErrorCode.TENANT_RESTRICTED,
    });
    expect(audits[0]).toMatchObject({ action: 'LIFECYCLE_BOUNDARY_DENIED' });
  });

  it('a scheduled restriction changes nothing before its boundary; a lifted one nothing after', () => {
    const future = {
      ...restricted,
      restrictions: [
        {
          ...restricted.restrictions[0],
          effective_at: new Date('2026-11-13T00:00:00Z'),
        },
      ],
    };
    expect(
      evaluateLifecycleBoundary(future, { operationId: 'X_OP' }, AT).verdict,
    ).toBe('allow');
    const lifted = {
      ...restricted,
      restrictions: [
        {
          ...restricted.restrictions[0],
          state: 'lifted',
          lift_effective_at: new Date('2026-11-12T11:00:00Z'),
        },
      ],
    };
    expect(
      evaluateLifecycleBoundary(lifted, { operationId: 'X_OP' }, AT).verdict,
    ).toBe('allow');
  });

  it('an effective cancellation stops dependent effects but keeps retained paths', () => {
    const cancelled = {
      restrictions: [],
      suspensions: [],
      cancellation: {
        id: 'c1',
        effective_at: new Date('2026-11-12T00:00:00Z'),
      },
    };
    expect(
      evaluateLifecycleBoundary(cancelled, { operationId: 'X_OP' }, AT),
    ).toMatchObject({
      verdict: 'deny',
      code: ErrorCode.TENANT_SERVICE_CANCELLED,
    });
    expect(
      evaluateLifecycleBoundary(
        cancelled,
        { operationId: 'X_OP', retained: 'export' },
        AT,
      ).verdict,
    ).toBe('allow_retained');
  });

  it('undecorated routes pass; a dependent route without a tenant fails closed', async () => {
    // 499c70952: undecorated routes pass while no tenant-wide boundary is in
    // force; under one, an unmarked route is dependent (deny by default).
    const clear = { restrictions: [], suspensions: [], cancellation: null };
    const open = guardFor(undefined, clear);
    await expect(open.guard.canActivate(open.ctx)).resolves.toBe(true);
    expect(open.audits).toHaveLength(0);
    const unmarked = guardFor(undefined);
    await expect(
      unmarked.guard.canActivate(unmarked.ctx),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_RESTRICTED });
    expect(unmarked.audits[0]).toMatchObject({
      action: 'LIFECYCLE_BOUNDARY_DENIED',
    });
    const { guard, ctx } = guardFor({ operationId: 'X_OP' }, restricted, null);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: ErrorCode.TENANT_NOT_FOUND,
    });
  });

  it('an unknown retained class is refused at decoration time (closed allowlist)', () => {
    expect(() => LifecycleBoundary('X_OP', 'marketing' as never)).toThrow();
  });

  it('an initiated provider effect is marked indeterminate once; only dispute/export/safety/reconciliation continue', async () => {
    const rows: any[] = [];
    const tx: any = {
      lifecycle_indeterminate_effects: {
        findFirst: jest.fn(({ where }) =>
          Promise.resolve(
            rows.find((r) => r.effect_ref === where.effect_ref) ?? null,
          ),
        ),
        create: jest.fn(({ data }) => {
          const r = { id: `m${rows.length + 1}`, ...data };
          rows.push(r);
          return Promise.resolve(r);
        }),
        delete: jest.fn(),
      },
    };
    const m = {
      tenantId: TENANT,
      boundary: 'restriction' as const,
      boundaryId: 'r1',
      effectRef: 'pay:123',
      effectClass: 'payment',
    };
    const a = await markInitiatedEffectIndeterminate(tx, m);
    const b = await markInitiatedEffectIndeterminate(tx, m);
    expect(b.markerId).toBe(a.markerId);
    expect(rows).toHaveLength(1);
    expect(rows[0].state).toBe('indeterminate');
    expect([...a.continuations].sort()).toEqual([
      'billing_dispute',
      'export',
      'reconciliation',
      'safety',
    ]);
    expect(initiatedEffectMayContinue(undefined)).toBe(false);
    expect(initiatedEffectMayContinue('recovery')).toBe(false);
    for (const c of INITIATED_EFFECT_CONTINUATIONS)
      expect(initiatedEffectMayContinue(c)).toBe(true);
    expect(tx.lifecycle_indeterminate_effects.delete).not.toHaveBeenCalled();
  });
});

describe('BP-TENANT-RESTRICT-001 FR-023 boundary under restriction', () => {
  it('BP-TENANT-RESTRICT-001 FR-023: dependent effects stop and are audited, a retained path opens only with policy plus grant and is audited, an unapproved retained path stays denied', async () => {
    const dependent = guardFor({ operationId: 'FEE_INVOICE_ISSUE' });
    await expect(
      dependent.guard.canActivate(dependent.ctx),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_RESTRICTED });
    expect(dependent.audits[0]).toMatchObject({
      action: 'LIFECYCLE_BOUNDARY_DENIED',
      resource_id: 'r1',
    });

    const bare = guardFor({ operationId: 'DATA_EXPORT', retained: 'export' });
    await expect(bare.guard.canActivate(bare.ctx)).rejects.toMatchObject({
      code: ErrorCode.TENANT_RESTRICTED,
    });

    const policy: RetainedPathPolicyPort = {
      activePolicy: jest.fn(async (_t, path) => ({
        policy_ref: `pol-${path}`,
        purpose: path,
        retain_until: new Date(Date.now() + 86_400_000),
      })) as RetainedPathPolicyPort['activePolicy'],
    };
    const grants: RetainedPathGrantPort = {
      isGranted: jest.fn(async () => true),
    };
    const retained = guardFor(
      { operationId: 'DATA_EXPORT', retained: 'export' },
      restricted,
      TENANT,
      { policy, grants },
    );
    await expect(retained.guard.canActivate(retained.ctx)).resolves.toBe(true);
    expect(retained.audits[0]).toMatchObject({
      action: 'LIFECYCLE_RETAINED_PATH_USED',
    });

    const lifted = {
      ...restricted,
      restrictions: [
        {
          ...restricted.restrictions[0],
          state: 'lifted',
          lift_effective_at: new Date('2020-01-01T00:00:00Z'),
        },
      ],
    };
    const after = guardFor({ operationId: 'FEE_INVOICE_ISSUE' }, lifted);
    await expect(after.guard.canActivate(after.ctx)).resolves.toBe(true);
  });
});
