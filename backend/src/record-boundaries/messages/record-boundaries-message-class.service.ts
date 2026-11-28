import { Injectable } from '@nestjs/common';
import { RECORD_BOUNDARY_OPERATIONS } from '../../common/capabilities/record-boundaries.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import {
  recordIntentDigest,
  recordNotFound,
  SERIALIZABLE,
  withRecordSchema,
} from '../record-boundary-common.helper';
import type { RecordBoundariesMessageClassSendDto } from './dto/record-boundaries-messages-send.dto';
import type { RecordBoundariesMessageSnapshotDto } from './dto/record-boundaries-messages-response.dto';
import {
  assertMessageSendAdmitted,
  organizationPredicate,
  resolveMessageSenderScope,
  senderNotAuthorized,
} from './message-audience-access.helper';
import { assertAcceptedAttachments } from './message-attachment-accept.helper';
import {
  deriveClassAudience,
  isSenderAssignedToClass,
} from './message-class-audience.helper';
import { insertSnapshot } from './message-audience-snapshot.helper';
import { acceptOrReplay } from './message-audience-accept.helper';
import { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';
import {
  MESSAGE_AUDIENCE_MIGRATION,
  MESSAGE_BASIS,
  MESSAGE_PURPOSE,
} from './record-boundaries-messages.constants';

const OPERATION = RECORD_BOUNDARY_OPERATIONS.MESSAGE_CLASS_SEND;

/**
 * Class/cohort message (FR-025, FR-026, BP-MESSAGE-CLASS-001). The audience is
 * derived on the server from the class's current enrolment and guardian links;
 * the DTO cannot name a recipient, role or priority. Acceptance commits the
 * snapshot, recipient operations and audit row atomically, then dispatch
 * revalidates each recipient. A retry with the same intent resumes the same
 * operation and never creates a second audience.
 */
@Injectable()
export class RecordBoundariesMessageClassService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatcher: RecordBoundariesMessageDispatchService,
  ) {}

  send(
    actorId: string,
    tenantId: string,
    roles: readonly string[],
    dto: RecordBoundariesMessageClassSendDto,
  ): Promise<RecordBoundariesMessageSnapshotDto> {
    assertMessageSendAdmitted(OPERATION, roles);
    return withRecordSchema(MESSAGE_AUDIENCE_MIGRATION, async () => {
      const scope = await resolveMessageSenderScope(
        this.prisma,
        tenantId,
        actorId,
        OPERATION,
      );
      const schoolClass = await this.prisma.classes.findFirst({
        where: {
          id: dto.class_id,
          tenant_id: tenantId,
          is_active: true,
          ...organizationPredicate(scope),
        },
        select: { id: true, organization_id: true },
      });
      // Absent, inactive, other-school and other-tenant classes look the same.
      if (!schoolClass) throw recordNotFound();
      const classScope = {
        tenantId,
        organizationId: schoolClass.organization_id,
        classId: schoolClass.id,
      };
      const digest = recordIntentDigest(OPERATION, dto, { actor: actorId });

      return acceptOrReplay(
        this.prisma,
        this.dispatcher,
        {
          tenantId,
          organizationId: schoolClass.organization_id,
          intentId: dto.intent_id,
          digest,
        },
        async () => {
          if (
            !(await isSenderAssignedToClass(this.prisma, classScope, actorId))
          ) {
            throw senderNotAuthorized();
          }
          const attachmentFileIds = await assertAcceptedAttachments(
            this.prisma,
            tenantId,
            actorId,
            dto.attachment_file_ids,
            schoolClass.organization_id,
          );
          return this.prisma.$transaction(async (tx) => {
            // Re-derive inside the serializable transaction so the committed
            // audience is the audience current at acceptance.
            if (!(await isSenderAssignedToClass(tx, classScope, actorId))) {
              throw senderNotAuthorized();
            }
            const plan = await deriveClassAudience(tx, classScope);
            return insertSnapshot(tx, {
              tenantId,
              organizationId: schoolClass.organization_id,
              kind: 'class',
              purpose: MESSAGE_PURPOSE.CLASS,
              senderId: actorId,
              classId: schoolClass.id,
              targetUserId: null,
              body: dto.body,
              attachmentFileIds,
              audienceDigest: plan.audienceDigest,
              recipientUserIds: plan.recipientUserIds,
              basis: MESSAGE_BASIS.CLASS_GUARDIAN,
              excludedCount: plan.excludedCount,
              exclusionCounts: plan.exclusionCounts,
              intentId: dto.intent_id,
              intentDigest: digest,
            });
          }, SERIALIZABLE);
        },
      );
    });
  }
}
