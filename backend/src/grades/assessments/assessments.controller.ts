import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { GradesService } from '../grades.service';
import { CreateAssessmentDto } from '../dto/create-assessment.dto';
import { UpdateAssessmentDto } from '../dto/update-assessment.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { Request } from 'express';

@Controller('assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsController {
  constructor(private readonly gradesService: GradesService) {}

  @Post()
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  create(@Body() createDto: CreateAssessmentDto, @Req() req: Request) {
    const userId = req.user?.sub ?? '';
    return this.gradesService.createAssessment(createDto, userId);
  }

  @Get()
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('termId') termId: string,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
  ) {
    return this.gradesService.findAllAssessments(tenantId, {
      termId,
      classId,
      subjectId,
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.gradesService.findAssessmentById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateAssessmentDto,
    @Query('tenantId') tenantId: string,
  ) {
    return this.gradesService.updateAssessment(id, tenantId, updateDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  remove(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.gradesService.deleteAssessment(id, tenantId);
  }

  @Get(':id/statistics')
  getStatistics(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.gradesService.getAssessmentStatistics(id, tenantId);
  }

  @Patch(':id/status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: string },
    @Query('tenantId') tenantId: string,
  ) {
    return this.gradesService.updateAssessmentStatus(id, tenantId, body.status);
  }

  @Get(':id/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  getGrades(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.gradesService.getAssessmentGrades(id, tenantId);
  }
}
