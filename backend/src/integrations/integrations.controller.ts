import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { SaveCredentialsDto } from './dto/save-credentials.dto';
import { TestConnectionDto } from './dto/test-connection.dto';
import { requireTenantId } from '../common/require-tenant-id';
import {
  IntegrationsConnectionTestResultDto,
  IntegrationsSaveCredentialsResultDto,
} from './dto/integrations-provider-custody-report.dto';
import { AbuseBudget } from '../common/abuse-budget/abuse-budget.decorator';
import { PROVIDER_TEST_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';

@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  private tenantWide(req: RoleScopedRequest): string {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'A tenant-wide role is required to administer integrations',
    );
    return requireTenantId(req.user.tenant_id);
  }

  @Post('credentials')
  @ApiOperation({ summary: 'Save integration credentials' })
  @ApiCreatedResponse({ type: IntegrationsSaveCredentialsResultDto })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async saveCredentials(
    @Req() req: RoleScopedRequest,
    @Body() dto: SaveCredentialsDto,
  ) {
    const tenantId = this.tenantWide(req);
    return this.integrationsService.saveCredentials(
      tenantId,
      dto.type,
      dto.provider,
      dto.credentials,
    );
  }

  @Post('test/:type')
  // SG-29/BDB-13: read-style POST (connection probe, no resource created).
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Test an integration connection' })
  @ApiOkResponse({ type: IntegrationsConnectionTestResultDto })
  @ApiForbiddenResponse({ description: 'PROVIDER.OPERATION.NOT_ADMITTED' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  // Feature 55 FR-007: each probe is a provider call, so it is bounded per
  // principal, per tenant and per (tenant, integration type, provider) target.
  @AbuseBudget(PROVIDER_TEST_BUDGET)
  async testConnection(
    @Req() req: RoleScopedRequest,
    @Param('type') type: string,
    @Body() dto: TestConnectionDto,
  ) {
    const tenantId = this.tenantWide(req);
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
