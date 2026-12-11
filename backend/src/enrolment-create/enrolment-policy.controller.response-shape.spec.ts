import { UserRole } from '../auth/roles.decorator';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';
const schoolCapabilityGrants = jest.fn(async () => [
  { organizationId: '22222222-2222-4222-8222-222222222222' },
]);
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';

/**
 * INV-CONTRACT-023: the draft and publish routes publish what `policyView`
 * returns (publish keeps its 201; the body is the re-read published version).
 */
describe('INV-CONTRACT-023 enrolment policy responses match their published DTO', () => {
  it('draft: the first version and its replay (published_at null)', async () => {
    const { tx } = enrolmentShapeTx();
    const prisma = {
      user_roles: {
        findMany: async () => [{ role: UserRole.ADMIN, organization_id: null }],
      },
      $transaction: async (work: (client: typeof tx) => unknown) => work(tx),
    };
    const audit = { logAwait: async () => undefined };
    const service = new EnrolmentPolicyService(prisma as never, audit as never);
    const draft = () =>
      service.draft(TENANT, ACTOR, {
        organization_id: SCHOOL,
        prerequisite_kinds: ['ACCEPTED_OFFER'],
        intent_id: '99999999-9999-4999-8999-999999999999',
      });
    const drafted = await draft();
    const replayed = await draft();
    expect(replayed.id).toBe(drafted.id);
    expect(drafted.published_at).toBeNull();
    for (const body of [drafted, replayed]) {
      expect(
        routeResponseMismatches(EnrolmentPolicyController, 'draft', body),
      ).toEqual([]);
    }
  });

  it('publish: the published version and the replay of its publish intent', async () => {
    const { tables, tx } = enrolmentShapeTx();
    const PUBLISH_INTENT = '88888888-8888-4888-8888-888888888888';
    // The database publish function, as its migration defines the effect on
    // the version row; any other raw statement (the natural-key lock) is a no-op.
    const client = {
      ...tx,
      $executeRaw: (query: { sql?: string; values?: unknown[] }) => {
        if (query.sql?.includes('enrolment_prerequisite_policy_publish')) {
          const [, , versionId, actorId, intentId] = query.values ?? [];
          const row = tables.enrolment_prerequisite_policy_versions.find(
            (r) => r.id === versionId,
          );
          Object.assign(row ?? {}, {
            status: 'published',
            published_by: actorId,
            published_at: new Date('2026-11-21T09:30:00.000Z'),
            publish_intent_id: intentId,
          });
        }
        return Promise.resolve(0);
      },
    };
    const prisma = {
      user_roles: {
        findMany: async () => [{ role: UserRole.ADMIN, organization_id: null }],
      },
      $transaction: async (work: (c: typeof client) => unknown) => work(client),
    };
    const audit = { logAwait: async () => undefined };
    const service = new EnrolmentPolicyService(prisma as never, audit as never);
    const drafted = await service.draft(TENANT, ACTOR, {
      organization_id: SCHOOL,
      prerequisite_kinds: ['ACCEPTED_OFFER'],
      intent_id: '99999999-9999-4999-8999-999999999999',
    });
    const publish = () =>
      service.publish(TENANT, ACTOR, drafted.id, {
        organization_id: SCHOOL,
        intent_id: PUBLISH_INTENT,
      });
    const published = await publish();
    const replayed = await publish();
    expect(published.published_at).not.toBeNull();
    expect(replayed).toEqual(published);
    for (const body of [published, replayed]) {
      expect(
        routeResponseMismatches(EnrolmentPolicyController, 'publish', body),
      ).toEqual([]);
    }
  });
});
