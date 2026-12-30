import { Injectable } from '@nestjs/common';
import { isRecordBoundaryGranted } from '../../common/capabilities/record-boundaries.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import {
  recordNotFound,
  withRecordSchema,
} from '../record-boundary-common.helper';
import type {
  RecordBoundariesMessageInboxItemDto,
  RecordBoundariesMessageInboxPageDto,
  RecordBoundariesMessageOperationPageDto,
} from './dto/record-boundaries-messages-response.dto';
import type { RecordBoundariesMessagePageQueryDto } from './dto/record-boundaries-messages-query.dto';
import {
  assertMessageReadAdmitted,
  assertMessageSendAdmitted,
  MESSAGE_SEND_OPERATION,
  organizationPredicate,
  resolveMessageSenderScope,
} from './message-audience-access.helper';
import {
  OPERATION_SELECT,
  SNAPSHOT_SELECT,
  toOperationView,
  toSnapshotView,
} from './message-audience-snapshot.helper';
import {
  filterCurrentlyEntitled,
  recipientOrganizationIds,
} from './message-inbox-scope.helper';
import {
  INBOX_SELECT,
  messagePageSize,
  toInboxItem,
  withSnapshot,
} from './message-inbox-view.helper';
import {
  MESSAGE_AUDIENCE_MIGRATION,
  type MessageAudienceKind,
} from './record-boundaries-messages.constants';

/**
 * Reads of the message audience boundary: the sender's per-recipient outcome
 * page, the recipient's inbox (revalidated at read time) and the authenticated
 * read mark. Dispatch, provider delivery and read stay separate fields.
 */
@Injectable()
export class RecordBoundariesMessageReadService {
  constructor(private readonly prisma: PrismaService) {}

  /** Sender view: estimates, exclusions and committed recipients with outcomes. */
  operationPage(
    actorId: string,
    tenantId: string,
    roles: readonly string[],
    snapshotId: string,
    query: RecordBoundariesMessagePageQueryDto,
  ): Promise<RecordBoundariesMessageOperationPageDto> {
    assertMessageSendAdmitted(MESSAGE_SEND_OPERATION.class, roles);
    return withRecordSchema(MESSAGE_AUDIENCE_MIGRATION, async () => {
      const kinds = (['class', 'direct'] as MessageAudienceKind[]).filter((k) =>
        isRecordBoundaryGranted(MESSAGE_SEND_OPERATION[k], roles),
      );
      const scope = await resolveMessageSenderScope(
        this.prisma,
        tenantId,
        actorId,
        MESSAGE_SEND_OPERATION.class,
      );
      const snapshot = await this.prisma.message_audience_snapshots.findFirst({
        where: {
          id: snapshotId,
          tenant_id: tenantId,
          sender_user_id: actorId,
          kind: { in: kinds },
          ...organizationPredicate(scope),
        },
        select: SNAPSHOT_SELECT,
      });
      if (!snapshot) throw recordNotFound();
      const take = messagePageSize(query);
      const rows = await this.prisma.message_recipient_operations.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: snapshot.organization_id,
          snapshot_id: snapshot.id,
          ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        },
        select: OPERATION_SELECT,
        orderBy: { id: 'asc' },
        take: take + 1,
      });
      const page = rows.slice(0, take);
      return {
        snapshot: toSnapshotView(snapshot),
        items: page.map(toOperationView),
        next_cursor: rows.length > take ? page[page.length - 1].id : null,
      };
    });
  }

  /** Recipient inbox: only dispatched items the caller is still entitled to. */
  inbox(
    actorId: string,
    tenantId: string,
    query: RecordBoundariesMessagePageQueryDto,
  ): Promise<RecordBoundariesMessageInboxPageDto> {
    assertMessageReadAdmitted('class');
    return withRecordSchema(MESSAGE_AUDIENCE_MIGRATION, async () => {
      const organizationIds = await recipientOrganizationIds(
        this.prisma,
        tenantId,
        actorId,
      );
      if (organizationIds.length === 0) return { items: [], next_cursor: null };
      const take = messagePageSize(query);
      const rows = await this.prisma.message_recipient_operations.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: { in: organizationIds },
          recipient_user_id: actorId,
          dispatch_state: 'dispatched',
          ...(query.cursor ? { id: { lt: query.cursor } } : {}),
        },
        select: INBOX_SELECT,
        orderBy: { id: 'desc' },
        take: take + 1,
      });
      const page = rows.slice(0, take);
      const entitled = await filterCurrentlyEntitled(
        this.prisma,
        actorId,
        page.map(withSnapshot),
      );
      return {
        items: entitled.map(({ row }) => toInboxItem(row)),
        // The cursor follows the raw page so hidden rows never shorten paging.
        next_cursor: rows.length > take ? page[page.length - 1].id : null,
      };
    });
  }

  /** Authenticated read: only for a dispatched item the caller still may see. */
  markRead(
    actorId: string,
    tenantId: string,
    operationId: string,
  ): Promise<RecordBoundariesMessageInboxItemDto> {
    assertMessageReadAdmitted('class');
    return withRecordSchema(MESSAGE_AUDIENCE_MIGRATION, async () => {
      const organizationIds = await recipientOrganizationIds(
        this.prisma,
        tenantId,
        actorId,
      );
      const where = {
        id: operationId,
        tenant_id: tenantId,
        organization_id: { in: organizationIds },
        recipient_user_id: actorId,
        dispatch_state: 'dispatched',
      };
      const row = await this.prisma.message_recipient_operations.findFirst({
        where,
        select: INBOX_SELECT,
      });
      if (!row) throw recordNotFound();
      const [entitled] = await filterCurrentlyEntitled(this.prisma, actorId, [
        withSnapshot(row),
      ]);
      if (!entitled) throw recordNotFound();
      // Idempotent: an already-read item keeps its first read_at.
      await this.prisma.message_recipient_operations.updateMany({
        where: { ...where, read_state: 'unread' },
        data: { read_state: 'read', read_at: new Date() },
      });
      const fresh = await this.prisma.message_recipient_operations.findFirst({
        where,
        select: INBOX_SELECT,
      });
      return toInboxItem(fresh ?? row);
    });
  }
}
