import { Prisma } from '@prisma/client';
import {
  hasScopedLiveReversal,
  pendingReversalPage,
  scopedReversalIdByKey,
} from './payment-reversal-scope.helper';

/**
 * Proves the production school predicate reaches every reversal lookup. This
 * spec does not mock organizationScopeSql, so the SQL text and bound values are
 * the ones the backend would send. It cannot prove the database's answer.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const ORG_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYMENT = '44444444-4444-4444-8444-444444444444';
const ACTOR = '77777777-7777-4777-8777-777777777777';
const KEY = `reversal:${PAYMENT}:cheque-004512`;

function fakeClient() {
  const queryRaw = jest.fn().mockResolvedValue([]);
  return { client: { $queryRaw: queryRaw }, queryRaw };
}

function sentSql(queryRaw: jest.Mock, index = 0): Prisma.Sql {
  return queryRaw.mock.calls[index][0] as Prisma.Sql;
}

const SCHOOL_B = { tenantWide: false, organizationIds: [ORG_B] };
const SCHEMA_PREDICATE = 'scope_student.organization_id IN';

describe('payment reversal scope helper (school predicate on every lookup)', () => {
  it('idempotency lookup carries tenant, key and the caller school predicate', async () => {
    const { client, queryRaw } = fakeClient();
    await scopedReversalIdByKey(client, TENANT, KEY, SCHOOL_B);
    const sql = sentSql(queryRaw);
    expect(sql.sql).toContain('r.tenant_id');
    expect(sql.sql).toContain('r.idempotency_key');
    expect(sql.sql).toContain(SCHEMA_PREDICATE);
    expect(sql.values).toEqual(expect.arrayContaining([TENANT, KEY, ORG_B]));
  });

  it('live-reversal lookup carries the caller school predicate', async () => {
    const { client, queryRaw } = fakeClient();
    await hasScopedLiveReversal(client, TENANT, PAYMENT, SCHOOL_B);
    const sql = sentSql(queryRaw);
    expect(sql.sql).toContain("r.status IN ('requested', 'applied')");
    expect(sql.sql).toContain(SCHEMA_PREDICATE);
    expect(sql.values).toEqual(expect.arrayContaining([PAYMENT, ORG_B]));
  });

  it('approver queue ids and count both carry the school predicate and exclude the caller', async () => {
    const { client, queryRaw } = fakeClient();
    await pendingReversalPage(client, {
      tenantId: TENANT,
      actorUserId: ACTOR,
      actorScope: SCHOOL_B,
      limit: 25,
      offset: 0,
    });
    expect(queryRaw).toHaveBeenCalledTimes(2);
    for (const index of [0, 1]) {
      const sql = sentSql(queryRaw, index);
      expect(sql.sql).toContain("r.status = 'requested'");
      expect(sql.sql).toContain('r.requested_by <>');
      expect(sql.sql).toContain(SCHEMA_PREDICATE);
      expect(sql.values).toEqual(
        expect.arrayContaining([TENANT, ACTOR, ORG_B]),
      );
    }
  });

  it('a tenant-wide caller gets the tenant predicate only, with no school clause', async () => {
    const { client, queryRaw } = fakeClient();
    await scopedReversalIdByKey(client, TENANT, KEY, {
      tenantWide: true,
      organizationIds: [],
    });
    const sql = sentSql(queryRaw);
    expect(sql.sql).not.toContain('scope_student');
    expect(sql.values).toEqual([TENANT, KEY]);
  });

  it('a caller with no school ids matches nothing', async () => {
    const { client, queryRaw } = fakeClient();
    await hasScopedLiveReversal(client, TENANT, PAYMENT, {
      tenantWide: false,
      organizationIds: [],
    });
    expect(sentSql(queryRaw).sql).toContain('AND FALSE');
  });
});
