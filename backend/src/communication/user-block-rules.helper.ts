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

/**
 * FR-001 / US-09.1 ("new delivery stops"): a block does not refuse a shared group's
 * send. It returns the recipients to suppress, one outcome per recipient, so every
 * other member still receives the message. Only when no addressed recipient remains
 * deliverable (a direct conversation, or every member blocks the sender) is the send
 * refused, with a code that names no party. Runs before any message row is written.
 */
export async function resolveBlockSuppression(
  prisma: Pick<PrismaService, 'comm_user_blocks'>,
  tenantId: string,
  senderId: string,
  recipientIds: readonly string[],
): Promise<Set<string>> {
  const targets = new Set(recipientIds);
  const blocked = await findBlockedRecipientIds(prisma, tenantId, senderId, [
    ...targets,
  ]);
  if (targets.size > 0 && blocked.size >= targets.size) {
    throw new ForbiddenException(USER_BLOCK_RECIPIENT_UNAVAILABLE);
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
