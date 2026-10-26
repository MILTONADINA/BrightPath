import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import {
  ApiConflictState,
  ApiSchoolScopeNotFound,
} from '../common/decorators/api-student-scope-responses.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  BulkEnrollDto,
  BulkEnrollStudentsDto,
  PromoteEnrollmentsDto,
  BatchPromoteDto,
} from './dto/bulk-enroll.dto';
import { BatchWithdrawEnrollmentDto } from './dto/batch-withdraw-enrollment.dto';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard, EnrollmentWriteScopeGuard)
export class EnrollmentsBulkController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post('bulk')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk enroll students' })
  @ApiResponse({
    status: 201,
    description: 'Bulk enrollment completed successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async bulkEnroll(@Body() dto: BulkEnrollDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.bulkEnroll(
      dto.enrollments.map((e) => ({ ...e, tenant_id: tenantId })),
    );
  }

  @Post('bulk-students')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk enroll multiple students into a class' })
  @ApiResponse({
    status: 201,
    description: 'Bulk student enrollment completed successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async bulkEnrollStudents(
    @Body() dto: BulkEnrollStudentsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.bulkEnrollStudents(
      dto.studentIds,
      dto.classSectionId,
      dto.gradeLevelId,
      dto.academicYearId,
      tenantId,
    );
  }

  @Post('promote')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Promote students from one class to another' })
  @ApiResponse({ status: 201, description: 'Promotion completed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async promote(@Req() req: Request, @Body() dto: PromoteEnrollmentsDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.promote(
      tenantId,
      dto.fromClassSectionId,
      dto.toClassSectionId,
      dto.toGradeLevelId,
      dto.academicYearId,
    );
  }

  @Post('batch-promote')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Batch promote specific enrollments' })
  @ApiResponse({
    status: 201,
    description: 'Batch promotion completed successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async batchPromote(@Req() req: Request, @Body() dto: BatchPromoteDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.batchPromote(
      tenantId,
      dto.enrollmentIds,
      dto.toClassSectionId,
      dto.toGradeLevelId,
      dto.academicYearId,
    );
  }

  @Post('batch-withdraw')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Batch withdraw enrollments' })
  @ApiResponse({
    status: 201,
    description: 'Batch withdrawal completed successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async batchWithdraw(
    @Req() req: Request,
    @Body() dto: BatchWithdrawEnrollmentDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.batchWithdraw(
      tenantId,
      dto.enrollmentIds,
      dto.reason,
    );
  }
}
