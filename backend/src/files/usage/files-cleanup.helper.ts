import { randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AUTO_PURGEABLE_STATES,
  EVIDENCE_HOLD_TARGET_FILE_OBJECT,
  FILE_STATE,
} from './files-use-states';
import {
  isPurgeablePath,
  PURGE_FAILED_MARKER,
} from '../files-storage-gc.helper';
import { serverPathFor } from '../lifecycle/file-reservation-intake.helper';
import { isUniqueViolation } from './files-attach.helper';
import type { FileCleanupOutcome } from './dto/files-use-cleanup.dto';

/**
 * Durable claim + reconciliation primitives for FR-008 (BP-FILE-CLEANUP-001).
 *
 * Cleanup is a cross-tenant control-plane operation (closed class: system
 * reconciler, cron-secret only, no caller-selected scope). Candidate selection
 * is the only cross-tenant read; every later read and write of the chosen
 * object is predicated on ITS tenant_id AND organization_id.
 */

/** A claim stays exclusive this long; past it the response is treated as lost. */
export const CLEANUP_CLAIM_LEASE_MS = 5 * 60 * 1000;
/** Retry delay after a provider failure or an indeterminate (lost) response. */
export const CLEANUP_RETRY_DELAY_MS = 15 * 60 * 1000;
/** Re-evaluation delay after an active reference or hold blocked the purge. */
export const CLEANUP_BLOCKED_DELAY_MS = 24 * 60 * 60 * 1000;
/** Bound on stale claims recovered per run. */
export const CLEANUP_STALE_RECOVERY_LIMIT = 100;

/** Outcomes that park an object for an operator; never retried automatically. */
export const MANUAL_REVIEW_OUTCOMES: readonly FileCleanupOutcome[] = [
  'RESTORE_REVIEW',
  'UNSAFE_PATH',
  'SHARED_PATH',
];

/** Outcomes that certify the bytes are verifiably gone. */
export const PURGE_OUTCOMES: readonly FileCleanupOutcome[] = [
  'PURGED',
  'PURGED_ALREADY_ABSENT',
];

export interface CleanupCandidate {
  id: string;
  tenant_id: string;
  organization_id: string;
  state: string;
  server_path: string;
  purpose: string;
  checksum: string;
}

export interface CleanupClaim {
  attemptId: string;
  claimToken: string;
  /** The claimed object's own scope; every write to the claim carries it. */
  tenantId: string;
  organizationId: string;
  /** When the lease this worker took lapses (epoch ms). */
  leaseExpiresAt: number;
}

/**
 * Feature 55 GR-07: a hold publication refuses a file while its claim is live.
 * A claim recovered after its lease no longer counts, so a slow worker must not
 * start the provider delete unless half of the lease is still ahead of it.
 */
export function claimStillCoversDelete(claim: CleanupClaim): boolean {
  return claim.leaseExpiresAt - Date.now() > CLEANUP_CLAIM_LEASE_MS / 2;
}

/**
 * A claim whose lease expired was taken by a worker that crashed or whose
 * provider response was lost. Its true effect is unknown, so it is recorded
 * INDETERMINATE (never PURGED) and the object becomes eligible again: the next
 * claim re-reconciles the same exact object from scratch.
 */
export async function recoverStaleClaims(
  prisma: PrismaService,
): Promise<number> {
  return prisma.$executeRaw`
    UPDATE public.file_cleanup_attempts
       SET outcome = 'INDETERMINATE', completed_at = now(), next_eligible_at = now()
     WHERE id IN (
       SELECT id FROM public.file_cleanup_attempts
        WHERE outcome = 'CLAIMED' AND lease_expires_at < now()
        ORDER BY lease_expires_at ASC
        LIMIT ${CLEANUP_STALE_RECOVERY_LIMIT}
     )`;
}

/**
 * The single oldest object due for cleanup: an auto-purgeable state, no legal
 * hold flag, no live claim, not parked for review, not inside a retry delay.
 * Blocked objects carry a next_eligible_at, so they never starve the queue.
 */
export async function selectCleanupCandidate(
  prisma: PrismaService,
): Promise<CleanupCandidate | null> {
  const rows = await prisma.$queryRaw<CleanupCandidate[]>`
    SELECT o.id, o.tenant_id, o.organization_id, o.state, o.server_path, o.purpose, o.checksum
      FROM public.file_objects o
     WHERE o.state IN (${Prisma.join([...AUTO_PURGEABLE_STATES])})
       AND o.legal_hold = false
       AND NOT EXISTS (
         SELECT 1 FROM public.file_cleanup_attempts a
          WHERE a.object_id = o.id
            AND a.tenant_id = o.tenant_id
            AND (a.outcome = 'CLAIMED'
                 OR a.outcome IN (${Prisma.join([...MANUAL_REVIEW_OUTCOMES])})
                 OR a.next_eligible_at > now()))
     ORDER BY o.updated_at ASC, o.id ASC
     LIMIT 1`;
  return rows[0] ?? null;
}

/**
 * Claim CAS: insert the one CLAIMED attempt row the partial unique index
 * `file_cleanup_attempts_one_live_claim` allows per object. A duplicate worker
 * loses the insert (unique violation) and touches nothing.
 */
export async function claimCandidate(
  prisma: PrismaService,
  candidate: CleanupCandidate,
): Promise<CleanupClaim | null> {
  const claimToken = randomUUID();
  const leaseExpiresAt = Date.now() + CLEANUP_CLAIM_LEASE_MS;
  try {
    const row = await prisma.file_cleanup_attempts.create({
      data: {
        object_id: candidate.id,
        tenant_id: candidate.tenant_id,
        organization_id: candidate.organization_id,
        claim_token: claimToken,
        outcome: 'CLAIMED',
        observed_state: candidate.state,
        observed_checksum: candidate.checksum,
        lease_expires_at: new Date(leaseExpiresAt),
      },
      select: { id: true },
    });
    return {
      attemptId: row.id,
      claimToken,
      tenantId: candidate.tenant_id,
      organizationId: candidate.organization_id,
      leaseExpiresAt,
    };
  } catch (e) {
    if (isUniqueViolation(e)) return null;
    throw e;
  }
}

/** Was this exact object (same checksum) already certified purged before? */
export async function wasPurgedBefore(
  prisma: PrismaService,
  candidate: CleanupCandidate,
): Promise<boolean> {
  const prior = await prisma.file_cleanup_attempts.findFirst({
    where: {
      object_id: candidate.id,
      tenant_id: candidate.tenant_id,
      organization_id: candidate.organization_id,
      observed_checksum: candidate.checksum,
      outcome: { in: [...PURGE_OUTCOMES] },
    },
    select: { id: true },
  });
  return prior !== null;
}

/** Active (non-revoked) references to the object, any record. */
export async function hasActiveReference(
  tx: Prisma.TransactionClient,
  candidate: CleanupCandidate,
): Promise<boolean> {
  const link = await tx.file_attachments.findFirst({
    where: {
      object_id: candidate.id,
      tenant_id: candidate.tenant_id,
      organization_id: candidate.organization_id,
      revoked_at: null,
    },
    select: { id: true },
  });
  return link !== null;
}

/**
 * Any hold that blocks purge: a legal hold blocks regardless of expiry; any
 * other evidence hold blocks until its expires_at (a NULL expiry never lapses).
 */
export async function hasBlockingHold(
  tx: Prisma.TransactionClient,
  candidate: CleanupCandidate,
): Promise<boolean> {
  const hold = await tx.evidence_holds.findFirst({
    where: {
      tenant_id: candidate.tenant_id,
      target_type: EVIDENCE_HOLD_TARGET_FILE_OBJECT,
      target_id: candidate.id,
      AND: [
        // evidence_holds.organization_id is nullable: a tenant-wide hold
        // (NULL school) blocks too. Never read as "no hold".
        {
          OR: [
            { organization_id: candidate.organization_id },
            { organization_id: null },
          ],
        },
        {
          OR: [
            { legal_hold: true },
            { expires_at: null },
            { expires_at: { gt: new Date() } },
          ],
        },
      ],
    },
    select: { id: true },
  });
  return hold !== null;
}

/**
 * Another live object row pointing at the same bytes (never delete those).
 * Deliberately tenant-wide rather than school-scoped: the storage namespace is
 * the tenant prefix, so a row in ANY school of the tenant sharing the key must
 * block the purge. The tenant predicate is still explicit.
 */
export async function pathSharedWithAnotherObject(
  prisma: PrismaService,
  candidate: CleanupCandidate,
  purgedState: string,
): Promise<boolean> {
  const other = await prisma.file_objects.findFirst({
    where: {
      tenant_id: candidate.tenant_id,
      server_path: candidate.server_path,
      id: { not: candidate.id },
      state: { not: purgedState },
    },
    select: { id: true },
  });
  return other !== null;
}

/**
 * Close the claim with a non-purge outcome. CAS on the claim token: a claim
 * already recovered as INDETERMINATE is left alone. The object row is never
 * touched by a non-purge outcome.
 */
export async function closeClaim(
  prisma: PrismaService | Prisma.TransactionClient,
  claim: CleanupClaim,
  outcome: FileCleanupOutcome,
  delayMs: number | null,
): Promise<boolean> {
  const result = await prisma.file_cleanup_attempts.updateMany({
    where: {
      id: claim.attemptId,
      tenant_id: claim.tenantId,
      organization_id: claim.organizationId,
      claim_token: claim.claimToken,
      outcome: 'CLAIMED',
    },
    data: {
      outcome,
      completed_at: new Date(),
      next_eligible_at:
        delayMs === null ? null : new Date(Date.now() + delayMs),
    },
  });
  return result.count === 1;
}

/**
 * Checks that park an object for an operator before any lock or provider call:
 * - restore: this exact object (same checksum) was certified purged before and
 *   has reappeared, so it is re-reconciled by a person, never re-purged blindly;
 * - unsafe key: the stored key is not exactly the server-assigned key for THIS
 *   object, so a provider call could address someone else's bytes;
 * - shared key: another live object row points at the same bytes.
 * Returns the parking outcome, or null when the object may proceed.
 */
export async function preflightCleanupCandidate(
  prisma: PrismaService,
  candidate: CleanupCandidate,
  logger: Logger,
): Promise<FileCleanupOutcome | null> {
  if (await wasPurgedBefore(prisma, candidate)) {
    logger.error(
      `${PURGE_FAILED_MARKER} object ${candidate.id} was certified purged before and reappeared (restore?) — parked for review`,
    );
    return 'RESTORE_REVIEW';
  }
  const expectedPath = serverPathFor(
    candidate.tenant_id,
    candidate.organization_id,
    candidate.purpose,
    candidate.id,
  );
  if (
    candidate.server_path !== expectedPath ||
    !isPurgeablePath(candidate.server_path, candidate.tenant_id)
  ) {
    logger.error(
      `${PURGE_FAILED_MARKER} object ${candidate.id}: unexpected stored key — manual review`,
    );
    return 'UNSAFE_PATH';
  }
  if (await pathSharedWithAnotherObject(prisma, candidate, FILE_STATE.PURGED)) {
    logger.error(
      `${PURGE_FAILED_MARKER} object ${candidate.id}: key shared with another live object — manual review`,
    );
    return 'SHARED_PATH';
  }
  return null;
}
