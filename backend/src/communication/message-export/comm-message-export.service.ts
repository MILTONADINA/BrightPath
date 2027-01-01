import { Injectable } from '@nestjs/common';
import { beforeWrite } from '../../common/errors/before-write.helper';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { afterCursor, commPage } from '../audiences/comm-keyset.helper';
import {
  requireLiveExportGrant,
  type CommExportActor,
} from './comm-message-export-authority.helper';
import type {
  CommExportSchoolQueryDto,
  RequestCommExportDto,
} from './comm-message-export.dto';
import {
  digestOf,
  exportConflict,
  exportNotFound,
  exportView,
} from './comm-message-export.helper';

/**
 * features/feature-52 FR-004, feature 09: a message export is asked with a reason
 * by a holder of the export grant and approved by another holder. Approval binds
 * the frozen source; no file is stored.
 */
@Injectable()
export class CommMessageExportService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: CommExportActor, query: CommExportSchoolQueryDto) {
    const where = {
      tenant_id: actor.tenantId,
      organization_id: query.organization_id,
    };
    const limit = query.limit ?? 25;
    const [rows, total] = await Promise.all([
      this.prisma.comm_message_exports.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...afterCursor(query.cursor),
        take: limit + 1,
      }),
      this.prisma.comm_message_exports.count({ where }),
    ]);
    const page = commPage(rows, total, limit, (row) => row.id);
    return {
      ...page,
      items: page.items.map((row) => exportView(row, actor.actorId)),
    };
  }

  /** The published audiences whose conversation can be asked for. */
  async audiences(actor: CommExportActor, query: CommExportSchoolQueryDto) {
    const where = {
      tenant_id: actor.tenantId,
      organization_id: query.organization_id,
      published_by: { not: null },
    };
    const limit = query.limit ?? 25;
    const [rows, total] = await Promise.all([
      this.prisma.comm_dispatch_audiences.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...afterCursor(query.cursor),
        take: limit + 1,
      }),
      this.prisma.comm_dispatch_audiences.count({ where }),
    ]);
    const page = commPage(rows, total, limit, (row) => row.id);
    const titles = await this.prisma.conversations.findMany({
      where: {
        tenant_id: actor.tenantId,
        id: { in: page.items.map((row) => row.conversation_id) },
      },
      select: { id: true, title: true },
      take: limit,
    });
    return {
      ...page,
      items: page.items.map((row) => ({
        id: row.id,
        purpose: row.purpose,
        conversation_title:
          titles.find((t) => t.id === row.conversation_id)?.title ?? null,
      })),
    };
  }

  request(actor: CommExportActor, dto: RequestCommExportDto) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
    };
    const requestDigest = digestOf([
      dto.organization_id,
      dto.audience_ref,
      dto.reason,
    ]);
    return withNaturalKeyLock(
      this.prisma,
      'comm-message-export',
      [actor.tenantId, actor.actorId, dto.intent_id],
      async (tx) => {
        const planned = await beforeWrite(async () => {
          await requireLiveExportGrant(tx, actor, dto.organization_id);
          const prior = await tx.comm_message_exports.findFirst({
            where: {
              tenant_id: actor.tenantId,
              requester_id: actor.actorId,
              intent_id: dto.intent_id,
            },
          });
          if (prior && prior.request_digest !== requestDigest)
            throw exportConflict(
              'COMM_INTENT_REUSED',
              'This intent was used for another request.',
            );
          if (prior) return { prior };
          const audience = await tx.comm_dispatch_audiences.findFirst({
            where: { ...scope, id: dto.audience_ref },
          });
          if (!audience?.published_by) throw exportNotFound();
          return { conversationId: audience.conversation_id };
        });
        if (planned.prior) return exportView(planned.prior, actor.actorId);
        const row = await tx.comm_message_exports.create({
          data: {
            ...scope,
            conversation_id: planned.conversationId,
            audience_ref: dto.audience_ref,
            requester_id: actor.actorId,
            reason: dto.reason,
            intent_id: dto.intent_id,
            request_digest: requestDigest,
            state: 'REQUESTED',
            version: 1,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.actorId,
            action: 'CREATE',
            resource_type: 'comm_message_export',
            resource_id: row.id,
            status: 'success',
            changes: {
              event: 'comm.message_export.requested',
              organization_id: dto.organization_id,
            },
          },
        });
        return exportView(row, actor.actorId);
      },
    );
  }
}
