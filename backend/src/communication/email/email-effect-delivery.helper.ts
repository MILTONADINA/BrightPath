/**
 * BPB-API-REPLAY FR-006 / FR-007 / US-56.2 — transactional email delivery
 * through the reserve-first external-effect boundary.
 *
 * 1. reserve(): provider headroom, the RESERVED effect row and its durable
 *    audit fact, in one transaction, BEFORE anything can be sent;
 * 2. initiate(): actor authority and release-profile admission are rechecked
 *    at the effect boundary; the effect is INDETERMINATE before the provider
 *    is called and stays so until authenticated status reconciliation.
 *
 * A retry with the same intent never creates a second effect: the unique
 * (tenant_id, intent_id) reservation is found and handed back to initiate(),
 * which re-sends nothing once the effect left RESERVED. Every query carries
 * tenant_id AND organization_id (Prisma bypasses RLS).
 */
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type {
  ApiReplayEffectBoundaryService,
  ApiReplayEffectScope,
} from '../../common/api-replay/api-replay-effect-boundary.service';
import {
  API_REPLAY_EMAIL_OPERATION,
  API_REPLAY_SANDBOX_EMAIL_PROVIDER,
} from '../../common/api-replay/api-replay-effect.ports';
import type { EmailOptions, EmailResult } from './email.service';

/** Who sends, for which school, under which durable intent. */
export interface EmailEffectContext {
  readonly scope: ApiReplayEffectScope;
  readonly reminderLearner?: string;
  /** UUID intent id: one intent is at most one email effect, ever. */
  readonly intentId: string;
}

export type EmailEffectBoundary = Pick<
  ApiReplayEffectBoundaryService,
  'reserve' | 'initiate'
>;

export type EmailEffectStore = Pick<
  PrismaService,
  '$transaction' | 'api_replay_external_effects'
>;

export const EMAIL_EFFECT_ERRORS = {
  denied: 'EMAIL_EFFECT_DENIED',
  indeterminate: 'EMAIL_EFFECT_INDETERMINATE',
  scopeInvalid: 'EMAIL_EFFECT_SCOPE_INVALID',
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function contextIsComplete(effect: EmailEffectContext): boolean {
  const { tenantId, organizationId, actorId } = effect.scope;
  return [tenantId, organizationId, actorId, effect.intentId].every(
    (v) => typeof v === 'string' && UUID.test(v),
  );
}

function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: unknown })?.code === 'P2002';
}

/** Reserve, or find this intent's existing reservation (never a second one). */
async function reserveOrFindEmailEffect(
  boundary: EmailEffectBoundary,
  store: EmailEffectStore,
  effect: EmailEffectContext,
): Promise<string> {
  try {
    return await store.$transaction((tx) =>
      boundary.reserve(tx, effect.scope, {
        intentId: effect.intentId,
        catalogueOperationId: API_REPLAY_EMAIL_OPERATION,
        provider: API_REPLAY_SANDBOX_EMAIL_PROVIDER,
      }),
    );
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const existing = await store.api_replay_external_effects.findFirst({
      where: {
        tenant_id: effect.scope.tenantId,
        organization_id: effect.scope.organizationId,
        intent_id: effect.intentId,
        catalogue_operation_id: API_REPLAY_EMAIL_OPERATION,
      },
      select: { id: true },
    });
    // The intent belongs to another school or operation: never reuse it.
    if (!existing) throw err;
    return existing.id;
  }
}

function deniedOrIndeterminate(err: unknown, effectId?: string): EmailResult {
  if (
    err instanceof DomainException &&
    err.code === ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE
  ) {
    return {
      success: false,
      error: EMAIL_EFFECT_ERRORS.indeterminate,
      effectId,
      effectState: 'INDETERMINATE',
    };
  }
  if (
    err instanceof DomainException &&
    err.code === ErrorCode.IDEMPOTENCY_EFFECT_DENIED
  ) {
    return {
      success: false,
      error: EMAIL_EFFECT_ERRORS.denied,
      effectId,
      ...(effectId ? { effectState: 'RESERVED' as const } : {}),
    };
  }
  throw err;
}

/**
 * Deliver one transactional email only through the effect boundary.
 *
 * envelope: like EmailSenderService.sendEmail, a refused or unknown outcome is
 * per-message data (success:false + code), never a fabricated delivery. A
 * provider acceptance reports success with effectState INDETERMINATE: it is
 * not a confirmation until status reconciliation says so.
 */
export async function deliverEmailThroughEffectBoundary(
  boundary: EmailEffectBoundary,
  store: EmailEffectStore,
  effect: EmailEffectContext,
  options: EmailOptions,
): Promise<EmailResult> {
  if (!contextIsComplete(effect)) {
    return { success: false, error: EMAIL_EFFECT_ERRORS.scopeInvalid };
  }
  let effectId: string | undefined;
  try {
    effectId = await reserveOrFindEmailEffect(boundary, store, effect);
    const result = effect.reminderLearner
      ? await boundary.initiate(
          effect.scope,
          effectId,
          options,
          effect.reminderLearner,
        )
      : await boundary.initiate(effect.scope, effectId, options);
    if (result.withheld) {
      return {
        success: false,
        error: EMAIL_EFFECT_ERRORS.denied,
        effectId,
        effectState: result.state,
      };
    }
    if (!result.reference) {
      return {
        success: false,
        error: EMAIL_EFFECT_ERRORS.indeterminate,
        effectId,
        effectState: 'INDETERMINATE',
      };
    }
    return {
      success: true,
      messageId: result.reference,
      effectId,
      effectState: 'INDETERMINATE',
    };
  } catch (err) {
    return deniedOrIndeterminate(err, effectId);
  }
}
