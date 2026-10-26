import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AcademicYearsService } from './academic-years.service';
import { CreateAcademicYearCompatDto } from './dto/create-academic-year-compat.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * AcademicYearsCompatController — exposes the legacy top-level
 * POST /academic-years used by the setup wizard. Wraps AcademicYearsService
 * with a lenient body; tenant_id is always taken from the caller's JWT.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic-years')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicYearsCompatController {
  constructor(private readonly yearsService: AcademicYearsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an academic year (setup-wizard compat)' })
  @ApiResponse({ status: 201, description: 'Academic year created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(
    @Body() dto: CreateAcademicYearCompatDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.yearsService.create({
      tenant_id: tenantId,
      name: dto.name,
      start_date: dto.start_date,
      end_date: dto.end_date,
      is_current: dto.is_current ?? false,
      status: dto.status ?? 'active',
    });
  }
}
