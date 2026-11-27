import { resolveAudienceVersion } from './lms-attempt-audience.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

const student = { id: 's1', organization_id: 'o1' };
const at = new Date('2026-01-02T03:04:05.000Z');

function setup() {
  const prisma = {
    student_enrollments: { findFirst: jest.fn() },
    course_offerings: { findFirst: jest.fn() },
    student_course_enrollments: { findFirst: jest.fn() },
  };
  return { prisma, p: prisma as never };
}

describe('resolveAudienceVersion', () => {
  it('returns null for a learner in another school than the class anchor, without querying', async () => {
    const { prisma, p } = setup();
    const r = await resolveAudienceVersion(p, 't1', student, {
      anchor_kind: 'class_subject',
      class_id: 'c1',
      organization_id: 'o2',
    } as never);
    expect(r).toBeNull();
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('binds a tenant-scoped class enrolment version', async () => {
    const { prisma, p } = setup();
    prisma.student_enrollments.findFirst.mockResolvedValue({
      id: 'e1',
      updated_at: at,
    });
    const r = await resolveAudienceVersion(p, 't1', student, {
      anchor_kind: 'class_subject',
      class_id: 'c1',
      organization_id: 'o1',
    } as never);
    expect(r).toBe(`enrol:e1:${at.toISOString()}`);
    expect(
      prisma.student_enrollments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      student_id: 's1',
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
      class_sections: { class_id: 'c1' },
    });
  });

  it('returns null when the learner has no class enrolment', async () => {
    const { prisma, p } = setup();
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    expect(
      await resolveAudienceVersion(p, 't1', student, {
        anchor_kind: 'class_subject',
        class_id: 'c1',
        organization_id: 'o1',
      } as never),
    ).toBeNull();
  });

  it('resolves a course-offering audience through the offering course, tenant-scoped', async () => {
    const { prisma, p } = setup();
    prisma.course_offerings.findFirst.mockResolvedValue({
      course_id: 'course1',
    });
    prisma.student_course_enrollments.findFirst.mockResolvedValue({
      id: 'ce1',
      updated_at: at,
    });
    const a = {
      anchor_kind: 'course_offering',
      course_offering_id: 'co1',
    } as never;
    expect(await resolveAudienceVersion(p, 't1', student, a)).toBe(
      `course-enrol:ce1:${at.toISOString()}`,
    );
    expect(prisma.course_offerings.findFirst).toHaveBeenCalledWith({
      where: { id: 'co1', tenant_id: 't1' },
      select: { course_id: true },
    });
    expect(
      prisma.student_course_enrollments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      course_id: 'course1',
      student_id: 's1',
    });
    prisma.student_course_enrollments.findFirst.mockResolvedValue({
      id: 'ce2',
      updated_at: null,
    });
    expect(await resolveAudienceVersion(p, 't1', student, a)).toBe(
      'course-enrol:ce2:',
    );
    prisma.student_course_enrollments.findFirst.mockResolvedValue(null);
    expect(await resolveAudienceVersion(p, 't1', student, a)).toBeNull();
  });

  it('returns null for an unknown offering and for unsupported anchors', async () => {
    const { prisma, p } = setup();
    prisma.course_offerings.findFirst.mockResolvedValue(null);
    expect(
      await resolveAudienceVersion(p, 't1', student, {
        anchor_kind: 'course_offering',
        course_offering_id: 'x',
      } as never),
    ).toBeNull();
    expect(
      await resolveAudienceVersion(p, 't1', student, {
        anchor_kind: 'class_subject',
        class_id: null,
      } as never),
    ).toBeNull();
    expect(
      await resolveAudienceVersion(p, 't1', student, {
        anchor_kind: 'other',
      } as never),
    ).toBeNull();
  });
});
