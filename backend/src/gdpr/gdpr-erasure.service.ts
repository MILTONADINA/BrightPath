import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

// GDPR right-to-be-forgotten flow extracted from GdprDataService
// for Q-10. The export side stays in GdprDataService since data
// portability is a different right with different requirements.
//
// Erasure cascades through: profile (anonymize PII, set
// status='erased'), enrollments (status='withdrawn'), notifications
// (delete), medical records (null out clinical fields), consents
// (mark granted=false with revoked timestamp). Every run leaves an
// audit-event row.

@Injectable()
export class GdprErasureService {
  constructor(private prisma: PrismaService) {}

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

    // Student-scoped tables (enrollments, grades, attendance, medical) key on
    // students.id, NOT the profile/auth id. The previous code filtered those by
    // userId (a profile id) and so erased NOTHING from them — child medical PII
    // and grades survived the erasure. Resolve this profile's student rows first.
    const studentRecords = await this.prisma.students.findMany({
      where: { profile_id: userId, tenant_id: tenantId },
      select: { id: true },
      take: 1000, // a profile maps to at most a handful of student records
    });
    const studentIds = studentRecords.map((s) => s.id);

    const enrollmentResult = await this.prisma.student_enrollments.updateMany({
      where: { student_id: { in: studentIds }, tenant_id: tenantId },
      data: { status: 'withdrawn', updated_at: now },
    });
    counts.enrollmentsSoftDeleted = enrollmentResult.count;

    const gradesResult = await this.prisma.grades.updateMany({
      where: {
        student_id: { in: studentIds },
        tenant_id: tenantId,
        deleted_at: null,
      },
      data: { deleted_at: now, updated_at: now },
    });
    counts.gradesSoftDeleted = gradesResult.count;

    const attendanceResult = await this.prisma.attendance_entries.deleteMany({
      where: { student_id: { in: studentIds }, tenant_id: tenantId },
    });
    counts.attendanceSoftDeleted = attendanceResult.count;

    const notificationResult = await this.prisma.notifications.deleteMany({
      where: { recipient_id: userId, tenant_id: tenantId },
    });
    counts.notificationsDeleted = notificationResult.count;

    // Real child medical PII lives in student_medical_records (encrypted at
    // rest). `medical_records` is a dead/unused table — erasing it left the
    // actual clinical data untouched. Delete the encrypted rows outright: this
    // is the strongest form of erasure and avoids leaving decryptable PII.
    const medicalResult = await this.prisma.student_medical_records.deleteMany({
      where: { student_id: { in: studentIds }, tenant_id: tenantId },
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

    // Also revoke the subject's per-student consents in the real consent store
    // (parental_consents). The tenant_settings block above covers the app-level
    // user_consent_* settings; this covers the structured COPPA/GDPR-K table.
    const parentalConsentResult =
      await this.prisma.parental_consents.updateMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        data: { granted: false, updated_at: now },
      });
    counts.consentsRevoked = consents.length + parentalConsentResult.count;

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
