import { requireTenantId } from '../common/require-tenant-id';
import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { StudentEnrollmentsCompatQueryDto } from './dto/enrollment-read-queries.dto';
import { StudentEnrollmentRowResponseDto } from './dto/enrollment-list-response.dto';
import { StudentEnrollmentsCompatService } from './student-enrollments-compat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { studentListReader } from '../common/student-list-scope.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiBadRequestParams } from '../common/decorators/api-student-scope-responses.decorator';

/**
 * StudentEnrollmentsCompatController — legacy top-level GET /student-enrollments
 * returning a flat array of enrollment rows. Accepts the snake_case
 * `class_section_id` query the portal sends. tenant_id is from the JWT.
 */
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('student-enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentEnrollmentsCompatController {
  constructor(private readonly service: StudentEnrollmentsCompatService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List student enrollments (flat array)' })
  @ApiResponse({
    status: 200,
    description: 'Enrollment rows',
    type: StudentEnrollmentRowResponseDto,
    isArray: true,
  })
  @ApiBadRequestParams()
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: StudentEnrollmentsCompatQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.list(tenantId, studentListReader(req), {
      classSectionId: query.class_section_id,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });
  }
}
