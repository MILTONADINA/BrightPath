import { EnrolmentCreateService } from './enrolment-create.service';
import type { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * PROFILE-R2 answer sheet question 15, period-state half. NOT_PROVEN: the answer
 * asks for an ended or archived target period to be refused, but no period-state
 * vocabulary exists in the platform, so none is invented here. This spec documents
 * what a single create does today: the enrolment path reads only the cohort
 * version's status and never the calendar period, so an ended or archived period
 * is not refused. When a period-state vocabulary is approved, this spec must be
 * replaced by a refusal test.
 */

let mockTx: unknown;
jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(
    (_p: unknown, _n: unknown, _k: unknown, fn: (t: unknown) => unknown) =>
      fn(mockTx),
  ),
}));
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([
      { organizationId: '22222222-2222-4222-8222-222222222222' },
    ]),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const PREREQ = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const POLICY = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '99999999-9999-4999-8999-999999999999';

function asPrisma(double: object): PrismaService {
  return double as PrismaService;
}

function dto(): CreateEnrolmentMembershipDto {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    cohort_version_id: COHORT,
    prerequisite_record_id: PREREQ,
    intent_id: INTENT,
    effective_from: '2026-01-02',
  };
}

/**
 * Transaction double for a published cohort whose calendar period is `periodStatus`.
 * The period row sits in the double so the spec can prove the enrolment path never reads it.
 */
function txForPeriod(periodStatus: string) {
  return {
    academic_calendar_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CALENDAR, status: periodStatus }),
    },
    enrolment_memberships: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        id: 'mem-1',
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        calendar_version_id: CALENDAR,
        effective_from: new Date('2026-01-02T00:00:00.000Z'),
        status: 'active',
        prerequisite_record_id: PREREQ,
        intent_id: INTENT,
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      }),
    },
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: POLICY,
        configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
      }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, current_status: 'active' }),
    },
    academic_cohort_versions: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'published',
        calendar_version_id: CALENDAR,
      }),
    },
    enrolment_prerequisite_records: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ prerequisite_kind: 'ACCEPTED_OFFER' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

describe('BP-ENROLMENT-CREATE-001 PROFILE-R2 Q15 NOT_PROVEN (period state): today a single create on an ended or archived period is not refused', () => {
  it.each(['ended', 'archived'])(
    'documents current behaviour for a period with status %s: one membership is written',
    async (periodStatus) => {
      mockTx = txForPeriod(periodStatus);
      const tx = mockTx as ReturnType<typeof txForPeriod>;
      const result = await new EnrolmentCreateService(asPrisma({})).create(
        TENANT,
        ACTOR,
        dto(),
      );
      expect(result).toMatchObject({ learner_id: LEARNER, status: 'active' });
      expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).toHaveBeenCalledTimes(1);
      expect(tx.academic_calendar_versions.findFirst).not.toHaveBeenCalled();
    },
  );
});
