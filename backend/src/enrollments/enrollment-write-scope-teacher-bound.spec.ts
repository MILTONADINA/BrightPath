import { NotFoundException } from '@nestjs/common';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import {
  holdsTeacherBoundRow,
  sectionsTeachingRelationshipHolds,
  teachingRelationshipHolds,
} from './enrollment-write-teaching.helper';

jest.mock('./enrollment-write-teaching.helper', () => ({
  holdsTeacherBoundRow: jest.fn(),
  teachingRelationshipHolds: jest.fn(),
  sectionsTeachingRelationshipHolds: jest.fn(),
}));
jest.mock('../common/guards/school-scoped-resource.guards', () => ({
  requestSchoolScope: jest
    .fn()
    .mockReturnValue({ tenantWide: true, organizationIds: [] }),
}));

const U = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;
const ENR = U(11);
const STU = U(21);
const SEC = U(31);

function setup(found: {
  enrollments?: unknown[];
  students?: unknown[];
  sections?: unknown[];
}) {
  const prisma = {
    student_enrollments: {
      count: jest.fn(),
      findMany: jest.fn().mockResolvedValue(found.enrollments ?? []),
    },
    students: {
      count: jest.fn(),
      findMany: jest.fn().mockResolvedValue(found.students ?? []),
    },
    class_sections: {
      count: jest.fn(),
      findMany: jest.fn().mockResolvedValue(found.sections ?? []),
    },
  };
  const guard = new EnrollmentWriteScopeGuard(prisma as never);
  const run = (
    body: Record<string, unknown>,
    params: Record<string, unknown> = {},
  ) =>
    guard.canActivate({
      switchToHttp: () => ({
        getRequest: () => ({
          user: { tenant_id: 't1', sub: 'u1' },
          body,
          params,
        }),
      }),
    } as never);
  return { prisma, run };
}

describe('EnrollmentWriteScopeGuard: teacher-bound callers need a teaching relationship', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (holdsTeacherBoundRow as jest.Mock).mockReturnValue(true);
    (teachingRelationshipHolds as jest.Mock).mockResolvedValue(true);
    (sectionsTeachingRelationshipHolds as jest.Mock).mockResolvedValue(true);
  });

  it('loads the rows (bounded by the requested count) instead of counting, and passes them to the relationship check', async () => {
    const s = setup({
      enrollments: [{ students: { id: STU, organization_id: 'orgA' } }],
      students: [{ id: STU, organization_id: 'orgA' }],
      sections: [
        { id: SEC, classes: { tenant_id: 't1', organization_id: 'orgA' } },
      ],
    });
    await expect(
      s.run({ student_id: STU, class_section_id: SEC }, { id: ENR }),
    ).resolves.toBe(true);
    expect(s.prisma.student_enrollments.count).not.toHaveBeenCalled();
    expect(s.prisma.students.findMany.mock.calls[0][0].take).toBe(1);
    expect(teachingRelationshipHolds).toHaveBeenCalledWith(
      s.prisma,
      expect.anything(),
      't1',
      [{ id: STU, organization_id: 'orgA' }],
    );
    expect(sectionsTeachingRelationshipHolds).toHaveBeenCalled();
  });

  it('refuses with the uniform 404 when the teacher does not teach the enrollment student', async () => {
    (teachingRelationshipHolds as jest.Mock).mockResolvedValue(false);
    const s = setup({
      enrollments: [{ students: { id: STU, organization_id: 'orgA' } }],
    });
    await expect(s.run({}, { id: ENR })).rejects.toThrow(NotFoundException);
  });

  it('refuses when the teacher does not teach the section, even if students check out', async () => {
    (sectionsTeachingRelationshipHolds as jest.Mock).mockResolvedValue(false);
    const s = setup({
      students: [{ id: STU, organization_id: 'orgA' }],
      sections: [
        { id: SEC, classes: { tenant_id: 't1', organization_id: 'orgA' } },
      ],
    });
    await expect(
      s.run({ student_id: STU, class_section_id: SEC }),
    ).rejects.toThrow(NotFoundException);
  });

  it('refuses when any requested row is missing from the caller scope (fewer rows than ids), without asking the relationship check', async () => {
    const s = setup({ enrollments: [], students: [], sections: [] });
    await expect(s.run({ student_id: STU })).rejects.toThrow(NotFoundException);
    await expect(s.run({}, { id: ENR })).rejects.toThrow(NotFoundException);
    await expect(s.run({ class_section_id: SEC })).rejects.toThrow(
      NotFoundException,
    );
    expect(teachingRelationshipHolds).not.toHaveBeenCalled();
    expect(sectionsTeachingRelationshipHolds).not.toHaveBeenCalled();
  });

  it('an enrollment whose student row is missing does not count as found', async () => {
    const s = setup({ enrollments: [{ students: null }] });
    await expect(s.run({}, { id: ENR })).rejects.toThrow(NotFoundException);
  });
});
