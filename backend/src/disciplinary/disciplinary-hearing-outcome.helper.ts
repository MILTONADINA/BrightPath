import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertHearingReceiptsBind } from './conduct/conduct-hearing-receipt.gate';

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
    select: { id: true, hearing_date: true },
  });
  if (!hearing) throw new NotFoundException('Hearing not found');

  // FR-006 / US-60.4: finalization is refused until the recorded receipts bind
  // accessible notice, accommodation and the learner/advocate participation (or
  // recorded absence) to the hearing's local date. Absence is never a waiver.
  await assertHearingReceiptsBind(prisma, tenantId, id, hearing.hearing_date);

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
  const { count } = await prisma.disciplinary_hearings.updateMany({
    where: { id, tenant_id: tenantId, is_final: { not: true } },
    data: {
      decision: outcome.decision,
      decision_rationale: rationale,
      is_final: true,
      updated_at: new Date(),
    },
  });
  if (count === 0) {
    throw new ConflictException('Hearing outcome has already been finalized');
  }
  return prisma.disciplinary_hearings.findFirst({
    where: { id, tenant_id: tenantId },
  });
}
