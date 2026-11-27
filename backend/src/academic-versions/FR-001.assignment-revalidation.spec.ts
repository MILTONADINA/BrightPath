import { assertCurrentAcademicAssignment } from './academic-assignment-current.guard';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

/**
 * FR-001 (BP-ACADEMIC-ASSIGNMENT-001, BP-ACADEMIC-ASSIGNMENT-AC-001,
 * BP-BLUEPRINT-0178-R01): dependent writes revalidate the current assignment; stale
 * employment and overlap refuse; ending an assignment appends a version and leaves
 * prior work untouched.
 */
describe('FR-001 assignment versions and dependent-write revalidation', () => {
  const STAFF = '77777777-7777-4777-8777-777777777777';
  const COHORT = '66666666-6666-4666-8666-666666666666';
  const query = {
    tenantId: TENANT,
    organizationId: SCHOOL,
    staffId: STAFF,
    cohortVersionId: COHORT,
    subjectCode: 'MATH',
    onDay: '2027-03-01',
  };

  it('a removed or expired assignment denies the dependent write although role and tenant match', async () => {
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue({ cohort_key: 'k1' }),
        findMany: jest.fn().mockResolvedValue([{ id: COHORT }]),
      },
    });
    await expect(
      assertCurrentAcademicAssignment(prisma, query),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_NOT_CURRENT',
      }),
    });
  });

  it('a current assignment covering the day is accepted and named', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'a1' });
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue({ cohort_key: 'k1' }),
        findMany: jest.fn().mockResolvedValue([{ id: COHORT }]),
      },
      academic_assignment_versions: { findFirst },
    });
    await expect(
      assertCurrentAcademicAssignment(prisma, query),
    ).resolves.toEqual({ assignment_version_id: 'a1' });
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      staff_id: STAFF,
      subject_code: 'MATH',
      status: 'published',
    });
  });

  it('an assignment past the staff member’s recorded employment end is refused', async () => {
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ status: 'published', cohort_key: 'k1' }),
      },
      staff: {
        findFirst: jest.fn().mockResolvedValue({
          hire_date: new Date('2020-01-01T00:00:00Z'),
          termination_date: new Date('2027-02-28T00:00:00Z'),
          resignation_date: null,
          contract_end_date: null,
        }),
      },
    });
    await expect(
      new AcademicAssignmentVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        {
          intent_id: INTENT,
          staff_id: STAFF,
          cohort_version_id: COHORT,
          subject_code: 'MATH',
          effective_from: '2027-01-06',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE',
      }),
    });
  });

  it('a database overlap refusal surfaces as a typed conflict', async () => {
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ status: 'published', cohort_key: 'k1' }),
      },
      staff: {
        findFirst: jest.fn().mockResolvedValue({
          hire_date: new Date('2020-01-01T00:00:00Z'),
          termination_date: null,
          resignation_date: null,
          contract_end_date: null,
        }),
      },
      academic_assignment_versions: {
        create: jest
          .fn()
          .mockRejectedValue(new Error('ERROR: academic.assignment_overlap')),
      },
    });
    await expect(
      new AcademicAssignmentVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        {
          intent_id: INTENT,
          staff_id: STAFF,
          cohort_version_id: COHORT,
          subject_code: 'MATH',
          effective_from: '2027-01-06',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_OVERLAP',
      }),
    });
  });

  it('ending an assignment appends a version with the end day and keeps the start', async () => {
    const current = {
      id: 'a1',
      assignment_key: 'key',
      version_no: 1,
      staff_id: STAFF,
      cohort_version_id: COHORT,
      subject_code: 'MATH',
      effective_from: new Date('2027-01-06T00:00:00Z'),
      effective_to: null,
      status: 'published',
      published_at: new Date(),
      intent_id: null,
      intent_digest: null,
    };
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({
          ...current,
          ...data,
          id: 'a2',
          published_at: new Date(),
        }),
      );
    const prisma = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(current),
        create,
      },
    });
    const view = await new AcademicAssignmentVersionService(prisma).end(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'key',
      {
        intent_id: INTENT,
        base_version_no: 1,
        effective_to: '2027-03-31',
      },
    );
    expect(view).toMatchObject({
      version_no: 2,
      effective_from: '2027-01-06',
      effective_to: '2027-03-31',
    });
  });
});
