import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { GdprActorContext } from './gdpr-subject-organization.guard';
import { GDPR_CONSENT_TYPES } from './dto/create-consent.dto';
import {
  assertConsentSubjectAuthority,
  consentNotFound,
  consentResponse,
  consentSettings,
  consentSubject,
  isConsentCategoryTaken,
} from './gdpr-consent-record.helper';

const CONSENT_CATEGORY_PREFIX = 'user_consent_';

@Injectable()
export class GdprConsentsService {
  constructor(private prisma: PrismaService) {}

  async findConsentsByUser(
    userId: string,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    await assertConsentSubjectAuthority(this.prisma, userId, tenantId, actor);
    const records = await this.prisma.tenant_settings.findMany({
      where: {
        tenant_id: tenantId,
        setting_category: {
          in: GDPR_CONSENT_TYPES.map(
            (type) => `user_consent_${userId}_${type}`,
          ),
        },
      },
      take: 100,
    });

    return records.map(consentResponse);
  }

  async upsertConsent(
    userId: string,
    consentType: string,
    granted: boolean,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    await assertConsentSubjectAuthority(this.prisma, userId, tenantId, actor);
    if (!GDPR_CONSENT_TYPES.includes(consentType))
      throw new BadRequestException('Invalid consent purpose');
    const settingCategory = `user_consent_${userId}_${consentType}`;

    const existing = await this.prisma.tenant_settings.findFirst({
      where: { tenant_id: tenantId, setting_category: settingCategory },
    });

    const currentVersion = existing
      ? Number(consentSettings(existing.settings).version ?? 0)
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
          // The id alone is not the record kind: the write is bound to the
          // exact consent category that was authorized (SEC-089).
          setting_category: settingCategory,
          settings: { path: ['version'], equals: currentVersion },
        },
        data: { settings: consentData, updated_at: new Date() },
      });
      if (result.count === 0) {
        throw new ConflictException(
          'Consent was modified concurrently; please retry',
        );
      }
      return consentResponse({ id: existing.id, settings: consentData });
    }

    const created = await this.prisma.tenant_settings
      .create({
        data: {
          tenant_id: tenantId,
          setting_category: settingCategory,
          settings: consentData,
        },
      })
      .catch((error: unknown) => {
        // A concurrent first write for the same subject and purpose won the
        // unique category: answer like a lost compare-and-set, not a 500.
        if (isConsentCategoryTaken(error))
          throw new ConflictException(
            'Consent was modified concurrently; please retry',
          );
        throw error;
      });
    return consentResponse({ id: created.id, settings: consentData });
  }

  async updateConsent(
    consentId: string,
    granted: boolean,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    // tenant_settings is a shared table: only a consent row may be read by
    // this route, so another kind of row is never loaded, let alone returned.
    const consent = await this.prisma.tenant_settings.findFirst({
      where: {
        id: consentId,
        tenant_id: tenantId,
        setting_category: { startsWith: CONSENT_CATEGORY_PREFIX },
      },
    });

    if (!consent) {
      throw consentNotFound();
    }

    const userId = consentSubject(consent.setting_category);
    await assertConsentSubjectAuthority(this.prisma, userId, tenantId, actor);
    const currentData = consentSettings(consent.settings);
    const currentVersion = Number(currentData?.version ?? 0);
    const consentData = {
      consent_type: currentData.consent_type ?? '',
      legal_basis: currentData.legal_basis ?? 'consent',
      granted,
      granted_at: granted ? new Date().toISOString() : null,
      version: currentVersion + 1,
    };

    // Compare-and-set on the version we just read: a concurrent write that
    // already bumped the version fails the WHERE and is not clobbered.
    const result = await this.prisma.tenant_settings.updateMany({
      where: {
        id: consentId,
        tenant_id: tenantId,
        // Bound to the exact category read above: a row that changed kind
        // after discovery is not written (SEC-089).
        setting_category: consent.setting_category,
        settings: { path: ['version'], equals: currentVersion },
      },
      data: {
        settings: consentData,
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictException(
        'Consent was modified concurrently; please retry',
      );
    }

    return consentResponse({ id: consentId, settings: consentData });
  }
}
