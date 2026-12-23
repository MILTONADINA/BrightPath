import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * UniversityController — VC dashboard stats.
 *
 * Faculty/department CRUD → UniversityFacultyController    (university-faculty.controller.ts)
 * Dean/DVC/chair dashboards → UniversityDashboardController (university-dashboard.controller.ts)
 * Registrar/lecturer dashboards → UniversityRegistrarController (university-registrar.controller.ts)
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('vc/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
  )
  @ApiOperation({ summary: 'Get Vice Chancellor dashboard statistics' })
  @ApiResponse({ status: 200, description: 'VC stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async getVCStats(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const { organizationScope } = universityAuthorizationContext(req);
    return this.universityService.getVCStats(
      tenantId,
      organizationScope.tenantWide ? null : organizationScope.organizationIds,
    );
  }
}
