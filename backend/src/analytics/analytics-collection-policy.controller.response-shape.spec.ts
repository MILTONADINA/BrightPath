import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AnalyticsCollectionPolicyController } from './analytics-collection-policy.controller';
import { AnalyticsCollectionPolicyPrismaStore } from './analytics-collection-policy-prisma.store';
import { AnalyticsCollectionPolicyService } from './analytics-collection-policy.service';

/** INV-CONTRACT-023: configure and withdraw publish what the service returns. */
const SCOPE = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const ACTOR = '40000000-0000-4000-8000-000000000001';

type VersionRow = Record<string, unknown> & { intent_id: string };

/** In-memory Prisma with the delegates the real store calls. */
function memoryPrisma() {
  const versions: VersionRow[] = [];
  const tx = {
    analytics_collection_policy_versions: {
      create: jest.fn(async ({ data }: { data: VersionRow }) => {
        versions.push(data);
        return data;
      }),
    },
    participation_contests: { deleteMany: jest.fn(async () => ({ count: 2 })) },
    support_cues: { deleteMany: jest.fn(async () => ({ count: 1 })) },
    participation_indicator_values: {
      deleteMany: jest.fn(async () => ({ count: 5 })),
    },
    $executeRaw: jest.fn(async () => 3),
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  return {
    analytics_collection_policy_versions: {
      findFirst: jest.fn(
        async ({ where }: { where: { intent_id?: string } }) => {
          if (where.intent_id) {
            return (
              versions.find((v) => v.intent_id === where.intent_id) ?? null
            );
          }
          return versions.at(-1) ?? null;
        },
      ),
    },
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
}

describe('INV-CONTRACT-023 collection policy responses match their published DTOs', () => {
  it('configure, withdraw and their replays carry the declared fields', async () => {
    const prisma = memoryPrisma();
    const service = new AnalyticsCollectionPolicyService(
      new AnalyticsCollectionPolicyPrismaStore(prisma as never),
    );
    const command = (intentId: string) => ({
      intentId,
      collectionCode: 'PARTICIPATION',
      policyRef: 'policy-v1',
    });
    const configured = await service.configure(
      SCOPE,
      ACTOR,
      command('80000000-0000-4000-8000-000000000001'),
    );
    const configureReplay = await service.configure(
      SCOPE,
      ACTOR,
      command('80000000-0000-4000-8000-000000000001'),
    );
    const withdrawn = await service.withdraw(
      SCOPE,
      ACTOR,
      command('80000000-0000-4000-8000-000000000002'),
    );
    const withdrawReplay = await service.withdraw(
      SCOPE,
      ACTOR,
      command('80000000-0000-4000-8000-000000000002'),
    );
    expect(withdrawn.purged).toEqual({
      participation_contests: 2,
      support_cues: 1,
      participation_indicator_values: 5,
      recognition_audience_reconciled: 3,
    });
    expect(configureReplay.replayed).toBe(true);
    const mismatches = [
      ...routeResponseMismatches(
        AnalyticsCollectionPolicyController,
        'configure',
        configured,
      ),
      ...routeResponseMismatches(
        AnalyticsCollectionPolicyController,
        'configure',
        configureReplay,
      ),
      ...routeResponseMismatches(
        AnalyticsCollectionPolicyController,
        'withdraw',
        withdrawn,
      ),
      ...routeResponseMismatches(
        AnalyticsCollectionPolicyController,
        'withdraw',
        withdrawReplay,
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
