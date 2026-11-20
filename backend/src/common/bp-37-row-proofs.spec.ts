import { ForbiddenException } from '@nestjs/common';
import { buildAuditSearchWhere } from '../audit/audit-search.service';
import { boundToAsOf } from '../audit/audit-snapshot-query.helper';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from '../audit/audit-search.constants';
import {
  buildServerScopedPredicate,
  rowWithinPredicate,
} from '../principal/tenant-isolation.helper';
import {
  evaluateSupportElevation,
  guardExportChunk,
} from '../principal/support-elevation-policy.helper';
import {
  ATTEMPT,
  COMPLETE_ELEVATION,
  NOW,
} from '../principal/support-elevation-fixture.helper';
import { reviewMigrationSql } from './rls-policy-review.helper';
import {
  ISOLATION_PATH_CLASSES,
  matrixPassed,
  runIsolationMatrix,
} from './isolation-path-matrix.helper';
import { FIXTURE, inMemoryProbes } from './isolation-matrix-fixture.helper';
import {
  PAGE_LIMIT_MAX,
  canonicalDigest,
  clampPageLimit,
  decodeBoundCursor,
  encodeBoundCursor,
  assertSnapshotStable,
  type CursorBinding,
} from './page-consistency.helper';
import {
  currencyParityMismatches,
  stateCohortTotals,
  totalsByCurrency,
} from './cohort-totals.helper';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  labelReport,
  withholdsRows,
} from '../reports/report-consistency.helper';
import { projectNetwork } from '../reports/network-projection.helper';

const school = { tenantId: 't-1', operator: false, schoolIds: ['school-a'] };
const operator = { tenantId: null, operator: true, schoolIds: [] };
const binding: CursorBinding = {
  principalId: 'p-1',
  tenantId: 't-1',
  queryDigest: canonicalDigest({ q: 1 }),
  consistency: 'LIVE_KEYSET',
};

function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainException ? e.code : 'OTHER';
  }
  return undefined;
}

describe('Feature 37 per-row proofs through the real helpers', () => {
  it('BP-AUDIT-SEARCH-001 FR-001: tenant, school, actor and time predicates sit in the where clause and the as-of bound keeps them', () => {
    const where = buildAuditSearchWhere(school, {
      actor_id: 'u-7',
      created_to: '2026-11-01T00:00:00Z',
    });
    expect(where).toMatchObject({
      tenant_id: 't-1',
      school_id: 'school-a',
      user_id: 'u-7',
    });
    const asOf = new Date('2026-11-02T00:00:00Z');
    expect(JSON.stringify(boundToAsOf(where, asOf))).toContain('school-a');
    expect(() =>
      buildAuditSearchWhere(school, { school_id: 'school-b' }),
    ).toThrow(ForbiddenException);
  });

  it('BP-AUDIT-SEARCH-001 FR-002: the operator predicate is the control-plane allowlist and school content matches an empty set', () => {
    const where = buildAuditSearchWhere(operator, {});
    expect(where.resource_type).toEqual({
      in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES],
    });
    expect(
      buildAuditSearchWhere(operator, { entity_type: 'attendance' })
        .resource_type,
    ).toEqual({ in: [] });
    expect(buildAuditSearchWhere(operator, {}).school_id).toBeUndefined();
  });

  it('BP-AUDIT-SEARCH-001 FR-003: no elevation, another operator, or expiry mid-export stops cross-tenant disclosure and alerts', async () => {
    expect(evaluateSupportElevation(ATTEMPT, null, NOW, true)).toEqual({
      allowed: false,
      reason: 'NO_ELEVATION',
    });
    expect(
      evaluateSupportElevation(
        { ...ATTEMPT, targetOrganizationId: 'org-other' },
        COMPLETE_ELEVATION,
        NOW,
        true,
      ),
    ).toEqual({ allowed: false, reason: 'SCOPE_MISMATCH' });
    const alerts: string[] = [];
    const alert = (r: string) => {
      alerts.push(r);
      return Promise.resolve();
    };
    const afterExpiry = COMPLETE_ELEVATION.expires_at.getTime() + 1;
    expect(
      await guardExportChunk(
        ATTEMPT,
        COMPLETE_ELEVATION,
        afterExpiry,
        alert,
        true,
      ),
    ).toBe(false);
    expect(alerts).toEqual(['EXPIRED']);
  });

  it('BP-BLUEPRINT-0076-001 FR-004: a family label and client guard are never in the predicate and a null leaf is no wildcard', () => {
    const untrusted = { familyLabel: 'father', clientGuardAllowed: true };
    expect(() =>
      buildServerScopedPredicate(null, untrusted, { requireResource: false }),
    ).toThrow(ForbiddenException);
    const predicate = buildServerScopedPredicate(
      { tenantId: 't-1', organizationIds: ['org-a'] },
      untrusted,
      { requireResource: false },
    );
    expect(JSON.stringify(predicate)).not.toContain('father');
    expect(
      rowWithinPredicate(
        { tenant_id: 't-1', organization_id: null, id: 'x' },
        predicate,
      ),
    ).toBe(false);
    expect(
      rowWithinPredicate(
        { tenant_id: 't-1', organization_id: 'org-a', id: 'x' },
        predicate,
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0080-001 FR-005 (row NOT_PROVEN per review): a definer without pinned search_path or scope fails review while a pinned scoped definer, a WITH CHECK write policy and an RLS table pass', () => {
    expect(
      reviewMigrationSql(
        `CREATE FUNCTION h(p_id uuid) RETURNS int LANGUAGE sql SECURITY DEFINER AS $$ SELECT 1 $$;`,
      ).map((f) => f.kind),
    ).toEqual(
      expect.arrayContaining([
        'DEFINER_UNSAFE_SEARCH_PATH',
        'DEFINER_MISSING_SCOPE_ARGUMENT',
      ]),
    );
    expect(
      reviewMigrationSql(`
        CREATE TABLE public.ok_t (id uuid, tenant_id uuid);
        ALTER TABLE public.ok_t ENABLE ROW LEVEL SECURITY;
        CREATE POLICY ok_upd ON public.ok_t FOR UPDATE TO authenticated USING (tenant_id IS NOT NULL) WITH CHECK (tenant_id IS NOT NULL);
        CREATE FUNCTION k(p_tenant_id uuid) RETURNS int LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$ SELECT 1 $$;
      `),
    ).toEqual([]);
    expect(
      reviewMigrationSql(
        'CREATE POLICY p_upd ON public.t FOR UPDATE TO authenticated USING (true);',
      ),
    ).toEqual([{ kind: 'POLICY_MISSING_WITH_CHECK', name: 't.p_upd' }]);
  });

  it('BP-BLUEPRINT-0081-001 FR-006: a sibling-school deep link and a tenant-stripped caller are denied by the server without echoing the id', () => {
    let body = '';
    try {
      buildAuditSearchWhere(school, { school_id: 'school-zzz' });
    } catch (e) {
      body = JSON.stringify((e as ForbiddenException).getResponse());
      expect(e).toBeInstanceOf(ForbiddenException);
    }
    expect(body).not.toContain('school-zzz');
    expect(() =>
      buildServerScopedPredicate(
        { tenantId: 't-1', organizationIds: ['org-a'], resourceIds: [] },
        { queuedIdentifier: 'forged-1' },
        { requireResource: true },
      ),
    ).toThrow(ForbiddenException);
  });

  it('BP-BLUEPRINT-0083-001 FR-007: with one path class missing the matrix fails, and a complete matrix covers every class for both actors', async () => {
    const partial = await runIsolationMatrix(
      inMemoryProbes(['FILE', 'EVENT', 'JOB']),
      FIXTURE,
    );
    expect(partial.missingPathClasses).toEqual([
      'PROVIDER',
      'OFFLINE',
      'EXPORT',
    ]);
    expect(matrixPassed(partial)).toBe(false);
    const full = await runIsolationMatrix(inMemoryProbes(), FIXTURE);
    expect(matrixPassed(full)).toBe(true);
    expect(new Set(full.cells.map((c) => c.pathClass))).toEqual(
      new Set(ISOLATION_PATH_CLASSES),
    );
  });

  it('BP-PAGE-COMPLETENESS-001 FR-008: page size is capped at 100 and a cursor is opaque and refused for another tenant or query', () => {
    expect(clampPageLimit(101)).toBe(PAGE_LIMIT_MAX);
    expect(PAGE_LIMIT_MAX).toBe(100);
    const cursor = encodeBoundCursor('row-1', binding, NOW + 5000);
    expect(Buffer.from(cursor, 'base64url').toString()).not.toContain('t-1');
    expect(decodeBoundCursor(cursor, binding, NOW)).toBe('row-1');
    expect(
      code(() =>
        decodeBoundCursor(cursor, { ...binding, tenantId: 't-2' }, NOW),
      ),
    ).toBe(ErrorCode.PAGE_CURSOR_INVALID);
    expect(
      code(() =>
        decodeBoundCursor(
          cursor,
          { ...binding, queryDigest: canonicalDigest({ q: 2 }) },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.PAGE_CURSOR_INVALID);
  });

  it('BP-PAGE-COMPLETENESS-001 FR-009: a snapshot whose cohort drifted or expired restarts with a typed 409 and no silent different cohort', () => {
    const snap = { expires_at: new Date(NOW + 1000), cohort_count: 4 };
    expect(() => assertSnapshotStable(snap, 4, NOW)).not.toThrow();
    expect(code(() => assertSnapshotStable(snap, 5, NOW))).toBe(
      ErrorCode.PAGE_SNAPSHOT_EXPIRED,
    );
    expect(code(() => assertSnapshotStable(snap, 4, NOW + 2000))).toBe(
      ErrorCode.PAGE_SNAPSHOT_EXPIRED,
    );
  });

  it('BP-PAGE-COMPLETENESS-001 FR-010: totals are per currency with cohort and as-of stated, and a view/export mismatch is named', () => {
    const rows = [
      { currency: 'KES', amount: '1.10' },
      { currency: 'KES', amount: '2.20' },
      { currency: 'TZS', amount: '500' },
    ];
    const statement = stateCohortTotals({
      cohort: 'open invoices school A',
      asOf: new Date('2026-11-01T00:00:00Z'),
      version: 'v9',
      consistency: 'SNAPSHOT',
      rows,
    });
    expect(statement.totals).toEqual([
      { currency: 'KES', amount: '3.3', row_count: 2 },
      { currency: 'TZS', amount: '500', row_count: 1 },
    ]);
    expect(statement).toMatchObject({
      as_of: '2026-11-01T00:00:00.000Z',
      version: 'v9',
    });
    const exported = totalsByCurrency([rows[0], rows[2]]);
    expect(
      currencyParityMismatches(statement.totals, exported).length,
    ).toBeGreaterThan(0);
    expect(
      currencyParityMismatches(statement.totals, totalsByCurrency(rows)),
    ).toEqual([]);
  });

  it('BP-REPORT-VIEW-001 FR-011: a source change, timeout and estimate are labelled, never a complete exact cohort, and rows are withheld on scope change', () => {
    const facts = {
      consistency: 'SNAPSHOT' as const,
      rowCount: 3,
      cappedAt: null,
      sourceChanged: false,
      scopeChanged: false,
      timedOut: false,
      estimated: false,
      asOf: new Date('2026-11-01T00:00:00Z'),
    };
    expect(labelReport(facts).complete_exact_cohort).toBe(true);
    expect(labelReport({ ...facts, sourceChanged: true })).toMatchObject({
      label: 'SOURCE_CHANGED',
      complete_exact_cohort: false,
    });
    expect(labelReport({ ...facts, timedOut: true }).label).toBe('TIMED_OUT');
    expect(labelReport({ ...facts, estimated: true }).label).toBe('ESTIMATE');
    expect(withholdsRows(labelReport({ ...facts, scopeChanged: true }))).toBe(
      true,
    );
  });

  it('BP-REPORT-VIEW-001 FR-012: a tenant-wide principal without resource authority gets counts only and authority in A and B attributes rows to source school', () => {
    const rows = [
      {
        id: 'r1',
        tenant_id: 't',
        organization_id: 'A',
        currency: 'KES',
        amount: '10',
        detail: { n: 'Zed' },
      },
      {
        id: 'r2',
        tenant_id: 't',
        organization_id: 'B',
        currency: 'UGX',
        amount: '70',
        detail: { n: 'Yan' },
      },
    ];
    const minimal = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A', 'B'],
        resourceAuthorities: ['CLINICAL'],
      },
      'FINANCE',
    );
    expect(minimal.shape).toBe('MINIMUM_AGGREGATE');
    expect(JSON.stringify(minimal)).not.toMatch(/Zed|Yan/);
    const net = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A', 'B'],
        resourceAuthorities: ['FINANCE'],
      },
      'FINANCE',
    );
    if (net.shape !== 'NETWORK') throw new Error('expected NETWORK');
    expect(net.rows.map((r) => r.source_organization_id)).toEqual(['A', 'B']);
    expect(net.totals.map((t) => t.currency)).toEqual(['KES', 'UGX']);
    const noB = projectNetwork(
      rows,
      {
        tenantId: 't',
        authorizedOrganizationIds: ['A'],
        resourceAuthorities: ['FINANCE'],
      },
      'FINANCE',
    );
    if (noB.shape !== 'NETWORK') throw new Error('expected NETWORK');
    expect(noB.rows.some((r) => r.source_organization_id === 'B')).toBe(false);
    expect(noB.totals.some((t) => t.currency === 'UGX')).toBe(false);
    expect(noB.rows.length).toBeLessThan(net.rows.length);
    expect(noB.totals.length).toBeLessThan(net.totals.length);
    expect(JSON.stringify(noB)).not.toContain('Yan');
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-013: purpose, approved scope, approval and expiry are each required and an expired elevation is denied', () => {
    const run = (
      a = ATTEMPT,
      e: typeof COMPLETE_ELEVATION | null = COMPLETE_ELEVATION,
      now = NOW,
    ) => evaluateSupportElevation(a, e, now, true);
    expect(run()).toEqual({ allowed: true });
    expect(run({ ...ATTEMPT, purpose: null })).toMatchObject({
      allowed: false,
      reason: 'PURPOSE_MISMATCH',
    });
    expect(run({ ...ATTEMPT, targetTenantId: 'tenant-z' })).toMatchObject({
      allowed: false,
      reason: 'SCOPE_MISMATCH',
    });
    expect(
      run(ATTEMPT, { ...COMPLETE_ELEVATION, approved_by: null }),
    ).toMatchObject({ allowed: false });
    expect(
      run(
        ATTEMPT,
        COMPLETE_ELEVATION,
        COMPLETE_ELEVATION.expires_at.getTime() + 1,
      ),
    ).toMatchObject({ allowed: false });
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 FR-014: with the shipped default the complete approved elevation is still refused as ROW_DISABLED', () => {
    expect(evaluateSupportElevation(ATTEMPT, COMPLETE_ELEVATION, NOW)).toEqual({
      allowed: false,
      reason: 'ROW_DISABLED',
    });
  });
});
