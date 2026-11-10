import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  commitSeatUnit,
  releaseSeatUnit,
} from '../entitlements/seat-reservation.helper';
import {
  type AttemptMetadata,
  parseAttemptMetadata,
  resolveAttemptAuthIdentity,
} from './provisioning-attempt-reconciliation.helper';

/** Indeterminate checks before the unit is surfaced to the operator. */
export const SEAT_UNIT_CHECK_LIMIT = 5;
const BASE_BACKOFF_MS = 5 * 60 * 1000;
const MAX_BACKOFF_MS = 6 * 60 * 60 * 1000;

export interface HeldSeatUnit {
  id: string;
  tenant_id: string;
  intent_id: string;
  counter_key: string;
  reconcile_attempts: number;
}

export type SeatUnitDecision =
  | { kind: 'COMMIT'; outcomeRef: string }
  | { kind: 'NOT_EFFECTED' }
  | { kind: 'INDETERMINATE' }
  | { kind: 'PENDING' };

export interface HeldSeatSweepResult {
  committed: number;
  released: number;
  indeterminate: number;
  pending: number;
  skipped: number;
  failed: number;
}

/** Exponential next-check delay, capped; the attempt count is bounded. */
export function nextSeatCheckDelayMs(attempts: number): number {
  return Math.min(
    BASE_BACKOFF_MS * 2 ** Math.max(attempts - 1, 0),
    MAX_BACKOFF_MS,
  );
}

/**
 * Decide one HELD unit from its provisioning saga. The saga must have ended
 * (`completed` or `failed`); a live saga is PENDING and left alone. An ended
 * saga is COMMITTED only when the auth identity is proven to be the attempt's
 * own invite, and RELEASED (NOT_EFFECTED) only when the auth directory proves
 * it absent. Anything else, including a lookup error, is INDETERMINATE.
 */
export async function decideHeldSeatUnit(
  prisma: PrismaService,
  client: SupabaseClient,
  unit: HeldSeatUnit,
): Promise<SeatUnitDecision> {
  const event = await prisma.security_audit_events.findFirst({
    where: { id: unit.intent_id, tenant_id: unit.tenant_id },
    select: { metadata: true },
  });
  if (!event) return { kind: 'INDETERMINATE' };
  let metadata: AttemptMetadata;
  try {
    metadata = parseAttemptMetadata(event.metadata);
  } catch {
    return { kind: 'INDETERMINATE' };
  }
  if (metadata.stage !== 'completed' && metadata.stage !== 'failed') {
    return { kind: 'PENDING' };
  }
  try {
    const identity = await resolveAttemptAuthIdentity(
      client,
      metadata,
      unit.intent_id,
    );
    if (metadata.stage === 'completed') {
      const ownId = metadata.auth_user_id;
      return identity.status === 'own' &&
        ownId !== null &&
        identity.user.id === ownId
        ? { kind: 'COMMIT', outcomeRef: ownId }
        : { kind: 'INDETERMINATE' };
    }
    return identity.status === 'absent'
      ? { kind: 'NOT_EFFECTED' }
      : { kind: 'INDETERMINATE' };
  } catch {
    return { kind: 'INDETERMINATE' };
  }
}

/** An operator decision carries its intent and reason into the audit fact. */
export interface OperatorSeatDecisionContext {
  intentId: string;
  reason: string;
}

async function auditSeatUnit(
  tx: Prisma.TransactionClient,
  unit: HeldSeatUnit,
  eventType: string,
  severity: 'medium' | 'high',
  description: string,
  extra: Prisma.InputJsonObject = {},
): Promise<void> {
  await tx.security_audit_events.create({
    data: {
      tenant_id: unit.tenant_id,
      event_type: eventType,
      severity,
      description,
      metadata: {
        reservation_id: unit.id,
        counter_key: unit.counter_key,
        ...extra,
      },
      resolved: true,
      resolved_at: new Date(),
    },
  });
}

/** Apply a decision atomically with its audit fact; replays are no-ops. */
export async function applyHeldSeatDecision(
  prisma: PrismaService,
  unit: HeldSeatUnit,
  decision: SeatUnitDecision,
  now: Date,
  operator?: OperatorSeatDecisionContext,
): Promise<'committed' | 'released' | 'indeterminate' | 'pending' | 'skipped'> {
  const operatorFact: Prisma.InputJsonObject = operator
    ? {
        operator_intent_id: operator.intentId,
        operator_reason: operator.reason,
      }
    : {};
  if (decision.kind === 'PENDING') return 'pending';
  if (decision.kind === 'INDETERMINATE') {
    const attempts = unit.reconcile_attempts + 1;
    const exhausted = attempts >= SEAT_UNIT_CHECK_LIMIT;
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.quota_reservations.updateMany({
        where: {
          id: unit.id,
          tenant_id: unit.tenant_id,
          state: 'HELD',
          reconcile_indeterminate_at: null,
        },
        data: {
          reconcile_attempts: attempts,
          next_check_at: exhausted
            ? null
            : new Date(now.getTime() + nextSeatCheckDelayMs(attempts)),
          reconcile_indeterminate_at: exhausted ? now : null,
        },
      });
      if (count !== 1) return;
      if (exhausted) {
        await auditSeatUnit(
          tx,
          unit,
          'seat_reservation_indeterminate',
          'high',
          'Seat reservation outcome is indeterminate and needs operator review',
        );
      }
    });
    return 'indeterminate';
  }
  const commit = decision.kind === 'COMMIT';
  try {
    await prisma.$transaction(async (tx) => {
      if (decision.kind === 'COMMIT') {
        await commitSeatUnit(tx, unit.tenant_id, unit.id, decision.outcomeRef);
        await auditSeatUnit(
          tx,
          unit,
          'seat_reservation_committed',
          'medium',
          'Held seat unit committed: invite proven effected',
          operatorFact,
        );
      } else {
        await releaseSeatUnit(tx, unit.tenant_id, unit.id, 'NOT_EFFECTED');
        await auditSeatUnit(
          tx,
          unit,
          'seat_reservation_released',
          'medium',
          'Held seat unit released: invite proven not effected',
          operatorFact,
        );
      }
    });
  } catch (error) {
    // The compare-and-set lost to a concurrent commit/release: nothing to do.
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.QUOTA_RESERVATION_CONFLICT
    ) {
      return 'skipped';
    }
    throw error;
  }
  return commit ? 'committed' : 'released';
}

/**
 * Sweep HELD seat units whose provisioning saga has ended. Bounded by `take`,
 * tenant-predicated per row, idempotent: a replayed sweep finds no HELD row
 * it already decided, and each decision is a HELD compare-and-set.
 */
export async function reconcileHeldSeatUnits(
  prisma: PrismaService,
  supabase: { getClient(): SupabaseClient },
  now: Date,
  take: number,
): Promise<HeldSeatSweepResult> {
  const client = supabase.getClient();
  const result: HeldSeatSweepResult = {
    committed: 0,
    released: 0,
    indeterminate: 0,
    pending: 0,
    skipped: 0,
    failed: 0,
  };
  const units = await prisma.quota_reservations.findMany({
    where: {
      state: 'HELD',
      reconcile_indeterminate_at: null,
      OR: [{ next_check_at: null }, { next_check_at: { lte: now } }],
    },
    select: {
      id: true,
      tenant_id: true,
      intent_id: true,
      counter_key: true,
      reconcile_attempts: true,
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take,
  });
  for (const unit of units) {
    try {
      const decision = await decideHeldSeatUnit(prisma, client, unit);
      const outcome = await applyHeldSeatDecision(prisma, unit, decision, now);
      if (outcome === 'committed') result.committed++;
      else if (outcome === 'released') result.released++;
      else if (outcome === 'indeterminate') result.indeterminate++;
      else if (outcome === 'pending') result.pending++;
      else result.skipped++;
    } catch {
      result.failed++;
    }
  }
  return result;
}
