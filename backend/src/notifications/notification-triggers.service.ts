import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { PrefsRow } from './notification-prefs.util';
import { assertAssessmentReleasable } from './notification-grade-release-guard';

@Injectable()
export class NotificationTriggersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: NotificationDeliveryService,
  ) {}

  // R75: one findMany for the whole fan-out audience (not a per-recipient
  // findUnique) → user_id → prefs-row map; missing entry = null (defaults).
  private async loadPrefsByUser(
    userIds: string[],
  ): Promise<Map<string, PrefsRow>> {
    if (!userIds.length) return new Map();
    const prefs = await this.prisma.notification_preferences.findMany({
      // prisma-scan-allow-unbounded: bounded by the recipient userIds[] in-list.
      where: { user_id: { in: userIds } },
    });
    return new Map(prefs.map((p) => [p.user_id, p as PrefsRow]));
  }

  async createBulkNotifications(
    notifications: Array<{
      tenant_id: string;
      user_id: string;
      title: string;
      message: string;
      type?: 'info' | 'warning' | 'error' | 'success';
      category?: 'grade' | 'fee' | 'announcement' | 'attendance';
      metadata?: Record<string, unknown>;
    }>,
    tenantId?: string,
  ): Promise<void> {
    let items = notifications;
    // Authenticated bulk endpoint: force the tenant onto every notification and
    // drop non-member recipients (closes cross-tenant spoof + foreign delivery).
    if (tenantId) {
      const userIds = [...new Set(notifications.map((n) => n.user_id))];
      const members = userIds.length
        ? await this.prisma.profiles.findMany({
            where: { id: { in: userIds }, tenant_id: tenantId },
            select: { id: true },
            take: userIds.length,
          })
        : [];
      const valid = new Set(members.map((m) => m.id));
      items = notifications
        .filter((n) => valid.has(n.user_id))
        .map((n) => ({ ...n, tenant_id: tenantId }));
    }
    const prefsByUser = await this.loadPrefsByUser([
      ...new Set(items.map((n) => n.user_id)),
    ]);
    const promises = items.map((n) =>
      this.delivery.sendNotification(
        {
          tenantId: n.tenant_id,
          userId: n.user_id,
          title: n.title,
          message: n.message,
          type: n.type || 'info',
          category: n.category,
          channels: ['push'],
          data: n.metadata,
        },
        prefsByUser.get(n.user_id) ?? null,
      ),
    );
    await Promise.allSettled(promises);
  }

  async fanOutGradeRelease(
    tenantId: string,
    assessmentId: string,
    assessmentName: string,
    courseName: string,
    className: string,
  ): Promise<number> {
    // R67 (AUTHZ): block a false/premature fan-out for an unpublished or foreign
    // assessment (would otherwise poison the legitimate release).
    await assertAssessmentReleasable(this.prisma, tenantId, assessmentId);
    // R31-01/R32 (DELIVERY DROP): recipients = students.profile_id (the
    // public_users.id notifications.recipient_id FKs, never students.id). Resolve
    // the FULL DISTINCT recipient set DB-side with NO cap (the old take:1000
    // silently dropped recipients past row 1000; DISTINCT dedups per assessment).
    const rows = await this.prisma.$queryRaw<Array<{ profile_id: string }>>(
      Prisma.sql`
        SELECT DISTINCT s.profile_id AS profile_id
        FROM grades g
        JOIN students s ON s.id = g.student_id
        WHERE g.assessment_id = ${assessmentId}::uuid
          AND g.tenant_id = ${tenantId}::uuid
          AND g.deleted_at IS NULL
          AND s.deleted_at IS NULL -- R64: no push to withdrawn (soft-deleted) students
          AND s.profile_id IS NOT NULL
      `,
    );
    const recipientIds = rows
      .map((r) => r.profile_id)
      .filter((id): id is string => Boolean(id));
    if (!recipientIds.length) return 0;
    // Idempotency: a re-submit must not re-notify + re-push. Detect a prior
    // grade-release fan-out for this assessment (tenant-scoped metadata json-path
    // match on assessment_id + the grade_release marker) and return the prior
    // count without re-sending. Clients send no X-Idempotency-Key so the global
    // interceptor can't cover this. FOLLOWUP(owner migration): a partial unique
    // index would make this atomic (closes read-then-send TOCTOU).
    const prior = await this.prisma.notifications.findFirst({
      where: {
        tenant_id: tenantId,
        AND: [
          { metadata: { path: ['assessment_id'], equals: assessmentId } },
          { metadata: { path: ['type'], equals: 'grade_release' } },
        ],
      },
      select: { id: true },
    });
    if (prior) return recipientIds.length;
    const notifs = recipientIds.map((userId) => ({
      tenantId,
      userId,
      title: 'Grades Released',
      message: `Grades for ${assessmentName} (${courseName || ''} - ${className || ''}) have been released. View your results now.`,
      type: 'info' as const,
      category: 'grade' as const,
      channels: ['push' as const],
      data: {
        assessment_id: assessmentId,
        assessment_name: assessmentName,
        course_name: courseName,
        class_name: className,
        type: 'grade_release',
      },
    }));
    const prefsByUser = await this.loadPrefsByUser(recipientIds);
    await Promise.allSettled(
      notifs.map((n) =>
        this.delivery.sendNotification(n, prefsByUser.get(n.userId) ?? null),
      ),
    );
    return recipientIds.length;
  }

  async notifyGradePosted(
    userId: string,
    tenantId: string,
    gradeInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.delivery.sendNotification({
      userId,
      tenantId,
      title: 'New Grade Posted',
      message: `Your grade for ${(gradeInfo.subject as string) || ''} has been posted: ${(gradeInfo.score as string) || ''}`,
      type: 'info',
      category: 'grade',
      channels: ['push', 'email'],
      data: gradeInfo,
    });
  }

  async notifyFeeReminder(
    userId: string,
    tenantId: string,
    feeInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.delivery.sendNotification({
      userId,
      tenantId,
      title: 'Fee Payment Reminder',
      message: `Your fee payment of ${(feeInfo.amount as string) || ''} is due on ${(feeInfo.dueDate as string) || ''}`,
      type: 'warning',
      category: 'fee',
      channels: ['push', 'email', 'sms'],
      data: feeInfo,
    });
  }

  async notifyAbsence(
    userId: string,
    tenantId: string,
    attendanceInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.delivery.sendNotification({
      userId,
      tenantId,
      title: 'Absence Notification',
      message: `Your child was marked absent on ${(attendanceInfo.date as string) || ''}`,
      type: 'warning',
      category: 'attendance',
      channels: ['push', 'sms'],
      data: attendanceInfo,
    });
  }
}
