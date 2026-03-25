import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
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
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { BatchWithdrawEnrollmentDto } from './dto/batch-withdraw-enrollment.dto';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { TransferEnrollmentDto } from './dto/transfer-enrollment.dto';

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
    @Query('classSectionId') classSectionId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.findAll(tenantId, {
      classSectionId,
      academicYearId,
      status,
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

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a new enrollment' })
  @ApiResponse({ status: 201, description: 'Enrollment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async create(@Body() body: CreateEnrollmentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.create({ ...body, tenant_id: tenantId });
  }

  @Post('bulk')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk enroll students' })
  @ApiResponse({ status: 201, description: 'Bulk enrollment completed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async bulkEnroll(
    @Body()
    body: {
      enrollments: {
        student_id: string;
        class_section_id: string;
        grade_level_id: string;
        academic_year_id: string;
      }[];
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.bulkEnroll(
      body.enrollments.map((e) => ({ ...e, tenant_id: tenantId })),
    );
  }

  @Post('bulk-students')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk enroll multiple students into a class' })
  @ApiResponse({ status: 201, description: 'Bulk student enrollment completed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async bulkEnrollStudents(
    @Body()
    body: {
      studentIds: string[];
      classSectionId: string;
      gradeLevelId: string;
      academicYearId: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.bulkEnrollStudents(
      body.studentIds,
      body.classSectionId,
      body.gradeLevelId,
      body.academicYearId,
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
  async promote(
    @Req() req: Request,
    @Body()
    body: {
      fromClassSectionId: string;
      toClassSectionId: string;
      toGradeLevelId: string;
      academicYearId: string;
    },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.promote(
      tenantId,
      body.fromClassSectionId,
      body.toClassSectionId,
      body.toGradeLevelId,
      body.academicYearId,
    );
  }

  @Post('batch-promote')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Batch promote specific enrollments' })
  @ApiResponse({ status: 201, description: 'Batch promotion completed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async batchPromote(
    @Req() req: Request,
    @Body()
    body: {
      enrollmentIds: string[];
      toClassSectionId: string;
      toGradeLevelId: string;
      academicYearId: string;
    },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.batchPromote(
      tenantId,
      body.enrollmentIds,
      body.toClassSectionId,
      body.toGradeLevelId,
      body.academicYearId,
    );
  }

  @Post('batch-withdraw')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Batch withdraw enrollments' })
  @ApiResponse({ status: 201, description: 'Batch withdrawal completed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async batchWithdraw(
    @Req() req: Request,
    @Body() dto: BatchWithdrawEnrollmentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.batchWithdraw(
      tenantId,
      dto.enrollmentIds,
      dto.reason,
    );
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async update(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      status?: string;
      withdrawal_date?: string;
      withdrawal_reason?: string;
    },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.update(tenantId, id, body);
  }

  @Post(':id/withdraw')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Withdraw an enrollment' })
  @ApiResponse({ status: 201, description: 'Enrollment withdrawn successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async withdraw(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawEnrollmentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.withdraw(tenantId, id, dto.reason);
  }

  @Post(':id/transfer')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Transfer an enrollment to another class' })
  @ApiResponse({ status: 201, description: 'Transfer completed successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async transfer(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransferEnrollmentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.transfer(
      tenantId,
      id,
      dto.newClassSectionId,
      dto.newGradeLevelId,
    );
  }

  @Post(':id/complete')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mark an enrollment as complete' })
  @ApiResponse({ status: 201, description: 'Enrollment marked as complete' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async complete(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.complete(tenantId, id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async delete(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.delete(tenantId, id);
  }
}
