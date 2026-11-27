import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { duplicateAssessmentWhere } from './jss-assessment-dedup.helper';
import { CreatePracticalAssessmentDto } from '../dto/institution.dto';

/**
 * Idempotent create for a JSS practical assessment.
 *
 * INV-TIME-003 — the calendar day is resolved ONCE and carried into both ends.
 * Previously the dedup lookup called `resolveTenantLocalDate` and the write
 * called it again, with an awaited `findFirst` (and a second `tenants.timezone`
 * round-trip) between them. A create started at 23:59:59.9 tenant time whose
 * write landed after local midnight deduped against day D and then filed the
 * row on D+1 — the dedup decision was made against a day the row does not
 * occupy. `assessment_date` is `@db.Date` on the CORRECT model
 * (schema.prisma `model jss_practical_assessments`), so a tenant-local
 * `YYYY-MM-DD` is the right value (INV-TIME-001/002).
 *
 * INV-CONC-001 — the check-then-create is serialized by the DATABASE. There is
 * no unique index on (tenant_id, subject, assessment_name, assessment_date) in
 * the applied schema, and INV-CONTRACT-008 forbids shipping code that depends
 * on a migration adding one, so the arbiter is a transaction-scoped advisory
 * lock over the natural key — the same mechanism `writeJssScoreSerialized`
 * already uses for the score state machine. Two concurrent double-submits now
 * queue: the loser observes the winner's committed row and returns it instead
 * of creating a second assessment shell that silently splits the class's
 * entered scores.
 */
export async function createAssessmentSerialized(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: CreatePracticalAssessmentDto,
) {
  const assessmentDay =
    data.due_date ?? (await resolveTenantLocalDate(prisma, tenantId));
  // The dedup key is built from the SAME resolved day that the write stores.
  const where = await duplicateAssessmentWhere(prisma, tenantId, {
    ...data,
    due_date: assessmentDay,
  });

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const lockKey = `jss_assessment:${tenantId}:${data.subject}:${data.name}:${assessmentDay}`;
    await tx.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
    `;

    const existing = await tx.jss_practical_assessments.findFirst({ where });
    if (existing) return existing;

    return tx.jss_practical_assessments.create({
      data: {
        tenant_id: tenantId,
        assessment_name: data.name,
        subject: data.subject,
        description: data.description,
        max_score: data.max_score ?? 100,
        skills_assessed: data.skills_assessed ?? [],
        assessment_date: new Date(assessmentDay),
        created_by: userId,
      },
    });
  });
}
