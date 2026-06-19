import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantOrganizationId } from '../common/organization-tenant-guard';
import { assertTimetableFksInTenant } from './timetable-tenant-guard';
import { CreateTimetableDto } from './dto/timetable.dto';

/**
 * Build + persist a timetable from the validated CreateTimetableDto.
 *
 * Kept in its own file so TimetableService stays under the backend god-file line
 * limit. Two drift defences live here:
 *  - organization_id is a NOT-NULL FK the client must NOT supply — it is stamped
 *    from the caller's tenant (resolveTenantOrganizationId), so the portal's
 *    client-sent organization_id is ignored.
 *  - the write is an explicit typed allowlist (no `{ ...dto }` spread), so a DTO
 *    field that drifts from a real timetables column fails tsc instead of being
 *    silently spread into the create.
 */
export async function createTimetableForTenant(
  prisma: PrismaService,
  dto: CreateTimetableDto,
  tenantId: string,
) {
  await assertTimetableFksInTenant(prisma, tenantId, {
    academic_year_id: dto.academic_year_id,
    term_id: dto.term_id,
  }); // R9-01-sib
  const organizationId = await resolveTenantOrganizationId(prisma, tenantId);
  const data: Prisma.timetablesUncheckedCreateInput = {
    tenant_id: tenantId,
    organization_id: organizationId,
    academic_year_id: dto.academic_year_id,
    term_id: dto.term_id,
    name: dto.name,
    type: dto.type,
    effective_from: dto.effective_from,
    effective_to: dto.effective_to,
    is_active: dto.is_active,
  };
  return prisma.timetables.create({
    data,
    include: { academic_years: true, terms: true },
  });
}
