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
import { LifecycleBoundary, LifecycleBoundaryGuard } from './lifecycle-boundary.guard';

const TENANT = '11111111-1111-4111-8111-111111111111';
const AT = new Date('2026-11-12T12:00:00Z');
const restricted = {
  restrictions: [{ id: 'r1', state: 'in_force', effective_at: new Date('2026-11-12T10:00:00Z'), lift_effective_at: null }],
  suspensions: [],
  cancellation: null,
};

function guardFor(meta: unknown, state: any = restricted, tenantId: string | null = TENANT) {
  const audits: any[] = [];
  const prisma: any = {
    tenant_restrictions: { findMany: jest.fn().mockResolvedValue(state.restrictions) },
    entitlement_suspensions: { findMany: jest.fn().mockResolvedValue(state.suspensions) },
    tenant_cancellations: { findFirst: jest.fn().mockResolvedValue(state.cancellation) },
    audit_logs: { create: jest.fn(({ data }) => { audits.push(data); return Promise.resolve(data); }) },
  };
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(meta) } as unknown as Reflector;
  const ctx: any = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user: { sub: 'actor', tenant_id: tenantId } }) }),
  };
  return { guard: new LifecycleBoundaryGuard(reflector, prisma), ctx, audits };
}

describe('FR-023 lifecycle boundary', () => {
  it('a restriction stops new dependent effects with TENANT.RESTRICTED and audits the denial', async () => {
    const { guard, ctx, audits } = guardFor({ operationId: 'FEE_INVOICE_ISSUE' });
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({ code: ErrorCode.TENANT_RESTRICTED });
    expect(audits[0]).toMatchObject({ action: 'LIFECYCLE_BOUNDARY_DENIED', resource_id: 'r1' });
  });

  it('every retained class stays available under restriction and each use is audited', async () => {
    for (const retained of LIFECYCLE_RETAINED_PATHS) {
      const { guard, ctx, audits } = guardFor({ operationId: 'DATA_EXPORT', retained });
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(audits[0]).toMatchObject({ action: 'LIFECYCLE_RETAINED_PATH_USED' });
    }
  });

  it('a scheduled restriction changes nothing before its boundary; a lifted one nothing after', () => {
    const future = { ...restricted, restrictions: [{ ...restricted.restrictions[0], effective_at: new Date('2026-11-13T00:00:00Z') }] };
    expect(evaluateLifecycleBoundary(future, { operationId: 'X_OP' }, AT).verdict).toBe('allow');
    const lifted = { ...restricted, restrictions: [{ ...restricted.restrictions[0], state: 'lifted', lift_effective_at: new Date('2026-11-12T11:00:00Z') }] };
    expect(evaluateLifecycleBoundary(lifted, { operationId: 'X_OP' }, AT).verdict).toBe('allow');
  });

  it('an effective cancellation stops dependent effects but keeps retained paths', () => {
    const cancelled = { restrictions: [], suspensions: [], cancellation: { id: 'c1', effective_at: new Date('2026-11-12T00:00:00Z') } };
    expect(evaluateLifecycleBoundary(cancelled, { operationId: 'X_OP' }, AT))
      .toMatchObject({ verdict: 'deny', code: ErrorCode.TENANT_SERVICE_CANCELLED });
    expect(evaluateLifecycleBoundary(cancelled, { operationId: 'X_OP', retained: 'export' }, AT).verdict).toBe('allow_retained');
  });

  it('undecorated routes pass; a dependent route without a tenant fails closed', async () => {
    const open = guardFor(undefined);
    await expect(open.guard.canActivate(open.ctx)).resolves.toBe(true);
    expect(open.audits).toHaveLength(0);
    const { guard, ctx } = guardFor({ operationId: 'X_OP' }, restricted, null);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({ code: ErrorCode.TENANT_NOT_FOUND });
  });

  it('an unknown retained class is refused at decoration time (closed allowlist)', () => {
    expect(() => LifecycleBoundary('X_OP', 'marketing' as never)).toThrow();
  });

  it('an initiated provider effect is marked indeterminate once; only dispute/export/safety/reconciliation continue', async () => {
    const rows: any[] = [];
    const tx: any = {
      lifecycle_indeterminate_effects: {
        findFirst: jest.fn(({ where }) => Promise.resolve(rows.find((r) => r.effect_ref === where.effect_ref) ?? null)),
        create: jest.fn(({ data }) => { const r = { id: `m${rows.length + 1}`, ...data }; rows.push(r); return Promise.resolve(r); }),
        delete: jest.fn(),
      },
    };
    const m = { tenantId: TENANT, boundary: 'restriction' as const, boundaryId: 'r1', effectRef: 'pay:123', effectClass: 'payment' };
    const a = await markInitiatedEffectIndeterminate(tx, m);
    const b = await markInitiatedEffectIndeterminate(tx, m);
    expect(b.markerId).toBe(a.markerId);
    expect(rows).toHaveLength(1);
    expect(rows[0].state).toBe('indeterminate');
    expect([...a.continuations].sort()).toEqual(['billing_dispute', 'export', 'reconciliation', 'safety']);
    expect(initiatedEffectMayContinue(undefined)).toBe(false);
    expect(initiatedEffectMayContinue('recovery')).toBe(false);
    for (const c of INITIATED_EFFECT_CONTINUATIONS) expect(initiatedEffectMayContinue(c)).toBe(true);
    expect(tx.lifecycle_indeterminate_effects.delete).not.toHaveBeenCalled();
  });
});
