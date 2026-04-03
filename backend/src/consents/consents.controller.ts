import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { GrantConsentDto, RevokeConsentDto, BatchCheckConsentsDto } from './dto/consents.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Consents Controller
 * Handles user consent management for GDPR compliance
 */
@ApiTags('Consents')
@ApiBearerAuth('supabase-jwt')
@Controller('consents')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can manage their own consents
export class ConsentsController {
  private readonly logger = new Logger(ConsentsController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if user has opted in to a consent type
   */
  @ApiOperation({ summary: 'Check consent status for a user' })
  @ApiResponse({ status: 200, description: 'Check consent status for a user' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('check')
  @ApiOperation({ summary: 'Check if user has opted in to a consent type' })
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
    } catch (error) {
      this.logger.error('checkConsent failed', (error as Error)?.message || error);
      return { opted_in: false };
    }
  }

  /**
   * Grant consent
   */
  @Post()
  @ApiOperation({ summary: 'Grant consent' })
  async grantConsent(
    @Request() req: AuthenticatedRequest,
    @Body() data: GrantConsentDto,
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';

    try {
      await this.prisma.$executeRaw`
        INSERT INTO data_processing_consents (user_id, tenant_id, consent_type, consent_version, granted_at, created_at)
        VALUES (${userId}, ${tenantId}, ${data.type}, ${data.version || '1.0'}, NOW(), NOW())
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('grantConsent failed', (error as Error)?.message || error);
      return { success: false };
    }
  }

  /**
   * Revoke consent
   */
  @Post('revoke')
  @ApiOperation({ summary: 'Revoke consent' })
  async revokeConsent(
    @Request() req: AuthenticatedRequest,
    @Body() data: RevokeConsentDto,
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
    } catch (error) {
      this.logger.error('revokeConsent failed', (error as Error)?.message || error);
      return { success: false };
    }
  }

  /**
   * Batch check consents for multiple users
   */
  @Post('batch-check')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Batch check consents for multiple users' })
  async batchCheckConsents(
    @Request() _req: AuthenticatedRequest,
    @Body() data: BatchCheckConsentsDto,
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
    } catch (error) {
      this.logger.error('batchCheckConsents failed', (error as Error)?.message || error);
      return data.userIds.map((userId) => ({
        user_id: userId,
        opted_in: false,
      }));
    }
  }
}
