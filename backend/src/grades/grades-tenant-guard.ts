import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';

/**
 * Server-authoritative tenant enforcement for grade writes.
 *
 * Grade create/upsert/bulk endpoints accept a `tenant_id` on the body (the DTO
 * requires it), but it must NEVER be trusted — an authenticated teacher could
 * otherwise inject grades into another tenant by sending a foreign tenant_id /
 * student_id. This resolves the caller's tenant from their profile, forces it
 * onto every dto, and confirms each referenced student belongs to it.
 *
 * Throws TENANT_NOT_FOUND (404) when the caller has no tenant context, and
 * AUTH_TENANT_MISMATCH (403) when any referenced student is outside the tenant.
 */
export async function scopeGradesToCaller(
  prisma: PrismaService,
  dtos: CreateGradeDto[],
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'No tenant context for the current user',
      { userId },
    );
  }
  const tenantId = profile.tenant_id;

  for (const dto of dtos) dto.tenant_id = tenantId;

  const studentIds = [...new Set(dtos.map((d) => d.student_id))];
  if (studentIds.length > 0) {
    const owned = await prisma.students.findMany({
      where: { id: { in: studentIds }, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
      take: studentIds.length,
    });
    const ownedIds = new Set(owned.map((s) => s.id));
    const foreign = studentIds.filter((id) => !ownedIds.has(id));
    if (foreign.length > 0) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        'One or more students are not in your tenant',
        { studentIds: foreign },
      );
    }
  }

  // R7-07 sibling: the student check above is not enough. The subject_id /
  // assessment_id / class_id / term_id on each dto are equally client-supplied,
  // so a teacher could attach a grade to another tenant's subject, assessment,
  // class section, or term. Confirm every referenced FK is the caller's too.
  await assertGradeRefsToCaller(prisma, dtos, tenantId);

  return tenantId;
}

/** Batch-check that the ids exist within the tenant; returns the foreign ones. */
async function foreignIds(
  query: (ids: string[]) => Promise<{ id: string }[]>,
  ids: string[],
): Promise<string[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const owned = await query(unique);
  const ownedIds = new Set(owned.map((r) => r.id));
  return unique.filter((id) => !ownedIds.has(id));
}

/**
 * Server-authoritative FK enforcement for grade writes.
 *
 * scopeGradesToCaller only proves the referenced *students* are the caller's.
 * The subject_id / assessment_id / class_id / term_id on each dto are equally
 * client-supplied, so a teacher could otherwise attach a grade to a
 * foreign-tenant subject, assessment, class section, or term. This confirms
 * every referenced FK belongs to the caller's tenant and rejects the write
 * (AUTH_TENANT_MISMATCH, 403) on the first table that has a foreign reference.
 *
 * Call AFTER scopeGradesToCaller so `tenantId` is the resolved caller tenant.
 */
export async function assertGradeRefsToCaller(
  prisma: PrismaService,
  dtos: CreateGradeDto[],
  tenantId: string,
): Promise<void> {
  const checks: { field: string; foreign: string[] }[] = [
    {
      field: 'subjects',
      foreign: await foreignIds(
        (ids) =>
          prisma.subjects.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.subject_id),
      ),
    },
    {
      field: 'assessments',
      foreign: await foreignIds(
        (ids) =>
          prisma.assessments.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.assessment_id),
      ),
    },
    {
      field: 'class_sections',
      foreign: await foreignIds(
        (ids) =>
          prisma.class_sections.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.class_id),
      ),
    },
    {
      field: 'terms',
      foreign: await foreignIds(
        (ids) =>
          prisma.terms.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.term_id),
      ),
    },
  ];
  for (const { field, foreign } of checks) {
    if (foreign.length > 0) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        `One or more ${field} are not in your tenant`,
        { field, ids: foreign },
      );
    }
  }
}
