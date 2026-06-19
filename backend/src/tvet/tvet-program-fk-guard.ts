import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R19-01: validate the client-supplied `program_id` FK on a `competency_units`
 * create belongs to the caller's tenant BEFORE the row is written.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the referenced `programs` row to exist in SOME tenant. Without this
 * guard a tenant-A ADMIN/PRINCIPAL could POST /tvet/competency-units with a
 * tenant-B `program_id`; the unit row is stamped tenant_id=A (from the JWT) yet
 * references a foreign program. TvetCompetencyService.findAllCompetencyUnits /
 * findCompetencyUnitById then eagerly `include: { programs: true }` with only a
 * tenant predicate on `competency_units` (never on the joined `programs` row),
 * leaking tenant-B's full program record (program_name, program_code, faculty,
 * department, description, admission_requirements) back to tenant A.
 *
 * Mirrors assertClassFksInTenant (R18-01) and the round-13 createCompetency
 * Assessment unit_id/enrollment_id guards: a uniform 404 on a missing/foreign
 * id (no cross-tenant existence oracle). A null/undefined value is skipped —
 * the create path always supplies tenant_id, so only a present `program_id` is
 * checked. (The `programs` model has no `deleted_at` column, so the existence
 * check is tenant-scoped only — mirroring terms.service.create's academic_years
 * guard.) Lives in its own file so TvetCompetencyService stays under the
 * backend god-file line limit.
 */
export async function assertProgramInTenant(
  prisma: PrismaService,
  tenantId: string,
  programId?: string | null,
): Promise<void> {
  if (!programId) return;
  const program = await prisma.programs.findFirst({
    where: { id: programId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!program) throw new NotFoundException('Program not found');
}
