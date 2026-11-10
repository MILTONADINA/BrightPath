import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';

/**
 * FR-014 / US-77.7 - the examiner authority read. True only when the caller's staff
 * row (same tenant and school) is the examiner of the project's latest appointment.
 * Role labels never decide this; the appointment row does.
 */
export async function isLatestAppointedExaminer(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  project: ResearchProjectInScope,
): Promise<boolean> {
  const { tenantId, userId } = context;
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      organization_id: project.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) return false;
  const appointment = await prisma.examiner_appointments.findFirst({
    where: { tenant_id: tenantId, project_id: project.id },
    orderBy: { created_at: 'desc' },
    select: { examiner_id: true },
  });
  return appointment !== null && appointment.examiner_id === staff.id;
}
