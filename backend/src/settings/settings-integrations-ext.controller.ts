import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CountryCodePipe } from '../common/validation/route-id.pipe';
import {
  ApiTags,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SettingsIntegrationsExtService } from './settings-integrations-ext.service';
import {
  UpsertEmailSettingsDto,
  TestEmailConnectionDto,
} from './dto/email-settings.dto';
import { UpsertSsoSettingsDto } from './dto/sso-settings.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationTenantRootGuard } from '../organization/organization-tenant-root.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';
import { requireTenantId } from '../common/require-tenant-id';

const CONFIG_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
] as const;

const REFERENCE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;

/** Country preset detail, role reference, and Email/SSO integration settings. */
@ApiTags('Settings')
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsIntegrationsExtController {
  constructor(private readonly service: SettingsIntegrationsExtService) {}

  private tenant(req: AuthenticatedRequest): string {
    return requireTenantId(req.tenantId ?? req.user?.tenant_id);
  }

  // Public onboarding lookup — the id is a 2-letter country code, not a UUID.
  @Public()
  @Get('countries/:id')
  @ApiOperation({ summary: 'Detailed preset for a single country (public)' })
  @ApiParam({ name: 'id', example: 'KE' })
  findCountryById(@Param('id', CountryCodePipe) id: string) {
    return this.service.findCountryById(id);
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Get('role-descriptions')
  @ApiOkResponse({ description: 'Role hierarchy reference returned' })
  @Roles(...REFERENCE_ROLES)
  @ApiOperation({ summary: 'Role hierarchy reference documentation' })
  roleDescriptions() {
    return this.service.roleDescriptions();
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Get('integrations/email')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOkResponse({ description: 'Email settings returned' })
  @Roles(...CONFIG_ROLES)
  @ApiOperation({ summary: 'Get email/SMTP integration settings' })
  findEmailSettings(@Req() req: AuthenticatedRequest) {
    return this.service.findEmailSettings(this.tenant(req));
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Post('integrations/email')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiCreatedResponse({ description: 'Email settings saved' })
  @Roles(...CONFIG_ROLES)
  @ApiOperation({ summary: 'Create or update email/SMTP integration settings' })
  upsertEmailSettings(
    @Body() dto: UpsertEmailSettingsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.upsertEmailSettings(this.tenant(req), dto);
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Post('integrations/email/test')
  @ApiCreatedResponse({ description: 'SMTP configuration validated' })
  @Roles(...CONFIG_ROLES)
  @ApiOperation({ summary: 'Validate an SMTP configuration (no mail is sent)' })
  testEmailConnection(@Body() dto: TestEmailConnectionDto) {
    return this.service.testEmailConnection(dto);
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Get('integrations/sso')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOkResponse({ description: 'SSO settings returned' })
  @Roles(...CONFIG_ROLES)
  @ApiOperation({ summary: 'Get SSO (OAuth/SAML) integration settings' })
  findSsoSettings(@Req() req: AuthenticatedRequest) {
    return this.service.findSsoSettings(this.tenant(req));
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Post('integrations/sso')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiCreatedResponse({ description: 'SSO settings saved' })
  @Roles(...CONFIG_ROLES)
  @ApiOperation({ summary: 'Create or update SSO integration settings' })
  upsertSsoSettings(
    @Body() dto: UpsertSsoSettingsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.upsertSsoSettings(this.tenant(req), dto);
  }
}
