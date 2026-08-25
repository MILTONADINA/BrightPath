import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-CONC-001: serialise the broadcast dedup decision.
 *
 * The 60s natural-key window is the ONLY arbiter of "this broadcast was already
 * sent" — `broadcast_logs` carries no unique constraint anywhere (verified
 * against schema.prisma, applied-ddl.sql and every supabase/migrations file), so
 * there is no database-level backstop to fall back on. Read-decide-write on its
 * own therefore loses the race: two dispatches that interleave between the
 * lookup and the insert BOTH see no prior log, BOTH write one, and BOTH fan the
 * announcement out over the entire tenant audience — every parent/staff member
 * gets two in-app notifications and two pushes, at double push cost. The global
 * IdempotencyInterceptor cannot cover this: it no-ops unless the client sends an
 * Idempotency-Key header, and the portal's broadcast POST sends none.
 *
 * A transaction-scoped advisory lock on the complete natural key makes the
 * lookup and the insert one atomic claim (same mechanism as
 * financial-payment-dedup.helper / invoice-create-lock.helper). The loser of the
 * race blocks on the lock, then re-reads INSIDE the same transaction, sees the
 * winner's row and short-circuits — so exactly one fan-out happens.
 */

/** Window in which an identical broadcast is a replay, not a second send. */
export const BROADCAST_DEDUP_WINDOW_MS = 60_000;

export interface BroadcastClaimKey {
  tenantId: string;
  organizationId: string;
  broadcastType: string;
  /** Audience fingerprint, persisted on `subject` (see audienceKey). */
  audience: string;
  content: string;
  initiatedBy: string | null;
}

export interface BroadcastClaim {
  /** True when a prior log already covers this broadcast — do NOT fan out. */
  duplicate: boolean;
  id: string;
  recipientCount: number;
}

/** The dedup predicate — one definition shared by the fast path and the claim. */
export function recentBroadcastWhere(
  key: BroadcastClaimKey,
  nowMs: number = Date.now(),
): Prisma.broadcast_logsWhereInput {
  return {
    tenant_id: key.tenantId,
    organization_id: key.organizationId,
    broadcast_type: key.broadcastType,
    subject: key.audience,
    content: key.content,
    initiated_by: key.initiatedBy,
    created_at: { gte: new Date(nowMs - BROADCAST_DEDUP_WINDOW_MS) },
  };
}

/**
 * Advisory-lock key. Tenant-scoped and audience-scoped: all_parents and
 * all_staff arrive as the same broadcast_type with the same text, so a key
 * without the audience fingerprint would serialise (and then suppress) two
 * genuinely different broadcasts.
 */
function claimLockKey(key: BroadcastClaimKey): string {
  return `communication-broadcast:${JSON.stringify([
    key.tenantId,
    key.organizationId,
    key.broadcastType,
    key.audience,
    key.content,
    key.initiatedBy,
  ])}`;
}

/** Unsynchronised short-circuit for the ordinary repeat (cheap, no lock). */
export async function findRecentBroadcast(
  prisma: PrismaService,
  key: BroadcastClaimKey,
): Promise<BroadcastClaim | null> {
  const existing = await prisma.broadcast_logs.findFirst({
    where: recentBroadcastWhere(key),
    select: { id: true, recipient_count: true },
  });
  return existing
    ? {
        duplicate: true,
        id: existing.id,
        recipientCount: existing.recipient_count ?? 0,
      }
    : null;
}

/**
 * Atomically claim the right to fan this broadcast out.
 *
 * Returns `duplicate: true` with the winner's log when a concurrent (or
 * just-committed) dispatch already covers the same natural key; only a
 * `duplicate: false` claim may deliver.
 */
export async function claimBroadcastLog(
  prisma: PrismaService,
  key: BroadcastClaimKey,
  recipientCount: number,
): Promise<BroadcastClaim> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${claimLockKey(
        key,
      )}, 0))`,
    );
    const existing = await tx.broadcast_logs.findFirst({
      where: recentBroadcastWhere(key),
      select: { id: true, recipient_count: true },
    });
    if (existing) {
      return {
        duplicate: true,
        id: existing.id,
        recipientCount: existing.recipient_count ?? 0,
      };
    }
    const log = await tx.broadcast_logs.create({
      data: {
        tenant_id: key.tenantId,
        organization_id: key.organizationId,
        broadcast_type: key.broadcastType,
        subject: key.audience,
        content: key.content,
        channels: ['push'],
        recipient_count: recipientCount,
        // Delivery is fan-out-and-forget (no per-recipient confirmation), so do
        // NOT claim sent_count = audience size before anything is sent — it
        // stays 0 (queued) and is reconciled by the delivery tracker (R7-18).
        sent_count: 0,
        initiated_by: key.initiatedBy,
        sent_at: null,
      },
      select: { id: true },
    });
    return { duplicate: false, id: log.id, recipientCount };
  });
}
