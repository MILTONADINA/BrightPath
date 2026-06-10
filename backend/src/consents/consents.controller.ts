import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ConsentsService } from './consents.service';
import {
  GrantConsentDto,
  RevokeConsentDto,
  BatchCheckConsentsDto,
} from './dto/consents.dto';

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
  constructor(private readonly consentsService: ConsentsService) {}

  /**
   * Check if user has opted in to a consent type
   */
  @Get('check')
  @ApiOperation({ summary: 'Check if user has opted in to a consent type' })
  async checkConsent(
    @Request() req: AuthenticatedRequest,
    @Query('type') consentType: string,
  ) {
    return this.consentsService.checkConsent(req.user.sub, consentType);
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
    return this.consentsService.grantConsent(
      req.user.sub,
      req.user.tenant_id || '',
      data.type,
      data.version,
    );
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
    return this.consentsService.revokeConsent(req.user.sub, data.type);
  }

  /**
   * Batch check consents for multiple users
   */
  @Post('batch-check')
  // SG-29/BDB-13: read-style POST (payload-carrying query) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Batch check consents for multiple users' })
  async batchCheckConsents(
    @Request() _req: AuthenticatedRequest,
    @Body() data: BatchCheckConsentsDto,
  ) {
    return this.consentsService.batchCheckConsents(
      data.userIds,
      data.type,
      _req.user.tenant_id || '',
    );
  }
}
