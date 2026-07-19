import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { CreatePracticalAssessmentDto } from '../dto/institution.dto';

/**
 * Tenant-scoped natural-key match for an existing practical assessment, factored
 * out of JssAssessmentsService to keep it under the 200-line god-file limit.
 *
 * jss_practical_assessments has no term_id/subject_id — `subject` is a plain
 * String and class_id is a nullable FK not written by createAssessment — so the
 * natural key for idempotent create is (tenant_id, subject, assessment_name,
 * assessment_date). The date defaults to "today" exactly as createAssessment
 * derives it, so a retry without a due_date still matches the prior row.
 */
export async function duplicateAssessmentWhere(
  prisma: PrismaService,
  tenantId: string,
  data: CreatePracticalAssessmentDto,
): Promise<Prisma.jss_practical_assessmentsWhereInput> {
  return {
    tenant_id: tenantId,
    subject: data.subject,
    assessment_name: data.name,
    // assessment_date is @db.Date and part of the dedup key. The no-due_date
    // create writes the TENANT-LOCAL calendar day (resolveTenantLocalDate), so
    // match that exactly here — a server-UTC `new Date()` is off-by-one near
    // tenant-midnight and lets a duplicate slip through on double-submit.
    assessment_date: data.due_date
      ? new Date(data.due_date)
      : new Date(await resolveTenantLocalDate(prisma, tenantId)),
  };
}
