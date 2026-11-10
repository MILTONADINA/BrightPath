import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001, BP-COMMS-BLOCK-AC-001). Block
 * rules shared by UserBlockService and the send path. A block is owned by the
 * blocker: the actor is always the server-derived caller, never a request field.
 */

export const USER_BLOCK_RECIPIENT_UNAVAILABLE = 'MESSAGE_RECIPIENT_UNAVAILABLE';

/** Idempotency digest of a block request; a reused intent must match it. */
export function blockDigest(blockeeId: string): string {
  return createHash('sha256')
    .update(JSON.stringify(['block', blockeeId]))
    .digest('hex');
}

/**
 * Refuses a send when the sender and any addressed recipient block each other in
 * either direction. The refusal names no party, so the sender learns only that the
 * message cannot be delivered. Runs before any message row is written.
 */
export async function assertNoBlockBetween(
  prisma: Pick<PrismaService, 'comm_user_blocks'>,
  tenantId: string,
  senderId: string,
  recipientIds: readonly string[],
): Promise<void> {
  if (recipientIds.length === 0) return;
  const blocked = await prisma.comm_user_blocks.findFirst({
    where: {
      tenant_id: tenantId,
      state: 'active',
      OR: [
        { blocker_id: senderId, blockee_id: { in: [...recipientIds] } },
        { blocker_id: { in: [...recipientIds] }, blockee_id: senderId },
      ],
    },
    select: { id: true },
  });
  if (blocked) {
    throw new ForbiddenException(USER_BLOCK_RECIPIENT_UNAVAILABLE);
  }
}

/**
 * Per-recipient block outcome for a shared audience (US-09.1: "new delivery stops").
 * Returns the recipients who block the sender or are blocked by them; only those are
 * suppressed, every other recipient still receives the message, and nobody gains a
 * moderation right. The caller records one suppression per returned id.
 */
export async function findBlockedRecipientIds(
  prisma: Pick<PrismaService, 'comm_user_blocks'>,
  tenantId: string,
  senderId: string,
  recipientIds: readonly string[],
): Promise<Set<string>> {
  if (recipientIds.length === 0) return new Set();
  const rows = await prisma.comm_user_blocks.findMany({
    where: {
      tenant_id: tenantId,
      state: 'active',
      OR: [
        { blocker_id: senderId, blockee_id: { in: [...recipientIds] } },
        { blocker_id: { in: [...recipientIds] }, blockee_id: senderId },
      ],
    },
    select: { blocker_id: true, blockee_id: true },
    take: recipientIds.length * 2,
  });
  const blocked = new Set<string>();
  for (const row of rows) {
    blocked.add(row.blocker_id === senderId ? row.blockee_id : row.blocker_id);
  }
  return blocked;
}

export async function auditUserBlock(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  args: {
    tenantId: string;
    actorId: string;
    action: string;
    resourceId: string;
    changes: Prisma.InputJsonObject;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      user_id: args.actorId,
      action: args.action,
      resource_type: 'comm_user_block',
      resource_id: args.resourceId,
      changes: args.changes,
      status: 'success',
    },
  });
}

/** A concurrent second active block for the same pair (partial unique index). */
export function refuseConcurrentBlock(err: unknown): never {
  if ((err as { code?: string }).code === 'P2002') {
    throw new ConflictException('USER_BLOCK_CONCURRENT_CHANGE');
  }
  throw err;
}
