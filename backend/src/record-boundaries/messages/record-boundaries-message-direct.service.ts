import { Injectable } from '@nestjs/common';
import { RECORD_BOUNDARY_OPERATIONS } from '../../common/capabilities/record-boundaries.capabilities';
import { resolveBlockSuppression } from '../../communication/user-block-rules.helper';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  recordDigest,
  recordIntentDigest,
  recordNotFound,
  SERIALIZABLE,
  withRecordSchema,
} from '../record-boundary-common.helper';
import type { RecordBoundariesMessageDirectSendDto } from './dto/record-boundaries-messages-send.dto';
import type { RecordBoundariesMessageSnapshotDto } from './dto/record-boundaries-messages-response.dto';
import {
  assertMessageSendAdmitted,
  resolveMessageSenderScope,
} from './message-audience-access.helper';
import { acceptOrReplay } from './message-audience-accept.helper';
import { assertAcceptedAttachments } from './message-attachment-accept.helper';
import { currentRecipients } from './message-audience-revalidate.helper';
import { insertSnapshot } from './message-audience-snapshot.helper';
import { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';
import {
  MESSAGE_AUDIENCE_MIGRATION,
  MESSAGE_BASIS,
  MESSAGE_PURPOSE,
} from './record-boundaries-messages.constants';

const OPERATION = RECORD_BOUNDARY_OPERATIONS.MESSAGE_DIRECT_SEND;

/**
 * Direct in-app message (FR-027, BP-MESSAGE-DIRECT-001) within a server-derived
 * two-party audience: the other party must be linked to the sender by a current
 * school relationship (the same directory the conversation send policy uses)
 * and hold a role in the named school. The purpose is server-derived.
 *
 * Blocking is defined by feature 9 FR-001 (comm_user_blocks, either direction,
 * active state). It is read inside the same SERIALIZABLE transaction that
 * writes the snapshot, so a block committed concurrently cannot be missed; a
 * blocked pair is refused with a code that names no party. The body is stored
 * only in its allowlisted form by insertSnapshot (message-audience-snapshot.helper.ts). The operation stays off in
 * FIRST_SCHOOL_PORTAL_V1 (empty grant, profile-denied; OWNER-COMMS-001).
 */
@Injectable()
export class RecordBoundariesMessageDirectService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatcher: RecordBoundariesMessageDispatchService,
  ) {}

  send(
    actorId: string,
    tenantId: string,
    roles: readonly string[],
    dto: RecordBoundariesMessageDirectSendDto,
  ): Promise<RecordBoundariesMessageSnapshotDto> {
    assertMessageSendAdmitted(OPERATION, roles);
    return withRecordSchema(MESSAGE_AUDIENCE_MIGRATION, async () => {
      const scope = await resolveMessageSenderScope(
        this.prisma,
        tenantId,
        actorId,
        OPERATION,
      );
      if (!scopeCoversOrganization(scope, dto.organization_id)) {
        throw recordNotFound();
      }
      const organizationId = dto.organization_id;
      const digest = recordIntentDigest(OPERATION, dto, { actor: actorId });
      const target = {
        tenant_id: tenantId,
        organization_id: organizationId,
        kind: 'direct',
        sender_user_id: actorId,
        target_class_id: null,
      };

      return acceptOrReplay(
        this.prisma,
        this.dispatcher,
        { tenantId, organizationId, intentId: dto.intent_id, digest },
        async () => {
          const allowed = await currentRecipients(this.prisma, target, [
            dto.recipient_user_id,
          ]);
          // An unrelated party is indistinguishable from an absent one.
          if (
            !allowed.has(dto.recipient_user_id) ||
            dto.recipient_user_id === actorId
          ) {
            throw recordNotFound();
          }
          const attachmentFileIds = await assertAcceptedAttachments(
            this.prisma,
            tenantId,
            actorId,
            dto.attachment_file_ids,
            organizationId,
          );
          const recipientUserIds = [dto.recipient_user_id];
          return this.prisma.$transaction(async (tx) => {
            await resolveBlockSuppression(
              tx,
              tenantId,
              actorId,
              recipientUserIds,
            );
            return insertSnapshot(tx, {
              tenantId,
              organizationId,
              kind: 'direct',
              purpose: MESSAGE_PURPOSE.DIRECT,
              senderId: actorId,
              classId: null,
              targetUserId: dto.recipient_user_id,
              body: dto.body,
              attachmentFileIds,
              audienceDigest: recordDigest({
                organizationId,
                recipientUserIds,
              }),
              recipientUserIds,
              basis: MESSAGE_BASIS.DIRECT_RELATIONSHIP,
              excludedCount: 0,
              exclusionCounts: {
                no_account: 0,
                no_parent_role_in_school: 0,
                cross_school_learner: 0,
              },
              intentId: dto.intent_id,
              intentDigest: digest,
            });
          }, SERIALIZABLE);
        },
      );
    });
  }
}
