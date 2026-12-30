import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { IntegrationsManagementService } from './integrations-management.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationTenantRootGuard } from '../organization/organization-tenant-root.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  ProviderCustodyIntegrationUpdateDto,
  ProviderCustodyIntegrationViewDto,
} from './integrations-capability-status.helper';
import { SyncClassroomDto } from './dto/sync-classroom.dto';
import { requireTenantId } from '../common/require-tenant-id';
import {
  ProviderCustodyAdmissionGuard,
  ProviderCustodyOperationTag,
} from './provider-custody-admission.guard';

/**
 * Read/manage a tenant's connected integrations (integration_settings rows).
 * Split from IntegrationsController (credentials write/test) to stay under the
 * 150-line controller ceiling. Tenant always comes from the JWT.
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IntegrationsManagementController {
  constructor(private readonly management: IntegrationsManagementService) {}

  @Get()
  @ApiOperation({
    summary: "List the tenant's integrations with candidate/enabled status",
  })
  @ApiResponse({ status: 200, type: [ProviderCustodyIntegrationViewDto] })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async list(@Req() req: AuthenticatedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.management.list(tenantId);
  }

  @Get('provider/:provider')
  @ApiOperation({ summary: 'Get a single integration by provider' })
  @ApiParam({
    name: 'provider',
    description: 'Provider key, e.g. microsoft_teams',
  })
  @ApiResponse({
    status: 200,
    type: ProviderCustodyIntegrationViewDto,
    description: 'Integration returned, or null when not configured',
  })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async getByProvider(
    @Param('provider') provider: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.management.getByProvider(tenantId, provider);
  }

  @Patch(':id')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOperation({
    summary: 'Enable/disable an integration or declare a binding change',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ProviderCustodyIntegrationViewDto })
  @ApiResponse({ status: 403, description: 'PROVIDER.OPERATION.NOT_ADMITTED' })
  @ApiResponse({ status: 404, description: 'Integration not found' })
  @ApiResponse({ status: 409, description: 'PROVIDER.EVIDENCE.STALE' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ProviderCustodyIntegrationUpdateDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.management.updateById(tenantId, id, {
      is_active: dto.is_active,
      purpose: dto.purpose,
      binding_change: dto.binding_change,
    });
  }

  @Post('google-classroom/sync')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ProviderCustodyAdmissionGuard)
  @ProviderCustodyOperationTag('integrations.classroom_sync')
  @ApiOperation({ summary: 'Server-side Google Classroom sync (disabled)' })
  @ApiResponse({ status: 403, description: 'PROVIDER.OPERATION.NOT_ADMITTED' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  syncGoogleClassroom(
    @Body() _dto: SyncClassroomDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<never> {
    // US-73.2: no browser-fetched provider payload is read or trusted.
    // The executor turns the synchronous refusal into a rejected promise.
    return new Promise<never>(() =>
      this.management.syncGoogleClassroom(requireTenantId(req.user?.tenant_id)),
    );
  }
}
