// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentCreateService } from './enrolment-create.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';
import { openPeriodSeed } from './enrolment-period.spec-helper';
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
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const PREREQ = '88888888-8888-4888-8888-888888888888';

/** INV-CONTRACT-023: the membership route publishes what `membershipView` returns. */
describe('INV-CONTRACT-023 enrolment membership response matches its published DTO', () => {
  it('create: the first membership and its replay', async () => {
    schoolCapabilityGrants.mockResolvedValue([{ organizationId: SCHOOL }]);
    const { tx } = enrolmentShapeTx({
      ...openPeriodSeed(TENANT, SCHOOL, CALENDAR),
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
          current_status: 'active',
        },
      ],
      academic_cohort_versions: [
        {
          id: COHORT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'published',
          calendar_version_id: CALENDAR,
        },
      ],
      enrolment_prerequisite_records: [
        {
          id: PREREQ,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          learner_id: LEARNER,
          prerequisite_kind: 'ACCEPTED_OFFER',
          consumed_at: null,
        },
      ],
    });
    const prisma = {
      $transaction: async (work: (client: typeof tx) => unknown) => work(tx),
    };
    const service = new EnrolmentCreateService(prisma as never);
    const create = () =>
      service.create(TENANT, ACTOR, {
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        effective_from: '2026-01-19',
        prerequisite_record_id: PREREQ,
        intent_id: '99999999-9999-4999-8999-999999999999',
      });
    const created = await create();
    const replayed = await create();
    expect(replayed.id).toBe(created.id);
    for (const body of [created, replayed]) {
      expect(
        routeResponseMismatches(EnrolmentCreateController, 'create', body),
      ).toEqual([]);
    }
  });
});
