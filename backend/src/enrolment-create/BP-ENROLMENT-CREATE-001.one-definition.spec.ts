// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import * as createHelper from './enrolment-create-helper';
import { openPeriodReads } from './enrolment-period.spec-helper';
import { EnrolmentCreateService } from './enrolment-create.service';
import type { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import type { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import {
  assertPublishedPrerequisitePolicy,
  ENROLMENT_PREREQUISITE_POLICY_VERSION,
  LEARNER_STATUSES_PERMITTING_MEMBERSHIP,
  learnerStatusPermitsMembership,
} from './enrolment-prerequisite-policy.helper';
import * as learnerBatchConstants from '../enrollments/learner-batch/learner-batch.constants';

let mockTx: unknown;
/** A client whose serializable transaction is the fake one. */
const lockingPrisma = () =>
  asPrisma({
    $transaction: (run: (tx: unknown) => unknown) => run(mockTx),
    // A refused create re-reads its intent outside the transaction (FR-023).
    enrolment_memberships: { findFirst: () => Promise.resolve(null) },
  });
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

/** Narrows a test double to the client type it stands in for (no unchecked `never`/`unknown`). */
function asPrisma(double: object): PrismaService {
  return double as PrismaService;
}

function asTx(double: object): Prisma.TransactionClient {
  return double as Prisma.TransactionClient;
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

/** Transaction double for one single create; `learnerStatus` null means no learner row. */
function txWithLearner(learnerStatus: string | null) {
  return {
    ...openPeriodReads(),
    enrolment_membership_ends: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    student_enrollments: { count: jest.fn().mockResolvedValue(0) },
    enrolment_memberships: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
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
        .mockResolvedValue(
          learnerStatus === null
            ? null
            : { id: LEARNER, current_status: learnerStatus },
        ),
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

describe('feature-96 BP-ENROLMENT-CREATE-001 FR-022: one enrolment-prerequisite definition (policy version 1)', () => {
  it('pins policy version 1 and the status set active, admitted, enrolled', () => {
    expect(ENROLMENT_PREREQUISITE_POLICY_VERSION).toBe(1);
    expect(LEARNER_STATUSES_PERMITTING_MEMBERSHIP).toEqual([
      'active',
      'admitted',
      'enrolled',
    ]);
    expect(learnerStatusPermitsMembership('withdrawn')).toBe(false);
  });

  it.each(['active', 'admitted', 'enrolled'])(
    'a single create for a learner with status %s writes one membership',
    async (status) => {
      mockTx = txWithLearner(status);
      const result = await new EnrolmentCreateService(lockingPrisma()).create(
        TENANT,
        ACTOR,
        dto(),
      );
      expect(result).toMatchObject({ learner_id: LEARNER, status: 'active' });
      expect(
        (mockTx as ReturnType<typeof txWithLearner>).enrolment_memberships
          .create,
      ).toHaveBeenCalledTimes(1);
    },
  );

  it('refuses a single create for an excluded status (withdrawn) and writes no membership or consumption', async () => {
    mockTx = txWithLearner('withdrawn');
    const tx = mockTx as ReturnType<typeof txWithLearner>;
    await expect(
      new EnrolmentCreateService(lockingPrisma()).create(TENANT, ACTOR, dto()),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
    });
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.enrolment_prerequisite_records.updateMany).not.toHaveBeenCalled();
  });

  it('parity: single create and the bulk gate read the published policy through the same loader', async () => {
    const loader = jest.spyOn(createHelper, 'loadPublishedPolicy');
    try {
      mockTx = txWithLearner('active');
      await new EnrolmentCreateService(lockingPrisma()).create(
        TENANT,
        ACTOR,
        dto(),
      );
      const bulkTx = txWithLearner('active');
      await assertPublishedPrerequisitePolicy(asTx(bulkTx), TENANT, SCHOOL);

      expect(loader).toHaveBeenCalledTimes(2);
      expect(loader).toHaveBeenNthCalledWith(1, mockTx, TENANT, SCHOOL);
      expect(loader).toHaveBeenNthCalledWith(2, bulkTx, TENANT, SCHOOL);
    } finally {
      loader.mockRestore();
    }
  });

  it('parity: the bulk item path re-exports the same status array object as the shared definition', () => {
    expect(learnerBatchConstants.LEARNER_STATUSES_PERMITTING_MEMBERSHIP).toBe(
      LEARNER_STATUSES_PERMITTING_MEMBERSHIP,
    );
  });
});
