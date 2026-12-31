import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import {
  grantTenantConsent,
  revokeTenantConsent,
} from './consent-transition.helper';
import { findScopedActiveConsentUserIds } from './consent-batch-scope.helper';

/**
 * Consents Service
 * Owns the GDPR-consent persistence logic (raw SQL + error logging)
 * extracted from ConsentsController so handlers stay thin.
 */
@Injectable()
export class ConsentsService {
  private readonly logger = new Logger(ConsentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sentry?: SentryService,
  ) {}

  private requireTenant(tenantId: string | null | undefined): string {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return tenantId;
  }

  /**
   * Check if user has opted in to a consent type
   */
  async checkConsent(
    userId: string,
    tenantId: string,
    consentType: string,
  ): Promise<{ opted_in: boolean }> {
    this.requireTenant(tenantId);
    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM public.data_processing_consents
        WHERE tenant_id = ${tenantId}::uuid
        AND user_id = ${userId}::uuid
        AND consent_type = ${consentType}
        AND granted = true
        AND revoked_at IS NULL
        LIMIT 1
      `;
      return { opted_in: (result?.length || 0) > 0 };
    } catch {
      this.logger.error('checkConsent failed');
      throw new ServiceUnavailableException(
        'Consent status is temporarily unavailable',
      );
    }
  }

  /**
   * Grant consent
   */
  async grantConsent(
    userId: string,
    tenantId: string,
    type: string,
  ): Promise<{ success: boolean }> {
    this.requireTenant(tenantId);
    try {
      await grantTenantConsent(this.prisma, tenantId, userId, type);
      return { success: true };
    } catch {
      this.logger.error('grantConsent failed');
      // SG-29/BDB-12: a failed consent write is a genuine error — surface as
      // 500 via the global filter instead of 200 + success:false.
      throw new InternalServerErrorException('Failed to grant consent');
    }
  }

  /**
   * Revoke consent
   */
  async revokeConsent(
    userId: string,
    tenantId: string,
    type: string,
  ): Promise<{ success: boolean }> {
    this.requireTenant(tenantId);
    try {
      await revokeTenantConsent(this.prisma, tenantId, userId, type);
      // FR-011 / US-83.4: after the withdrawal commits, queued crash reports
      // for this subject are dropped before they reach the provider. Any
      // withdrawal drops them (conservative: no type-to-purpose map exists).
      this.sentry?.onConsentWithdrawn(userId);
      return { success: true };
    } catch {
      this.logger.error('revokeConsent failed');
      // SG-29/BDB-12: a failed consent revocation is a genuine error —
      // surface as 500 via the global filter instead of 200 + success:false.
      throw new InternalServerErrorException('Failed to revoke consent');
    }
  }

  /**
   * Batch check consents for multiple users (scoped to the caller's tenant)
   */
  async batchCheckConsents(
    userIds: string[],
    type: string,
    tenantId: string,
    actorUserId: string,
    grantedSchools?: readonly string[],
  ): Promise<Array<{ user_id: string; opted_in: boolean }>> {
    this.requireTenant(tenantId);
    try {
      const consents = await findScopedActiveConsentUserIds(
        this.prisma,
        actorUserId,
        tenantId,
        userIds,
        type,
        grantedSchools,
      );

      const consentedUserIds = new Set(consents.map((c) => c.user_id));

      return userIds.map((userId) => ({
        user_id: userId,
        opted_in: consentedUserIds.has(userId),
      }));
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      this.logger.error('batchCheckConsents failed');
      throw new ServiceUnavailableException(
        'Consent status is temporarily unavailable',
      );
    }
  }
}
