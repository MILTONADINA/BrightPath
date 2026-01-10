import { Injectable, NotFoundException } from '@nestjs/common';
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

  async updateConsent(consentId: string, granted: boolean) {
    const consent = await this.prisma.tenant_settings.findUnique({
      where: { id: consentId },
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
    // Log the data export request
    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_export_request',
        severity: 'medium',
        description: `User requested data export in ${format} format`,
        resolved: false,
      },
    });

    return { success: true, message: 'Data export request submitted' };
  }

  // ============================================
  // Data Erasure Request (Right to be Forgotten)
  // ============================================

  async requestDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
  ) {
    // Log the data erasure request
    await this.prisma.security_audit_events.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: 'data_erasure_request',
        severity: 'high',
        description: `User requested data erasure. Reason: ${reason ?? 'Not provided'}`,
        resolved: false,
      },
    });

    return {
      success: true,
      message: 'Data erasure request submitted for review',
    };
  }
}
