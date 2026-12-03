import { openPeriodReads } from './enrolment-period.spec-helper';
const tx = {
  ...openPeriodReads(),
  enrolment_memberships: {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
  },
  students: {
    findFirst: jest.fn().mockResolvedValue({ current_status: 'active' }),
  },
  enrolment_prerequisite_records: {
    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
  },
};
jest.mock('../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(
    (_p: unknown, _n: unknown, _k: unknown, fn: (t: typeof tx) => unknown) =>
      fn(tx),
  ),
}));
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
  const svc = new EnrolmentCreateService({} as never);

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
