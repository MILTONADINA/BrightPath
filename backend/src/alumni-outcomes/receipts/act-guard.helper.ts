/**
 * Feature 49 FR-019 / INV-AUTHZ-613: what every receipt act does inside its
 * writing transaction. After the school lock the grant and the session's second
 * factor are read again, and one intent per act is kept. Every refusal here is
 * before the first write.
 */
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../../common/capabilities/alumni-outcomes.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { requestDigest } from '../alumni-outcomes-intent.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';

export type ReceiptAct = 'ENTER' | 'VERIFY' | 'SUBMIT' | 'PUBLISH';

export interface ActRequest {
  ctx: AlumniOutcomesContext;
  sessionId: string | null;
  act: ReceiptAct;
  intentId: string;
  content: unknown;
}

export function actRequest(
  req: RoleScopedRequest,
  ctx: AlumniOutcomesContext,
  act: ReceiptAct,
  intentId: string,
  content: unknown,
): ActRequest {
  const user = req.user as { sessionId?: string | null } | undefined;
  return { ctx, sessionId: user?.sessionId ?? null, act, intentId, content };
}

export function refused(code: string, message: string): never {
  throw Object.assign(new ConflictException({ code, message }), {
    provenNoEffect: true,
  });
}

async function assertStillHeld(
  tx: Prisma.TransactionClient,
  { ctx, sessionId }: ActRequest,
): Promise<void> {
  const { elevation } = await loadSessionAssurance(tx, ctx.actorId, sessionId);
  if (!elevation) {
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Confirm your second factor, then try again.',
    );
  }
  const held = await holdsCapability(
    ctx.tenantId,
    ctx.organizationId,
    CAP.METRIC_ACTIVATE,
    ctx.actorId,
    new Date(),
    tx,
    true,
  );
  if (!held) {
    throw Object.assign(
      new ForbiddenException('The capability is no longer held.'),
      { provenNoEffect: true },
    );
  }
}

/**
 * Lock the school, read the authority again, then run `write` once per intent.
 * `replay` is the id already recorded for a faithful repeat.
 */
export async function actOnce<T>(
  tx: Prisma.TransactionClient,
  request: ActRequest,
  write: () => Promise<{ resultId: string; value: T }>,
  replay: (resultId: string) => Promise<T>,
): Promise<T> {
  const { ctx, act, intentId } = request;
  const key = `alumni-evidence:${ctx.tenantId}:${ctx.organizationId}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
  await assertStillHeld(tx, request);
  const digest = requestDigest(request.content);
  const prior = await tx.alumni_evidence_act_intents.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: intentId },
  });
  if (prior) {
    if (
      prior.organization_id !== ctx.organizationId ||
      prior.actor_id !== ctx.actorId ||
      prior.act !== act ||
      prior.request_digest !== digest
    ) {
      refused(
        'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        'This intent was already used for a different request.',
      );
    }
    return replay(prior.result_id);
  }
  const { resultId, value } = await write();
  await tx.alumni_evidence_act_intents.create({
    data: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      intent_id: intentId,
      actor_id: ctx.actorId,
      act,
      request_digest: digest,
      result_id: resultId,
    },
  });
  return value;
}
