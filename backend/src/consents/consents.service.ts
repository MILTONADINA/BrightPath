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
    // Accepted for API compatibility but not persisted — data_processing_consents
    // has no version column (GDPR consent-versioning would need a migration).
    _version?: string,
  ): Promise<{ success: boolean }> {
    try {
      // R72-15: idempotency guard. data_processing_consents is not a Prisma model
      // and has NO @@unique, so a double-grant (double-click / replay) wrote a
      // SECOND active row, duplicating the GDPR consent ledger. Short-circuit when
      // an ACTIVE (revoked_at IS NULL) consent of this type already exists for the
      // user. Scoped by user_id (the consent owner); a re-grant is a no-op success.
      // The proposed partial-unique index backs this durably against a true race.
      const { opted_in } = await this.checkConsent(userId, type);
      if (opted_in) {
        return { success: true };
      }
      // data_processing_consents columns: user_id, tenant_id, consent_type,
      // granted (BOOLEAN NOT NULL), granted_at, revoked_at, created_at. The old
      // INSERT targeted a non-existent `consent_version` AND omitted the NOT
      // NULL `granted`, so every first-time grant 500'd. (The `version` param is
      // not persisted — the table has no version column.)
      await this.prisma.$executeRaw`
        INSERT INTO data_processing_consents (user_id, tenant_id, consent_type, granted, granted_at, created_at)
        VALUES (${userId}, ${tenantId}, ${type}, true, NOW(), NOW())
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
    tenantId?: string,
  ): Promise<{ success: boolean }> {
    try {
      const updated = await this.prisma.$executeRaw`
        UPDATE data_processing_consents
        SET revoked_at = NOW()
        WHERE user_id = ${userId}
        AND consent_type = ${type}
        AND revoked_at IS NULL
      `;
      // R76: a user who never granted must still be able to opt OUT. The
      // server-side send blocks (supabase/functions/_shared/consent-optout.ts)
      // key on a revoked row EXISTING — without this marker, revoking a
      // never-granted consent updated 0 rows, left no trace, and the explicit
      // refusal was unenforceable under the legitimate-interest default.
      if (updated === 0 && tenantId) {
        await this.prisma.$executeRaw`
          INSERT INTO data_processing_consents (user_id, tenant_id, consent_type, granted, revoked_at, created_at)
          VALUES (${userId}, ${tenantId}, ${type}, false, NOW(), NOW())
        `;
      }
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
