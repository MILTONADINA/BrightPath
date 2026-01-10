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
  NotFoundException,
} from '@nestjs/common';
import { Request } from 'express';
import { GradesService } from './grades.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  @Post()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  create(@Body() createDto: CreateGradeDto, @Req() req: Request) {
    const userId = req.user!.sub;
    return this.gradesService.create(createDto, userId);
  }

  @Post('bulk')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  createBulk(@Body() createDtos: CreateGradeDto[], @Req() req: Request) {
    const userId = req.user!.sub;
    return this.gradesService.createBulk(createDtos, userId);
  }

  @Post('grading-systems')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  setupGradingSystems(
    @Body() dto: SetupGradingSystemsDto,
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    return this.gradesService.setupGradingSystems(dto, tenantId, userId);
  }

  @Get()
  findAll(
    @Query('tenantId') tenantId: string,
    @Query('studentId') studentId: string,
    @Query('subjectId') subjectId: string,
    @Query('classId') classId: string,
    @Query('termId') termId: string,
    @Query('assessmentId') assessmentId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.findAll(tenantId, {
      studentId,
      subjectId,
      classId,
      termId,
      assessmentId,
    });
  }

  @Get('student/:studentId')
  findByStudent(
    @Param('studentId') studentId: string,
    @Query('tenantId') tenantId: string,
    @Query('termId') termId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.findByStudent(studentId, tenantId, termId);
  }

  @Get('average/:studentId/:subjectId/:termId')
  calculateAverage(
    @Param('studentId') studentId: string,
    @Param('subjectId') subjectId: string,
    @Param('termId') termId: string,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.calculateStudentAverage(
      studentId,
      subjectId,
      termId,
      tenantId,
    );
  }

  @Patch(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateGradeDto,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.update(id, tenantId, updateDto);
  }

  @Post(':id/publish')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  publish(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    return this.gradesService.publish(id, tenantId, userId);
  }

  @Post('publish-bulk')
  publishBulk(
    @Body() ids: string[],
    @Query('tenantId') tenantId: string,
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    return this.gradesService.publishBulk(ids, tenantId, userId);
  }

  @Delete(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  remove(
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
    @Req() _req: Request,
  ) {
    return this.gradesService.remove(id, tenantId);
  }
  @Post('upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  upsert(@Body() createDto: CreateGradeDto, @Req() req: Request) {
    const userId = req.user!.sub;
    return this.gradesService.upsert(createDto, userId);
  }

  @Post('bulk-upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  bulkUpsert(@Body() createDtos: CreateGradeDto[], @Req() req: Request) {
    const userId = req.user!.sub;
    return this.gradesService.bulkUpsert(createDtos, userId);
  }

  @Get('report-card/:studentId')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  getReportCard(
    @Param('studentId') studentId: string,
    @Query('termId') termId: string,
    @Query('tenantId') tenantId: string,
  ) {
    if (!termId)
      throw new NotFoundException('Term ID is required for Report Card');
    return this.gradesService.generateReportCard(studentId, termId, tenantId);
  }

  @Get('transcript/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  getTranscript(
    @Param('studentId') studentId: string,
    @Query('tenantId') tenantId: string,
  ) {
    return this.gradesService.generateTranscript(studentId, tenantId);
  }

  @Get('statistics')
  getGradeStatistics(
    @Query('tenantId') tenantId: string,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
    @Query('assessmentId') assessmentId: string,
  ) {
    return this.gradesService.getGradeStatistics(
      tenantId,
      classId,
      subjectId,
      assessmentId,
    );
  }

  @Post('assessments/:id/verify-hod')
  @Roles(UserRole.HOD, UserRole.ADMIN, UserRole.PRINCIPAL)
  verifyAsHOD(
    @Param('id') id: string,
    @Body() body: { approved: boolean; notes?: string },
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    const tenantId = req.user?.tenant_id || '';
    return this.gradesService.verifyAssessmentAsHOD(
      id,
      body.approved,
      body.notes || '',
      userId,
      tenantId,
    );
  }

  @Post('assessments/:id/verify-exam-officer')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  verifyAsExamOfficer(
    @Param('id') id: string,
    @Body() body: { approved: boolean; notes?: string },
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    const tenantId = req.user?.tenant_id || '';
    return this.gradesService.verifyAssessmentAsExamOfficer(
      id,
      body.approved,
      body.notes || '',
      userId,
      tenantId,
    );
  }

  @Post('assessments/:id/release')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  releaseGrades(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id || '';
    return this.gradesService.releaseGrades(id, tenantId);
  }

  @Post('assessments/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  rejectAssessment(
    @Param('id') id: string,
    @Body() body: { reason: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.gradesService.rejectAssessment(id, body.reason, tenantId);
  }

  @Post('assessments/:id/import')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  importGrades(
    @Param('id') id: string,
    @Body() body: { grades: { student_id: string; score: number }[] },
    @Req() req: Request,
  ) {
    const userId = req.user!.sub;
    const tenantId = req.user?.tenant_id || '';
    return this.gradesService.importGrades(id, body.grades, tenantId, userId);
  }

  @Get('assessments/:id/detail')
  getAssessmentDetail(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id || '';
    return this.gradesService.getAssessmentDetailWithStats(id, tenantId);
  }
}
