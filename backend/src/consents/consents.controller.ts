import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Consents Controller
 * Handles user consent management for GDPR compliance
 */
@Controller('consents')
@UseGuards(SupabaseGuard)
export class ConsentsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if user has opted in to a consent type
   */
  @Get('check')
  async checkConsent(
    @Request() req: AuthenticatedRequest,
    @Query('type') consentType: string,
  ) {
    const userId = req.user.sub;

    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM data_processing_consents
        WHERE user_id = ${userId}
        AND consent_type = ${consentType}
        AND revoked_at IS NULL
        LIMIT 1
      `;
      return { opted_in: (result?.length || 0) > 0 };
    } catch {
      return { opted_in: false };
    }
  }

  /**
   * Grant consent
   */
  @Post()
  async grantConsent(
    @Request() req: AuthenticatedRequest,
    @Body() data: { type: string; version?: string },
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';

    try {
      await this.prisma.$executeRaw`
        INSERT INTO data_processing_consents (user_id, tenant_id, consent_type, consent_version, granted_at, created_at)
        VALUES (${userId}, ${tenantId}, ${data.type}, ${data.version || '1.0'}, NOW(), NOW())
      `;
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  /**
   * Revoke consent
   */
  @Post('revoke')
  async revokeConsent(
    @Request() req: AuthenticatedRequest,
    @Body() data: { type: string },
  ) {
    const userId = req.user.sub;

    try {
      await this.prisma.$executeRaw`
        UPDATE data_processing_consents
        SET revoked_at = NOW()
        WHERE user_id = ${userId}
        AND consent_type = ${data.type}
        AND revoked_at IS NULL
      `;
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  /**
   * Batch check consents for multiple users
   */
  @Post('batch-check')
  async batchCheckConsents(
    @Request() _req: AuthenticatedRequest,
    @Body() data: { userIds: string[]; type: string },
  ) {
    try {
      const consents = await this.prisma.$queryRaw<Array<{ user_id: string }>>`
        SELECT user_id FROM data_processing_consents
        WHERE user_id = ANY(${data.userIds})
        AND consent_type = ${data.type}
        AND revoked_at IS NULL
      `;

      const consentedUserIds = new Set(consents.map((c) => c.user_id));

      return data.userIds.map((userId) => ({
        user_id: userId,
        opted_in: consentedUserIds.has(userId),
      }));
    } catch {
      return data.userIds.map((userId) => ({
        user_id: userId,
        opted_in: false,
      }));
    }
  }
}
