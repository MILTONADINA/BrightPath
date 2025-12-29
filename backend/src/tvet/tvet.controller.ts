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
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetController {
  constructor(private readonly tvetService: TvetService) {}

  // ========== COMPETENCY UNITS ==========
  @Post('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createCompetencyUnit(
    @Body() data: Prisma.competency_unitsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.tvetService.createCompetencyUnit({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAllCompetencyUnits(
    @Req() req: Request,
    @Query('programId') programId?: string,
    @Query('level') level?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.findAllCompetencyUnits(tenantId, {
      programId,
      level,
      search,
    });
  }

  @Get('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findCompetencyUnit(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.findCompetencyUnitById(id, tenantId);
  }

  @Patch('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateCompetencyUnit(
    @Param('id') id: string,
    @Body() data: Prisma.competency_unitsUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.updateCompetencyUnit(id, tenantId, data);
  }

  @Delete('competency-units/:id')
  @Roles(UserRole.ADMIN)
  deleteCompetencyUnit(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.deleteCompetencyUnit(id, tenantId);
  }

  // ========== COMPETENCY ASSESSMENTS ==========
  @Post('assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  createAssessment(
    @Body() data: Prisma.competency_assessmentsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const assessorId = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.tvetService.createCompetencyAssessment({
      ...data,
      tenant_id: tenantId,
      assessor_id: assessorId,
    });
  }

  @Get('assessments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAssessments(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('unitId') unitId?: string,
    @Query('assessorId') assessorId?: string,
    @Query('result') result?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.findCompetencyAssessments(tenantId, {
      studentId,
      unitId,
      assessorId,
      result,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Patch('assessments/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateAssessment(
    @Param('id') id: string,
    @Body() data: Prisma.competency_assessmentsUncheckedUpdateInput,
  ) {
    return this.tvetService.updateCompetencyAssessment(id, data);
  }

  @Delete('assessments/:id')
  @Roles(UserRole.ADMIN)
  deleteAssessment(@Param('id') id: string) {
    return this.tvetService.deleteCompetencyAssessment(id);
  }

  // ========== INDUSTRY ATTACHMENTS ==========
  @Post('attachments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createAttachment(
    @Body() data: Prisma.industry_attachmentsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.tvetService.createAttachment({ ...data, tenant_id: tenantId });
  }

  @Get('attachments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAttachments(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
    @Query('supervisorId') supervisorId?: string,
    @Query('upcoming') upcoming?: string,
    @Query('ongoing') ongoing?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.findAttachments(tenantId, {
      studentId,
      status,
      supervisorId,
      upcoming: upcoming === 'true',
      ongoing: ongoing === 'true',
    });
  }

  @Get('attachments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAttachment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.findAttachmentById(id, tenantId);
  }

  @Patch('attachments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateAttachment(
    @Param('id') id: string,
    @Body() data: Prisma.industry_attachmentsUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.updateAttachment(id, tenantId, data);
  }

  @Post('attachments/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  approveAttachment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user?.sub ?? '';
    return this.tvetService.approveAttachment(id, tenantId, approverId);
  }

  @Post('attachments/:id/start')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  startAttachment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.startAttachment(id, tenantId);
  }

  @Post('attachments/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  completeAttachment(
    @Param('id') id: string,
    @Body() data: { evaluationScore: number },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.completeAttachment(
      id,
      tenantId,
      data.evaluationScore,
    );
  }

  // ========== LOGBOOK ==========
  @Post('attachments/:attachmentId/logbook')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  addLogbookEntry(
    @Param('attachmentId') attachmentId: string,
    @Body() data: Prisma.attachment_logbooksUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.tvetService.addLogbookEntry({
      ...data,
      attachment_id: attachmentId,
      tenant_id: tenantId,
    });
  }

  @Get('attachments/:attachmentId/logbook')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findLogbookEntries(@Param('attachmentId') attachmentId: string) {
    return this.tvetService.findLogbookEntries(attachmentId);
  }

  @Patch('logbook/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  updateLogbookEntry(
    @Param('id') id: string,
    @Body() data: Prisma.attachment_logbooksUncheckedUpdateInput,
  ) {
    return this.tvetService.updateLogbookEntry(id, data);
  }

  @Post('logbook/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  approveLogbookEntry(@Param('id') id: string, @Req() req: Request) {
    const approverId = req.user?.sub ?? '';
    return this.tvetService.approveLogbookEntry(id, approverId);
  }

  // ========== STUDENT PROGRESS ==========
  @Get('students/:studentId/progress')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  getStudentProgress(
    @Param('studentId') studentId: string,
    @Query('programId') programId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.getStudentCompetencyProgress(
      studentId,
      tenantId,
      programId,
    );
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.tvetService.getTvetStats(tenantId);
  }
}
