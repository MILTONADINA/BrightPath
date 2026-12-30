import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCataloguedOperations,
  assertNoDutyConflict,
  assertWithinCeiling,
  authorityStamp,
  grantKey,
  deriveDelegableSet,
  requestDigest,
  type DelegableOperation,
  type DelegableSet,
  type GrantShape,
} from './principal-capabilities.helper';
import { type GrantRecord } from './principal-grant.store';

const AT = new Date('2026-06-01T00:00:00Z');
const grant = (over: Partial<GrantRecord> = {}): GrantRecord => ({
  id: 'g1',
  tenant_id: 't1',
  scope_kind: 'SCHOOL',
  organization_id: 'o1',
  principal_id: 'p1',
  operations: ['access.grant.issue', 'access.grant.read'],
  purposes: ['p'],
  forbidden_purposes: ['f'],
  delegable: true,
  mfa_condition: 'NONE',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  status: 'ACTIVE',
  version: 1,
  parent_grant_id: null,
  granted_by: 'x',
  intent_id: 'i',
  request_digest: 'd',
  grant_key: 'k',
  created_at: AT,
  ...over,
});
const shape = (over: Partial<GrantShape> = {}): GrantShape => ({
  scope_kind: 'SCHOOL',
  organization_id: 'o1',
  operations: ['access.grant.read'],
  purposes: [],
  forbidden_purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  effective_from: AT,
  effective_to: null,
  ...over,
});
const source = (
  over: Partial<DelegableOperation> = {},
): DelegableOperation => ({
  operationId: 'access.grant.read',
  scopeKind: 'SCHOOL',
  organizationId: 'o1',
  forbiddenPurposes: [],
  purposes: [],
  effectiveTo: null,
  mfaCondition: 'NONE',
  grantId: 'g1',
  ...over,
});
const set = (ops: DelegableOperation[], canIssue = true): DelegableSet => ({
  canIssue,
  scopeKind: 'SCHOOL',
  organizationId: 'o1',
  operations: ops,
  authorityStamp: 's',
});
const code = (fn: () => void): unknown => {
  try {
    fn();
  } catch (e) {
    return (e as DomainException).getResponse
      ? JSON.stringify((e as DomainException).getResponse())
      : e;
  }
  return null;
};

describe('principal-capabilities.helper coverage', () => {
  it('grantKey ignores operation order and differs by principal; authorityStamp tracks versions', () => {
    const a = grantKey('p1', shape({ operations: ['b', 'a'] }));
    expect(a).toBe(grantKey('p1', shape({ operations: ['a', 'b'] })));
    expect(a).not.toBe(grantKey('p2', shape({ operations: ['a', 'b'] })));
    expect(authorityStamp([grant()])).not.toBe(
      authorityStamp([grant({ version: 2 })]),
    );
  });

  it('requestDigest is canonical across key order, dates, nulls and arrays', () => {
    const a = requestDigest({
      b: [new Date('2026-01-01T00:00:00Z'), undefined],
      a: 1,
    });
    const b = requestDigest({
      a: 1,
      b: [new Date('2026-01-01T00:00:00Z'), null],
    });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('deriveDelegableSet denies without issue authority and lists delegable ops with one', () => {
    const input = {
      tenantId: 't1',
      grantorId: 'p1',
      scopeKind: 'SCHOOL' as const,
      organizationId: 'o1',
      at: AT,
      mfaVerified: true,
    };
    const denied = deriveDelegableSet([], input);
    expect(denied).toMatchObject({ canIssue: false, operations: [] });
    const issuer = grant({
      id: 'g0',
      operations: ['access.grant.issue'],
      purposes: [],
      delegable: false,
    });
    const ok = deriveDelegableSet(
      [issuer, grant({ operations: ['access.grant.read'] })],
      input,
    );
    expect(ok.canIssue).toBe(true);
    const read = ok.operations.find(
      (o) => o.operationId === 'access.grant.read',
    );
    expect(read).toMatchObject({
      grantId: 'g1',
      purposes: ['p'],
      forbiddenPurposes: ['f'],
    });
    const nonDelegable = deriveDelegableSet(
      [issuer, grant({ delegable: false, operations: ['access.grant.read'] })],
      input,
    );
    expect(nonDelegable.operations).toEqual([]);
  });

  it('assertWithinCeiling refuses no authority, inverted window, and uncovered ops', () => {
    expect(code(() => assertWithinCeiling(set([], false), shape()))).toContain(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
    expect(
      code(() =>
        assertWithinCeiling(
          set([source()]),
          shape({ effective_to: new Date('2026-05-01T00:00:00Z') }),
        ),
      ),
    ).toContain(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(code(() => assertWithinCeiling(set([]), shape()))).toContain(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });

  it('assertWithinCeiling enforces mfa, forbidden purposes, purposes and expiry', () => {
    const tooWide = (src: DelegableOperation, s: GrantShape) =>
      code(() => assertWithinCeiling(set([src]), s));
    const CEIL = ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED;
    expect(tooWide(source({ mfaCondition: 'REQUIRED' }), shape())).toContain(
      CEIL,
    );
    expect(tooWide(source({ forbiddenPurposes: ['f'] }), shape())).toContain(
      CEIL,
    );
    expect(tooWide(source({ purposes: ['p'] }), shape())).toContain(CEIL);
    expect(
      tooWide(source({ purposes: ['p'] }), shape({ purposes: ['q'] })),
    ).toContain(CEIL);
    const exp = new Date('2026-12-01T00:00:00Z');
    expect(tooWide(source({ effectiveTo: exp }), shape())).toContain(CEIL);
    expect(
      tooWide(
        source({ effectiveTo: exp }),
        shape({ effective_to: new Date('2027-01-01T00:00:00Z') }),
      ),
    ).toContain(CEIL);
    expect(
      tooWide(
        source({
          mfaCondition: 'REQUIRED',
          forbiddenPurposes: ['f'],
          purposes: ['p'],
          effectiveTo: exp,
        }),
        shape({
          mfa_condition: 'REQUIRED',
          forbidden_purposes: ['f'],
          purposes: ['p'],
          effective_to: new Date('2026-11-01T00:00:00Z'),
        }),
      ),
    ).toBeNull();
  });

  it('assertNoDutyConflict only refuses pairs touched by the request', () => {
    const conflicts = [{ operation_a: 'a', operation_b: 'b' }];
    expect(code(() => assertNoDutyConflict(conflicts, ['a'], ['b']))).toContain(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    );
    expect(
      code(() => assertNoDutyConflict(conflicts, ['a', 'b'], ['c'])),
    ).toBeNull();
    expect(code(() => assertNoDutyConflict(conflicts, [], ['a']))).toBeNull();
  });

  it('assertCataloguedOperations refuses unknown operation ids', () => {
    expect(
      code(() => assertCataloguedOperations(['access.grant.read'])),
    ).toBeNull();
    expect(code(() => assertCataloguedOperations(['nope.x']))).toContain(
      ErrorCode.ACCESS_OPERATION_UNKNOWN,
    );
  });
});
