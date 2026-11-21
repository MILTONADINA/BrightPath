import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { anonymizeStudentRecords } from './gdpr-student-erasure.helper';
import { eraseIdentityAccess } from './gdpr-identity-erasure.helper';
import { revokeStructuredConsents } from './gdpr-consent-erasure.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  releaseActiveMemberships,
  emptyErasureCounts,
} from './gdpr-membership-release.helper';
import { eraseClinicalRecords } from './gdpr-clinical-erasure.helper';
import { readCompleteGdprRows } from './gdpr-complete-read.helper';
import type { GdprActorContext } from './gdpr-subject-organization.guard';
import { assertGdprErasureAuthority } from './gdpr-erasure-authority.helper';
import { gdprErasureToken } from './gdpr-erasure-token.helper';
import {
  RETAINED_RECORD_CLASSES,
  assertApprovedErasureCase,
} from './gdpr-erasure-case.guard';

// Export stays in GdprDataService. Runs only from an approved ERASURE case
// (gdpr-erasure-case.guard). Cascades through: profile (anonymize PII), the students row (anonymize child +
// guardian PII, tombstone), enrollments (withdrawn), notifications (delete),
// clinical records and consents (revoked). Attendance, grades and financial
// records are retained by design (DEC-ERASURE; FR-013). Every run leaves an
// audit-event row.

@Injectable()
export class GdprErasureService {
  constructor(private prisma: PrismaService) {}

  async requestDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
    actor: GdprActorContext | undefined,
    approvedCaseId: string,
  ) {
    const anonymizedHash = gdprErasureToken(userId);
    const now = new Date();
    // Resolved OUTSIDE the transaction: startOfTenantLocalDay reads tenant
    // settings through the PrismaService, and both membership tables key their
    // release date on a @db.Date calendar day, not an instant.
    const localDay = await startOfTenantLocalDay(this.prisma, tenantId);

    const counts = emptyErasureCounts();

    // R4-10: the PII writes below are all-or-nothing in one interactive
    // transaction; the completion audit event is logged only after it commits.
    await this.prisma.$transaction(async (tx) => {
      await assertGdprErasureAuthority(tx, userId, tenantId, actor);
      await assertApprovedErasureCase(
        tx,
        tenantId,
        userId,
        approvedCaseId,
        actor,
      );
      // Student-scoped tables (enrollments, grades, attendance, medical) key on
      // students.id, NOT the profile/auth id. The previous code filtered those by
      // userId (a profile id) and so erased NOTHING from them — child medical PII
      // and grades survived the erasure. Resolve this profile's student rows first.
      const studentRecords = await tx.students.findMany({
        where: { profile_id: userId, tenant_id: tenantId },
        select: { id: true },
        // INV-TRUTH-004; prisma-scan-allow-unbounded: an identity's own student rows
        // are inherently bounded (~1); a cap could leave downstream PII unerased.
      });
      const studentIds = studentRecords.map((s) => s.id);

      const identity = await eraseIdentityAccess(
        tx,
        userId,
        tenantId,
        anonymizedHash,
        now,
      );
      // INV-TENANCY-001 (IDENTITY_LIFECYCLE): only tenant-projected counters
      // reach the receipt; `globallyDisabled` only selects the consent scope.
      counts.rolesRevoked = identity.rolesRevoked;
      counts.sessionsRevoked = identity.sessionsRevoked;
      counts.preferencesCleared = identity.preferencesCleared;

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

      // Release the same ACTIVE memberships the ordinary withdrawal path
      // releases; see the helper for why erasure must not skip them.
      const released = await releaseActiveMemberships(
        tx,
        tenantId,
        studentIds,
        localDay,
        now,
      );
      counts.bedsReleased = released.bedsReleased;
      counts.transportReleased = released.transportReleased;

      const enrollmentResult = await tx.student_enrollments.updateMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        data: { status: 'withdrawn', updated_at: now },
      });
      counts.enrollmentsSoftDeleted = enrollmentResult.count;

      // Grades and attendance are retained (RETAINED_RECORD_CLASSES).
      const notificationResult = await tx.notifications.deleteMany({
        where: { recipient_id: userId, tenant_id: tenantId },
      });
      counts.notificationsDeleted = notificationResult.count;

      // Real child medical PII lives in student_medical_records (encrypted at
      // rest). `medical_records` is a dead/unused table — erasing it left the
      // actual clinical data untouched. Delete the encrypted rows outright: this
      // is the strongest form of erasure and avoids leaving decryptable PII.
      // Clinical PII spans three tables; see the helper for why all three go.
      const clinical = await eraseClinicalRecords(tx, tenantId, studentIds);
      counts.medicalRecordsErased = clinical.medicalRecordsErased;
      counts.clinicVisitsErased = clinical.clinicVisitsErased;
      counts.immunizationRecordsErased = clinical.immunizationRecordsErased;

      // INV-TRUTH-004: take(100) left later consents granted despite a completion
      // audit, so exhaust stable pages inside this same transaction.
      const consents = await readCompleteGdprRows((page) =>
        tx.tenant_settings.findMany({
          // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
          where: {
            tenant_id: tenantId,
            setting_category: { startsWith: `user_consent_${userId}` },
          },
          ...page,
        }),
      );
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
        identity.globallyDisabled,
        now,
      );
      counts.consentsRevoked =
        consents.length + parentalConsentResult.count + structuredConsents;
    });

    // Only logged once the erasure transaction has committed — a rollback above
    // throws before reaching here, so we never record 'completed' for a partial
    // erasure that left residual PII behind. The receipt is tenant scope and
    // never states whether the identity also lost a grant in another tenant
    // (INV-TENANCY-001, class IDENTITY_LIFECYCLE).
    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_erasure_completed',
        severity: 'high',
        description: `Data erasure completed. Reason: ${reason ?? 'Not provided'}. Roles revoked: ${counts.rolesRevoked}, Sessions revoked: ${counts.sessionsRevoked}, Students anonymized: ${counts.studentsAnonymized}, Enrollments: ${counts.enrollmentsSoftDeleted}, Medical: ${counts.medicalRecordsErased}, Clinic visits: ${counts.clinicVisitsErased}, Immunizations: ${counts.immunizationRecordsErased}, Notifications: ${counts.notificationsDeleted}, Consents revoked: ${counts.consentsRevoked}`,
        resolved: true,
      },
    });

    return {
      success: true,
      message: 'Data erasure completed',
      counts,
      retained: RETAINED_RECORD_CLASSES,
    };
  }
}
