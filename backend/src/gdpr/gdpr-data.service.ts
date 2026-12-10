import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from '../medical-records/student-medical-record-applied.select';
import {
  newGdprMaterializationBudget,
  readCompleteGdprRows,
} from './gdpr-complete-read.helper';
import { GDPR_PROFILE_EXPORT_SELECT } from './gdpr-export-selects';
import type { GdprActorContext } from './gdpr-subject-organization.guard';
import { resolveGdprExportSubject } from './gdpr-export-subject.helper';
import { exportErasedSubjectReceipt } from './gdpr-erased-subject-authority.helper';
import { readExportableGrades } from './gdpr-export-grades.helper';
import * as restriction from './gdpr-export-restriction.helper';

@Injectable()
export class GdprDataService {
  constructor(
    private prisma: PrismaService,
    private medicalEncryption: MedicalRecordsEncryptionService,
  ) {}

  async requestDataExport(
    userId: string,
    format: string,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    // Student-scoped tables key on students.id, not the profile/auth id —
    // resolve this profile's student rows so portability actually returns the
    // subject's enrollments/grades/attendance/medical data (previously empty).
    const { studentIds, receiptOnly } = await resolveGdprExportSubject(
      this.prisma,
      userId,
      tenantId,
      actor,
    );
    if (receiptOnly)
      return exportErasedSubjectReceipt(this.prisma, userId, tenantId, format);
    const materializationBudget = newGdprMaterializationBudget();
    const [
      profile,
      enrollments,
      exportableGrades,
      attendance,
      medicalRows,
      notifications,
      consents,
      parentalConsents,
      restricted,
    ] = await Promise.all([
      this.prisma.profiles.findFirst({
        where: { id: userId, tenant_id: tenantId },
        // INV-CONTRACT-008, same class as the medical read below: the desired
        // `profiles` model still declares `school_id`, which applied-ddl.sql
        // drops. An unprojected read names it and raises P2022 in production.
        select: GDPR_PROFILE_EXPORT_SELECT,
      }),
      // INV-TRUTH-004: each category is returned and audited as complete, so a
      // fixed cap is a false portability result. Exhaust stable id pages while
      // retaining the subject + tenant predicate on every database call.
      readCompleteGdprRows(
        (page) =>
          this.prisma.student_enrollments.findMany({
            // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
            where: {
              deleted_at: null,
              student_id: { in: studentIds },
              tenant_id: tenantId,
            },
            ...page,
          }),
        materializationBudget,
      ),
      // FR-014/FR-009: the self export withholds unpublished grades, with a
      // receipt; the staff export through the school is unchanged.
      readExportableGrades(
        this.prisma,
        tenantId,
        studentIds,
        materializationBudget,
        !actor,
      ),
      readCompleteGdprRows(
        (page) =>
          this.prisma.attendance_entries.findMany({
            // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
            where: { student_id: { in: studentIds }, tenant_id: tenantId },
            ...page,
          }),
        materializationBudget,
      ),
      // Real child medical PII lives in student_medical_records (encrypted at
      // rest) — `medical_records` is a dead table that always returned null.
      readCompleteGdprRows(
        (page) =>
          this.prisma.student_medical_records.findMany({
            // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
            where: { student_id: { in: studentIds }, tenant_id: tenantId },
            // INV-CONTRACT-008: schema.prisma declares `encryption_version`,
            // which the APPLIED production schema does not have. Without an
            // explicit projection Prisma names it in the SELECT list and the
            // statutory export dies with P2022 (42703). Project applied
            // columns only.
            select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
            ...page,
          }),
        materializationBudget,
      ),
      readCompleteGdprRows(
        (page) =>
          this.prisma.notifications.findMany({
            // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
            where: {
              recipient_id: userId,
              tenant_id: tenantId,
              deleted_at: null,
            },
            ...page,
          }),
        materializationBudget,
      ),
      readCompleteGdprRows(
        (page) =>
          this.prisma.tenant_settings.findMany({
            // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
            where: {
              tenant_id: tenantId,
              setting_category: { startsWith: `user_consent_${userId}_` },
            },
            ...page,
          }),
        materializationBudget,
      ),
      readCompleteGdprRows(
        (page) =>
          this.prisma.parental_consents.findMany({
            // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
            where: { student_id: { in: studentIds }, tenant_id: tenantId },
            ...page,
          }),
        materializationBudget,
      ),
      restriction.restrictedCopies(this.prisma, tenantId, userId, studentIds),
    ]);

    // Decrypt the at-rest ciphertext so the subject receives readable data,
    // never raw ciphertext, in their portability export.
    const medicalRecords = medicalRows.map((r) =>
      this.medicalEncryption.decryptRecord(r),
    );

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
      grades: exportableGrades.grades,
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
      parentalConsents,
      restricted,
      ...(exportableGrades.restriction
        ? { restrictions: [exportableGrades.restriction] }
        : {}),
      exportedAt: new Date().toISOString(),
      format,
    };

    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_export_completed',
        severity: 'medium',
        description: `User data export completed in ${format} format. Categories: profile, enrollments(${enrollments.length}), grades(${exportableGrades.grades.length}), attendance(${attendance.length}), medical(${medicalRecords.length}), notifications(${notifications.length}), consents(${consents.length}), parentalConsents(${parentalConsents.length}); ${restriction.describeRestrictedCopies(restricted)}`,
        resolved: true,
      },
    });

    return { success: true, data: exportData };
  }
}
