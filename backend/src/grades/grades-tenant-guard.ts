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
  return tenantId;
}
