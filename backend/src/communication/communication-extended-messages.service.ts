import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import {
  BroadcastMessageDto,
  ParentToSchoolMessageDto,
} from './dto/comm-extended-messages.dto';
import { COMM_ADMIN_ROLES } from './comm-admin.access';
import { CommunicationPolicyService } from './communication-policy.service';

// Resolve a singular role (e.g. 'parent') to its broad audience label so the
// admin-only / teacher→parent / mass-approval gates see the true fan-out breadth.
function canonicalAudience(recipientType: string): string {
  const k = String(recipientType).trim().toLowerCase();
  if (k === 'parent') return 'all_parents';
  if (k === 'student') return 'all_students';
  if (['teacher', 'class_teacher', 'hod', 'hod_tvet'].includes(k))
    return 'all_teachers';
  if (['admin', 'school_admin', 'finance', 'bursar', 'principal'].includes(k))
    return 'all_staff';
  return k;
}

/** Extended portal messaging: audience broadcasts + the parent→school channel. */
@Injectable()
export class CommunicationExtendedMessagesService {
  // Portal audience labels -> (recipient_type, role filter) for dispatch.
  private static readonly AUDIENCE: Record<
    string,
    { recipient_type: string; roles: string[] }
  > = {
    all: { recipient_type: 'all', roles: [] },
    all_parents: { recipient_type: 'role', roles: ['parent'] },
    all_staff: {
      recipient_type: 'role',
      roles: ['teacher', 'hod', 'principal', 'admin', 'finance'],
    },
    // Teaching staff only (all_staff also reaches admin/finance).
    all_teachers: {
      recipient_type: 'role',
      roles: ['teacher', 'hod', 'principal'],
    },
    all_students: { recipient_type: 'role', roles: ['student'] },
  };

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
    const mapping = CommunicationExtendedMessagesService.AUDIENCE[audience] ?? {
      recipient_type: 'role',
      roles: [audience],
    };
    const result = await this.dispatch.dispatch({
      tenant_id: tenantId,
      sender_id: senderId,
      message: dto.body,
      recipient_type: mapping.recipient_type,
      filter_ids: mapping.roles,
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
      select: { id: true, first_name: true, last_name: true },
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

    // Idempotency: dedup a double-submit on a recent (30s) tenant+sender+subject+body match.
    const existing = await this.prisma.messages.findFirst({
      where: {
        tenant_id: tenantId,
        sender_id: parentId,
        subject,
        body: dto.body,
        sent_at: { gte: new Date(Date.now() - 30_000) },
      },
      select: { id: true },
    });
    if (existing) {
      return { success: true, messageId: existing.id };
    }

    const admins = await this.prisma.user_roles.findMany({
      where: {
        tenant_id: tenantId,
        role: { in: ['admin', 'school_admin', 'principal'] },
      },
      select: { user_id: true },
      take: 200,
    });
    const adminIds = [...new Set(admins.map((a) => a.user_id))];

    const message = await this.prisma.messages.create({
      data: {
        tenant_id: tenantId,
        sender_id: parentId,
        subject,
        body: dto.body,
        sent_at: new Date(),
        ...(adminIds.length
          ? {
              message_recipients: {
                createMany: {
                  data: adminIds.map((recipient_id) => ({
                    recipient_id,
                    tenant_id: tenantId,
                  })),
                },
              },
            }
          : {}),
      },
    });

    await Promise.allSettled(
      adminIds.map((userId) =>
        this.notifications.sendNotification({
          tenantId,
          userId,
          title: 'New message from a parent',
          message: subject,
          type: 'info',
          channels: ['push'],
          data: { type: 'parent_message', messageId: message.id },
        }),
      ),
    );

    return { success: true, messageId: message.id };
  }
}
