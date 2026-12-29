import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationService } from './organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { InitializeOrgDto } from './dto/initialize-org.dto';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

interface AuthenticatedUser {
  sub: string;
  email?: string;
  tenant_id?: string;
  impersonationSessionId?: string;
}

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationController {
  private readonly logger = new Logger(OrganizationController.name);

  constructor(private readonly organizationService: OrganizationService) {}

  @Get('metrics')
  @UseGuards(OrganizationTenantRootGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get organization metrics' })
  @ApiResponse({
    status: 200,
    description: 'Organization metrics returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async getOrgMetrics(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    return this.organizationService.getOrgMetrics(user.tenant_id);
  }

  @SkipRoles()
  @Post('initialize')
  @ApiOperation({ summary: 'Initialize a new organization' })
  @ApiResponse({
    status: 201,
    description: 'Organization initialized successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid organization data',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async initializeOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InitializeOrgDto,
  ) {
    if (!user.email) {
      throw new BadRequestException(
        'An authenticated account email is required for organization setup',
      );
    }
    // Do NOT serialize the full user object or DTO — both carry PII
    // (email, phone, address, principalName, postalCode) / auth identifiers
    // that must not land in plaintext application logs. Log a non-PII
    // breadcrumb only.
    this.logger.log(
      `initializeOrganization called by sub=${user.sub} setupType=${dto.setupType}`,
    );
    return this.organizationService.initializeOrganization(
      dto,
      user.sub,
      user.email,
      dto.principalName || 'Admin',
      user.impersonationSessionId,
    );
  }

  @SkipRoles()
  @Get('schools/:id/basic')
  @ApiOperation({ summary: 'Get basic info for a school in the caller tenant' })
  @ApiResponse({
    status: 200,
    description: 'School basic info returned successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Malformed school id or missing tenant context',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 404,
    description: 'School not found in the caller tenant',
  })
  async getSchoolBasic(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    const school = await this.organizationService.getSchoolBasic(
      user.tenant_id,
      id,
      user.sub,
    );
    if (!school) {
      throw new NotFoundException('School not found');
    }
    return school;
  }

  @SkipRoles()
  @Get('current')
  @ApiOperation({ summary: 'Get current organization details' })
  @ApiResponse({
    status: 200,
    description: 'Organization details returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCurrentOrganization(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      return null;
    }
    return this.organizationService.getOrganizationById(user.tenant_id);
  }
}
