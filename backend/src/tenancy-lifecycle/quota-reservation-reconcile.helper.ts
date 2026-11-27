import type { Prisma, PrismaClient } from '@prisma/client';
import {
  parseAttemptMetadata,
  PROVISIONING_ATTEMPT_EVENT,
} from '../queues/provisioning-attempt-reconciliation.helper';
import type { ReservationOutcome } from './quota-reservation.helper';
import type { QuotaReservationService } from './quota-reservation.service';

type ProofDb = Pick<
  PrismaClient | Prisma.TransactionClient,
  'security_audit_events' | 'staff'
>;

/** Intent prefix of a staff seat held before a provider Auth invite. */
export const STAFF_SEAT_INTENT_PREFIX = 'staff-seat:';

export function staffSeatIntent(sagaId: string): string {
  return `${STAFF_SEAT_INTENT_PREFIX}${sagaId}`;
}

const INDETERMINATE: ReservationOutcome = { kind: 'indeterminate' };

/**
 * Outcome proof for a staff seat held across a provider Auth invite, read
 * from the durable provisioning saga (security_audit_events), tenant-scoped.
 *
 * - saga `failed`: the invite was proven not created, or its Auth user was
 *   proven rolled back; the seat may be released.
 * - saga `completed` / `setup_in_doubt` with a live staff row for the saga's
 *   Auth user in the same tenant: the seat is committed to that row.
 * - anything else (missing or unreadable saga, `auth_dispatching`,
 *   `cleanup_pending`, a completed saga without its staff row): no proof, the
 *   hold stays.
 */
export async function staffSeatOutcomeProof(
  db: ProofDb,
  tenantId: string,
  sagaId: string,
): Promise<ReservationOutcome> {
  const event = await db.security_audit_events.findFirst({
    where: {
      id: sagaId,
      tenant_id: tenantId,
      event_type: PROVISIONING_ATTEMPT_EVENT,
    },
    select: { metadata: true },
  });
  if (!event) return INDETERMINATE;
  let stage: string;
  let authUserId: string | null;
  try {
    const metadata = parseAttemptMetadata(event.metadata);
    stage = metadata.stage;
    authUserId = metadata.auth_user_id;
  } catch {
    return INDETERMINATE;
  }
  if (stage === 'failed') {
    return {
      kind: 'not_effected',
      proof_ref: `provisioning-saga:${sagaId}:failed`,
    };
  }
  if ((stage === 'completed' || stage === 'setup_in_doubt') && authUserId) {
    const staff = await db.staff.findFirst({
      where: { tenant_id: tenantId, user_id: authUserId, deleted_at: null },
      select: { id: true },
    });
    if (staff) return { kind: 'effected', proof_ref: `staff:${staff.id}` };
  }
  return INDETERMINATE;
}

/** Proof for a held reservation by its intent; unknown intents never settle. */
export function outcomeProofForIntent(
  db: ProofDb,
  tenantId: string,
  intentId: string,
): Promise<ReservationOutcome> {
  if (intentId.startsWith(STAFF_SEAT_INTENT_PREFIX)) {
    const sagaId = intentId.slice(STAFF_SEAT_INTENT_PREFIX.length);
    return staffSeatOutcomeProof(db, tenantId, sagaId);
  }
  return Promise.resolve(INDETERMINATE);
}

/**
 * Neither feature 36 nor BLUEPRINT.md names a schedule for reconciling held
 * quota reservations, so the sweep is disabled by default (deny by default;
 * open question recorded in the feature-36 stage notes). A caller that runs it
 * must pass `enabled: true` explicitly.
 */
export const QUOTA_RESERVATION_RECONCILE_ENABLED = false;
export const QUOTA_RESERVATION_RECONCILE_MAX_BATCH = 100;

export interface QuotaReconcileResult {
  enabled: boolean;
  scanned: number;
  committed: number;
  released: number;
  held: number;
}

/**
 * Resolve one tenant's held reservations from outcome proof, oldest first, at
 * most 100 per call. A reservation without proof stays held; the first proof
 * applied wins (recordOutcome only moves a row out of `held`). Callable by
 * the existing job framework once a schedule is approved.
 */
export async function reconcileHeldQuotaReservations(
  deps: {
    prisma: Pick<
      PrismaClient,
      'quota_reservations' | 'security_audit_events' | 'staff'
    >;
    reservations: Pick<QuotaReservationService, 'recordOutcome'>;
  },
  tenantId: string,
  options: { enabled?: boolean; limit?: number; now?: Date } = {},
): Promise<QuotaReconcileResult> {
  const result: QuotaReconcileResult = {
    enabled: options.enabled ?? QUOTA_RESERVATION_RECONCILE_ENABLED,
    scanned: 0,
    committed: 0,
    released: 0,
    held: 0,
  };
  if (!result.enabled) return result;
  const take = Math.min(
    Math.max(
      1,
      Math.floor(options.limit ?? QUOTA_RESERVATION_RECONCILE_MAX_BATCH),
    ),
    QUOTA_RESERVATION_RECONCILE_MAX_BATCH,
  );
  const rows = await deps.prisma.quota_reservations.findMany({
    where: { tenant_id: tenantId, state: 'held' },
    orderBy: { created_at: 'asc' },
    take,
    select: { id: true, intent_id: true },
  });
  for (const row of rows) {
    result.scanned += 1;
    const proof = await outcomeProofForIntent(
      deps.prisma,
      tenantId,
      row.intent_id,
    );
    if (proof.kind === 'indeterminate') {
      result.held += 1;
      continue;
    }
    const settled = await deps.reservations.recordOutcome(
      tenantId,
      row.id,
      proof,
      options.now,
    );
    if (settled?.state === 'committed') result.committed += 1;
    else if (settled?.state === 'released') result.released += 1;
    else result.held += 1;
  }
  return result;
}
