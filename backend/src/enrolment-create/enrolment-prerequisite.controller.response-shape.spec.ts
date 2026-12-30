import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';
const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';

/** INV-CONTRACT-023: the prerequisite route publishes what `recordView` returns. */
describe('INV-CONTRACT-023 enrolment prerequisite response matches its published DTO', () => {
  it('authorize: the first record and its replay', async () => {
    schoolCapabilityGrants.mockResolvedValue([{ organizationId: SCHOOL }]);
    const { tx } = enrolmentShapeTx({
      enrolment_prerequisite_policy_versions: [
        {
          id: '99999999-0000-4000-8000-000000000001',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
          configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
        },
      ],
      students: [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
        },
      ],
    });
    const prisma = {
      $transaction: async (work: (client: typeof tx) => unknown) => work(tx),
    };
    const audit = { logAwait: async () => undefined };
    const service = new EnrolmentPrerequisiteService(
      prisma as never,
      audit as never,
    );
    const authorize = () =>
      service.authorize(TENANT, ACTOR, {
        organization_id: SCHOOL,
        learner_id: LEARNER,
        prerequisite_kind: 'ACCEPTED_OFFER',
        intent_id: '99999999-9999-4999-8999-999999999999',
      });
    const authorized = await authorize();
    const replayed = await authorize();
    expect(replayed.id).toBe(authorized.id);
    for (const body of [authorized, replayed]) {
      expect(
        routeResponseMismatches(
          EnrolmentPrerequisiteController,
          'authorize',
          body,
        ),
      ).toEqual([]);
    }
  });
});
