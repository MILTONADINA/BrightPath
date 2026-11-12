import { PrismaService } from '../prisma/prisma.service';

/**
 * The most recent follow-up disposition of one lead in one school, or null when no
 * contact was ever recorded. Ordered newest first with the id as the tiebreak.
 */
export async function latestLeadDisposition(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  leadId: string,
): Promise<string | null> {
  const last = await prisma.admission_lead_followups.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      lead_id: leadId,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { disposition: true },
  });
  return last?.disposition ?? null;
}
