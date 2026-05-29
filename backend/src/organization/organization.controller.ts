import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Logger,
  BadRequestException,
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

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationController {
  private readonly logger = new Logger(OrganizationController.name);

  constructor(private readonly organizationService: OrganizationService) {}

  @Get('metrics')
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
    this.logger.log('initializeOrganization called');
    this.logger.log(`User: ${JSON.stringify(user)}`);
    this.logger.log(`DTO: ${JSON.stringify(dto, null, 2)}`);
    return this.organizationService.initializeOrganization(
      dto,
      user.sub,
      dto.email || 'unknown@example.com',
      dto.principalName || 'Admin',
    );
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
