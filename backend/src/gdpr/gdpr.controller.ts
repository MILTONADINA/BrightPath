import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ReadOnlySchoolExport } from '../common/decorators/read-only-school-export.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GdprService } from './gdpr.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateConsentDto } from './dto/create-consent.dto';
import { UpdateConsentDto } from './dto/update-consent.dto';
import { RequestDataExportDto } from './dto/request-data-export.dto';
import { RequestDataErasureDto } from './dto/request-data-erasure.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { exportReplayView } from './gdpr-export-replay-view.helper';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('GDPR')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('gdpr')
@UseGuards(SupabaseGuard, RolesGuard)
export class GdprController {
  constructor(private readonly gdprService: GdprService) {}

  // ============================================
  // Consents
  // ============================================

  @Get('consents/:userId')
  @ApiOperation({ summary: 'Get consents for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async findConsentsByUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.findConsentsByUser(userId, tenantId, {
      actorUserId: requireActorId(req.user?.sub),
      organizationScope: req.organizationScope,
    });
  }

  @Post('consents')
  @ApiOperation({ summary: 'Create or update a consent record' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async createConsent(
    @Body() dto: CreateConsentDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.upsertConsent(
      dto.userId,
      dto.consentType,
      dto.granted,
      tenantId,
      {
        actorUserId: requireActorId(req.user?.sub),
        organizationScope: req.organizationScope,
      },
    );
  }

  @Patch('consents/:consentId')
  @ApiOperation({ summary: 'Update a consent record' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async updateConsent(
    @Param('consentId', ParseUUIDPipe) consentId: string,
    @Body() dto: UpdateConsentDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.updateConsent(consentId, dto.granted, tenantId, {
      actorUserId: requireActorId(req.user?.sub),
      organizationScope: req.organizationScope,
    });
  }

  // ============================================
  // Data Rights
  // ============================================

  @Post('data-export')
  @ReadOnlySchoolExport()
  @ApiOperation({ summary: 'Request a data export for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ReplayedThrough(exportReplayView)
  async requestDataExport(
    @Body() dto: RequestDataExportDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.requestDataExport(
      dto.userId,
      dto.format ?? 'json',
      tenantId,
      {
        actorUserId: requireActorId(req.user?.sub),
        organizationScope: req.organizationScope,
      },
    );
  }

  @Post('data-erasure')
  @ApiOperation({
    summary:
      'Execute an approved erasure case for a user (attendance, grades and financial records are retained)',
  })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async requestDataErasure(
    @Body() dto: RequestDataErasureDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.requestDataErasure(
      dto.userId,
      dto.reason ?? null,
      tenantId,
      {
        actorUserId: requireActorId(req.user?.sub),
        organizationScope: req.organizationScope,
      },
      dto.caseId,
    );
  }
}
