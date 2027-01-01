import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { refuse, type QueueActor } from '../../grades/request-queue/actor';
import { REPORT_FIELDS, type ReportField } from './catalogue';

/** The catalogue fields this person's live grants read at their school. */
export async function readableFields(
  tx: Prisma.TransactionClient,
  actor: QueueActor,
): Promise<ReportField[]> {
  const held = new Map<string, boolean>();
  for (const capability of new Set(REPORT_FIELDS.map((f) => f.capability)))
    held.set(
      capability,
      await holdsCapability(
        actor.tenantId,
        actor.organizationId,
        capability,
        actor.actorId,
        new Date(),
        tx,
        true,
      ),
    );
  return REPORT_FIELDS.filter((f) => held.get(f.capability));
}

/**
 * The session's live second factor and a live grant for every named field of
 * the one dataset. One field short refuses the whole report.
 */
export async function requireFields(
  tx: Prisma.TransactionClient,
  actor: QueueActor,
  dataset: string,
  keys: readonly string[],
): Promise<ReportField[]> {
  const proof = await loadSessionAssurance(tx, actor.actorId, actor.sessionId);
  if (!proof.elevation)
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor before saving this school record.',
    );
  const readable = await readableFields(tx, actor);
  const fields = keys.map((key) =>
    readable.find((f) => f.key === key && f.dataset === dataset),
  );
  if (fields.some((f) => !f))
    throw refuse('You may not read every field of this report.');
  return fields as ReportField[];
}
