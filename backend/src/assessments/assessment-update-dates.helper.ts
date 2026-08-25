import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import type { UpdateAssessmentDto } from './dto/update-assessment.dto';

/** Resolve optional assessment calendar fields in the tenant timezone. */
export async function resolveAssessmentUpdateDates(
  prisma: PrismaService,
  tenantId: string,
  update: Pick<UpdateAssessmentDto, 'date' | 'due_date'>,
) {
  const dueDate = update.due_date
    ? await resolveTenantCalendarDateInput(prisma, tenantId, update.due_date)
    : undefined;
  const assessmentDate = update.date
    ? await resolveTenantCalendarDateInput(prisma, tenantId, update.date)
    : undefined;
  return { dueDate, assessmentDate };
}
