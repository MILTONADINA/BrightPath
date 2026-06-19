import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { assertStudentEnrolledInAssignmentClass } from './assignment-grade-authz';

/**
 * Student-submit write path for assignment_submissions, extracted from
 * AssignmentSubmissionsService to keep that service under its line limit.
 *
 * tenant_id + the submitting student are resolved from the JWT (tenantId from
 * req.user.tenant_id; the student row via profile_id === req.user.sub), NEVER
 * from the client body. The assignment must exist in-tenant and be published.
 * Late submissions are flagged 'late' vs 'submitted' against due_date and
 * rejected once the window has passed unless the assignment allows late work.
 * The student must be enrolled in the assignment's class. The write UPSERTs on
 * the (assignment_id, student_id) natural key, so a double-submit updates the
 * existing row instead of duplicating it (idempotent).
 */
export async function submitStudentAssignment(
  prisma: PrismaService,
  params: {
    assignmentId: string;
    tenantId: string;
    dto: CreateSubmissionDto;
    userId?: string;
  },
) {
  const { assignmentId, tenantId, dto, userId } = params;
  if (!userId) {
    throw new ForbiddenException('No authenticated student');
  }

  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!student) {
    throw new ForbiddenException('Only an enrolled student may submit');
  }

  const assignment = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId },
    select: {
      id: true,
      class_id: true,
      due_date: true,
      is_published: true,
      allow_late_submission: true,
    },
  });
  if (!assignment) {
    throw new NotFoundException('Assignment not found');
  }
  if (!assignment.is_published) {
    throw new BadRequestException('This assignment is not open for submission');
  }

  await assertStudentEnrolledInAssignmentClass(prisma, {
    tenantId,
    studentId: student.id,
    classId: assignment.class_id,
  });

  const now = new Date();
  const isLate = assignment.due_date != null && now > assignment.due_date;
  if (isLate && !assignment.allow_late_submission) {
    throw new BadRequestException('This assignment is past its due date');
  }

  const data = {
    submission_text: dto.text_content ?? null,
    status: isLate ? 'late' : 'submitted',
    submitted_at: now,
    updated_at: now,
  };
  // Idempotent: upsert on the (assignment_id, student_id) unique key so a
  // repeated submit updates the row in place rather than 409-ing or duping.
  return prisma.assignment_submissions.upsert({
    where: {
      assignment_id_student_id: {
        assignment_id: assignmentId,
        student_id: student.id,
      },
    },
    create: {
      tenant_id: tenantId,
      assignment_id: assignmentId,
      student_id: student.id,
      ...data,
    },
    update: data,
  });
}
