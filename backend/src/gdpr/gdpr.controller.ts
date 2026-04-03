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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { GdprService } from './gdpr.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateConsentDto } from './dto/create-consent.dto';
import { UpdateConsentDto } from './dto/update-consent.dto';
import { RequestDataExportDto } from './dto/request-data-export.dto';
import { RequestDataErasureDto } from './dto/request-data-erasure.dto';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

@ApiTags('GDPR')
@ApiBearerAuth('supabase-jwt')
@Controller('gdpr')
@UseGuards(SupabaseGuard, RolesGuard)
export class GdprController {
  constructor(private readonly gdprService: GdprService) {}

  // ============================================
  // Consents
  // ============================================

  @ApiOperation({ summary: 'Get consents for a user' })
  @ApiResponse({ status: 200, description: 'Get consents for a user' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @Get('consents/:userId')
  @ApiOperation({ summary: 'Get consents for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async findConsentsByUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.findConsentsByUser(userId, tenantId);
  }

  @Post('consents')
  @ApiOperation({ summary: 'Create or update a consent record' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async createConsent(
    @Body() dto: CreateConsentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.upsertConsent(
      dto.userId,
      dto.consentType,
      dto.granted,
      tenantId,
    );
  }

  @Patch('consents/:consentId')
  @ApiOperation({ summary: 'Update a consent record' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async updateConsent(
    @Param('consentId', ParseUUIDPipe) consentId: string,
    @Body() dto: UpdateConsentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.updateConsent(consentId, dto.granted, tenantId);
  }

  // ============================================
  // Data Rights
  // ============================================

  @Post('data-export')
  @ApiOperation({ summary: 'Request a data export for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async requestDataExport(
    @Body() dto: RequestDataExportDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.requestDataExport(
      dto.userId,
      dto.format ?? 'json',
      tenantId,
    );
  }

  @Post('data-erasure')
  @ApiOperation({ summary: 'Request data erasure for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async requestDataErasure(
    @Body() dto: RequestDataErasureDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.requestDataErasure(
      dto.userId,
      dto.reason ?? null,
      tenantId,
    );
  }
}
