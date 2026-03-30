import { Controller, Post, Body, UseGuards, Req, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { SaveCredentialsDto } from './dto/save-credentials.dto';
import { TestConnectionDto } from './dto/test-connection.dto';

@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @ApiOperation({ summary: 'Save integration credentials' })
  @ApiResponse({ status: 201, description: 'Save integration credentials' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('credentials')
  @ApiOperation({ summary: 'Save integration credentials' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async saveCredentials(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SaveCredentialsDto,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.integrationsService.saveCredentials(
      tenantId,
      dto.type,
      dto.provider,
      dto.credentials,
    );
  }

  @Post('test/:type')
  @ApiOperation({ summary: 'Test an integration connection' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async testConnection(
    @Req() req: AuthenticatedRequest,
    @Param('type') type: string,
    @Body() dto: TestConnectionDto,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.integrationsService.testConnection(
      tenantId,
      type,
      dto.provider,
      dto.credentials,
    );
  }

  // Optional: Endpoint to get status (is_active) without credentials
  // implementation skipped for now to keep it minimal
}
