import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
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
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ListEnrollmentsQueryDto } from './dto/list-enrollments-query.dto';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all enrollments with optional filters' })
  @ApiResponse({
    status: 200,
    description: 'Enrollments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async findAll(@Req() req: Request, @Query() query: ListEnrollmentsQueryDto) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findAll(tenantId, {
      classSectionId: query.classSectionId,
      academicYearId: query.academicYearId,
      status: query.status,
      page: query.page ?? 1,
      limit: query.limit ?? 25,
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get enrollment statistics' })
  @ApiResponse({
    status: 200,
    description: 'Enrollment statistics returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getStats(
    @Req() req: Request,
    @Query('academicYearId') academicYearId?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.getStats(tenantId, academicYearId);
  }

  @Get('check')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Check if an enrollment already exists' })
  @ApiResponse({ status: 200, description: 'Check result returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async checkExisting(
    @Req() req: Request,
    @Query('studentId', ParseUUIDPipe) studentId: string,
    @Query('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query('academicYearId', ParseUUIDPipe) academicYearId: string,
    @Query('status') status?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.checkExisting(
      tenantId,
      studentId,
      classSectionId,
      academicYearId,
      status,
    );
  }

  @Get('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  // Cross-family IDOR guard: a PARENT/STUDENT-only caller must be the student
  // (profile_id == sub) or a linked guardian; staff (hierarchy < 80) pass
  // through. Without this, any in-tenant studentId would leak another family's
  // enrollment history. Mirrors GradesReadController.findByStudent.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get enrollments for a student' })
  @ApiResponse({
    status: 200,
    description: 'Student enrollments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findByStudent(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findByStudent(tenantId, studentId);
  }

  @Get('student/:studentId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  // Cross-family IDOR guard: /detailed additionally returns the student's
  // first_name/last_name/admission_number + class/grade placement, so an
  // unguarded PARENT could read another family's child. Restrict to linked
  // guardians (staff pass through). Mirrors GradesReadController.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get detailed enrollments for a student' })
  @ApiResponse({
    status: 200,
    description: 'Detailed student enrollments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findByStudentDetailed(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.findByStudentDetailed(tenantId, studentId);
  }
}
