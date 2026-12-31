import type { QueryResultRow } from 'pg';
import type { BillingSql } from './billing-database';
import { SchoolCountryBillingScope } from './billing-school-country.adapter';
import { scope } from './billing-period.spec-helper';

const facts = {
  tenantId: scope.tenantId,
  schoolId: scope.schoolId,
  subscriptionId: scope.subscriptionId,
  firstStartsAt: scope.firstStartsAt,
  planVersion: scope.planVersion,
};

function adapter(rows: QueryResultRow[] | Error) {
  const seen: { text: string; values: readonly unknown[] }[] = [];
  const sql: BillingSql = {
    query<R extends QueryResultRow>(
      text: string,
      values: readonly unknown[] = [],
    ) {
      seen.push({ text, values });
      return rows instanceof Error
        ? Promise.reject(rows)
        : Promise.resolve({ rows: rows as R[] });
    },
  };
  const resolve = jest.fn(() => Promise.resolve(facts));
  return { seen, port: new SchoolCountryBillingScope(sql, { resolve }) };
}

describe("billing country comes from the school's own record", () => {
  it('reads the selection in force for that tenant and school', async () => {
    const a = adapter([{ country_code: 'KE' }]);
    await expect(
      a.port.resolve(scope.tenantId, scope.schoolId),
    ).resolves.toEqual({ ...facts, country: 'KE' });
    expect(a.seen[0].values).toEqual([scope.tenantId, scope.schoolId]);
    expect(a.seen[0].text).toMatch(
      /tenant_country_profile_selections[\s\S]*tenant_id=\$1 AND organization_id=\$2[\s\S]*effective_from <= now\(\)/,
    );
  });
  it('refuses a school with no recorded country and never guesses', async () => {
    const a = adapter([]);
    await expect(
      a.port.resolve(scope.tenantId, scope.schoolId),
    ).rejects.toThrow('BILLING_SCHOOL_COUNTRY_UNRECORDED');
  });
  it('a failed read is an error', async () => {
    const a = adapter(new Error('database unavailable'));
    await expect(
      a.port.resolve(scope.tenantId, scope.schoolId),
    ).rejects.toThrow('database unavailable');
  });
});
