import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ChangeRecipientLinkDto } from './dto/comm-recipient-link.dto';
import { commIntentDigest, runCommIntent } from './comm-mutation-intent.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { assertDispatchGrantNow } from './recipient-link-grant.helper';
import {
  auditRecipientLink,
  nextRecipientLinkEnd,
  nextRecipientLinkState,
} from './recipient-link-rules.helper';

/**
 * features/feature-09 FR-015 change, under FR-026 durable intent replay. The caller
 * has already passed the learner-scope check for this relationship, and the replay
 * re-reads only that relationship inside the tenant.
 */
type Tx = Prisma.TransactionClient;
type LinkRow = Parameters<typeof nextRecipientLinkEnd>[1] & {
  state: string;
  learner_ref: string;
};

async function readLink(tx: Tx, tenantId: string, id: string) {
  const row = await tx.comm_recipient_relationships.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!row) throw new NotFoundException('Recipient relationship not found');
  return row;
}

export function changeRecipientLinkWithIntent(
  prisma: PrismaService,
  input: {
    tenantId: string;
    actorId: string;
    sessionId: string | null;
    id: string;
    row: LinkRow;
    dto: ChangeRecipientLinkDto;
  },
) {
  const { tenantId, actorId, sessionId, id, row, dto } = input;
  /** The learner row is locked first, then the grant is read as it now is. */
  const stillAllowed = (tx: Tx) =>
    beforeWrite(() =>
      assertDispatchGrantNow(
        tx,
        { tenantId, actorId, sessionId },
        row.learner_ref,
      ),
    );
  const operationId = 'communication.recipient_link.change' as const;
  return runCommIntent(
    prisma,
    {
      tenantId,
      intentId: dto.intent_id,
      operationId,
      actorId,
      scopeRef: `recipient_link:${id}`,
      requestDigest: commIntentDigest(operationId, {
        id,
        action: dto.action,
        base_version: dto.base_version,
        effective_to: dto.effective_to ?? null,
        reason: dto.reason,
      }),
    },
    id,
    {
      replay: async (tx, resultRef) => {
        await stillAllowed(tx);
        return readLink(tx, tenantId, resultRef);
      },
      mutate: async (tx) => {
        await stillAllowed(tx);
        const now = new Date();
        const state = nextRecipientLinkState(dto.action, row.state);
        if (!state) throw new ConflictException('RECIPIENT_LINK_STATE_REFUSED');
        const effectiveTo = nextRecipientLinkEnd(
          dto.action,
          row,
          dto.effective_to,
          now,
        );
        const result = await tx.comm_recipient_relationships.updateMany({
          where: { id, tenant_id: tenantId, version: dto.base_version },
          data: {
            state,
            effective_to: effectiveTo,
            version: { increment: 1 },
            updated_at: now,
          },
        });
        if (result.count !== 1) {
          throw new ConflictException('RECIPIENT_LINK_VERSION_CONFLICT');
        }
        await auditRecipientLink(tx, {
          tenantId,
          actorId,
          action: 'UPDATE',
          resourceId: id,
          changes: {
            action: dto.action,
            state,
            version: dto.base_version + 1,
            reason: dto.reason,
          },
        });
        return readLink(tx, tenantId, id);
      },
    },
  );
}
