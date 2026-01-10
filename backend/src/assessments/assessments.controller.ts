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
import { Request } from 'express';
import { AssessmentsService } from './assessments.service';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Post()
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  create(@Body() createDto: CreateAssessmentDto, @Req() req: Request) {
    const userId = req.user!.sub;
    return this.assessmentsService.create(createDto, userId);
  }

  @Get()
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('classId') classId: string,
    @Query('termId') termId: string,
    @Query('subjectId') subjectId: string,
    @Query('status') status: string,
  ) {
    return this.assessmentsService.findAll(tenantId, {
      classId,
      termId,
      subjectId,
      status,
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.assessmentsService.findOne(id, tenantId);
  }

  @Get(':id/statistics')
  getStatistics(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.assessmentsService.getStatistics(id, tenantId);
  }

  @Get(':id/grades')
  findGrades(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.assessmentsService.findGrades(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateAssessmentDto,
    @Query('tenantId') tenantId: string,
  ) {
    return this.assessmentsService.update(id, tenantId, updateDto);
  }

  @Patch(':id/status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD, UserRole.PRINCIPAL)
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    return this.assessmentsService.updateStatus(id, tenantId, status, userId);
  }

  @Delete(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  remove(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.assessmentsService.delete(id, tenantId);
  }
}
