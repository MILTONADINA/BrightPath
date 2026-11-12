import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type OperationState,
  mayDispatch,
  providerResultMatchesDecision,
  revalidateBeforeDelayedEffect,
  stateAfterPostSendTimeout,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  containsCardNumberDeep,
  maskedCardHint,
} from '../common/provider-card-canary.helper';
import {
  admissionRequest,
  commandFromIntent,
  denialException,
} from './provider-money-messages-identity.helper';
import type {
  ProviderDispatchRequest,
  ProviderDispatchResult,
  ProviderOperationAdapter,
} from './provider-operation-adapter';
import {
  type EffectRow,
  type IntentRow,
  auditOperation,
  loadExactDecisions,
  transitionOperation,
} from './provider-operation-store.helper';
import { recordOperationRecordStatus } from './provider-operation-records.helper';

export interface DispatchDeps {
  prisma: PrismaService;
  adapter: ProviderOperationAdapter;
  encryption: EncryptionService;
}

export function dispatchRequestFor(
  intent: IntentRow,
  effect: EffectRow,
): ProviderDispatchRequest {
  return {
    operation: intent.operation as ProviderDispatchRequest['operation'],
    effectId: effect.id,
    provider: intent.provider,
    accountRef: intent.account_ref,
    environment: intent.environment as ProviderDispatchRequest['environment'],
    country: intent.country,
    amountMinor: intent.amount_minor === null ? null : String(intent.amount_minor),
    currency: intent.currency,
    counterpartyRef: intent.recipient_ref ?? intent.payer_id,
  };
}

/**
 * Dispatch one REQUESTED intent exactly once.
 * 1. FR-014: re-derive authority from the CURRENT decisions; deny before effect.
 * 2. Claim REQUESTED -> AWAITING_PROVIDER conditionally; only the winner sends.
 * 3. Map the provider outcome; a post-send timeout or thrown error is
 *    INDETERMINATE and never resent (FR-006).
 */
export async function dispatchOnce(
  deps: DispatchDeps,
  intent: IntentRow,
  effect: EffectRow,
  actorId: string,
  now: Date,
): Promise<{ hostedEntryRef: string | null }> {
  if (!mayDispatch(intent.state as OperationState)) return { hostedEntryRef: null };
  const command = commandFromIntent(intent);
  const decisions = await loadExactDecisions(
    deps.prisma,
    intent.tenant_id,
    intent.organization_id,
    'MONEY',
    intent.operation,
  );
  const verdict = revalidateBeforeDelayedEffect(
    admissionRequest(intent.tenant_id, command),
    intent.decision_id,
    decisions,
    now,
  );
  if (verdict.outcome === 'deny') {
    await deps.prisma.$transaction(async (tx) => {
      await transitionOperation(tx, intent, effect, 'FAILED', { actorId });
      await recordOperationRecordStatus(tx, intent);
      await auditOperation(tx, audit(intent, actorId, 'operation.admission.denied', verdict.reason));
    });
    throw denialException(verdict.reason);
  }
  const claimed = await deps.prisma.$transaction((tx) =>
    transitionOperation(tx, intent, effect, 'AWAITING_PROVIDER', { actorId }),
  );
  if (!claimed) return { hostedEntryRef: null };

  let result: ProviderDispatchResult;
  try {
    result = await deps.adapter.dispatch(dispatchRequestFor(intent, effect));
  } catch {
    result = {
      outcome: 'TIMEOUT_AFTER_SEND',
      providerRef: null,
      accountRef: null,
      currency: null,
    };
  }
  return applyProviderResult(deps, intent, effect, result, actorId);
}

/** Shared by dispatch and reconciliation-by-query. */
export async function applyProviderResult(
  deps: DispatchDeps,
  intent: IntentRow,
  effect: EffectRow,
  result: ProviderDispatchResult,
  actorId: string | null,
  mode: 'dispatch' | 'query' = 'dispatch',
): Promise<{ hostedEntryRef: string | null }> {
  const succeeded = result.outcome === 'SUCCEEDED';
  const tokenDigest =
    succeeded && intent.operation === 'TOKENIZE' && result.providerToken
      ? createHash('sha256').update(result.providerToken).digest('hex')
      : null;
  const quarantine =
    containsCardNumberDeep(result) ||
    (succeeded &&
      !providerResultMatchesDecision(
        { accountRef: intent.account_ref, currency: intent.currency },
        { accountRef: result.accountRef ?? '', currency: result.currency },
      )) ||
    (tokenDigest !== null && (await tokenAlreadyBound(deps, intent, tokenDigest)));
  const from = intent.state as OperationState;
  const target = quarantine ? 'FAILED' : targetState(from, result, mode);
  await deps.prisma.$transaction(async (tx) => {
    if (target !== from) {
      await transitionOperation(tx, intent, effect, target, {
        providerRef: quarantine ? null : result.providerRef,
        actorId,
      });
    }
    if (!quarantine && target === 'SUCCEEDED' && tokenDigest && result.providerToken) {
      await bindToken(deps, tx, intent, result.providerToken, tokenDigest, result);
    }
    await recordOperationRecordStatus(tx, intent);
    const action = quarantine
      ? 'operation.quarantined'
      : target === 'INDETERMINATE'
        ? 'operation.indeterminate'
        : mode === 'query'
          ? 'operation.reconciled'
          : 'operation.effect.transitioned';
    await auditOperation(tx, audit(intent, actorId, action, target));
  });
  if (result.outcome === 'THROTTLED' && mode === 'dispatch') {
    throw new DomainException(
      ErrorCode.PROVIDER_THROTTLED,
      'The provider is throttling requests; try again later with a new intent',
    );
  }
  const hosted =
    intent.operation === 'TOKENIZE' && !quarantine && target !== 'FAILED'
      ? (result.hostedEntryRef ?? null)
      : null;
  return { hostedEntryRef: hosted };
}

function targetState(
  from: OperationState,
  result: ProviderDispatchResult,
  mode: 'dispatch' | 'query',
): OperationState {
  if (result.outcome === 'SUCCEEDED') return 'SUCCEEDED';
  if (result.outcome === 'FAILED') return 'FAILED';
  if (mode === 'query') return from; // unknown stays unknown; never resent
  if (result.outcome === 'ACCEPTED') return from;
  if (result.outcome === 'TIMEOUT_AFTER_SEND') return stateAfterPostSendTimeout();
  // NOT_SENT (no adapter) and THROTTLED: the provider did not act.
  return 'FAILED';
}

/** Edge case: a token already bound to another payer or tenant is rejected. */
async function tokenAlreadyBound(
  deps: DispatchDeps,
  intent: IntentRow,
  digest: string,
): Promise<boolean> {
  const existing = await deps.prisma.payment_methods_tokens.findUnique({
    where: {
      provider_provider_token_digest: {
        provider: intent.provider,
        provider_token_digest: digest,
      },
    },
    select: { id: true },
  });
  return existing !== null;
}

/** FR-011: store only the opaque token, encrypted, bound to tenant + payer. */
async function bindToken(
  deps: DispatchDeps,
  tx: Prisma.TransactionClient,
  intent: IntentRow,
  token: string,
  digest: string,
  result: ProviderDispatchResult,
): Promise<void> {
  if (!intent.payer_id) return;
  await tx.payment_methods_tokens.create({
    data: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      payer_id: intent.payer_id,
      intent_ref: intent.id,
      provider: intent.provider,
      provider_token_ciphertext: deps.encryption.encrypt(token),
      provider_token_digest: digest,
      brand_last4_masked: maskedCardHint(result.cardBrand, result.cardLast4),
    },
  });
}

function audit(intent: IntentRow, actorId: string | null, action: string, outcome: string) {
  return {
    tenantId: intent.tenant_id,
    organizationId: intent.organization_id,
    actorId,
    action,
    intentRef: intent.id,
    operation: intent.operation,
    decisionId: intent.decision_id,
    outcome,
  };
}
