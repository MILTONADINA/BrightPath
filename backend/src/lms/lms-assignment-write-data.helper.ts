import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantInstant } from '../common/tenant-timezone.util';
import { UpdateLmsAssignmentDto } from './dto/update-lms-assignment.dto';

export function mergeLmsAssignmentRefs(
  existing: {
    course_id: string | null;
    course_offering_id: string | null;
    subject_id: string | null;
    class_id: string | null;
  },
  dto: UpdateLmsAssignmentDto,
) {
  return {
    course_id: dto.course_id !== undefined ? dto.course_id : existing.course_id,
    course_offering_id:
      dto.course_offering_id !== undefined
        ? dto.course_offering_id
        : existing.course_offering_id,
    subject_id:
      dto.subject_id !== undefined ? dto.subject_id : existing.subject_id,
    class_id: dto.class_id !== undefined ? dto.class_id : existing.class_id,
  };
}

export async function buildLmsAssignmentUpdateData(
  prisma: PrismaService,
  tenantId: string,
  dto: UpdateLmsAssignmentDto,
): Promise<Prisma.lms_assignmentsUncheckedUpdateInput> {
  const data: Prisma.lms_assignmentsUncheckedUpdateInput = {
    updated_at: new Date(),
  };
  if (dto.course_id !== undefined) data.course_id = dto.course_id;
  if (dto.course_offering_id !== undefined)
    data.course_offering_id = dto.course_offering_id;
  if (dto.subject_id !== undefined) data.subject_id = dto.subject_id;
  if (dto.class_id !== undefined) data.class_id = dto.class_id;
  if (dto.title !== undefined) data.title = dto.title;
  if (dto.description !== undefined) data.description = dto.description;
  if (dto.instructions !== undefined) data.instructions = dto.instructions;
  if (dto.max_score !== undefined)
    data.max_score = new Prisma.Decimal(dto.max_score);
  if (dto.due_date !== undefined)
    data.due_date = dto.due_date
      ? await resolveTenantInstant(prisma, tenantId, dto.due_date)
      : null;
  if (dto.allow_late_submission !== undefined)
    data.allow_late_submission = dto.allow_late_submission;
  if (dto.late_penalty_percent !== undefined)
    data.late_penalty_percent = new Prisma.Decimal(dto.late_penalty_percent);
  if (dto.is_published !== undefined) data.is_published = dto.is_published;
  return data;
}
