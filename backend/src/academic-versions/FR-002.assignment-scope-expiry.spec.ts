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
 * FR-002 (BP-BLUEPRINT-0087-R01, BP-BLUEPRINT-0130-R03): moving an assignment to a
 * sibling school's cohort with only this school's authority is refused, and a
 * teacher acting after the assignment expired is denied.
 */
describe('FR-002 cross-school move and expiry', () => {
  const SIBLING_COHORT = '55555555-5555-4555-8555-555555555555';
  const current = {
    id: 'a1',
    assignment_key: 'key',
    version_no: 1,
    staff_id: 's1',
    cohort_version_id: 'c1',
    subject_code: 'MATH',
    effective_from: new Date('2027-01-06T00:00:00Z'),
    effective_to: null,
    status: 'published',
    published_at: new Date(),
    intent_id: null,
    intent_digest: null,
  };

  it('re-pointing to a cohort outside this school is not found and writes nothing', async () => {
    const create = jest.fn();
    const prisma = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(current),
        create,
      },
    });
    await expect(
      new AcademicAssignmentVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'key',
        {
          intent_id: INTENT,
          base_version_no: 1,
          cohort_version_id: SIBLING_COHORT,
          subject_code: 'MATH',
          effective_from: '2027-01-06',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(
      (prisma as any).academic_cohort_versions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: SIBLING_COHORT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
        },
      }),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('the day after an assignment ends, the dependent write is denied', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest.fn().mockResolvedValue({ cohort_key: 'k1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'c1' }]),
      },
      academic_assignment_versions: { findFirst },
    });
    await expect(
      assertCurrentAcademicAssignment(prisma, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        staffId: 's1',
        cohortVersionId: 'c1',
        subjectCode: 'MATH',
        onDay: '2027-04-01',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_NOT_CURRENT',
      }),
    });
    expect(findFirst.mock.calls[0][0].where.OR).toEqual([
      { effective_to: null },
      { effective_to: { gte: new Date('2027-04-01T00:00:00.000Z') } },
    ]);
  });

  it('a cohort version of another school never resolves an assignment', async () => {
    const prisma = prismaDouble();
    await expect(
      assertCurrentAcademicAssignment(prisma, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        staffId: 's1',
        cohortVersionId: 'foreign',
        subjectCode: 'MATH',
        onDay: '2027-03-01',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_ASSIGNMENT_NOT_CURRENT',
      }),
    });
    expect(
      (prisma as any).academic_assignment_versions.findFirst,
    ).not.toHaveBeenCalled();
  });
});
