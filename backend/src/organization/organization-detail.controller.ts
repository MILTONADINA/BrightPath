import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { OrganizationDetailService } from './organization-detail.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import type { RoleScopedRequest } from '../auth/roles.guard';

@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationDetailController {
  constructor(private readonly detailService: OrganizationDetailService) {}

  @SkipRoles()
  @Get('config/detailed')
  @ApiOperation({ summary: 'Get the detailed tenant config for the caller' })
  @ApiResponse({
    status: 200,
    description: 'Detailed tenant config returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getDetailedConfig(@CurrentUser() user: AuthUser) {
    return this.detailService.getDetailedConfig(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get('translations')
  @ApiOperation({ summary: 'Get i18n translation overrides for a language' })
  @ApiQuery({ name: 'language', required: false })
  @ApiResponse({
    status: 200,
    description: 'Translations returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTranslations(
    @CurrentUser() user: AuthUser,
    @Query('language') language?: string,
  ) {
    return this.detailService.getTranslations(
      user.sub,
      language,
      user.tenant_id,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @Get('schools/:schoolId/parents')
  @ApiOperation({ summary: 'List guardians of students at a school' })
  @ApiResponse({
    status: 200,
    description: 'School parents returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'School not found' })
  getSchoolParents(
    @CurrentUser() user: AuthUser,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.detailService.getSchoolParents(
      user.sub,
      schoolId,
      user.tenant_id,
      req.organizationScope,
    );
  }
}
