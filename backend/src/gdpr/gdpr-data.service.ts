import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GdprDataService {
  constructor(private prisma: PrismaService) {}

  async requestDataExport(userId: string, format: string, tenantId: string) {
    // Student-scoped tables key on students.id, not the profile/auth id —
    // resolve this profile's student rows so portability actually returns the
    // subject's enrollments/grades/attendance/medical data (previously empty).
    const studentRecords = await this.prisma.students.findMany({
      where: { profile_id: userId, tenant_id: tenantId },
      select: { id: true },
      take: 1000, // a profile maps to at most a handful of student records
    });
    const studentIds = studentRecords.map((s) => s.id);

    const [
      profile,
      enrollments,
      grades,
      attendance,
      medicalRecords,
      notifications,
      consents,
    ] = await Promise.all([
      this.prisma.profiles.findFirst({
        where: { id: userId, tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.findMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        take: 1000,
      }),
      this.prisma.grades.findMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        take: 1000,
      }),
      this.prisma.attendance_entries.findMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        take: 1000,
      }),
      this.prisma.medical_records.findFirst({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
      }),
      this.prisma.notifications.findMany({
        where: { recipient_id: userId, tenant_id: tenantId },
        take: 500,
      }),
      this.prisma.tenant_settings.findMany({
        where: {
          tenant_id: tenantId,
          setting_category: { startsWith: `user_consent_${userId}` },
        },
        take: 100,
      }),
    ]);

    const exportData = {
      profile: profile
        ? {
            id: profile.id,
            full_name: profile.full_name,
            email: profile.email,
            phone: profile.phone,
            gender: profile.gender,
            status: profile.status,
            created_at: profile.created_at,
          }
        : null,
      enrollments,
      grades,
      attendance,
      medicalRecords,
      notifications: notifications.map((n) => ({
        id: n.id,
        subject: n.subject,
        body: n.body,
        channel: n.channel,
        status: n.status,
        created_at: n.created_at,
      })),
      consents: consents.map((c) => ({ id: c.id, settings: c.settings })),
      exportedAt: new Date().toISOString(),
      format,
    };

    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_export_completed',
        severity: 'medium',
        description: `User data export completed in ${format} format. Categories: profile, enrollments(${enrollments.length}), grades(${grades.length}), attendance(${attendance.length}), medical, notifications(${notifications.length}), consents(${consents.length})`,
        resolved: true,
      },
    });

    return { success: true, data: exportData };
  }
}
