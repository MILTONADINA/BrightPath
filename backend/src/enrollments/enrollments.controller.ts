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
} from '@nestjs/common';
import { Request } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  async findAll(
    @Query('classSectionId') classSectionId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: string,
  ) {
    return this.enrollmentsService.findAll({
      classSectionId,
      academicYearId,
      status,
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  async getStats(@Query('academicYearId') academicYearId?: string) {
    return this.enrollmentsService.getStats(academicYearId);
  }

  @Get('check')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async checkExisting(
    @Query('studentId') studentId: string,
    @Query('classSectionId') classSectionId: string,
    @Query('academicYearId') academicYearId: string,
    @Query('status') status?: string,
  ) {
    return this.enrollmentsService.checkExisting(
      studentId,
      classSectionId,
      academicYearId,
      status,
    );
  }

  @Get('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  async findByStudent(@Param('studentId') studentId: string) {
    return this.enrollmentsService.findByStudent(studentId);
  }

  @Get('student/:studentId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  async findByStudentDetailed(@Param('studentId') studentId: string) {
    return this.enrollmentsService.findByStudentDetailed(studentId);
  }

  @Get('class/:classSectionId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async findByClass(
    @Param('classSectionId') classSectionId: string,
    @Query('status') status?: string,
  ) {
    return this.enrollmentsService.findByClass(
      classSectionId,
      status || 'enrolled',
    );
  }

  @Get('class/:classSectionId/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async findByClassDetailed(
    @Param('classSectionId') classSectionId: string,
    @Query('status') status?: string,
  ) {
    return this.enrollmentsService.findByClassDetailed(
      classSectionId,
      status || 'enrolled',
    );
  }

  @Get('class/:classSectionId/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  async getClassStats(@Param('classSectionId') classSectionId: string) {
    return this.enrollmentsService.getClassStats(classSectionId);
  }

  @Get('class/:classSectionId/count')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async getActiveCount(@Param('classSectionId') classSectionId: string) {
    const count = await this.enrollmentsService.getActiveCount(classSectionId);
    return { count };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async findOne(@Param('id') id: string) {
    return this.enrollmentsService.findOne(id);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async create(
    @Body()
    body: {
      student_id: string;
      class_section_id: string;
      grade_level_id: string;
      academic_year_id: string;
      enrollment_date?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.enrollmentsService.create({ ...body, tenant_id: tenantId });
  }

  @Post('bulk')
  @Roles(UserRole.ADMIN)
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
  async promote(
    @Body()
    body: {
      fromClassSectionId: string;
      toClassSectionId: string;
      toGradeLevelId: string;
      academicYearId: string;
    },
  ) {
    return this.enrollmentsService.promote(
      body.fromClassSectionId,
      body.toClassSectionId,
      body.toGradeLevelId,
      body.academicYearId,
    );
  }

  @Post('batch-promote')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async batchPromote(
    @Body()
    body: {
      enrollmentIds: string[];
      toClassSectionId: string;
      toGradeLevelId: string;
      academicYearId: string;
    },
  ) {
    return this.enrollmentsService.batchPromote(
      body.enrollmentIds,
      body.toClassSectionId,
      body.toGradeLevelId,
      body.academicYearId,
    );
  }

  @Post('batch-withdraw')
  @Roles(UserRole.ADMIN)
  async batchWithdraw(
    @Body() body: { enrollmentIds: string[]; reason: string },
  ) {
    return this.enrollmentsService.batchWithdraw(
      body.enrollmentIds,
      body.reason,
    );
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      status?: string;
      withdrawal_date?: string;
      withdrawal_reason?: string;
    },
  ) {
    return this.enrollmentsService.update(id, body);
  }

  @Post(':id/withdraw')
  @Roles(UserRole.ADMIN)
  async withdraw(@Param('id') id: string, @Body() body: { reason: string }) {
    return this.enrollmentsService.withdraw(id, body.reason);
  }

  @Post(':id/transfer')
  @Roles(UserRole.ADMIN)
  async transfer(
    @Param('id') id: string,
    @Body() body: { newClassSectionId: string; newGradeLevelId?: string },
  ) {
    return this.enrollmentsService.transfer(
      id,
      body.newClassSectionId,
      body.newGradeLevelId,
    );
  }

  @Post(':id/complete')
  @Roles(UserRole.ADMIN)
  async complete(@Param('id') id: string) {
    return this.enrollmentsService.complete(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id') id: string) {
    return this.enrollmentsService.delete(id);
  }
}
