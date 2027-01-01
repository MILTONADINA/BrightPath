import { ForbiddenException, Injectable } from '@nestjs/common';
import { beforeWrite } from '../../common/errors/before-write.helper';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { findRestrictedMessageIds } from '../moderation/comm-moderation-restriction-enforce.helper';
import {
  requireLiveExportGrant,
  type CommExportActor,
} from './comm-message-export-authority.helper';
import type { ApproveCommExportDto } from './comm-message-export.dto';
import {
  digestOf,
  exportConflict,
  exportNotFound,
  exportView,
} from './comm-message-export.helper';
import { CommMessageExportPolicy } from './comm-message-export.policy';

/**
 * features/feature-52 FR-004: another holder of the export grant approves the
 * version they read; approval binds the frozen source and no file is stored.
 */
@Injectable()
export class CommMessageExportApprovalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: CommMessageExportPolicy,
  ) {}

  approve(actor: CommExportActor, id: string, dto: ApproveCommExportDto) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: dto.organization_id,
    };
    return withNaturalKeyLock(
      this.prisma,
      'comm-message-export',
      [actor.tenantId, id],
      async (tx) => {
        const planned = await beforeWrite(async () => {
          await requireLiveExportGrant(tx, actor, dto.organization_id);
          const row = await tx.comm_message_exports.findFirst({
            where: { ...scope, id },
          });
          if (!row) throw exportNotFound();
          if (row.requester_id === actor.actorId)
            throw new ForbiddenException('COMM_EXPORT_SECOND_PERSON_REQUIRED');
          if (
            row.approved_by === actor.actorId &&
            row.version === dto.version + 1
          )
            return { replay: row };
          if (row.state !== 'REQUESTED' || row.version !== dto.version)
            throw exportConflict(
              'COMM_VERSION_CONFLICT',
              'The request changed after you read it.',
            );
          const limits = this.policy.current();
          if (!limits)
            throw exportConflict(
              'COMM_EXPORT_CUSTODY_UNDECIDED',
              'No export custody or retention is decided, so nothing is exported.',
            );
          const now = new Date();
          const found = await tx.conversation_messages.findMany({
            where: {
              tenant_id: actor.tenantId,
              conversation_id: row.conversation_id,
              is_deleted: false,
            },
            select: { id: true, content: true },
            orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
            take: limits.row_limit + 1,
          });
          const taken = found.slice(0, limits.row_limit);
          const held = await findRestrictedMessageIds(
            tx,
            actor.tenantId,
            taken.map((m) => m.id),
            now,
          );
          const frozen = taken.filter(
            (m) => held.complete && !held.restricted.has(m.id),
          );
          const digests = frozen.map((m) => digestOf(m.content));
          return {
            update: {
              state: found.length > limits.row_limit ? 'PARTIAL' : 'READY',
              version: row.version + 1,
              approved_by: actor.actorId,
              as_of: now,
              message_ids: frozen.map((m) => m.id),
              message_digests: digests,
              artifact_digest: digestOf([frozen.map((m) => m.id), digests]),
              row_limit: limits.row_limit,
              data_classes: [...limits.data_classes],
              key_custody_ref: limits.key_custody_ref,
              expires_at: new Date(
                now.getTime() + limits.retention_seconds * 1000,
              ),
            },
          };
        });
        if (planned.replay) return exportView(planned.replay, actor.actorId);
        const row = await tx.comm_message_exports.update({
          where: { id, ...scope },
          data: planned.update,
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.actorId,
            action: 'APPROVE',
            resource_type: 'comm_message_export',
            resource_id: id,
            status: 'success',
            changes: {
              event: 'comm.message_export.approved',
              organization_id: dto.organization_id,
              messages: row.message_ids.length,
              artifact_digest: row.artifact_digest,
            },
          },
        });
        return exportView(row, actor.actorId);
      },
    );
  }
}
