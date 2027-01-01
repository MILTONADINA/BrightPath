/**
 * J160: every draft, publication and ending runs the same way. One lock per
 * school, then the live grant and this session's second factor are read again
 * in the writing transaction, then the act's own intent decides whether this is
 * a repeat. Everything refused here, and every check of the act before its
 * first write, releases the Idempotency-Key.
 */
import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { InstitutionRulesCapability } from '../common/capabilities/institution-model-rules.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  rulesIntentDigest,
  type InstitutionRulesContext,
} from './institution-rules-scope.helper';

/** The request's context plus the provider session its proof belongs to. */
export type ActingContext = InstitutionRulesContext & {
  sessionId: string | null;
};

export type DraftAct = 'draft' | 'publish' | 'reject' | 'withdraw';

/** Another module's live read: the acting person, the school and the factor. */
export type LiveAuthority = (
  tx: Prisma.TransactionClient,
  ctx: ActingContext,
) => Promise<void>;

export interface ActInput<T> {
  capability: InstitutionRulesCapability | LiveAuthority;
  act: DraftAct;
  intentId: string;
  /** Everything the caller sent that the intent stands for. */
  payload: Record<string, unknown>;
  /** The stored result of this intent's first run. */
  replay: (tx: Prisma.TransactionClient, draftId: string) => Promise<T>;
  /** Checks, then the writes. Wrap every check before a write in `refusable`. */
  run: (
    tx: Prisma.TransactionClient,
    refusable: typeof beforeWrite,
  ) => Promise<{ draftId: string; result: T }>;
}

const logger = new Logger('InstitutionRulesDraftAct');

export function intentConflict(): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );
}

async function assertStillHeld(
  tx: Prisma.TransactionClient,
  ctx: ActingContext,
  capability: InstitutionRulesCapability | LiveAuthority,
): Promise<void> {
  if (typeof capability === 'function') return capability(tx, ctx);
  const elevation = await loadSessionElevation(tx, ctx.userId, ctx.sessionId);
  const held = await holdsCapability(
    ctx.tenantId,
    ctx.organizationId,
    capability,
    ctx.userId,
    new Date(),
    tx,
    elevation !== null,
  );
  if (held) return;
  logger.warn(`Institution rules capability denied: ${capability}`);
  throw new DomainException(
    ErrorCode.INSTITUTION_RULES_CAPABILITY_REQUIRED,
    'An institution-rules capability grant is required for this operation',
    { capability },
  );
}

export function actOnDraft<T>(
  prisma: PrismaService,
  ctx: ActingContext,
  input: ActInput<T>,
): Promise<T> {
  const digest = rulesIntentDigest(input.act, {
    organization_id: ctx.organizationId,
    ...input.payload,
  });
  return prisma.$transaction(async (tx) => {
    const prior = await beforeWrite(async () => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(
        hashtextextended(${`tvet-rule-draft:${ctx.tenantId}:${ctx.organizationId}`}, 0))`;
      await assertStillHeld(tx, ctx, input.capability);
      const found = await tx.tvet_rule_draft_intents.findFirst({
        where: { tenant_id: ctx.tenantId, intent_id: input.intentId },
      });
      if (
        found &&
        (found.organization_id !== ctx.organizationId ||
          found.actor_id !== ctx.userId ||
          found.content_digest !== digest)
      )
        intentConflict();
      return found;
    });
    if (prior) return input.replay(tx, prior.draft_id);
    const { draftId, result } = await input.run(tx, beforeWrite);
    await tx.tvet_rule_draft_intents.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: input.intentId,
        actor_id: ctx.userId,
        act: input.act,
        draft_id: draftId,
        content_digest: digest,
      },
    });
    return result;
  });
}
