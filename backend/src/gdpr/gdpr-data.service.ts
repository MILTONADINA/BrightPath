import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GdprDataService {
  constructor(private prisma: PrismaService) {}

  async requestDataExport(userId: string, format: string, tenantId: string) {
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
        where: { student_id: userId, tenant_id: tenantId },
        take: 1000,
      }),
      this.prisma.grades.findMany({
        where: { student_id: userId, tenant_id: tenantId },
        take: 1000,
      }),
      this.prisma.attendance_entries.findMany({
        where: { student_id: userId, tenant_id: tenantId },
        take: 1000,
      }),
      this.prisma.medical_records.findFirst({
        where: { student_id: userId, tenant_id: tenantId },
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

  async requestDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
  ) {
    const anonymizedHash = createHash('sha256')
      .update(userId + Date.now())
      .digest('hex')
      .slice(0, 12);
    const now = new Date();

    const counts = {
      profileAnonymized: false,
      enrollmentsSoftDeleted: 0,
      gradesSoftDeleted: 0,
      attendanceSoftDeleted: 0,
      medicalRecordsErased: 0,
      notificationsDeleted: 0,
      consentsRevoked: 0,
    };

    const profile = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
    });
    if (profile) {
      await this.prisma.profiles.update({
        where: { id: userId },
        data: {
          full_name: `ERASED_${anonymizedHash}`,
          email: `erased_${anonymizedHash}@redacted.invalid`,
          phone: null,
          gender: null,
          avatar_url: null,
          status: 'erased',
          archived_at: now,
          updated_at: now,
        },
      });
      counts.profileAnonymized = true;
    }

    const enrollmentResult = await this.prisma.student_enrollments.updateMany({
      where: { student_id: userId, tenant_id: tenantId },
      data: { status: 'withdrawn', updated_at: now },
    });
    counts.enrollmentsSoftDeleted = enrollmentResult.count;

    const notificationResult = await this.prisma.notifications.deleteMany({
      where: { recipient_id: userId, tenant_id: tenantId },
    });
    counts.notificationsDeleted = notificationResult.count;

    const medicalResult = await this.prisma.medical_records.updateMany({
      where: { student_id: userId, tenant_id: tenantId },
      data: {
        blood_group: null,
        genotype: null,
        known_allergies: null,
        current_medications: null,
        medical_conditions: null,
        disabilities: null,
        emergency_medical_contact: null,
        insurance_provider: null,
        insurance_policy_number: null,
        special_dietary_requirements: null,
        updated_at: now,
      },
    });
    counts.medicalRecordsErased = medicalResult.count;

    const consents = await this.prisma.tenant_settings.findMany({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: `user_consent_${userId}` },
      },
      take: 100,
    });
    if (consents.length > 0) {
      await this.prisma.$transaction(
        consents.map((consent) =>
          this.prisma.tenant_settings.update({
            where: { id: consent.id },
            data: {
              settings: {
                ...(consent.settings as Record<string, unknown>),
                granted: false,
                revoked_at: now.toISOString(),
                revoked_reason: 'data_erasure',
              },
              updated_at: now,
            },
          }),
        ),
      );
    }
    counts.consentsRevoked = consents.length;

    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_erasure_completed',
        severity: 'high',
        description: `Data erasure completed. Reason: ${reason ?? 'Not provided'}. Profile anonymized: ${counts.profileAnonymized}, Enrollments: ${counts.enrollmentsSoftDeleted}, Medical: ${counts.medicalRecordsErased}, Notifications: ${counts.notificationsDeleted}, Consents revoked: ${counts.consentsRevoked}`,
        resolved: true,
      },
    });

    return { success: true, message: 'Data erasure completed', counts };
  }
}
