import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import {
  BroadcastMessageDto,
  ParentToSchoolMessageDto,
} from './dto/comm-extended-messages.dto';
import { COMM_ADMIN_ROLES, COMM_SENDER_ROLES } from './comm-admin.access';
import { CommunicationPolicyService } from './communication-policy.service';
import {
  canonicalAudience,
  SCHOOL_STAFF_ROLES,
} from './comm-messages-audience';
// Audience -> role sets, derived from the canonical role registry. They used to
// be five hardcoded strings here, which made "All Staff" undeliverable to the
// bursar/deputy principal/nurse and "All Teachers" undeliverable to a
// class_teacher or hod_tvet — silently, since recipientCount still said "sent".
import { BROADCAST_AUDIENCE_ROLES } from './comm-audience-roles.helper';
import { claimParentSchoolMessage } from './communication-parent-message-claim.helper';

/** Extended portal messaging: audience broadcasts + the parent→school channel. */
@Injectable()
export class CommunicationExtendedMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
    private readonly dispatch: CommunicationBroadcastDispatchService,
    private readonly policy: CommunicationPolicyService,
  ) {}

  /** Archive a message for the calling recipient. Tenant/recipient-scoped; idempotent. */
  async archiveMessage(tenantId: string, userId: string, messageId: string) {
    const result = await this.prisma.message_recipients.updateMany({
      where: {
        message_id: messageId,
        recipient_id: userId,
        tenant_id: tenantId,
        archived_at: null,
      },
      data: { archived_at: new Date() },
    });
    return { success: true, archived: result.count };
  }

  async broadcast(
    tenantId: string,
    senderId: string,
    dto: BroadcastMessageDto,
    senderRoles: string[] = [],
  ) {
    // Resolve breadth FIRST — a bare role (e.g. 'parent') fans out like all_parents.
    const audience = canonicalAudience(dto.recipientType);
    if (audience === 'all' || audience === 'all_staff') {
      const isCommAdmin = senderRoles.some((r) =>
        (COMM_ADMIN_ROLES as string[]).includes(String(r).toLowerCase()),
      );
      if (!isCommAdmin) {
        throw new ForbiddenException(
          'Only admins may broadcast to the whole tenant or all staff',
        );
      }
    }
    // Communications-Policy toggles (principal/HOD/teacher/mass) — 403 on denial.
    await this.policy.assertCanBroadcast(tenantId, senderRoles, audience);
    const mapping = BROADCAST_AUDIENCE_ROLES[audience] ?? {
      recipient_type: 'role',
      roles: [audience],
    };
    const result = await this.dispatch.dispatch({
      tenant_id: tenantId,
      sender_id: senderId,
      message: dto.body,
      recipient_type: mapping.recipient_type,
      filter_ids: mapping.roles,
      capability_roles: COMM_SENDER_ROLES,
    });
    return {
      message: { id: result.id, status: result.status },
      recipientCount: result.recipientCount,
    };
  }

  async parentToSchool(
    tenantId: string,
    parentId: string,
    dto: ParentToSchoolMessageDto,
    parentRoles: string[] = ['parent'],
  ): Promise<{ success: boolean; messageId: string }> {
    await this.policy.assertParentCanMessage(tenantId);
    const student = await this.prisma.students.findFirst({
      where: { id: dto.studentId, tenant_id: tenantId, deleted_at: null },
      select: {
        id: true,
        organization_id: true,
        first_name: true,
        last_name: true,
      },
    });
    if (!student) {
      throw new ForbiddenException('Student not found in your school');
    }

    // Cross-family IDOR guard: a parent may only message ABOUT their OWN child.
    await validateParentChildAccess(
      this.prisma,
      parentId,
      dto.studentId,
      parentRoles,
      tenantId,
    );

    const subject =
      `Parent message re: ${student.first_name} ${student.last_name}`.slice(
        0,
        500,
      );

    const claim = await claimParentSchoolMessage(this.prisma, {
      tenantId,
      parentId,
      organizationId: student.organization_id,
      subject,
      body: dto.body,
      staffRoles: SCHOOL_STAFF_ROLES,
    });
    if (claim.duplicate) {
      return { success: true, messageId: claim.messageId };
    }

    await Promise.allSettled(
      claim.recipientIds.map((userId) =>
        this.notifications.sendNotification({
          tenantId,
          userId,
          title: 'New message from a parent',
          message: subject,
          type: 'info',
          channels: ['push'],
          data: { type: 'parent_message', messageId: claim.messageId },
        }),
      ),
    );

    return { success: true, messageId: claim.messageId };
  }
}
