import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  assertExecutorNotDecisionMaker,
  assertSanctionFindingValid,
  assertSanctionHasHearing,
} from './conduct/conduct-sanction-gate';
import { assertExecutorCompletionCleared } from './conduct/conduct-conflict-gate';
import { assertSanctionExecutable } from './conduct/conduct-outcome-execution.gate';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  type DisciplineActor,
  auditDiscipline,
  incidentLeafWhere,
  resolveDisciplineScope,
  studentLeafWhere,
} from './disciplinary-sanction-update.helper';

/**
 * Complete a disciplinary sanction. Extracted from DisciplinaryHearingsService
 * to keep that file under the 200-line service cap.
 *
 * R46 state-machine guard: `completed` is a terminal status. A bare
 * `update(where: { id })` after an existence check re-stamps the row regardless
 * of its current status, so two concurrent completers (or a re-run) could each
 * overwrite an already-terminal record's end_date/notes. This does an atomic,
 * status-scoped compare-and-set: `updateMany` filtered to a non-terminal status
 * returns `count === 0` when the sanction is already completed, mapped to 409.
 * On success it re-reads and returns the mutated row (same single-object shape
 * the bare update returned).
 *
 * FR-012 / US-60.5: completing a sanction is its execution. The actor (executor)
 * must hold a current conflict check and must not be the decision maker of the
 * sanction's finding, and the finding must still be final and substantiated with
 * no overturning appeal and no undecided appeal staying it. These gates and the
 * CAS run in one transaction, so a refused completion has no effect.
 *
 * FR-020: the sanction is reached only through tenant AND the school leaf (its
 * student and its live parent incident in the caller's schools); a foreign
 * school is the same 404. The transition carries an in-transaction audit row.
 */
export async function completeSanction(
  prisma: PrismaService,
  id: string,
  actor: DisciplineActor,
  notes?: string,
) {
  const { tenantId, actorId } = actor;
  const scope = await resolveDisciplineScope(
    prisma,
    actor,
    DISCIPLINE_MANAGE_ROLES,
  );
  const sanction = await prisma.disciplinary_sanctions.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      students: studentLeafWhere(tenantId, scope),
      behavior_incidents: incidentLeafWhere(tenantId, scope),
    },
  });
  if (!sanction) throw new NotFoundException('Sanction not found');
  // end_date is @db.Date: write the tenant-local calendar day (UTC-midnight),
  // else `new Date()` truncates to the UTC day and an east-of-UTC tenant near
  // local midnight records the wrong date.
  const endDate = new Date(await resolveTenantLocalDate(prisma, tenantId));
  return prisma.$transaction(async (tx) => {
    assertSanctionHasHearing(sanction.hearing_id);
    await assertSanctionFindingValid(tx, tenantId, sanction.hearing_id);
    await assertExecutorCompletionCleared(
      tx,
      tenantId,
      sanction.incident_id,
      actorId,
    );
    await assertExecutorNotDecisionMaker(
      tx,
      tenantId,
      sanction.hearing_id,
      actorId,
    );
    // FR-007 / FR-012: the execution policy runs on the stored, approved
    // outcome: no fine on the sanction, never counseling, approver is not the
    // executor, the exact type is still permitted by the policy in force, and a
    // protected-rights conflict (FR-017) denies before any effect.
    await assertSanctionExecutable(
      tx,
      tenantId,
      { ...sanction, hearing_id: sanction.hearing_id },
      actorId,
    );
    const { count } = await tx.disciplinary_sanctions.updateMany({
      where: { id, tenant_id: tenantId, status: { not: 'completed' } },
      data: { status: 'completed', end_date: endDate, notes },
    });
    if (count === 0) throw new ConflictException('Sanction already completed');
    await auditDiscipline(
      tx,
      actor,
      'discipline.sanction.completed',
      'disciplinary_sanction',
      id,
    );
    return tx.disciplinary_sanctions.findFirst({
      where: { id, tenant_id: tenantId },
    });
  });
}
