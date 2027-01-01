import { listMyAssignments } from '../academic/assessment-assignments-read.helper';
import { listSchoolAssignments } from '../academic/assessment-assignments-school.helper';
import { getScopedClassSubjects } from '../classes/class-scoped-read.helper';
import { BillingSubjectEnrollmentService } from './billing-subject-enrollment.service';

jest.mock('../academic/assessment-definition-persistence.helper', () => ({
  assertSchoolInTenant: jest.fn(),
}));
jest.mock('../teacher/teaching-assignee.helper', () => ({
  liveAssignmentOnly: () => Promise.resolve({}),
  assigneesCountingAt: () => Promise.resolve(new Set(['staff'])),
}));

const published = {
  id: 'v1',
  subject_code: 'MATH',
  is_core: true,
  version_no: 1,
  grade_level_id: 'g1',
};
const designation = {
  subject_catalogue_versions: {
    findMany: jest.fn().mockResolvedValue([published]),
  },
  tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
};
const section = {
  class_id: 'c1',
  classes: {
    name: 'Form 1',
    academic_year_id: 'y1',
    grade_level_id: 'g1',
    organization_id: 'o',
  },
};

describe('STRUCT-SUBJ-009 consumers of a published core record', () => {
  it('marks the class subject list', async () => {
    const prisma = {
      ...designation,
      class_sections: { findFirst: jest.fn().mockResolvedValue(section) },
      class_subjects: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'a', teacher_id: null, subjects: { code: 'MATH' } },
          ]),
      },
    };
    const rows = await getScopedClassSubjects(prisma as never, 's1', 't', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(rows).toEqual([expect.objectContaining({ is_core: true })]);
  });

  it('gives it to a learner of the cohort, and nobody of an unknown cohort', async () => {
    const createMany = jest.fn();
    const placement = jest.fn().mockResolvedValue({ grade_level_id: 'g1' });
    const prisma = {
      ...designation,
      profiles: { findUnique: () => Promise.resolve({ tenant_id: 't' }) },
      students: {
        findFirst: () => Promise.resolve({ id: 's', organization_id: 'o' }),
      },
      subject_catalog: { findMany: () => Promise.resolve([]) },
      subjects: { findMany: () => Promise.resolve([]) },
      student_enrollments: { findFirst: placement },
      student_program_enrollments: {
        findFirst: () => Promise.resolve(null),
      },
      student_subject_enrollments: {
        findMany: () => Promise.resolve([]),
        createMany,
      },
    };
    const service = new BillingSubjectEnrollmentService(prisma as never);
    const scope = { tenantWide: true, organizationIds: [] };
    await service.autoEnrollCore('u', 's', scope);
    expect(createMany.mock.calls[0][0]).toMatchObject({
      data: [{ subject_code: 'MATH' }],
    });
    createMany.mockClear();
    placement.mockResolvedValue(null);
    await expect(service.autoEnrollCore('u', 's', scope)).rejects.toMatchObject(
      {
        response: { code: 'LEARNER_COHORT_UNKNOWN' },
      },
    );
    expect(createMany).not.toHaveBeenCalled();
  });

  it('gives a retired core subject to nobody new', async () => {
    const createMany = jest.fn();
    const prisma = {
      ...designation,
      profiles: { findUnique: () => Promise.resolve({ tenant_id: 't' }) },
      students: {
        findFirst: () => Promise.resolve({ id: 's', organization_id: 'o' }),
      },
      subject_catalog: { findMany: () => Promise.resolve([]) },
      subjects: { findMany: () => Promise.resolve([{ code: 'MATH' }]) },
      student_enrollments: {
        findFirst: () => Promise.resolve({ grade_level_id: 'g1' }),
      },
      student_program_enrollments: {
        findFirst: () => Promise.resolve(null),
      },
      student_subject_enrollments: {
        findMany: () => Promise.resolve([]),
        createMany,
      },
    };
    await new BillingSubjectEnrollmentService(prisma as never).autoEnrollCore(
      'u',
      's',
      { tenantWide: true, organizationIds: [] },
    );
    expect(createMany).not.toHaveBeenCalled();
  });

  it('marks both assignment lists', async () => {
    const row = {
      id: 'a1',
      subject_id: 'sub',
      teacher_id: 'staff',
      subjects: { name: 'Mathematics', code: 'MATH' },
      class_sections: section,
    };
    const prisma = {
      ...designation,
      class_subjects: { findMany: jest.fn().mockResolvedValue([row]) },
      terms: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const query = { organization_id: 'o' };
    const mine = await listMyAssignments(
      prisma as never,
      query,
      undefined,
      't',
      {
        actorId: 'me',
      } as never,
    );
    expect(mine.items).toEqual([expect.objectContaining({ is_core: true })]);
    const school = await listSchoolAssignments(
      prisma as never,
      query,
      undefined,
      't',
    );
    expect(school.items).toEqual([expect.objectContaining({ is_core: true })]);
  });
});
