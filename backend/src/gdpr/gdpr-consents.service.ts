import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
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

    const currentVersion = existing
      ? Number((existing.settings as Record<string, unknown>)?.version ?? 0)
      : 0;
    const consentData = {
      consent_type: consentType,
      granted,
      granted_at: granted ? new Date().toISOString() : null,
      legal_basis: 'consent',
      version: existing ? currentVersion + 1 : 1,
    };

    if (existing) {
      // Compare-and-set on the current version so a concurrent toggle that
      // read the same version cannot silently clobber this write.
      const result = await this.prisma.tenant_settings.updateMany({
        where: {
          id: existing.id,
          tenant_id: tenantId,
          settings: { path: ['version'], equals: currentVersion },
        },
        data: { settings: consentData, updated_at: new Date() },
      });
      if (result.count === 0) {
        throw new ConflictException(
          'Consent was modified concurrently; please retry',
        );
      }
      return this.prisma.tenant_settings.findFirst({
        where: { id: existing.id, tenant_id: tenantId },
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
    const currentVersion = Number(currentData?.version ?? 0);

    // Compare-and-set on the version we just read: a concurrent write that
    // already bumped the version fails the WHERE and is not clobbered.
    const result = await this.prisma.tenant_settings.updateMany({
      where: {
        id: consentId,
        tenant_id: tenantId,
        settings: { path: ['version'], equals: currentVersion },
      },
      data: {
        settings: {
          ...currentData,
          granted,
          granted_at: granted ? new Date().toISOString() : null,
          version: currentVersion + 1,
        },
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictException(
        'Consent was modified concurrently; please retry',
      );
    }

    return this.prisma.tenant_settings.findFirst({
      where: { id: consentId, tenant_id: tenantId },
    });
  }
}
