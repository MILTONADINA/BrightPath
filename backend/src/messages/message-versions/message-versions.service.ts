import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { resolveActorRoleRows } from '../../common/organization-scope.helper';
import {
  assertDurableCommsOperationAdmitted,
  assertDurableProcessCapability,
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as CAP,
  type DurableProcessReleaseCommsCapability,
} from '../../common/capabilities/durable-process-release-comms.capabilities';
import {
  appendMessageEdit,
  type MessageEditResult,
} from './message-edit.helper';
import { withheldWhileRestricted } from '../message-restricted-view.helper';
import { retractMessage } from './message-retract.helper';
import { mayAccessGroupMessage } from '../conversation-group-window.helper';
import { resolveMessageOrganization } from './message-version-snapshot.helper';
import { toMessageVersionDto } from './message-version-dto.helper';
export { toMessageVersionDto } from './message-version-dto.helper';
import type {
  DurableProcessMessageHistoryDto,
  DurableProcessMessageHistoryQueryDto,
  DurableProcessMessageRetractionDto,
} from './dto/message-versions.dto';

/** Roles are re-derived from user_roles; the messaging routes skip RolesGuard. */
export interface MessageActor {
  id: string;
  tenantId: string;
}

/**
 * BP-MESSAGE-EDIT-001 and BP-MESSAGE-RETRACT-001. Both are release-admission
 * checked first (disabled under LB-07-COMMS) and then capability checked
 * (deny by default). The legacy PATCH/DELETE conversation-message routes are
 * routed here, so no unversioned overwrite or destructive delete remains.
 */
@Injectable()
export class MessageVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Admission first (no domain read when disabled), then server-held roles. */
  private async authorize(
    capability: DurableProcessReleaseCommsCapability,
    actor: MessageActor,
  ): Promise<void> {
    assertDurableCommsOperationAdmitted(capability);
    const rows = await resolveActorRoleRows(
      this.prisma,
      actor.tenantId,
      actor.id,
    );
    assertDurableProcessCapability(
      capability,
      rows.map((row) => row.role),
    );
  }

  async edit(
    messageId: string,
    change: {
      body: string;
      baseVersion: number | undefined;
      intentId: string | undefined;
    },
    actor: MessageActor,
  ): Promise<MessageEditResult> {
    await this.authorize(CAP.MESSAGE_EDIT, actor);
    const result = await appendMessageEdit(this.prisma, {
      messageId,
      tenantId: actor.tenantId,
      actorId: actor.id,
      body: change.body,
      baseVersion: change.baseVersion,
      intentId: change.intentId,
    });
    const [version] = await this.readable(actor, messageId, [result.version]);
    return { ...result, version };
  }

  /** FR-006: no version content is returned while the message is restricted. */
  private readable<T extends { content: string | null }>(
    actor: MessageActor,
    messageId: string,
    rows: T[],
  ): Promise<T[]> {
    const { tenantId } = actor;
    return withheldWhileRestricted(
      this.prisma,
      tenantId,
      messageId,
      'content',
      rows,
    );
  }

  async retract(
    messageId: string,
    intentId: string | undefined,
    actor: MessageActor,
  ): Promise<DurableProcessMessageRetractionDto> {
    await this.authorize(CAP.MESSAGE_RETRACT, actor);
    const result = await retractMessage(this.prisma, {
      messageId,
      tenantId: actor.tenantId,
      actorId: actor.id,
      intentId,
    });
    return {
      message_id: messageId,
      retracted: true,
      version: result.version.version_no,
      evidence_preserved: true,
      evidence_held: result.evidenceHeld,
      provider_cancellation: 'NOT_ATTEMPTED',
      replayed: result.replayed,
    };
  }

  /**
   * Version history visible to a current participant who was in each
   * version's audience. After a retraction only the retraction marker is
   * visible in permitted views; held evidence stays in storage, not in views.
   */
  async history(
    messageId: string,
    query: DurableProcessMessageHistoryQueryDto,
    actor: MessageActor,
  ): Promise<DurableProcessMessageHistoryDto> {
    await this.authorize(CAP.MESSAGE_HISTORY_READ, actor);
    const message = await this.prisma.conversation_messages.findFirst({
      where: { id: messageId, tenant_id: actor.tenantId },
      select: { conversation_id: true, sender_id: true },
    });
    const participant = message
      ? await this.prisma.conversation_participants.findFirst({
          where: {
            conversation_id: message.conversation_id,
            tenant_id: actor.tenantId,
            user_id: actor.id,
            left_at: null,
          },
          select: { id: true },
        })
      : null;
    // FR-029: the version audience was snapshotted later than the send, so a
    // group member who joined in between is excluded here.
    if (
      !message ||
      !participant ||
      !(await mayAccessGroupMessage(
        this.prisma,
        actor.tenantId,
        actor.id,
        messageId,
      ))
    ) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Message not found',
      );
    }
    const organizationId = await resolveMessageOrganization(
      this.prisma,
      actor.tenantId,
      message.sender_id,
    );
    const limit = Math.min(query.limit ?? 25, 100);
    const latest = await this.prisma.message_versions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        message_id: messageId,
      },
      orderBy: { version_no: 'desc' },
    });
    if (latest?.kind === 'RETRACTION') {
      return {
        data: [toMessageVersionDto(latest, false)],
        next_before_version: null,
      };
    }
    const rows = await this.prisma.message_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        message_id: messageId,
        audience_user_ids: { has: actor.id },
        ...(query.before_version
          ? { version_no: { lt: query.before_version } }
          : {}),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    const page = await this.readable(actor, messageId, rows.slice(0, limit));
    return {
      data: page.map((row) => toMessageVersionDto(row, false)),
      next_before_version:
        rows.length > limit ? page[page.length - 1].version_no : null,
    };
  }
}
