import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AssignmentContext,
  AssignmentDecisionInput,
} from '../boarding/assignment-lifecycle.helper';
import { assignmentConflict } from '../boarding/assignment-lifecycle.helper';

export interface HrAssignmentInput extends AssignmentDecisionInput {
  employment_id: string;
  kind: string;
  target_id: string;
}

/** PostgreSQL DATE must not silently truncate a caller's effective instant. */
export function validateHrAssignmentDates(input: HrAssignmentInput): void {
  for (const date of [input.effective_from, input.effective_to]) {
    if (date && date.toISOString().slice(11) !== '00:00:00.000Z') {
      throw new BadRequestException({ code: 'HR_ASSIGNMENT_DATE_REQUIRED' });
    }
  }
}

/** Read an EXISTING authoritative link, never create an academic assignment. */
export async function assertHrAssignmentTarget(
  tx: Prisma.TransactionClient,
  context: AssignmentContext,
  input: HrAssignmentInput,
  staff: { id: string; user_id: string },
): Promise<void> {
  const where = {
    tenant_id: context.tenantId,
    organization_id: context.schoolId,
  };
  let found: { id: string } | null = null;
  if (input.kind === 'department') {
    found = await tx.staff_departments.findFirst({
      where: {
        tenant_id: context.tenantId,
        staff_id: staff.id,
        department_id: input.target_id,
        joined_at: { lte: input.effective_from },
        ...(input.effective_to
          ? {
              OR: [{ left_at: null }, { left_at: { gte: input.effective_to } }],
            }
          : { left_at: null }),
        staff: { ...where, deleted_at: null },
        departments: { ...where, is_active: true },
      },
      select: { id: true },
    });
  } else if (input.kind === 'class') {
    found = await tx.classes.findFirst({
      where: {
        ...where,
        id: input.target_id,
        class_teacher_id: staff.id,
        is_active: true,
      },
      select: { id: true },
    });
  } else if (input.kind === 'subject') {
    found = await tx.subject_assignments.findFirst({
      where: {
        tenant_id: context.tenantId,
        id: input.target_id,
        teacher_user_id: staff.user_id,
        is_active: true,
        classes: { ...where, is_active: true },
        subjects: {
          tenant_id: context.tenantId,
          is_active: true,
        },
      },
      select: { id: true },
    });
  }
  // No job-position source was traced. Unknown is not an authoritative target.
  if (!found)
    throw new NotFoundException({ code: 'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE' });
}

export async function assertHrAssignmentPeriod(
  tx: Prisma.TransactionClient,
  context: AssignmentContext,
  input: HrAssignmentInput,
  employment: {
    status: string;
    effective_from: Date;
    effective_to: Date | null;
  },
): Promise<void> {
  if (
    employment.status !== 'active' ||
    input.effective_from < employment.effective_from ||
    (employment.effective_to &&
      (!input.effective_to || input.effective_to > employment.effective_to))
  )
    assignmentConflict();
  const exit = await tx.hr_exit_transitions.findFirst({
    where: {
      tenant_id: context.tenantId,
      organization_id: context.schoolId,
      employment_id: input.employment_id,
      state: { in: ['scheduled', 'effected'] },
      ...(input.effective_to
        ? { effective_at: { lt: input.effective_to } }
        : {}),
    },
    select: { id: true },
  });
  if (exit) assignmentConflict();
}
