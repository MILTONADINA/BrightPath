import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Record a hearing's decision. Extracted from DisciplinaryHearingsService to
 * keep that file under the 200-line service cap.
 */
export async function recordHearingOutcome(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  outcome: { decision: string; notes: string; sanctionRecommended?: string },
) {
  const hearing = await prisma.disciplinary_hearings.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!hearing) throw new NotFoundException('Hearing not found');
  return prisma.disciplinary_hearings.update({
    where: { id },
    data: {
      decision: outcome.decision,
      decision_rationale: outcome.notes,
      updated_at: new Date(),
    },
  });
}
