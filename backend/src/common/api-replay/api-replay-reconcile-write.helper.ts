/**
 * BPB-API-REPLAY: the one write of a reconciliation and what is read again
 * inside its transaction. The duty and this session's second factor are read
 * after the lock, and the intent is stored with its person, school and effect.
 */
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import { schoolsHolding } from '../../auth/role-grants/school-capability-schools.helper';
import { beforeAnyWrite } from '../errors/no-effect.helper';
import { API_REPLAY_CAPABILITIES } from './api-replay.capabilities';
import {
  type ApiReplayEffectScope,
  recordApiReplayEffectEvent,
} from './api-replay-effect-boundary.helper';

const ACTION = 'api.replay.effect.reconciled';

/** Locks what the write rests on; throwing rolls the whole write back. */
export type ApiReplayConfirm = (tx: Prisma.TransactionClient) => Promise<void>;

/** One intent is one person, school and effect; any other use is a conflict. */
export async function requireUnusedIntent(
  db: Pick<Prisma.TransactionClient, 'audit_logs'>,
  scope: ApiReplayEffectScope,
  effectId: string,
  intentId: string,
): Promise<boolean> {
  const row = await db.audit_logs.findFirst({
    where: {
      tenant_id: scope.tenantId,
      action: ACTION,
      changes: { path: ['intent_id'], equals: intentId },
    },
    select: { resource_id: true, user_id: true, school_id: true },
  });
  if (!row) return true;
  if (
    row.resource_id === effectId &&
    row.user_id === scope.actorId &&
    row.school_id === scope.organizationId
  ) {
    return false;
  }
  throw beforeAnyWrite(
    new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to a different reconciliation.',
    }),
  );
}

export function reconcileConfirmation(input: {
  scope: ApiReplayEffectScope;
  effectId: string;
  intentId: string;
  sessionId: string | null;
}): ApiReplayConfirm {
  const { scope, effectId, intentId, sessionId } = input;
  return async (tx) => {
    const key = JSON.stringify(['api-replay-reconcile', intentId]);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    const proof = await loadSessionAssurance(tx, scope.actorId, sessionId);
    const schools = await schoolsHolding(
      scope.tenantId,
      scope.actorId,
      API_REPLAY_CAPABILITIES.reconcile,
      new Date(),
      tx,
      !!proof.elevation && proof.hasVerifiedFactor,
    );
    if (!schools.includes(scope.organizationId)) {
      throw beforeAnyWrite(
        new ForbiddenException(
          'The capability for this operation is not granted.',
        ),
      );
    }
    if (!(await requireUnusedIntent(tx, scope, effectId, intentId))) return;
    await tx.audit_logs.create({
      data: {
        tenant_id: scope.tenantId,
        school_id: scope.organizationId,
        user_id: scope.actorId,
        action: ACTION,
        resource_type: 'ApiReplayExternalEffect',
        resource_id: effectId,
        changes: { intent_id: intentId },
        status: 'success',
      },
    });
  };
}

export async function applyApiReplayStatus(
  prisma: {
    $transaction: <T>(
      work: (tx: Prisma.TransactionClient) => Promise<T>,
    ) => Promise<T>;
  },
  scope: ApiReplayEffectScope,
  effectId: string,
  status: string,
  confirm?: ApiReplayConfirm,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await confirm?.(tx);
    await tx.api_replay_external_effects.updateMany({
      where: {
        id: effectId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        state: 'INDETERMINATE',
      },
      data: {
        state: status,
        reconciled_at: new Date(),
        reconciled_by: scope.actorId,
        updated_at: new Date(),
      },
    });
    await recordApiReplayEffectEvent(
      tx,
      scope,
      effectId,
      'idempotency.reconciled',
    );
  });
}
