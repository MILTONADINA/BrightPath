import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { PrefsRow } from './notification-prefs.util';

@Injectable()
export class NotificationTriggersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: NotificationDeliveryService,
  ) {}

  // R75: one findMany for the whole fan-out audience instead of a findUnique
  // per recipient inside sendNotification. Returns a user_id → prefs-row map;
  // a missing entry resolves to null (= "no prefs row" → default behaviour).
  private async loadPrefsByUser(
    userIds: string[],
  ): Promise<Map<string, PrefsRow>> {
    if (!userIds.length) return new Map();
    const prefs = await this.prisma.notification_preferences.findMany({
      // prisma-scan-allow-unbounded: bounded by the recipient userIds[] in-list
      // (one row per user); the batched read that replaces the per-user N+1.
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
      metadata?: Record<string, unknown>;
    }>,
    tenantId?: string,
  ): Promise<void> {
    let items = notifications;
    // When a tenant is supplied (authenticated bulk endpoint), force it onto
    // every notification and drop any recipient that is not a member of this
    // tenant — closes cross-tenant tenant_id spoofing + foreign delivery.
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
    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        assessment_id: assessmentId,
        tenant_id: tenantId,
      },
      // R31-01: notifications.recipient_id FKs public_users(id); students.id is
      // a DIFFERENT namespace and would FK-violate (P2003). Resolve the recipient
      // identity via students.profile_id (= the user's profiles.id) instead.
      select: { students: { select: { profile_id: true } } },
      take: 1000,
    });
    if (!grades.length) return 0;
    // A student can have several grade rows for one assessment (one per subject);
    // the release alert is per-assessment, so dedupe to one notification per
    // recipient and skip rows whose student has no linked user identity.
    const recipientIds = [
      ...new Set(
        grades
          .map((g) => g.students?.profile_id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    if (!recipientIds.length) return 0;
    // Idempotency: a re-submit of POST /notifications/grade-release must not
    // re-notify + re-push every recipient. Detect a prior grade-release fan-out
    // for this assessment (tenant-scoped metadata json-path match on assessment_id
    // + the grade_release marker written in notification-delivery) and return the
    // prior recipient count without re-sending. Clients send no X-Idempotency-Key
    // so the inert global interceptor cannot cover this. FOLLOWUP(owner migration):
    // a partial unique index would make this atomic (closes read-then-send TOCTOU).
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
      channels: ['push', 'sms'],
      data: attendanceInfo,
    });
  }
}
