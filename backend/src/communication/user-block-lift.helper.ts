import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { LiftUserBlockDto } from './dto/user-block.dto';
import { commIntentDigest, runCommIntent } from './comm-mutation-intent.helper';
import { auditUserBlock } from './user-block-rules.helper';

/**
 * features/feature-09 FR-001 lift, under FR-026 durable intent replay. The caller
 * has already passed the capability check and owns the block; the replay of a
 * committed lift re-reads the caller's own block, so it reveals nothing new.
 */
type Tx = Prisma.TransactionClient;

async function readOwnBlock(
  tx: Tx,
  tenantId: string,
  actorId: string,
  id: string,
) {
  const row = await tx.comm_user_blocks.findFirst({
    where: { id, tenant_id: tenantId, blocker_id: actorId },
  });
  if (!row) throw new NotFoundException('USER_BLOCK_NOT_FOUND');
  return row;
}

export function liftUserBlockWithIntent(
  prisma: PrismaService,
  input: {
    tenantId: string;
    actorId: string;
    id: string;
    state: string;
    dto: LiftUserBlockDto;
    /** FR-024.e: the lock and live grant, before the claim or a replay. */
    admit?: (tx: Tx) => Promise<void>;
  },
) {
  const { tenantId, actorId, id, state, dto, admit } = input;
  const operationId = 'communication.user_block.lift' as const;
  return runCommIntent(
    prisma,
    {
      tenantId,
      intentId: dto.intent_id,
      operationId,
      actorId,
      scopeRef: `user_block:${id}`,
      requestDigest: commIntentDigest(operationId, {
        id,
        base_version: dto.base_version,
      }),
    },
    id,
    {
      admit,
      replay: (tx, resultRef) => readOwnBlock(tx, tenantId, actorId, resultRef),
      mutate: async (tx) => {
        if (state !== 'active')
          throw new ConflictException('USER_BLOCK_NOT_ACTIVE');
        const result = await tx.comm_user_blocks.updateMany({
          where: {
            id,
            tenant_id: tenantId,
            blocker_id: actorId,
            state: 'active',
            version: dto.base_version,
          },
          data: {
            state: 'lifted',
            version: { increment: 1 },
            updated_at: new Date(),
          },
        });
        if (result.count !== 1) {
          throw new ConflictException('USER_BLOCK_VERSION_CONFLICT');
        }
        await auditUserBlock(tx, {
          tenantId,
          actorId,
          action: 'UPDATE',
          resourceId: id,
          changes: { state: 'lifted', version: dto.base_version + 1 },
        });
        return readOwnBlock(tx, tenantId, actorId, id);
      },
    },
  );
}
