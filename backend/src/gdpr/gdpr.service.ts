import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GdprService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // Consents (using tenant_settings table)
  // ============================================

  async findConsentsByUser(userId: string, tenantId: string) {
    // Store consents in tenant_settings with category 'user_consent_{userId}'
    const records = await this.prisma.tenant_settings.findMany({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: `user_consent_${userId}` },
      },
      take: 100,
    });

    return records.map((r) => {
      const data = r.settings as Record<string, unknown>;
      return {
        id: r.id,
        consent_type: String((data?.consent_type as string) ?? ''),
        granted: Boolean(data?.granted ?? false),
        granted_at: data?.granted_at ?? null,
        legal_basis: String((data?.legal_basis as string) ?? 'consent'),
        version: Number(data?.version ?? 1),
      };
    });
  }

  async upsertConsent(
    userId: string,
    consentType: string,
    granted: boolean,
    tenantId: string,
  ) {
    const settingCategory = `user_consent_${userId}_${consentType}`;

    const existing = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: settingCategory },
    });

    const consentData = {
      consent_type: consentType,
      granted,
      granted_at: granted ? new Date().toISOString() : null,
      legal_basis: 'consent',
      version: existing
        ? Number((existing.settings as Record<string, unknown>)?.version ?? 0) +
          1
        : 1,
    };

    if (existing) {
      return this.prisma.tenant_settings.update({
        where: { id: existing.id },
        data: { settings: consentData, updated_at: new Date() },
      });
    }

    return this.prisma.tenant_settings.create({
      data: {
        tenant_id: tenantId,
        setting_category: settingCategory,
        settings: consentData,
      },
    });
  }

  async updateConsent(consentId: string, granted: boolean, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Use tenant-scoped lookup to prevent cross-tenant access
    const consent = await this.prisma.tenant_settings.findFirst({
      where: { id: consentId, tenant_id: tenantId },
    });

    if (!consent) {
      throw new NotFoundException(`Consent ${consentId} not found`);
    }

    const currentData = consent.settings as Record<string, unknown>;

    return this.prisma.tenant_settings.update({
      where: { id: consentId },
      data: {
        settings: {
          ...currentData,
          granted,
          granted_at: granted ? new Date().toISOString() : null,
          version: Number(currentData?.version ?? 0) + 1,
        },
        updated_at: new Date(),
      },
    });
  }

  // ============================================
  // Data Export Request
  // ============================================

  async requestDataExport(userId: string, format: string, tenantId: string) {
    // Query all user data across tables in parallel
    const [profile, enrollments, grades, attendance, medicalRecords, notifications, consents] =
      await Promise.all([
        this.prisma.profiles.findFirst({ where: { id: userId, tenant_id: tenantId } }),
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

    // Compile into categorized export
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
      consents: consents.map((c) => ({
        id: c.id,
        settings: c.settings,
      })),
      exportedAt: new Date().toISOString(),
      format,
    };

    // Log the data export request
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

  // ============================================
  // Data Erasure Request (Right to be Forgotten)
  // ============================================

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

    // 1. Anonymize the user profile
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

    // 2. Soft-delete enrollments
    const enrollmentResult = await this.prisma.student_enrollments.updateMany({
      where: { student_id: userId, tenant_id: tenantId },
      data: { status: 'withdrawn', updated_at: now },
    });
    counts.enrollmentsSoftDeleted = enrollmentResult.count;

    // 3. Delete notifications
    const notificationResult = await this.prisma.notifications.deleteMany({
      where: { recipient_id: userId, tenant_id: tenantId },
    });
    counts.notificationsDeleted = notificationResult.count;

    // 4. Erase medical records (sensitive data)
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

    // 5. Revoke all consents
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

    // 6. Create audit trail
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

    return {
      success: true,
      message: 'Data erasure completed',
      counts,
    };
  }
}
