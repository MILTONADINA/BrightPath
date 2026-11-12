import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';

/**
 * FR-011 / US-60.4: a hearing is finalized only after every allegation of its
 * incident has its own recorded decision for that hearing. One decision for the
 * whole hearing is refused while an allegation is undecided. An incident with no
 * allegations has nothing to decide per allegation and keeps the hearing-level
 * decision path (see open questions).
 */
export async function assertEveryAllegationDecided(
  prisma: PrismaService,
  tenantId: string,
  hearingId: string,
  incidentId: string,
): Promise<void> {
  const allegations = await prisma.conduct_allegations.findMany({
    where: { tenant_id: tenantId, behavior_incident_id: incidentId },
    select: { id: true },
    take: 100,
  });
  if (allegations.length === 0) return;
  const decided = await prisma.conduct_hearing_allegation_decisions.findMany({
    where: { tenant_id: tenantId, hearing_id: hearingId },
    select: { allegation_id: true },
    take: 100,
  });
  const done = new Set(decided.map((row) => row.allegation_id));
  runConductGate(() => {
    if (allegations.some((allegation) => !done.has(allegation.id))) {
      throw new ConductGateError(
        'REASONS_MISSING',
        'Every allegation needs its own recorded decision before finalization',
      );
    }
  });
}
