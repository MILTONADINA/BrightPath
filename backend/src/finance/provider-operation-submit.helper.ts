import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PENDING_STATES,
  admitProviderOperation,
  classifyIntentReplay,
  operationInputDigest,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  type ProviderOperationActor,
  type ProviderOperationCommand,
  admissionRequest,
  denialException,
  digestInputs,
  exactAmount,
} from './provider-money-messages-identity.helper';
import {
  type EffectRow,
  type IntentRow,
  auditOperation,
  findEffect,
  findIntentByIntentId,
  insertIntentWithEffect,
  loadExactDecisions,
} from './provider-operation-store.helper';
import { insertOperationRecord } from './provider-operation-records.helper';
import { containsCardNumber } from '../common/provider-card-canary.helper';

export interface SubmittedOperation {
  intent: IntentRow;
  effect: EffectRow;
  replayed: boolean;
}

/**
 * Create (or replay) one intent, deciding admission BEFORE any effect.
 *
 * - Same intent_id + same effect-defining inputs: the original intent and
 *   effect come back (no second mandate, payout, prompt or token).
 * - Same intent_id + any changed input: 409 PROVIDER.INTENT.CONFLICT.
 * - No exact decision for this operation (e.g. only COLLECTION is admitted):
 *   denied with an audit fact and nothing written to the intent tables.
 */
export async function submitProviderOperation(
  prisma: PrismaService,
  actor: ProviderOperationActor,
  command: ProviderOperationCommand,
  now: Date,
): Promise<SubmittedOperation> {
  // FR-011: a card number or provider credential is never an opaque reference.
  // Refuse before any row, audit fact, or provider call.
  const refs = [
    command.accountRef,
    command.recipientRef,
    command.obligationRef,
  ];
  const isUuid = (ref: string) =>
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ref);
  if (refs.some((ref) => typeof ref === 'string' && /credential/i.test(ref))) {
    throw new DomainException(
      ErrorCode.PROVIDER_ACCOUNT_MISMATCH,
      'The provider or account is not the one this operation is admitted for',
    );
  }
  if (
    refs.some(
      (ref) =>
        typeof ref === 'string' && !isUuid(ref) && containsCardNumber(ref),
    )
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Reference is not opaque',
    );
  }
  const amount = exactAmount(command);
  const digest = operationInputDigest(digestInputs(command));
  const replay = await replayIfKnown(prisma, actor.tenantId, command, digest);
  if (replay) return replay;

  const decisions = await loadExactDecisions(
    prisma,
    actor.tenantId,
    command.organizationId,
    'MONEY',
    command.operation,
  );
  const verdict = admitProviderOperation(
    admissionRequest(actor.tenantId, command),
    decisions,
    now,
  );
  if (verdict.outcome === 'deny') {
    await auditOperation(prisma, {
      tenantId: actor.tenantId,
      organizationId: command.organizationId,
      actorId: actor.userId,
      action: 'operation.admission.denied',
      intentRef: null,
      operation: command.operation,
      decisionId: null,
      outcome: verdict.reason,
    });
    throw denialException(verdict.reason);
  }
  if (command.operation === 'PROMPT') {
    await assertNoPendingPrompt(prisma, actor.tenantId, command);
  }
  try {
    const created = await prisma.$transaction(async (tx) => {
      const pair = await insertIntentWithEffect(tx, {
        tenantId: actor.tenantId,
        organizationId: command.organizationId,
        operation: command.operation,
        intentId: command.intentId,
        inputDigest: digest,
        decisionId: verdict.decisionId,
        provider: command.provider,
        accountRef: command.accountRef,
        environment: command.environment,
        country: command.country.toUpperCase(),
        amountMinor: amount,
        currency: command.currency ? command.currency.toUpperCase() : null,
        payerId: command.payerId,
        recipientRef: command.recipientRef,
        obligationRef: command.obligationRef,
        requestedBy: actor.userId,
      });
      await insertOperationRecord(tx, pair.intent, pair.effect);
      await auditOperation(tx, {
        tenantId: actor.tenantId,
        organizationId: command.organizationId,
        actorId: actor.userId,
        action: 'operation.intent.created',
        intentRef: pair.intent.id,
        operation: command.operation,
        decisionId: verdict.decisionId,
        outcome: 'REQUESTED',
      });
      return pair;
    });
    return { ...created, replayed: false };
  } catch (error) {
    // A concurrent request with the same intent_id won the unique insert.
    if (isUniqueViolation(error)) {
      const raced = await replayIfKnown(
        prisma,
        actor.tenantId,
        command,
        digest,
      );
      if (raced) return raced;
      if (command.operation === 'PROMPT') throw pendingPrompt();
    }
    throw error;
  }
}

async function replayIfKnown(
  prisma: PrismaService,
  tenantId: string,
  command: ProviderOperationCommand,
  digest: string,
): Promise<SubmittedOperation | null> {
  const existing = await findIntentByIntentId(
    prisma,
    tenantId,
    command.intentId,
  );
  const verdict = classifyIntentReplay(
    existing
      ? { inputDigest: existing.input_digest, operation: existing.operation }
      : null,
    digest,
    command.operation,
  );
  if (verdict.kind === 'new' || !existing) return null;
  if (verdict.kind === 'conflict') {
    throw new DomainException(
      ErrorCode.PROVIDER_INTENT_CONFLICT,
      'This intent_id was already used with different effect-defining inputs',
    );
  }
  const effect = await findEffect(prisma, existing);
  if (!effect) {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
      'Operation not found',
    );
  }
  return { intent: existing, effect, replayed: true };
}

/** At most one non-terminal PROMPT per (payer, obligation, provider account). */
async function assertNoPendingPrompt(
  prisma: PrismaService,
  tenantId: string,
  command: ProviderOperationCommand,
): Promise<void> {
  const pending = await prisma.operation_intents.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: command.organizationId,
      operation: 'PROMPT',
      payer_id: command.payerId,
      obligation_ref: command.obligationRef,
      provider: command.provider,
      account_ref: command.accountRef,
      state: { in: [...PENDING_STATES] },
    },
    select: { id: true },
  });
  if (pending) throw pendingPrompt();
}

const pendingPrompt = (): DomainException =>
  new DomainException(
    ErrorCode.PROVIDER_PROMPT_PENDING,
    'A payment prompt for this obligation is already pending; check its status instead',
  );

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
