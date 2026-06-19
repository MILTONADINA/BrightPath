import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';

@Injectable()
export class GdprDataService {
  constructor(
    private prisma: PrismaService,
    private medicalEncryption: MedicalRecordsEncryptionService,
  ) {}

  async requestDataExport(userId: string, format: string, tenantId: string) {
    // Student-scoped tables key on students.id, not the profile/auth id —
    // resolve this profile's student rows so portability actually returns the
    // subject's enrollments/grades/attendance/medical data (previously empty).
    const studentRecords = await this.prisma.students.findMany({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
      take: 1000, // a profile maps to at most a handful of student records
    });
    const studentIds = studentRecords.map((s) => s.id);

    const [
      profile,
      enrollments,
      grades,
      attendance,
      medicalRows,
      notifications,
      consents,
      parentalConsents,
    ] = await Promise.all([
      this.prisma.profiles.findFirst({
        where: { id: userId, tenant_id: tenantId },
      }),
      this.prisma.student_enrollments.findMany({
        where: {
          deleted_at: null,
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        take: 1000,
      }),
      this.prisma.grades.findMany({
        where: {
          deleted_at: null,
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        take: 1000,
      }),
      this.prisma.attendance_entries.findMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        take: 1000,
      }),
      // Real child medical PII lives in student_medical_records (encrypted at
      // rest) — `medical_records` is a dead table that always returned null.
      this.prisma.student_medical_records.findMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        take: 100,
      }),
      this.prisma.notifications.findMany({
        where: { recipient_id: userId, tenant_id: tenantId, deleted_at: null },
        take: 500,
      }),
      this.prisma.tenant_settings.findMany({
        where: {
          tenant_id: tenantId,
          setting_category: { startsWith: `user_consent_${userId}` },
        },
        take: 100,
      }),
      this.prisma.parental_consents.findMany({
        where: { student_id: { in: studentIds }, tenant_id: tenantId },
        take: 100,
      }),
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
      parentalConsents,
      exportedAt: new Date().toISOString(),
      format,
    };

    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_export_completed',
        severity: 'medium',
        description: `User data export completed in ${format} format. Categories: profile, enrollments(${enrollments.length}), grades(${grades.length}), attendance(${attendance.length}), medical(${medicalRecords.length}), notifications(${notifications.length}), consents(${consents.length}), parentalConsents(${parentalConsents.length})`,
        resolved: true,
      },
    });

    return { success: true, data: exportData };
  }
}
