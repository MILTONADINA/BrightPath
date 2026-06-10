import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Consents Service
 * Owns the GDPR-consent persistence logic (raw SQL + error logging)
 * extracted from ConsentsController so handlers stay thin.
 */
@Injectable()
export class ConsentsService {
  private readonly logger = new Logger(ConsentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if user has opted in to a consent type
   */
  async checkConsent(
    userId: string,
    consentType: string,
  ): Promise<{ opted_in: boolean }> {
    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM data_processing_consents
        WHERE user_id = ${userId}
        AND consent_type = ${consentType}
        AND revoked_at IS NULL
        LIMIT 1
      `;
      return { opted_in: (result?.length || 0) > 0 };
    } catch (error) {
      this.logger.error(
        'checkConsent failed',
        (error as Error)?.message || error,
      );
      return { opted_in: false };
    }
  }

  /**
   * Grant consent
   */
  async grantConsent(
    userId: string,
    tenantId: string,
    type: string,
    version?: string,
  ): Promise<{ success: boolean }> {
    try {
      await this.prisma.$executeRaw`
        INSERT INTO data_processing_consents (user_id, tenant_id, consent_type, consent_version, granted_at, created_at)
        VALUES (${userId}, ${tenantId}, ${type}, ${version || '1.0'}, NOW(), NOW())
      `;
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
    type: string,
  ): Promise<{ success: boolean }> {
    try {
      await this.prisma.$executeRaw`
        UPDATE data_processing_consents
        SET revoked_at = NOW()
        WHERE user_id = ${userId}
        AND consent_type = ${type}
        AND revoked_at IS NULL
      `;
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
      return userIds.map((userId) => ({
        user_id: userId,
        opted_in: false,
      }));
    }
  }
}
