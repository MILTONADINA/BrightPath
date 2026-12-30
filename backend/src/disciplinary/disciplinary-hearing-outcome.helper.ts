import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertHearingReceiptsBind } from './conduct/conduct-hearing-receipt.gate';
import { assertEveryAllegationDecided } from './conduct/conduct-allegation-finalize.gate';
import { assertConductRightsGovern } from './conduct/conduct-rights.gate';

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
    select: { id: true, hearing_date: true, incident_id: true },
  });
  if (!hearing) throw new NotFoundException('Hearing not found');

  // FR-006 / US-60.4: finalization is refused until the recorded receipts bind
  // accessible notice, accommodation and the learner/advocate participation (or
  // recorded absence) to the hearing's local date. Absence is never a waiver.
  await assertHearingReceiptsBind(prisma, tenantId, id, hearing.hearing_date);

  // FR-011 / US-60.4: each allegation of the incident is decided on its own first.
  await assertEveryAllegationDecided(prisma, tenantId, id, hearing.incident_id);

  // FR-017 / US-60.7: current competent rights and safeguarding policy governs.
  // A protected right in play (accommodation, advocacy, safeguarding escalation)
  // cannot be bypassed by local custom or skipped, and no restorative process
  // can be imposed as the outcome or the recommended sanction.
  await assertConductRightsGovern(prisma, tenantId, {
    incidentId: hearing.incident_id,
    hearingId: id,
    outcomes: [outcome.decision, outcome.sanctionRecommended],
  });

  // R71: a recorded ruling is FINAL. Without a guard a retry / concurrent
  // panelist / malicious re-POST silently overwrites an already-decided outcome
  // (e.g. 'expelled' → 'warning'), losing the original legal record with no 409.
  // Atomic compare-and-set on is_final ({ not: true } matches false AND null):
  // only a not-yet-final hearing is updated; a second attempt gets a 409.
  // R71: fold the recommended sanction into the rationale so the panel's input
  // isn't silently dropped (disciplinary_hearings has no structured column).
  const rationale = outcome.sanctionRecommended
    ? `${outcome.notes}\n\nRecommended sanction: ${outcome.sanctionRecommended}`
    : outcome.notes;
  // US-60.6 / FR-013: the finalization instant is recorded once, here, inside
  // the same compare-and-set. Appeal windows read it; later edits never move it.
  const finalizedAt = new Date();
  const { count } = await prisma.disciplinary_hearings.updateMany({
    where: { id, tenant_id: tenantId, is_final: { not: true } },
    data: {
      decision: outcome.decision,
      decision_rationale: rationale,
      is_final: true,
      finalized_at: finalizedAt,
      updated_at: finalizedAt,
    },
  });
  if (count === 0) {
    throw new ConflictException('Hearing outcome has already been finalized');
  }
  // FR-005 (BP-BLUEPRINT-0738-001): witness statements sit in the witness
  // purpose partition; the outcome response never discloses them (fail closed).
  const row = await prisma.disciplinary_hearings.findFirst({
    where: { id, tenant_id: tenantId },
  });
  return row && { ...row, witness_statements: null };
}
