import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';

export type ConflictRole = 'investigator' | 'decision_maker' | 'executor';

/**
 * FR-009 / FR-011 / FR-012 / US-60.4: a named person may act in an investigator,
 * decision-maker or executor role for a case only on the latest conflict-register
 * check for that person, case and role. No check is "not checked" (refused), never
 * "no conflict". A declared conflict is refused. Reads are predicated on the tenant
 * and the case.
 */
export async function assertConflictCleared(
  prisma: PrismaService,
  tenantId: string,
  incidentId: string,
  personId: string | null | undefined,
  role: ConflictRole,
): Promise<void> {
  // An absent actor cannot hold a check, so it is refused as undeclared.
  const latest =
    typeof personId === 'string'
      ? await prisma.conduct_conflict_checks.findFirst({
          where: {
            tenant_id: tenantId,
            behavior_incident_id: incidentId,
            person_user_id: personId,
            role,
          },
          orderBy: { checked_at: 'desc' },
          select: { conflict_declared: true },
        })
      : null;
  runConductGate(() => {
    if (!latest) {
      throw new ConductGateError(
        'CONFLICT_UNDECLARED',
        'No current conflict check is recorded for this person and case',
      );
    }
    if (latest.conflict_declared) {
      throw new ConductGateError(
        'CONFLICT_DECLARED',
        'The person declared a conflict for this case and role',
      );
    }
  });
}
