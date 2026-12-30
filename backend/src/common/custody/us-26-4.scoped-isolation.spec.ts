/**
 * Feature 26 US-26.4 — Scoped backend data stays isolated despite the
 * service-role RLS bypass. Acceptance scenario BP-BLUEPRINT-0011-AC-001:
 * remove each predicate separately from a read, a count and a write; the
 * two-tenant sibling-school fixture detects the disclosure or effect in every
 * case, and an unclassified global query refuses (FR-005 + FR-006).
 */
import { DomainException } from '../errors';
import {
  AUTHORIZED_ROW_KEY,
  AUTHORIZED_SCOPE,
  RESOURCE_X,
  SCHOOL_1,
  TENANT_A,
  TENANT_B,
  buildFixtureActors,
  buildTwoTenantSiblingSchoolRows,
  fixtureCount,
  fixtureRead,
  fixtureWrite,
  outOfScopeKeys,
} from '../fixtures/two-tenant-sibling-school.fixture';
import {
  GlobalQueryCatalogue,
  GlobalQueryClass,
} from './global-query-catalogue';
import {
  ScopedOperation,
  assertScopedOrClassified,
  defaultScopeContract,
} from './scope-predicate.policy';

const OP = 'fixture.resource.records';
const contract = defaultScopeContract(OP, 'resource_id');
const scopeOf = (actor: { tenantId: string; schoolId: string }) => ({
  tenantId: actor.tenantId,
  schoolId: actor.schoolId,
  resourceId: RESOURCE_X,
});
const fullWhere = () => ({
  tenant_id: TENANT_A,
  organization_id: SCHOOL_1,
  resource_id: RESOURCE_X,
});
const catalogue = new GlobalQueryCatalogue([
  {
    operationId: 'platform.tenants.list',
    queryClass: GlobalQueryClass.CONTROL_PLANE,
    authorization: 'PlatformOperatorGuard',
    scopeDerivation: 'operator principal only',
  },
]);

describe('US-26.4 BP-BLUEPRINT-0011-AC-001 scoped isolation under RLS bypass', () => {
  it('the fixture has two tenants with sibling schools whose identifiers collide', () => {
    const rows = buildTwoTenantSiblingSchoolRows();
    expect(rows).toHaveLength(8);
    expect(new Set(rows.map((r) => r.tenant_id))).toEqual(
      new Set([TENANT_A, TENANT_B]),
    );
    expect(
      rows.filter(
        (r) => r.organization_id === SCHOOL_1 && r.resource_id === RESOURCE_X,
      ),
    ).toHaveLength(2);
  });

  it.each([
    ['READ', 'tenant_id'],
    ['READ', 'organization_id'],
    ['READ', 'resource_id'],
    ['COUNT', 'tenant_id'],
    ['COUNT', 'organization_id'],
    ['COUNT', 'resource_id'],
    ['WRITE', 'tenant_id'],
    ['WRITE', 'organization_id'],
    ['WRITE', 'resource_id'],
  ] as const)(
    '%s without %s: the fixture sees the widening and the gate refuses',
    (kind, field) => {
      const rows = buildTwoTenantSiblingSchoolRows();
      const where: Record<string, unknown> = fullWhere();
      delete where[field];
      const widened =
        kind === 'READ'
          ? outOfScopeKeys(fixtureRead(rows, where)).length > 0
          : kind === 'COUNT'
            ? fixtureCount(rows, where) > 1
            : outOfScopeKeys(fixtureWrite(rows, where, { value: 'x' }).affected)
                .length > 0;
      expect(widened).toBe(true);
      const op: ScopedOperation =
        kind === 'WRITE'
          ? { kind, where, data: { value: 'x' } }
          : { kind, where };
      expect(() =>
        assertScopedOrClassified(OP, contract, AUTHORIZED_SCOPE, op, catalogue),
      ).toThrow(DomainException);
    },
  );

  it('the fully predicated operation passes and touches only the authorized row', () => {
    const rows = buildTwoTenantSiblingSchoolRows();
    expect(() =>
      assertScopedOrClassified(
        OP,
        contract,
        AUTHORIZED_SCOPE,
        { kind: 'READ', where: fullWhere() },
        catalogue,
      ),
    ).not.toThrow();
    expect(fixtureRead(rows, fullWhere())).toEqual([AUTHORIZED_ROW_KEY]);
  });

  it("a cross-tenant actor cannot reuse the authorized actor's predicates", () => {
    const { CROSS_TENANT } = buildFixtureActors();
    expect(() =>
      assertScopedOrClassified(
        OP,
        contract,
        scopeOf(CROSS_TENANT),
        { kind: 'READ', where: fullWhere() },
        catalogue,
      ),
    ).toThrow(DomainException);
  });

  it('an unclassified global query (no scope contract) refuses', () => {
    expect(() =>
      assertScopedOrClassified(
        'students.list.all',
        null,
        null,
        { kind: 'READ', where: {} },
        catalogue,
      ),
    ).toThrow(DomainException);
  });

  it('a classified control-plane query is allowed only under its class', () => {
    expect(() =>
      assertScopedOrClassified(
        'platform.tenants.list',
        null,
        null,
        { kind: 'READ', where: {} },
        catalogue,
      ),
    ).not.toThrow();
    expect(() =>
      assertScopedOrClassified(
        'platform.tenants.list',
        null,
        null,
        { kind: 'READ', where: {} },
        catalogue,
        GlobalQueryClass.PUBLIC,
      ),
    ).toThrow(DomainException);
  });

  it('a scope contract for another operation is refused', () => {
    expect(() =>
      assertScopedOrClassified(
        'other.op',
        contract,
        AUTHORIZED_SCOPE,
        { kind: 'READ', where: fullWhere() },
        catalogue,
      ),
    ).toThrow(DomainException);
  });
});
