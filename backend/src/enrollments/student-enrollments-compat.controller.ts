import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { StudentEnrollmentsCompatService } from './student-enrollments-compat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';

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
  @ApiQuery({ name: 'class_section_id', required: false, format: 'uuid' })
  @ApiQuery({ name: 'status', required: false })
  @ApiResponse({ status: 200, description: 'Enrollment rows' })
  list(
    @Req() req: Request,
    @Query('class_section_id') classSectionId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.list(tenantId, { classSectionId, status });
  }
}
