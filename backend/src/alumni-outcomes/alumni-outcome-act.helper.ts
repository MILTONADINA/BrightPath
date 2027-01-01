/**
 * Feature 49: what chapter approval, metric withdrawal and the kill switch do
 * inside their writing transaction. After the school lock the session's second
 * factor and the live grant are read again, and one intent per act is kept.
 * Every refusal here is before the first write.
 */
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOutcomesCapability } from '../common/capabilities/alumni-outcomes.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { requestDigest } from './alumni-outcomes-intent.helper';
import type { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';

export type OutcomeAct =
  | 'CHAPTER_APPROVE'
  | 'METRIC_WITHDRAW'
  | 'METRIC_KILL_SWITCH'
  | 'JOURNEY_ENTER'
  | 'JOURNEY_VERIFY'
  | 'JOURNEY_END';

export interface OutcomeWrite<T> {
  resultId: string;
  resultVersion?: number;
  value: T;
}

/** Runs `write` once per intent; `replay` answers a faithful repeat. */
export type OutcomeRunner = <T>(
  tx: Prisma.TransactionClient,
  write: () => Promise<OutcomeWrite<T>>,
  replay: (resultId: string, resultVersion: number) => Promise<T>,
) => Promise<T>;

export function outcomeRunner(
  req: RoleScopedRequest,
  ctx: AlumniOutcomesContext,
  request: {
    act: OutcomeAct;
    capability: AlumniOutcomesCapability;
    intentId: string;
    content: unknown;
    /** The journey record acts share the lock publication takes. */
    lock?: 'alumni-evidence';
  },
): OutcomeRunner {
  const user = req.user as { sessionId?: string | null } | undefined;
  const sessionId = user?.sessionId ?? null;
  const { act, capability, intentId } = request;
  const digest = requestDigest(request.content);
  return async (tx, write, replay) => {
    const key = `${request.lock ?? 'alumni-outcomes'}:${ctx.tenantId}:${ctx.organizationId}`;
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
    );
    const { elevation } = await loadSessionAssurance(
      tx,
      ctx.actorId,
      sessionId,
    );
    if (!elevation) {
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your second factor, then try again.',
      );
    }
    const held = await holdsCapability(
      ctx.tenantId,
      ctx.organizationId,
      capability,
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
    const prior = await tx.alumni_outcome_act_intents.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: intentId },
    });
    if (prior) {
      if (
        prior.organization_id !== ctx.organizationId ||
        prior.actor_id !== ctx.actorId ||
        prior.act !== act ||
        prior.request_digest !== digest
      ) {
        throw Object.assign(
          new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
            message: 'This intent was already used for a different request.',
          }),
          { provenNoEffect: true },
        );
      }
      return replay(prior.result_id, prior.result_version);
    }
    const { resultId, resultVersion, value } = await write();
    await tx.alumni_outcome_act_intents.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: intentId,
        actor_id: ctx.actorId,
        act,
        request_digest: digest,
        result_id: resultId,
        result_version: resultVersion ?? 0,
      },
    });
    return value;
  };
}

/** A stored answer is given again only while the actor still holds the capability. */
export function outcomeReplayView(
  act: OutcomeAct,
  capability: AlumniOutcomesCapability,
): ReplayView {
  return async (prisma, tenantId, cached) => {
    const answer = (cached ?? {}) as { id?: string; version?: number };
    const intent =
      tenantId && answer.id
        ? await prisma.alumni_outcome_act_intents.findFirst({
            where: {
              tenant_id: tenantId,
              act,
              result_id: answer.id,
              result_version: answer.version ?? 0,
            },
          })
        : null;
    const held =
      !!intent &&
      (await holdsCapability(
        intent.tenant_id,
        intent.organization_id,
        capability,
        intent.actor_id,
        new Date(),
        prisma,
      ));
    if (!held) {
      throw new ForbiddenException('The capability is no longer held.');
    }
    return cached;
  };
}
