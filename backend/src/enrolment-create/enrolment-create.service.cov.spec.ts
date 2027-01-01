// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { openPeriodReads } from './enrolment-period.spec-helper';
const tx = {
  ...openPeriodReads(),
  $executeRaw: jest.fn().mockResolvedValue(0),
  enrolment_memberships: {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
  },
  enrolment_membership_ends: { findMany: jest.fn().mockResolvedValue([]) },
  student_enrollments: { count: jest.fn().mockResolvedValue(0) },
  students: {
    findFirst: jest.fn().mockResolvedValue({ current_status: 'active' }),
  },
  enrolment_prerequisite_records: {
    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
  },
};
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest
    .fn()
    .mockResolvedValue([{ organizationId: 'sch' }]),
}));
jest.mock('./enrolment-create-helper', () => {
  const actual = jest.requireActual('./enrolment-create-helper');
  return {
    ...actual,
    loadPublishedPolicy: jest
      .fn()
      .mockResolvedValue({ prerequisiteKinds: ['prior-learning'] }),
    assertLearnerAtSchool: jest.fn(),
    loadCurrentCohort: jest.fn().mockResolvedValue({
      calendar_version_id: 'cal',
      effective_from: '2026-01-01',
    }),
    assertPrerequisiteAuthorized: jest.fn(),
  };
});
import { ConflictException } from '@nestjs/common';
import { EnrolmentCreateService } from './enrolment-create.service';

const dto = {
  organization_id: 'sch',
  learner_id: 'learner',
  cohort_version_id: 'coh',
  prerequisite_record_id: 'pre',
  intent_id: 'idem-test-1',
  effective_from: '2026-01-02',
};

describe('enrolment create races', () => {
  const svc = new EnrolmentCreateService({
    $transaction: (work: (t: typeof tx) => unknown) => work(tx),
    enrolment_memberships: tx.enrolment_memberships,
  } as never);

  it('refuses when the prerequisite was consumed concurrently', async () => {
    tx.enrolment_memberships.create.mockResolvedValue({ id: 'mem' });
    tx.enrolment_prerequisite_records.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      svc.create('tenant-1', 'actor', dto as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a full cohort trigger to ENROLMENT_COHORT_FULL', async () => {
    tx.enrolment_memberships.create.mockRejectedValue(
      new Error('academic.cohort_capacity_full'),
    );
    await expect(
      svc.create('tenant-1', 'actor', dto as never),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_COHORT_FULL' },
    });
  });

  it('maps a superseded cohort trigger to ENROLMENT_COHORT_NOT_CURRENT', async () => {
    tx.enrolment_memberships.create.mockRejectedValue(
      new Error('academic.cohort_not_current'),
    );
    await expect(
      svc.create('tenant-1', 'actor', dto as never),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_COHORT_NOT_CURRENT' },
    });
  });
});
