import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException, ErrorCode } from '../../common/errors';
import { appendAuditFact } from './audit-fact-writer.helper';
import type { AuditPrincipalType } from './audit-fact.types';

/**
 * Durable pre-attempt facts for external effects (FR-003, BP-AUDIT-WRITE-001,
 * BP-BLUEPRINT-0431). An external effect (SMS, email, payment, provider call)
 * cannot be rolled back by a database transaction, so:
 *   1. a pre-attempt row (unique effect_id) plus an EFFECT_PREATTEMPT fact is
 *      COMMITTED before the effect is initiated;
 *   2. only a provider answer moves it to SUCCEEDED or FAILED;
 *   3. a lost response leaves it INDETERMINATE under the SAME effect_id, and
 *      only an authenticated status probe may later conclude it.
 * There is deliberately no ROLLED_BACK state: rollback is never fabricated.
 */
export const PREATTEMPT_STATES = [
  'PENDING',
  'SUCCEEDED',
  'FAILED',
  'INDETERMINATE',
] as const;
export type PreAttemptState = (typeof PREATTEMPT_STATES)[number];

export interface ExternalEffectRequest {
  tenantId: string;
  organizationId: string | null;
  /** Server-issued, stable across retries; also the provider idempotency key. */
  effectId: string;
  intentId: string;
  /** catalogue_operation_id of the effect. */
  operation: string;
  principalType: AuditPrincipalType;
  principalId: string | null;
}

/** What the provider adapter answered. REJECTED means "provably not performed". */
export type EffectDispatchOutcome =
  { kind: 'SUCCEEDED'; providerRef?: string } | { kind: 'REJECTED' };

/** Authenticated provider status lookup by effect identity. */
export type EffectStatusProbe = (effectId: string) => Promise<{
  status: 'SUCCEEDED' | 'FAILED' | 'UNKNOWN';
  providerRef?: string;
}>;

export interface EffectResult {
  effectId: string;
  state: PreAttemptState;
  /** True when this call initiated the effect (false: replay or reconcile). */
  initiated: boolean;
}

type Db = Pick<PrismaService, '$transaction' | 'audit_preattempts'>;
const logger = new Logger('AuditPreAttempt');
const TERMINAL: readonly PreAttemptState[] = ['SUCCEEDED', 'FAILED'];

function scopeWhere(req: ExternalEffectRequest) {
  return {
    tenant_id: req.tenantId,
    organization_id: req.organizationId,
    effect_id: req.effectId,
  };
}

function factFor(req: ExternalEffectRequest, state: string) {
  return {
    tenantId: req.tenantId,
    organizationId: req.organizationId,
    factClass:
      state === 'PENDING'
        ? ('EFFECT_PREATTEMPT' as const)
        : ('EFFECT_OUTCOME' as const),
    catalogueOperationId: req.operation,
    intentId: req.intentId,
    principalType: req.principalType,
    principalId: req.principalId,
    decision: 'ALLOWED' as const,
    reasonCategory: `effect_${state.toLowerCase()}`,
    targetRef: `effect:${req.effectId}`,
  };
}

/** CAS one state edge and append its outcome fact in the same transaction. */
async function transition(
  db: Db,
  req: ExternalEffectRequest,
  from: readonly PreAttemptState[],
  to: PreAttemptState,
  providerRef?: string,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const moved = await tx.audit_preattempts.updateMany({
      where: { ...scopeWhere(req), state: { in: [...from] } },
      data: {
        state: to,
        ...(providerRef ? { provider_ref: providerRef } : {}),
        ...(TERMINAL.includes(to) ? { reconciled_at: new Date() } : {}),
        updated_at: new Date(),
      },
    });
    if (moved.count !== 1) return false;
    await appendAuditFact(tx, factFor(req, to));
    return true;
  });
}

async function loadExisting(db: Db, req: ExternalEffectRequest) {
  const row = await db.audit_preattempts.findFirst({
    where: scopeWhere(req),
    select: { intent_id: true, operation: true, state: true },
  });
  if (
    row &&
    (row.intent_id !== req.intentId || row.operation !== req.operation)
  ) {
    // One effect identity belongs to exactly one intent and operation.
    throw new DomainException(
      ErrorCode.AUDIT_EFFECT_IDENTITY_CONFLICT,
      'This effect identity is bound to another intent',
    );
  }
  return row;
}

/** Commit the pre-attempt row and its fact. Returns false when it already existed. */
async function commitPreAttempt(db: Db, req: ExternalEffectRequest) {
  try {
    await db.$transaction(async (tx) => {
      await tx.audit_preattempts.create({
        data: {
          tenant_id: req.tenantId,
          organization_id: req.organizationId,
          effect_id: req.effectId,
          intent_id: req.intentId,
          operation: req.operation,
          state: 'PENDING',
        },
      });
      await appendAuditFact(tx, factFor(req, 'PENDING'));
    });
    return true;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return false; // a concurrent caller committed the same effect identity
    }
    throw err;
  }
}

/**
 * Perform one external effect at most once per effect_id. A replay, or a
 * pre-attempt left by a dead caller, is never re-dispatched: it is reconciled
 * through the authenticated status probe instead.
 */
export async function runExternalEffectOnce(
  db: Db,
  req: ExternalEffectRequest,
  dispatch: (effectId: string) => Promise<EffectDispatchOutcome>,
  probe: EffectStatusProbe,
): Promise<EffectResult> {
  const existing = await loadExisting(db, req);
  if (existing || !(await commitPreAttempt(db, req))) {
    return reconcilePreAttempt(db, req, probe);
  }
  let outcome: EffectDispatchOutcome;
  try {
    outcome = await dispatch(req.effectId);
  } catch {
    // Response lost or timed out: the effect may have happened. Keep the
    // original identity, mark it INDETERMINATE, and never relabel it.
    await transition(db, req, ['PENDING'], 'INDETERMINATE').catch(() => {
      logger.error(
        `Pre-attempt left PENDING for reconciliation (${req.operation})`,
      );
    });
    return { effectId: req.effectId, state: 'INDETERMINATE', initiated: true };
  }
  const to: PreAttemptState =
    outcome.kind === 'SUCCEEDED' ? 'SUCCEEDED' : 'FAILED';
  const providerRef =
    outcome.kind === 'SUCCEEDED' ? outcome.providerRef : undefined;
  const recorded = await transition(
    db,
    req,
    ['PENDING'],
    to,
    providerRef,
  ).catch(() => false);
  // The effect concluded but its outcome fact did not commit: report
  // INDETERMINATE ("being confirmed"), not success and not rollback.
  return {
    effectId: req.effectId,
    state: recorded ? to : 'INDETERMINATE',
    initiated: true,
  };
}

/**
 * Restricted reconciliation of one effect identity. Only a conclusive,
 * authenticated provider status moves it to a terminal state; UNKNOWN keeps
 * it INDETERMINATE for the next reconciliation pass.
 */
export async function reconcilePreAttempt(
  db: Db,
  req: ExternalEffectRequest,
  probe: EffectStatusProbe,
): Promise<EffectResult> {
  const row = await loadExisting(db, req);
  if (!row) {
    throw new DomainException(
      ErrorCode.AUDIT_EFFECT_NOT_FOUND,
      'No pre-attempt exists for this effect identity',
    );
  }
  const current = row.state as PreAttemptState;
  if (TERMINAL.includes(current)) {
    return { effectId: req.effectId, state: current, initiated: false };
  }
  const answer = await probe(req.effectId);
  if (answer.status === 'UNKNOWN') {
    await transition(db, req, ['PENDING'], 'INDETERMINATE');
    return { effectId: req.effectId, state: 'INDETERMINATE', initiated: false };
  }
  const to: PreAttemptState = answer.status;
  const moved = await transition(
    db,
    req,
    ['PENDING', 'INDETERMINATE'],
    to,
    answer.providerRef,
  );
  if (moved) return { effectId: req.effectId, state: to, initiated: false };
  const after = await loadExisting(db, req);
  return {
    effectId: req.effectId,
    state: (after?.state as PreAttemptState) ?? 'INDETERMINATE',
    initiated: false,
  };
}
