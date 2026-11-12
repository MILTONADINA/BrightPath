import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';

export type ConflictRole =
  | 'investigator'
  | 'decision_maker'
  | 'appeal_reviewer'
  | 'executor'
  | 'protective_reviewer';

/** Reads the conflict register; a transaction client satisfies this type too. */
export type ConflictReader = Pick<PrismaService, 'conduct_conflict_checks'>;

const CONFLICTED_MESSAGE =
  'The executor declared a conflict for this case and role';

/**
 * Latest conflict-register row for this person, case and role, or null when none
 * exists. An absent person cannot hold a check, so it reads as null. Reads are
 * predicated on the tenant and the case.
 */
async function readLatestConflict(
  client: ConflictReader,
  tenantId: string,
  incidentId: string,
  personId: string | null | undefined,
  role: ConflictRole,
): Promise<{ conflict_declared: boolean } | null> {
  if (typeof personId !== 'string') return null;
  return client.conduct_conflict_checks.findFirst({
    where: {
      tenant_id: tenantId,
      behavior_incident_id: incidentId,
      person_user_id: personId,
      role,
    },
    orderBy: { checked_at: 'desc' },
    select: { conflict_declared: true },
  });
}

/**
 * FR-009 / FR-011 / FR-012 / US-60.4: a named person may act in an investigator,
 * decision-maker or executor role for a case only on the latest conflict-register
 * check for that person, case and role. No check is "not checked" (refused), never
 * "no conflict". A declared conflict is refused. Reads are predicated on the
 * tenant and the case.
 */
export async function assertConflictCleared(
  prisma: ConflictReader,
  tenantId: string,
  incidentId: string,
  personId: string | null | undefined,
  role: ConflictRole,
): Promise<void> {
  const latest = await readLatestConflict(
    prisma,
    tenantId,
    incidentId,
    personId,
    role,
  );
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

/**
 * FR-012 / conflict table (feature 60, line 181): completing a sanction is its
 * execution, so the executor must hold a current conflict check. Undeclared is
 * refused as CONFLICT_UNDECLARED (422); a declared conflict answers 403 CONFLICTED
 * (conflict table line 183). Call inside the write transaction so no effect lands
 * when the check refuses.
 */
export async function assertExecutorCompletionCleared(
  client: ConflictReader,
  tenantId: string,
  incidentId: string,
  executorId: string | null | undefined,
): Promise<void> {
  const latest = await readLatestConflict(
    client,
    tenantId,
    incidentId,
    executorId,
    'executor',
  );
  if (latest?.conflict_declared === true) {
    throw new ForbiddenException({
      code: 'CONFLICTED',
      message: CONFLICTED_MESSAGE,
    });
  }
  runConductGate(() => {
    if (!latest) {
      throw new ConductGateError(
        'CONFLICT_UNDECLARED',
        'No current conflict check is recorded for this person and case',
      );
    }
  });
}
