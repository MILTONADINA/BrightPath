import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import {
  AnalyticsCollectionPolicyPrismaStore,
  WITHDRAWN_AUDIENCE,
} from './analytics-collection-policy-prisma.store';

const scope = { tenantId: 'tenant-1', organizationId: 'org-1' } as never;
const leaf = { tenant_id: 'tenant-1', organization_id: 'org-1' };

function build() {
  const tx: Record<string, any> = {
    analytics_collection_policy_versions: { create: jest.fn() },
    participation_contests: {
      deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    support_cues: { deleteMany: jest.fn().mockResolvedValue({ count: 3 }) },
    participation_indicator_values: {
      deleteMany: jest.fn().mockResolvedValue({ count: 4 }),
    },
    $executeRaw: jest.fn().mockResolvedValue(5),
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma: Record<string, any> = {
    analytics_collection_policy_versions: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    store: new AnalyticsCollectionPolicyPrismaStore(prisma as never),
  };
}

const rec = {
  id: 'v1',
  collection_code: 'C1',
  version_no: 2,
  state: 'ACTIVE',
  policy_ref: 'pol',
  intent_id: 'idem-test-1',
};
const row = {
  id: 'v2',
  collectionCode: 'C1',
  versionNo: 3,
  state: 'WITHDRAWN',
  policyRef: 'pol',
  intentId: 'idem-test-2',
  actorId: 'actor-1',
} as never;

describe('AnalyticsCollectionPolicyPrismaStore', () => {
  it('findLatest scopes by tenant+leaf and maps', async () => {
    const { prisma, store } = build();
    prisma.analytics_collection_policy_versions.findFirst.mockResolvedValue(
      rec,
    );
    const v = await store.findLatest(scope, 'C1');
    expect(v).toEqual({
      id: 'v1',
      collectionCode: 'C1',
      versionNo: 2,
      state: 'ACTIVE',
      policyRef: 'pol',
      intentId: 'idem-test-1',
    });
    expect(
      prisma.analytics_collection_policy_versions.findFirst,
    ).toHaveBeenCalledWith({
      where: { ...leaf, collection_code: 'C1' },
      orderBy: { version_no: 'desc' },
    });
  });

  it('findLatest returns null; non-ACTIVE maps to WITHDRAWN', async () => {
    const { prisma, store } = build();
    prisma.analytics_collection_policy_versions.findFirst.mockResolvedValueOnce(
      null,
    );
    expect(await store.findLatest(scope, 'C1')).toBeNull();
    prisma.analytics_collection_policy_versions.findFirst.mockResolvedValueOnce(
      {
        ...rec,
        state: 'X',
      },
    );
    expect((await store.findByIntent(scope, 'idem-test-1'))?.state).toBe(
      'WITHDRAWN',
    );
    expect(
      prisma.analytics_collection_policy_versions.findFirst,
    ).toHaveBeenLastCalledWith({
      where: { ...leaf, intent_id: 'idem-test-1' },
    });
  });

  it('findByIntent returns null when absent', async () => {
    const { prisma, store } = build();
    prisma.analytics_collection_policy_versions.findFirst.mockResolvedValue(
      null,
    );
    expect(await store.findByIntent(scope, 'x')).toBeNull();
  });

  it('commitVersion runs the full purge plan and audits', async () => {
    const { tx, store } = build();
    const purged = await store.commitVersion(scope, row, [
      { projection: 'participation_contests' },
      { projection: 'support_cues' },
      { projection: 'participation_indicator_values' },
      { projection: 'recognition_awards' },
    ] as never);
    expect(purged).toEqual({
      participation_contests: 2,
      support_cues: 3,
      participation_indicator_values: 4,
      recognition_audience_reconciled: 5,
    });
    expect(tx.support_cues.deleteMany).toHaveBeenCalledWith({
      where: { ...leaf, source_value_id: { not: null } },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'analytics.collection.withdrawn',
      school_id: 'org-1',
      user_id: 'actor-1',
    });
    const sql = tx.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values).toContain(WITHDRAWN_AUDIENCE);
  });

  it('commitVersion with empty plan purges nothing', async () => {
    const { tx, store } = build();
    expect(await store.commitVersion(scope, row, [])).toEqual({});
    // Only the chained audit fact's per-tenant lock (feature 15 FR-003) runs.
    const purges = tx.$executeRaw.mock.calls.filter(
      ([sql]: [TemplateStringsArray]) =>
        !sql.join('').includes('pg_advisory_xact_lock'),
    );
    expect(purges).toHaveLength(0);
    const { tx: tx2, store: s2 } = build();
    await s2.commitVersion(scope, row, [
      { projection: 'recognition_audience_history' },
    ] as never);
    expect(tx2.$executeRaw).toHaveBeenCalled();
  });

  it('maps unique violations and rethrows others', async () => {
    const mk = (target: unknown, code = 'P2002') =>
      new Prisma.PrismaClientKnownRequestError('x', {
        code,
        clientVersion: 't',
        meta: target === undefined ? undefined : { target },
      });
    const run = async (err: unknown) => {
      const { tx, store } = build();
      tx.analytics_collection_policy_versions.create.mockRejectedValue(err);
      return store.commitVersion(scope, row, []);
    };
    await expect(run(mk(['intent_id']))).rejects.toThrow(
      'INTENT_ALREADY_RECORDED',
    );
    await expect(run(mk('version_no'))).rejects.toThrow(
      'COLLECTION_VERSION_RACE',
    );
    await expect(run(mk(['other']))).rejects.toThrow('x');
    await expect(run(mk(undefined))).rejects.toThrow('x');
    await expect(run(mk('intent', 'P2003'))).rejects.toThrow('x');
    await expect(run(new Error('boom'))).rejects.toThrow('boom');
  });
});
