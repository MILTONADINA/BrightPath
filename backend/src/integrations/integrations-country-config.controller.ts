import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * Read-only country payment-integration config for onboarding/settings.
 *
 * Split from IntegrationsManagementController to stay under the 150-line
 * controller ceiling. The `:tenantId` path param is validated but the tenant
 * is always resolved from the JWT — the client value is never trusted.
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IntegrationsCountryConfigController {
  constructor(private readonly service: IntegrationsCountryConfigService) {}

  @Get('country-config/:tenantId')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PLATFORM_ADMIN,
  )
  @ApiOperation({
    summary: "The tenant country's available payment gateways",
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Country config returned (or null)',
  })
  countryConfig(
    @Param('tenantId', ParseUUIDPipe) _tenantId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    // Tenant is derived from the JWT, never the path param.
    return this.service.countryConfig(req.user.sub);
  }
}
