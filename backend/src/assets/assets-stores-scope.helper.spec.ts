import {
  storeReadScopeSql,
  storeWriteScopeSql,
} from './assets-stores-scope.helper';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const ORG_B = '22222222-2222-4222-8222-222222222222';

const scoped = (organizationIds: string[]) =>
  ({ tenantWide: false, organizationIds }) as never;

describe('store organization scope SQL', () => {
  it.each([
    ['read', storeReadScopeSql],
    ['write', storeWriteScopeSql],
  ])('%s: a tenant-wide actor adds no predicate', (_name, build) => {
    const sql = build({ tenantWide: true, organizationIds: [] } as never);
    expect(sql.sql).toBe('');
  });

  it.each([
    ['read', storeReadScopeSql],
    ['write', storeWriteScopeSql],
  ])(
    '%s: a scoped actor with no schools matches nothing and does not throw',
    (_name, build) => {
      const sql = build(scoped([]));
      expect(sql.sql).toBe('AND FALSE');
      expect(sql.values).toEqual([]);
    },
  );

  it.each([
    ['read', storeReadScopeSql],
    ['write', storeWriteScopeSql],
  ])(
    '%s: school ids are bound as uuid-cast parameters, never inlined',
    (_name, build) => {
      const sql = build(scoped([ORG_A, ORG_B]), 'i.organization_id');
      expect(sql.sql).toBe('AND i.organization_id IN (?::uuid,?::uuid)');
      expect(sql.values).toEqual([ORG_A, ORG_B]);
    },
  );
});
