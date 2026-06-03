import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GdprConsentsService {
  constructor(private prisma: PrismaService) {}

  async findConsentsByUser(userId: string, tenantId: string) {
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
}
