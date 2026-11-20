import { DomainException } from '../errors';
import {
  AUTHORIZED_ROW_KEY,
  AUTHORIZED_SCOPE,
  RESOURCE_X,
  SCHOOL_1,
  SCHOOL_2,
  TENANT_A,
  TENANT_B,
  buildTwoTenantSiblingSchoolRows,
  fixtureCount,
  fixtureRead,
  outOfScopeKeys,
} from '../fixtures/two-tenant-sibling-school.fixture';
import {
  GlobalQueryCatalogue,
  GlobalQueryClass,
  GLOBAL_QUERY_CATALOGUE,
} from './global-query-catalogue';
import {
  assertScopedOrClassified,
  defaultScopeContract,
  scopePredicateDefects,
  type ScopedOperation,
} from './scope-predicate.policy';

/** Credited proofs for BP-BLUEPRINT-0011-001 (one title per row). */
const OP = 'credit.records';
const contract = defaultScopeContract(OP, 'resource_id');
const expected = { ...AUTHORIZED_SCOPE };
const full = () => ({
  tenant_id: TENANT_A,
  organization_id: SCHOOL_1,
  resource_id: RESOURCE_X,
});

describe('BP-BLUEPRINT-0011-001 scoped isolation credited rows', () => {
  it('BP-BLUEPRINT-0011-001 FR-005: dropping the school predicate leaks the sibling school and is refused naming SCHOOL', () => {
    const rows = buildTwoTenantSiblingSchoolRows();
    expect(fixtureRead(rows, full())).toEqual([AUTHORIZED_ROW_KEY]);
    const { organization_id: _dropped, ...noSchool } = full();
    expect(outOfScopeKeys(fixtureRead(rows, noSchool)).length).toBeGreaterThan(
      0,
    );
    expect(fixtureCount(rows, noSchool)).toBeGreaterThan(1);
    expect(
      scopePredicateDefects(contract, expected, {
        kind: 'READ',
        where: noSchool,
      }),
    ).toEqual([{ dimension: 'SCHOOL', reason: 'PREDICATE_MISSING' }]);
    // A caller-chosen sibling school is a mismatch, not an accepted predicate.
    const sibling: ScopedOperation = {
      kind: 'COUNT',
      where: { ...full(), organization_id: SCHOOL_2 },
    };
    expect(scopePredicateDefects(contract, expected, sibling)).toEqual([
      { dimension: 'SCHOOL', reason: 'PREDICATE_MISMATCH' },
    ]);
    expect(
      scopePredicateDefects(contract, expected, {
        kind: 'READ',
        where: full(),
      }),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0011-001 FR-006: an unclassified global query refuses and a wrong-class registration refuses too', () => {
    const catalogue = new GlobalQueryCatalogue([
      {
        operationId: 'credit.platform.list',
        queryClass: GlobalQueryClass.CONTROL_PLANE,
        authorization: 'OperatorGuard',
        scopeDerivation: 'operator principal',
      },
    ]);
    const op: ScopedOperation = { kind: 'READ', where: {} };
    expect(() =>
      assertScopedOrClassified(
        'credit.platform.list',
        null,
        null,
        op,
        catalogue,
      ),
    ).not.toThrow();
    expect(() =>
      assertScopedOrClassified('credit.unknown', null, null, op, catalogue),
    ).toThrow(DomainException);
    expect(() =>
      assertScopedOrClassified(
        'credit.platform.list',
        null,
        null,
        op,
        catalogue,
        GlobalQueryClass.PUBLIC,
      ),
    ).toThrow(DomainException);
    expect(
      GLOBAL_QUERY_CATALOGUE.classify('credit.never.registered'),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0011-001 US-26.4: a foreign-tenant actor with an identical school and resource id is refused and cannot read the authorized row', () => {
    const rows = buildTwoTenantSiblingSchoolRows();
    const foreign = {
      tenant_id: TENANT_B,
      organization_id: SCHOOL_1,
      resource_id: RESOURCE_X,
    };
    expect(fixtureRead(rows, foreign)).not.toContain(AUTHORIZED_ROW_KEY);
    const op: ScopedOperation = { kind: 'READ', where: foreign };
    expect(scopePredicateDefects(contract, expected, op)).toEqual([
      { dimension: 'TENANT', reason: 'PREDICATE_MISMATCH' },
    ]);
    let thrown: unknown;
    try {
      assertScopedOrClassified(OP, contract, expected, op);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect(
      JSON.stringify((thrown as DomainException).getResponse()),
    ).not.toContain(TENANT_B);
    expect(() =>
      assertScopedOrClassified(OP, contract, expected, {
        kind: 'READ',
        where: full(),
      }),
    ).not.toThrow();
  });
});
