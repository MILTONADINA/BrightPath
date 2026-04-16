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
} from '@nestjs/swagger';
import { Request } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all enrollments with optional filters' })
  @ApiResponse({ status: 200, description: 'Enrollments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async findAll(
    @Req() req: Request,
    @Query() pagination: PaginationQueryDto,
    @Query('classSectionId') classSectionId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findAll(tenantId, {
      classSectionId,
      academicYearId,
      status,
      page: pagination.page ?? 1,
      limit: pagination.limit ?? 25,
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get enrollment statistics' })
  @ApiResponse({ status: 200, description: 'Enrollment statistics returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getStats(
    @Req() req: Request,
    @Query('academicYearId') academicYearId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.getStats(tenantId, academicYearId);
  }

  @Get('check')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Check if an enrollment already exists' })
  @ApiResponse({ status: 200, description: 'Check result returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async checkExisting(
    @Req() req: Request,
    @Query('studentId') studentId: string,
    @Query('classSectionId') classSectionId: string,
    @Query('academicYearId') academicYearId: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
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
  @ApiOperation({ summary: 'Get enrollments for a student' })
  @ApiResponse({ status: 200, description: 'Student enrollments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findByStudent(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findByStudent(tenantId, studentId);
  }

  @Get('student/:studentId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get detailed enrollments for a student' })
  @ApiResponse({ status: 200, description: 'Detailed student enrollments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findByStudentDetailed(
    @Req() req: Request,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findByStudentDetailed(tenantId, studentId);
  }

  @Get('class/:classSectionId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get enrollments for a class section' })
  @ApiResponse({ status: 200, description: 'Class enrollments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findByClass(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findByClass(
      tenantId,
      classSectionId,
      status || 'enrolled',
    );
  }

  @Get('class/:classSectionId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get detailed enrollments for a class section' })
  @ApiResponse({ status: 200, description: 'Detailed class enrollments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findByClassDetailed(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findByClassDetailed(
      tenantId,
      classSectionId,
      status || 'enrolled',
    );
  }

  @Get('class/:classSectionId/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get enrollment statistics for a class section' })
  @ApiResponse({ status: 200, description: 'Class enrollment statistics returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getClassStats(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.getClassStats(tenantId, classSectionId);
  }

  @Get('class/:classSectionId/count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get active enrollment count for a class section' })
  @ApiResponse({ status: 200, description: 'Active enrollment count returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getActiveCount(
    @Req() req: Request,
    @Param('classSectionId', ParseUUIDPipe) classSectionId: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const count = await this.enrollmentsService.getActiveCount(tenantId, classSectionId);
    return { count };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a single enrollment by ID' })
  @ApiResponse({ status: 200, description: 'Enrollment returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async findOne(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findOne(tenantId, id);
  }
}
