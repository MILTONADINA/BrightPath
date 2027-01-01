import { Injectable } from '@nestjs/common';
import { sanitizeRichContent } from '../../common/rich-content-allowlist.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { findRestrictedMessageIds } from '../moderation/comm-moderation-restriction-enforce.helper';
import {
  requireLiveExportGrant,
  type CommExportActor,
} from './comm-message-export-authority.helper';
import {
  digestOf,
  exportNotFound,
  exportUnavailable,
  exportView,
} from './comm-message-export.helper';

const PAGE = 100;

/**
 * features/feature-52: every retrieval is authorized again and read again. Only
 * the requester receives the content. A message that was withdrawn, restricted or
 * changed since approval is listed with no content.
 */
@Injectable()
export class CommMessageExportContentService {
  constructor(private readonly prisma: PrismaService) {}

  read(
    actor: CommExportActor,
    id: string,
    organizationId: string,
    cursor?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await requireLiveExportGrant(tx, actor, organizationId);
      const row = await tx.comm_message_exports.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          requester_id: actor.actorId,
          id,
        },
      });
      if (!row) throw exportNotFound();
      const { state } = exportView(row, actor.actorId);
      if (state !== 'READY' && state !== 'PARTIAL') throw exportUnavailable();
      const from = cursor ? row.message_ids.indexOf(cursor) + 1 : 0;
      if (cursor && from === 0) throw exportNotFound();
      const ids = row.message_ids.slice(from, from + PAGE);
      const found = await tx.conversation_messages.findMany({
        where: {
          tenant_id: actor.tenantId,
          conversation_id: row.conversation_id,
          id: { in: ids },
        },
        select: {
          id: true,
          sender_id: true,
          content: true,
          created_at: true,
          is_deleted: true,
        },
        take: PAGE,
      });
      const held = await findRestrictedMessageIds(
        tx,
        actor.tenantId,
        ids,
        new Date(),
      );
      const items = ids.map((messageId, i) => {
        const message = found.find((m) => m.id === messageId);
        const withheld =
          !message ||
          message.is_deleted === true ||
          !held.complete ||
          held.restricted.has(messageId) ||
          digestOf(message.content) !== row.message_digests[from + i];
        return {
          id: messageId,
          sender_id: withheld ? null : message.sender_id,
          written_at: withheld ? null : message.created_at,
          content: withheld ? '' : sanitizeRichContent(message.content, 'sms'),
          withheld,
        };
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: actor.tenantId,
          user_id: actor.actorId,
          action: 'EXPORT',
          resource_type: 'comm_message_export',
          resource_id: id,
          status: 'success',
          changes: {
            event: 'comm.message_export.retrieved',
            organization_id: organizationId,
            messages: items.filter((item) => !item.withheld).length,
          },
        },
      });
      return {
        completeness: state === 'PARTIAL' ? 'PARTIAL' : 'COMPLETE',
        total: row.message_ids.length,
        limit: PAGE,
        pagination: 'LIVE_KEYSET' as const,
        next_cursor:
          from + PAGE < row.message_ids.length ? ids[ids.length - 1] : null,
        items,
      };
    });
  }
}
