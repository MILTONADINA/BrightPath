/**
 * FR-003 / BP-BLUEPRINT-0031-AC-001: use a valid foreign UUID, null scope or
 * forged global class; the backend denies outside scope before disclosure.
 * The independent subject-to-RLS proof is
 * supabase/tests/domain-persistence/FR-007.rls-non-bypass.sql.
 */
import {
  CLOSED_CATALOGUE_CLASSES,
  evaluateScopedAccess,
  type ScopedPrincipal,
  type ScopedRow,
} from '../graph-domain-persistence-policy-helper';
import { discloseInScope } from './scoped-disclosure-helper';

const TENANT_A = '7b0f8a7e-2c5d-4c1e-9a43-1f2d3c4b5a61';
const TENANT_B = 'c3e1d2f4-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const SCHOOL_A1 = '0e9d8c7b-6a5f-4e3d-9c2b-1a0f9e8d7c6b';
const SCHOOL_A2 = '5f4e3d2c-1b0a-4f9e-8d7c-6b5a4f3e2d1c';

const principal: ScopedPrincipal = {
  tenantId: TENANT_A,
  organizationIds: [SCHOOL_A1],
};
const ownRow: ScopedRow = { tenantId: TENANT_A, organizationId: SCHOOL_A1 };

describe('FR-003 isolation denial before disclosure', () => {
  it('positive control: the principal reads its own tenant and granted school', () => {
    expect(evaluateScopedAccess(principal, ownRow, true)).toBe('ALLOW');
    expect(evaluateScopedAccess(principal, { tenantId: TENANT_A }, false)).toBe(
      'ALLOW',
    );
  });

  it('denies a valid UUID that belongs to another tenant', () => {
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: TENANT_B, organizationId: SCHOOL_A1 },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(evaluateScopedAccess(principal, { tenantId: TENANT_B }, false)).toBe(
      'DENY_OPAQUE',
    );
    // The same UUID in another letter case is not silently equated.
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: TENANT_A.toUpperCase() },
        false,
      ),
    ).toBe('DENY_OPAQUE');
  });

  it('denies a null or missing tenant scope on either side; null is never a wildcard', () => {
    for (const tenantId of [null, undefined, '']) {
      expect(
        evaluateScopedAccess(
          { tenantId, organizationIds: [SCHOOL_A1] },
          ownRow,
          true,
        ),
      ).toBe('DENY_OPAQUE');
      expect(
        evaluateScopedAccess(
          principal,
          { tenantId, organizationId: SCHOOL_A1 },
          true,
        ),
      ).toBe('DENY_OPAQUE');
      expect(
        evaluateScopedAccess(
          { tenantId, organizationIds: [] },
          { tenantId },
          false,
        ),
      ).toBe('DENY_OPAQUE');
    }
  });

  it('denies a null school on a school-scoped row and a school outside the grants', () => {
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: TENANT_A, organizationId: null },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(evaluateScopedAccess(principal, { tenantId: TENANT_A }, true)).toBe(
      'DENY_OPAQUE',
    );
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: TENANT_A, organizationId: SCHOOL_A2 },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(
      evaluateScopedAccess(
        { tenantId: TENANT_A, organizationIds: [] },
        ownRow,
        true,
      ),
    ).toBe('DENY_OPAQUE');
  });

  it('denies a forged closed catalogue class on a tenant route even when the tenant matches', () => {
    expect(Array.from(CLOSED_CATALOGUE_CLASSES).length).toBeGreaterThan(0);
    for (const scopeClass of CLOSED_CATALOGUE_CLASSES) {
      expect(
        evaluateScopedAccess(principal, { ...ownRow, scopeClass }, true),
      ).toBe('DENY_OPAQUE');
      expect(
        evaluateScopedAccess(principal, { ...ownRow, scopeClass }, false),
      ).toBe('DENY_OPAQUE');
    }
  });

  it('a made-up global class never widens access to another tenant', () => {
    for (const scopeClass of [
      'GLOBAL',
      'PLATFORM',
      '*',
      'control_plane',
      'ALL_TENANTS',
    ]) {
      expect(
        evaluateScopedAccess(
          principal,
          { tenantId: TENANT_B, organizationId: SCHOOL_A1, scopeClass },
          true,
        ),
      ).toBe('DENY_OPAQUE');
      expect(
        evaluateScopedAccess(principal, { tenantId: null, scopeClass }, false),
      ).toBe('DENY_OPAQUE');
    }
  });

  it('the denial is opaque and the row is never projected for a denied or missing row', () => {
    const project = jest.fn((row: ScopedRow & { secret: string }) => ({
      secret: row.secret,
    }));
    const foreign = discloseInScope(
      principal,
      { tenantId: TENANT_B, organizationId: SCHOOL_A1, secret: 'b' },
      true,
      project,
    );
    const nullScope = discloseInScope(
      principal,
      { tenantId: null, organizationId: SCHOOL_A1, secret: 'n' },
      true,
      project,
    );
    const forged = discloseInScope(
      principal,
      { ...ownRow, scopeClass: 'CONTROL_PLANE', secret: 'f' },
      true,
      project,
    );
    const missing = discloseInScope(principal, null, true, project);
    expect(project).not.toHaveBeenCalled();
    for (const result of [foreign, nullScope, forged]) {
      expect(result).toEqual(missing);
      expect(JSON.stringify(result)).not.toMatch(
        /secret|"b"|"n"|"f"|[0-9a-f]{8}-/,
      );
    }
    expect(missing).toEqual({ disclosed: false });
  });

  it('discloses the projection only after the scope check allows it', () => {
    const project = jest.fn((row: ScopedRow & { secret: string }) => ({
      secret: row.secret,
    }));
    expect(
      discloseInScope(principal, { ...ownRow, secret: 'mine' }, true, project),
    ).toEqual({
      disclosed: true,
      value: { secret: 'mine' },
    });
    expect(project).toHaveBeenCalledTimes(1);
  });
});
