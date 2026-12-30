import { NotFoundException } from '@nestjs/common';
import { submitStudentAssignment } from '../../assignment-submit.helper';
import {
  ASSIGNMENT,
  LEARNER,
  STUDENT,
  TENANT,
  asPrisma,
  journeyPrismaMock,
} from '../lms-assignment-journey.spec-helper';

/**
 * US-64.2 (legacy route after DC-1, stage3 merge a39639c17): the attempt contract is feature
 * 65's POST /lms/assignments/:id/submit. The deprecated legacy route keeps one single-row path
 * for legacy-anchored assignments only: a learner is never told the work was submitted unless
 * the row was written after every check, a versioned assignment is never served by it, and the
 * row never carries a file URL.
 */
function setup(legacyStatus: string | null = null, anchorKind = 'legacy') {
  const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
    assignment_submissions: Record<string, jest.Mock>;
    student_enrollments: Record<string, jest.Mock>;
  };
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.student_enrollments = {
    findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
  };
  prisma.lms_assignments.findFirst.mockResolvedValue({
    id: ASSIGNMENT,
    class_id: 'class-1',
    due_date: null,
    is_published: true,
    anchor_kind: anchorKind,
  });
  const existing = legacyStatus
    ? {
        id: 'l1',
        status: legacyStatus,
        updated_at: new Date('2026-11-01T00:00:00Z'),
        graded_at: null,
      }
    : null;
  prisma.assignment_submissions = {
    findUnique: jest
      .fn()
      .mockResolvedValueOnce(existing)
      .mockResolvedValue({ id: 'l1', status: 'submitted' }),
    create: jest.fn().mockResolvedValue({ id: 'l1', status: 'submitted' }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return prisma;
}

const input = {
  assignmentId: ASSIGNMENT,
  tenantId: TENANT,
  dto: { text_content: 't' },
  userId: LEARNER,
};

describe('US-64.2 legacy submit shows truthful states', () => {
  it.each(['class_subject', 'course_offering'])(
    'a %s-anchored (versioned) assignment is never served and writes no legacy row',
    async (anchor) => {
      const prisma = setup(null, anchor);
      await expect(
        submitStudentAssignment(asPrisma(prisma), input),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    },
  );

  it('a written legacy row reads as submitted and never carries file_urls', async () => {
    const prisma = setup();
    const out = (await submitStudentAssignment(asPrisma(prisma), input)) as {
      status: string;
    };
    expect(out.status).toBe('submitted');
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      status: 'submitted',
      tenant_id: TENANT,
      student_id: STUDENT,
    });
    expect(data).not.toHaveProperty('file_urls');
  });

  it('an existing draft becomes the submission; only from draft, compare-and-set', async () => {
    const prisma = setup('draft');
    await submitStudentAssignment(asPrisma(prisma), input);
    expect(
      prisma.assignment_submissions.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'l1',
      tenant_id: TENANT,
      status: 'draft',
    });
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });
});
