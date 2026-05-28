import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';

@Injectable()
export class NotificationTriggersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: NotificationDeliveryService,
  ) {}

  async createBulkNotifications(
    notifications: Array<{
      tenant_id: string;
      user_id: string;
      title: string;
      message: string;
      type?: 'info' | 'warning' | 'error' | 'success';
      metadata?: Record<string, unknown>;
    }>,
  ): Promise<void> {
    const promises = notifications.map((n) =>
      this.delivery.sendNotification({
        tenantId: n.tenant_id,
        userId: n.user_id,
        title: n.title,
        message: n.message,
        type: n.type || 'info',
        channels: ['push'],
        data: n.metadata,
      }),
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
      where: { assessment_id: assessmentId, tenant_id: tenantId },
      select: { student_id: true },
      take: 1000,
    });
    if (!grades.length) return 0;
    const notifs = grades.map((g) => ({
      tenantId,
      userId: g.student_id,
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
    await Promise.allSettled(
      notifs.map((n) => this.delivery.sendNotification(n)),
    );
    return grades.length;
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
