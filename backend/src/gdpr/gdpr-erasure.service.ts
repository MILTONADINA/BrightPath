import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { anonymizeStudentRecords } from './gdpr-student-erasure.helper';
import { eraseIdentityAccess } from './gdpr-identity-erasure.helper';
import { revokeStructuredConsents } from './gdpr-consent-erasure.helper';

// for Q-10. The export side stays in GdprDataService since data
// portability is a different right with different requirements.
//
// Erasure cascades through: profile (anonymize PII, set
// status='erased'), the students row itself (anonymize child +
// guardian PII, tombstone), enrollments (status='withdrawn'), notifications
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
      studentsAnonymized: 0,
      enrollmentsSoftDeleted: 0,
      gradesSoftDeleted: 0,
      attendanceSoftDeleted: 0,
      medicalRecordsErased: 0,
      clinicVisitsErased: 0,
      immunizationRecordsErased: 0,
      notificationsDeleted: 0,
      consentsRevoked: 0,
      rolesRevoked: 0,
      sessionsRevoked: 0,
      preferencesCleared: 0,
      scope: 'tenant' as 'tenant' | 'global',
    };

    // R4-10: the ~8 PII writes below MUST be all-or-nothing. Running them as
    // independent statements meant a mid-flow failure left residual PII (e.g.
    // medical rows deleted but the profile still un-anonymized) while we still
    // logged 'completed'. Wrap every mutation in one interactive transaction so
    // a partial failure rolls the whole erasure back, and only log the
    // completion audit event AFTER the transaction commits.
    await this.prisma.$transaction(async (tx) => {
      const identity = await eraseIdentityAccess(
        tx,
        userId,
        tenantId,
        anonymizedHash,
        now,
      );
      counts.scope = identity.scope;
      counts.profileAnonymized = identity.profileAnonymized;
      counts.rolesRevoked = identity.rolesRevoked;
      counts.sessionsRevoked = identity.sessionsRevoked;
      counts.preferencesCleared = identity.preferencesCleared;

      // Student-scoped tables (enrollments, grades, attendance, medical) key on
      // students.id, NOT the profile/auth id. The previous code filtered those by
      // userId (a profile id) and so erased NOTHING from them — child medical PII
      // and grades survived the erasure. Resolve this profile's student rows first.
      const studentRecords = await tx.students.findMany({
        where: { profile_id: userId, tenant_id: tenantId },
        select: { id: true },
        take: 1000, // a profile maps to at most a handful of student records
      });
      const studentIds = studentRecords.map((s) => s.id);

      // The students ROW itself must be anonymized too. Erasing only the child
      // tables left the child's name/DOB/national_id/photo/notes and the
      // guardian's name/phone/email readable via every student endpoint after
      // an erasure that logged 'completed'. See the helper for the NOT NULL /
      // chk_students_status constraints this has to respect.
      counts.studentsAnonymized = await anonymizeStudentRecords(
        tx,
        tenantId,
        studentIds,
        anonymizedHash,
        now,
      );

      const enrollmentResult = await tx.student_enrollments.updateMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        data: { status: 'withdrawn', updated_at: now },
      });
      counts.enrollmentsSoftDeleted = enrollmentResult.count;

      const gradesResult = await tx.grades.updateMany({
        where: {
          student_id: { in: studentIds },
          tenant_id: tenantId,
          deleted_at: null,
        },
        data: { deleted_at: now, updated_at: now },
      });
      counts.gradesSoftDeleted = gradesResult.count;

      const attendanceResult = await tx.attendance_entries.deleteMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
      });
      counts.attendanceSoftDeleted = attendanceResult.count;

      const notificationResult = await tx.notifications.deleteMany({
        where: { recipient_id: userId, tenant_id: tenantId },
      });
      counts.notificationsDeleted = notificationResult.count;

      // Real child medical PII lives in student_medical_records (encrypted at
      // rest). `medical_records` is a dead/unused table — erasing it left the
      // actual clinical data untouched. Delete the encrypted rows outright: this
      // is the strongest form of erasure and avoids leaving decryptable PII.
      const medicalResult = await tx.student_medical_records.deleteMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
      });
      counts.medicalRecordsErased = medicalResult.count;

      // Clinical PII also lives in clinic_visits (complaint/diagnosis/treatment/
      // prescription/vitals) and immunization_records, both keyed by student_id.
      // Erasing student_medical_records alone left these fully readable via the
      // health-profile / clinic-visits / immunizations reads — so 'delete my
      // data' was incomplete. Delete them in the SAME transaction.
      const clinicResult = await tx.clinic_visits.deleteMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
      });
      counts.clinicVisitsErased = clinicResult.count;

      const immunizationResult = await tx.immunization_records.deleteMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
      });
      counts.immunizationRecordsErased = immunizationResult.count;

      const consents = await tx.tenant_settings.findMany({
        where: {
          tenant_id: tenantId,
          setting_category: { startsWith: `user_consent_${userId}` },
        },
        take: 100,
      });
      for (const consent of consents) {
        await tx.tenant_settings.update({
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
        });
      }

      // Also revoke the subject's per-student consents in the real consent store
      // (parental_consents). The tenant_settings block above covers the app-level
      // user_consent_* settings; this covers the structured COPPA/GDPR-K table.
      const parentalConsentResult = await tx.parental_consents.updateMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        data: { granted: false, updated_at: now },
      });
      const structuredConsents = await revokeStructuredConsents(
        tx,
        userId,
        tenantId,
        identity.scope === 'global',
        now,
      );
      counts.consentsRevoked =
        consents.length + parentalConsentResult.count + structuredConsents;
    });

    // Only logged once the erasure transaction has committed — a rollback above
    // throws before reaching here, so we never record 'completed' for a partial
    // erasure that left residual PII behind.
    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_erasure_completed',
        severity: 'high',
        description: `Data erasure completed (${counts.scope}). Reason: ${reason ?? 'Not provided'}. Profile anonymized: ${counts.profileAnonymized}, Roles revoked: ${counts.rolesRevoked}, Sessions revoked: ${counts.sessionsRevoked}, Students anonymized: ${counts.studentsAnonymized}, Enrollments: ${counts.enrollmentsSoftDeleted}, Medical: ${counts.medicalRecordsErased}, Clinic visits: ${counts.clinicVisitsErased}, Immunizations: ${counts.immunizationRecordsErased}, Notifications: ${counts.notificationsDeleted}, Consents revoked: ${counts.consentsRevoked}`,
        resolved: true,
      },
    });

    return { success: true, message: 'Data erasure completed', counts };
  }
}
