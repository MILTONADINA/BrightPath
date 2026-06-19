import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shared FK tenant-ownership guards for the disciplinary child writes
 * (hearings / sanctions). Extracted as free functions so the services stay
 * under the backend service line limit (mirrors counseling.helpers).
 *
 * R8-10/R8-11: the DB role bypasses RLS and a raw FK only requires the parent
 * row to exist in SOME tenant, so a tenant-A caller could attach a hearing or
 * sanction to tenant-B's incident/student/hearing. The row would be stamped
 * tenant_id=A but the later list include joins by FK id (not re-filtered by
 * tenant) and leak tenant-B's student PII. Each guard yields a uniform 404 for
 * missing / soft-deleted / foreign ids (no cross-tenant existence oracle).
 */

/** Assert the parent incident exists, is live and belongs to the tenant. */
export async function assertIncidentInTenant(
  prisma: PrismaService,
  tenantId: string,
  incidentId: string,
): Promise<void> {
  const found = await prisma.behavior_incidents.findFirst({
    where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Incident not found');
}

/** Assert an (optional) parent hearing belongs to the caller's tenant. */
export async function assertHearingInTenant(
  prisma: PrismaService,
  tenantId: string,
  hearingId: string,
): Promise<void> {
  const found = await prisma.disciplinary_hearings.findFirst({
    where: { id: hearingId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Hearing not found');
}
