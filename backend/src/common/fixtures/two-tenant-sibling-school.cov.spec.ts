import {
  AUTHORIZED_ROW_KEY,
  AUTHORIZED_SCOPE,
  buildTwoTenantSiblingSchoolRows,
  fixtureRead,
  outOfScopeKeys,
  RESOURCE_X,
  rowMatchesWhere,
  SCHOOL_1,
  SCHOOL_2,
  TENANT_A,
  TENANT_B,
} from './two-tenant-sibling-school.fixture';
import {
  defaultScopeContract,
  scopePredicateDefects,
} from '../custody/scope-predicate.policy';

describe('two-tenant sibling-school fixture evaluator coverage gaps', () => {
  const rows = buildTwoTenantSiblingSchoolRows();
  const row = rows.find((r) => r.tenant_id === TENANT_A) ?? rows[0];
  const key = Object.keys(row)[0];
  const value: unknown = Reflect.get(row, key);

  it('ignores undefined filters and evaluates equals wrappers', () => {
    expect(rowMatchesWhere(row, { [key]: undefined })).toBe(true);
    expect(rowMatchesWhere(row, { [key]: { equals: value } })).toBe(true);
    expect(rowMatchesWhere(row, { [key]: { equals: 'nope' } })).toBe(false);
  });

  it('evaluates AND given as an array or a single object', () => {
    expect(rowMatchesWhere(row, { AND: [{ [key]: value }] })).toBe(true);
    expect(rowMatchesWhere(row, { AND: { [key]: value } })).toBe(true);
    expect(rowMatchesWhere(row, { AND: [{ [key]: 'nope' }] })).toBe(false);
    expect(rowMatchesWhere(row, { AND: ['not-an-object'] })).toBe(false);
  });

  it('refuses filters it cannot evaluate rather than guessing', () => {
    expect(() => rowMatchesWhere(row, { OR: [] })).toThrow('OR/NOT');
    expect(() => rowMatchesWhere(row, { NOT: {} })).toThrow('OR/NOT');
    expect(() => rowMatchesWhere(row, { missing_col: 'x' })).toThrow(
      'unknown field missing_col',
    );
    expect(() => rowMatchesWhere(row, { [key]: { in: [value] } })).toThrow(
      'only equality',
    );
    expect(() =>
      rowMatchesWhere(row, { [key]: { equals: 1, other: 2 } }),
    ).toThrow('only equality');
    expect(() => rowMatchesWhere(row, { [key]: null })).toThrow(
      'only equality',
    );
  });

  it('keeps the two tenants distinct', () => {
    expect(TENANT_A).not.toBe(TENANT_B);
    expect(SCHOOL_1).toBeTruthy();
  });
});

/**
 * The fixture exists to make a missing scope predicate observable for
 * custody/scope-predicate.policy.ts. It is only trustworthy while its evaluator
 * accepts exactly what that policy accepts as proof of scope: if the policy
 * starts accepting a shape the fixture still refuses (or the reverse), every
 * suite built on the fixture tests a different rule from the product.
 */
describe('two-tenant sibling-school fixture mirrors the product scope-predicate policy', () => {
  const rows = buildTwoTenantSiblingSchoolRows();
  const contract = defaultScopeContract('fixture.read', 'resource_id');
  const expected = AUTHORIZED_SCOPE;
  const full = {
    tenant_id: TENANT_A,
    organization_id: SCHOOL_1,
    resource_id: RESOURCE_X,
  };
  const without = (field: keyof typeof full) =>
    Object.fromEntries(Object.entries(full).filter(([k]) => k !== field));

  type Case = [name: string, where: Record<string, unknown>];
  const cases: Case[] = [
    ['every predicate at the top level', full],
    [
      'equals wrappers',
      {
        tenant_id: { equals: TENANT_A },
        organization_id: { equals: SCHOOL_1 },
        resource_id: RESOURCE_X,
      },
    ],
    [
      'an equals wrapper with an undefined sibling key',
      { ...full, tenant_id: { equals: TENANT_A, mode: undefined } },
    ],
    [
      'AND array',
      {
        tenant_id: TENANT_A,
        AND: [{ organization_id: SCHOOL_1 }, { resource_id: RESOURCE_X }],
      },
    ],
    ['AND object', { AND: full }],
    ['an extra non-scope field', { ...full, value: 'original' }],
    ['tenant predicate missing', without('tenant_id')],
    ['school predicate missing', without('organization_id')],
    ['resource predicate missing', without('resource_id')],
    ['cross-tenant value', { ...full, tenant_id: TENANT_B }],
    ['sibling-school value', { ...full, organization_id: SCHOOL_2 }],
    [
      'tenant only inside OR',
      {
        organization_id: SCHOOL_1,
        resource_id: RESOURCE_X,
        OR: [{ tenant_id: TENANT_A }],
      },
    ],
    [
      'school only inside NOT',
      {
        tenant_id: TENANT_A,
        resource_id: RESOURCE_X,
        NOT: { organization_id: SCHOOL_2 },
      },
    ],
    ['tenant as an in-list', { ...full, tenant_id: { in: [TENANT_A] } }],
    [
      'school as a null equality',
      { ...full, organization_id: { equals: null } },
    ],
    ['no where clause at all', {}],
  ];

  /** What the fixture says a read with `where` discloses, or that it refuses. */
  const fixtureVerdict = (
    where: Record<string, unknown>,
  ): 'EXACT' | 'WIDENED_OR_WRONG' | 'REFUSED' => {
    let keys: string[];
    try {
      keys = fixtureRead(rows, where);
    } catch {
      return 'REFUSED';
    }
    return keys.length === 1 &&
      keys[0] === AUTHORIZED_ROW_KEY &&
      outOfScopeKeys(keys).length === 0
      ? 'EXACT'
      : 'WIDENED_OR_WRONG';
  };

  it('uses the columns the product default scope contract predicates', () => {
    for (const field of [
      contract.tenantField,
      contract.schoolField,
      contract.resourceField,
    ]) {
      expect(
        rows.every((r) =>
          Object.prototype.hasOwnProperty.call(r, field as string),
        ),
      ).toBe(true);
    }
  });

  it.each(cases)('agrees with the policy on %s', (_name, where) => {
    const policyAccepts =
      scopePredicateDefects(contract, expected, { kind: 'READ', where })
        .length === 0;
    expect(fixtureVerdict(where) === 'EXACT').toBe(policyAccepts);
  });

  it('turns every predicate the policy reports missing into an observable widening', () => {
    const fields = Object.keys(full) as (keyof typeof full)[];
    // The loop below proves nothing if it never runs.
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) {
      const where = without(field);
      const defects = scopePredicateDefects(contract, expected, {
        kind: 'READ',
        where,
      });
      expect(defects.map((d) => d.reason)).toEqual(['PREDICATE_MISSING']);
      expect(outOfScopeKeys(fixtureRead(rows, where)).length).toBeGreaterThan(
        0,
      );
    }
  });

  it('refuses every operator the policy classifies as not an equality', () => {
    const where = { ...full, tenant_id: { in: [TENANT_A] } };
    const defects = scopePredicateDefects(contract, expected, {
      kind: 'READ',
      where,
    });
    expect(defects.map((d) => d.reason)).toEqual(['PREDICATE_NOT_EQUALITY']);
    expect(fixtureVerdict(where)).toBe('REFUSED');
  });
});
