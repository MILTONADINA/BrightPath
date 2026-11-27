/**
 * Feature 26 FR-005 (BP-BLUEPRINT-0011-001) — BP-BLUEPRINT-0011-AC-001.
 *
 * Remove the tenant, the school and the resource predicate separately from a
 * read, a count and a write (9 cases). In every case:
 *   1. the two-tenant sibling-school fixture observes disclosure (read/count)
 *      or effect (write) outside the authorized scope, proving the fixture
 *      can detect the omission; and
 *   2. scope-predicate.policy refuses the mutated clause before it runs,
 *      naming the removed dimension.
 */
import { DomainException } from '../errors';
import {
  AUTHORIZED_ROW_KEY,
  AUTHORIZED_SCOPE,
  buildTwoTenantSiblingSchoolRows,
  fixtureCount,
  fixtureRead,
  fixtureWrite,
  outOfScopeKeys,
} from '../fixtures/two-tenant-sibling-school.fixture';
import {
  ScopeContract,
  ScopeDimension,
  ScopedOperationKind,
  assertScopePredicates,
  defaultScopeContract,
  scopePredicateDefects,
} from './scope-predicate.policy';

const contract: ScopeContract = defaultScopeContract(
  'fixture.resource.records',
  'resource_id',
);
const expected = { ...AUTHORIZED_SCOPE };
const fullWhere = (): Record<string, unknown> => ({
  tenant_id: AUTHORIZED_SCOPE.tenantId,
  organization_id: AUTHORIZED_SCOPE.schoolId,
  resource_id: AUTHORIZED_SCOPE.resourceId,
});
const FIELD: Record<ScopeDimension, string> = {
  TENANT: 'tenant_id',
  SCHOOL: 'organization_id',
  RESOURCE: 'resource_id',
};
const without = (dim: ScopeDimension): Record<string, unknown> => {
  const w = fullWhere();
  delete w[FIELD[dim]];
  return w;
};

describe('FR-005 BP-BLUEPRINT-0011-AC-001 baseline', () => {
  const rows = buildTwoTenantSiblingSchoolRows();

  it('the fully predicated read, count and write stay inside the authorized row', () => {
    expect(fixtureRead(rows, fullWhere())).toEqual([AUTHORIZED_ROW_KEY]);
    expect(fixtureCount(rows, fullWhere())).toBe(1);
    expect(
      fixtureWrite(rows, fullWhere(), { value: 'changed' }).affected,
    ).toEqual([AUTHORIZED_ROW_KEY]);
  });

  it.each<ScopedOperationKind>(['READ', 'COUNT', 'WRITE'])(
    'the policy accepts the fully predicated %s',
    (kind) => {
      const op =
        kind === 'WRITE'
          ? { kind, where: fullWhere(), data: { value: 'changed' } }
          : { kind, where: fullWhere() };
      expect(scopePredicateDefects(contract, expected, op)).toEqual([]);
      expect(() => assertScopePredicates(contract, expected, op)).not.toThrow();
    },
  );
});

describe('FR-005 BP-BLUEPRINT-0011-AC-001: remove each predicate separately (9 cases)', () => {
  const cases: [ScopedOperationKind, ScopeDimension][] = [];
  for (const kind of ['READ', 'COUNT', 'WRITE'] as const) {
    for (const dim of ['TENANT', 'SCHOOL', 'RESOURCE'] as const)
      cases.push([kind, dim]);
  }

  it.each(cases)(
    '%s without the %s predicate is detected and refused',
    (kind, dim) => {
      const rows = buildTwoTenantSiblingSchoolRows();
      const where = without(dim);

      // 1. The fixture detects the disclosure or effect.
      if (kind === 'READ') {
        const leaked = outOfScopeKeys(fixtureRead(rows, where));
        expect(leaked.length).toBeGreaterThan(0);
      } else if (kind === 'COUNT') {
        expect(fixtureCount(rows, where)).toBeGreaterThan(
          fixtureCount(rows, fullWhere()),
        );
      } else {
        const { affected, after } = fixtureWrite(rows, where, {
          value: 'changed',
        });
        expect(outOfScopeKeys(affected).length).toBeGreaterThan(0);
        const foreignChanged = after.filter(
          (r) => r.row_key !== AUTHORIZED_ROW_KEY && r.value === 'changed',
        );
        expect(foreignChanged.length).toBeGreaterThan(0);
      }

      // 2. The policy refuses before execution, naming the removed dimension.
      const op =
        kind === 'WRITE'
          ? { kind, where, data: { value: 'changed' } }
          : { kind, where };
      expect(scopePredicateDefects(contract, expected, op)).toEqual([
        { dimension: dim, reason: 'PREDICATE_MISSING' },
      ]);
      expect(() => assertScopePredicates(contract, expected, op)).toThrow(
        DomainException,
      );
    },
  );
});

describe('FR-005 predicates that do not prove scope', () => {
  it('a predicate only inside OR does not count', () => {
    const where = {
      organization_id: AUTHORIZED_SCOPE.schoolId,
      resource_id: AUTHORIZED_SCOPE.resourceId,
      OR: [{ tenant_id: AUTHORIZED_SCOPE.tenantId }, { tenant_id: 'tenant-b' }],
    };
    expect(
      scopePredicateDefects(contract, expected, { kind: 'READ', where }),
    ).toEqual([{ dimension: 'TENANT', reason: 'PREDICATE_MISSING' }]);
  });

  it('a predicate inside a top-level AND counts', () => {
    const where = {
      AND: [
        { tenant_id: AUTHORIZED_SCOPE.tenantId },
        { organization_id: { equals: AUTHORIZED_SCOPE.schoolId } },
      ],
      resource_id: AUTHORIZED_SCOPE.resourceId,
    };
    expect(
      scopePredicateDefects(contract, expected, { kind: 'COUNT', where }),
    ).toEqual([]);
  });

  it('an `in` filter or a caller-selected other tenant is refused', () => {
    expect(
      scopePredicateDefects(contract, expected, {
        kind: 'READ',
        where: { ...fullWhere(), tenant_id: { in: ['tenant-a', 'tenant-b'] } },
      }),
    ).toEqual([{ dimension: 'TENANT', reason: 'PREDICATE_NOT_EQUALITY' }]);
    expect(
      scopePredicateDefects(contract, expected, {
        kind: 'READ',
        where: { ...fullWhere(), tenant_id: 'tenant-b' },
      }),
    ).toEqual([{ dimension: 'TENANT', reason: 'PREDICATE_MISMATCH' }]);
  });

  it('an update may not move a row into another school', () => {
    expect(
      scopePredicateDefects(contract, expected, {
        kind: 'WRITE',
        where: fullWhere(),
        data: { organization_id: 'school-2' },
      }),
    ).toEqual([{ dimension: 'SCHOOL', reason: 'SCOPE_REASSIGNED' }]);
  });

  it('a create must carry every scope in data with the derived value', () => {
    expect(
      scopePredicateDefects(contract, expected, {
        kind: 'WRITE',
        data: { tenant_id: 'tenant-a', resource_id: 'resource-x', value: 'v' },
      }),
    ).toEqual([{ dimension: 'SCHOOL', reason: 'PREDICATE_MISSING' }]);
  });

  it('a read without any where clause refuses every dimension', () => {
    expect(
      scopePredicateDefects(contract, expected, { kind: 'READ' }),
    ).toHaveLength(3);
  });

  it('the refusal carries reason classes but no scope identifiers', () => {
    try {
      assertScopePredicates(contract, expected, {
        kind: 'READ',
        where: without('TENANT'),
      });
      throw new Error('expected refusal');
    } catch (e) {
      const body = JSON.stringify((e as DomainException).getResponse());
      expect(body).toContain('TENANT:PREDICATE_MISSING');
      expect(body).not.toContain('tenant-a');
      expect(body).not.toContain('school-1');
      expect(body).not.toContain('resource-x');
    }
  });
});
