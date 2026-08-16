import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  grantTenantConsent,
  revokeTenantConsent,
} from './consent-transition.helper';

/**
 * Consents Service
 * Owns the GDPR-consent persistence logic (raw SQL + error logging)
 * extracted from ConsentsController so handlers stay thin.
 */
@Injectable()
export class ConsentsService {
  private readonly logger = new Logger(ConsentsService.name);

  constructor(private readonly prisma: PrismaService) {}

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
    } catch (error) {
      this.logger.error(
        'checkConsent failed',
        (error as Error)?.message || error,
      );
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
    } catch (error) {
      this.logger.error(
        'grantConsent failed',
        (error as Error)?.message || error,
      );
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
      return { success: true };
    } catch (error) {
      this.logger.error(
        'revokeConsent failed',
        (error as Error)?.message || error,
      );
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
  ): Promise<Array<{ user_id: string; opted_in: boolean }>> {
    this.requireTenant(tenantId);
    try {
      const consents = await this.prisma.$queryRaw<Array<{ user_id: string }>>`
        SELECT user_id FROM data_processing_consents
        WHERE user_id = ANY(${userIds})
        AND consent_type = ${type}
        AND tenant_id = ${tenantId}
        AND revoked_at IS NULL
      `;

      const consentedUserIds = new Set(consents.map((c) => c.user_id));

      return userIds.map((userId) => ({
        user_id: userId,
        opted_in: consentedUserIds.has(userId),
      }));
    } catch (error) {
      this.logger.error(
        'batchCheckConsents failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException(
        'Consent status is temporarily unavailable',
      );
    }
  }
}
