import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  EmploymentExitSubjectPageDto,
  EmploymentExitSubjectQueryDto,
} from './dto/employment-exit-subjects.dto';
import { EmploymentExitSubjectsService } from './employment-exit-subjects.service';

/**
 * Feature 16 AC-J082-1: who the current-transition screen can pick. Its own
 * path so the role-gated staff record keeps its readers. No `@Roles()` on
 * purpose: only the stored school grant admits (FR-072c).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('employment-exit')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentExitSubjectsController {
  constructor(private readonly reads: EmploymentExitSubjectsService) {}

  @Get('staff')
  @AdmitsSchoolGrant('employment.exit.read')
  @ApiOperation({ summary: 'List the staff whose exit status can be read' })
  @ProjectedResponse(EmploymentExitSubjectPageDto)
  @ApiBadRequestResponse({ description: 'Invalid cursor or limit' })
  list(
    @Query() query: EmploymentExitSubjectQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.list(
      requireTenantId(req.tenantId),
      req.organizationScope?.organizationIds ?? [],
      query,
    );
  }
}
