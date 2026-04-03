import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, Req, ParseUUIDPipe, BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateCompetencyUnitDto, UpdateCompetencyUnitDto, CompetencyUnitsQueryDto,
  CreateCompetencyAssessmentDto, UpdateCompetencyAssessmentDto, AssessmentsQueryDto,
  CreateAttachmentDto, UpdateAttachmentDto, AttachmentsQueryDto,
  CompleteAttachmentDto, GradeAttachmentDto,
  CreateLogbookEntryDto, UpdateLogbookEntryDto,
  CreateTradeDto, UpdateTradeDto,
  CreatePartnerDto, UpdatePartnerDto,
} from './dto/tvet.dto';

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetController {
  constructor(private readonly tvetService: TvetService) {}

  // ========== COMPETENCY UNITS ==========
  @Post('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a competency unit' })
  createCompetencyUnit(@Body() dto: CreateCompetencyUnitDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createCompetencyUnit({ ...dto, tenant_id: tenantId } as unknown as Prisma.competency_unitsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List competency units' })
  findAllCompetencyUnits(@Req() req: Request, @Query() query: CompetencyUnitsQueryDto) {
    return this.tvetService.findAllCompetencyUnits(req.user?.tenant_id ?? '', query);
  }

  @Get('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get competency unit by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findCompetencyUnit(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.findCompetencyUnitById(id, req.user?.tenant_id ?? '');
  }

  @Patch('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a competency unit' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateCompetencyUnit(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCompetencyUnitDto, @Req() req: Request) {
    return this.tvetService.updateCompetencyUnit(id, req.user?.tenant_id ?? '', dto as unknown as Prisma.competency_unitsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('competency-units/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a competency unit' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteCompetencyUnit(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.deleteCompetencyUnit(id, req.user?.tenant_id ?? '');
  }

  // ========== COMPETENCY ASSESSMENTS ==========
  @Post('assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a competency assessment' })
  createAssessment(@Body() dto: CreateCompetencyAssessmentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const assessorId = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createCompetencyAssessment({ ...dto, tenant_id: tenantId, assessor_id: assessorId } as unknown as Prisma.competency_assessmentsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('assessments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List competency assessments' })
  findAssessments(@Req() req: Request, @Query() query: AssessmentsQueryDto) {
    return this.tvetService.findCompetencyAssessments(req.user?.tenant_id ?? '', {
      ...query,
      fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
      toDate: query.toDate ? new Date(query.toDate) : undefined,
    });
  }

  @Patch('assessments/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a competency assessment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateAssessment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCompetencyAssessmentDto, @Req() req: Request) {
    return this.tvetService.updateCompetencyAssessment(id, dto as unknown as Prisma.competency_assessmentsUncheckedUpdateInput, req.user?.tenant_id ?? ''); // DTO→Prisma type bridge
  }

  @Delete('assessments/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a competency assessment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteAssessment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.deleteCompetencyAssessment(id, req.user?.tenant_id ?? '');
  }

  // ========== INDUSTRY ATTACHMENTS ==========
  @Post('attachments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create an industry attachment placement' })
  createAttachment(@Body() dto: CreateAttachmentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createAttachment({ ...dto, tenant_id: tenantId } as unknown as Prisma.industry_attachmentsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('attachments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List industry attachments' })
  findAttachments(@Req() req: Request, @Query() query: AttachmentsQueryDto) {
    return this.tvetService.findAttachments(req.user?.tenant_id ?? '', {
      ...query, upcoming: query.upcoming === 'true', ongoing: query.ongoing === 'true',
    });
  }

  @Get('attachments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get attachment by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findAttachment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.findAttachmentById(id, req.user?.tenant_id ?? '');
  }

  @Patch('attachments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an attachment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateAttachment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAttachmentDto, @Req() req: Request) {
    return this.tvetService.updateAttachment(id, req.user?.tenant_id ?? '', dto as unknown as Prisma.industry_attachmentsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Post('attachments/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Approve an attachment placement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  approveAttachment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.approveAttachment(id, req.user?.tenant_id ?? '', req.user?.sub ?? '');
  }

  @Post('attachments/:id/start')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Mark an attachment as started' })
  @ApiParam({ name: 'id', format: 'uuid' })
  startAttachment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.startAttachment(id, req.user?.tenant_id ?? '');
  }

  @Post('attachments/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Complete an attachment with evaluation score' })
  @ApiParam({ name: 'id', format: 'uuid' })
  completeAttachment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CompleteAttachmentDto, @Req() req: Request) {
    return this.tvetService.completeAttachment(id, req.user?.tenant_id ?? '', dto.evaluationScore);
  }

  @Post('attachments/:id/grade')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Grade an attachment with supervisor and assessor scores' })
  @ApiParam({ name: 'id', format: 'uuid' })
  gradeAttachment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GradeAttachmentDto, @Req() req: Request) {
    return this.tvetService.gradeAttachment(id, req.user?.tenant_id ?? '', dto);
  }

  // ========== LOGBOOK ==========
  @Post('attachments/:attachmentId/logbook')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Add a logbook entry for an attachment' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  addLogbookEntry(@Param('attachmentId', ParseUUIDPipe) attachmentId: string, @Body() dto: CreateLogbookEntryDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.addLogbookEntry({ ...dto, attachment_id: attachmentId, tenant_id: tenantId } as unknown as Prisma.attachment_logbooksUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('attachments/:attachmentId/logbook')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get logbook entries for an attachment' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  findLogbookEntries(@Param('attachmentId', ParseUUIDPipe) attachmentId: string) {
    return this.tvetService.findLogbookEntries(attachmentId);
  }

  @Patch('logbook/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Update a logbook entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateLogbookEntry(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLogbookEntryDto, @Req() req: Request) {
    return this.tvetService.updateLogbookEntry(id, dto as unknown as Prisma.attachment_logbooksUncheckedUpdateInput, req.user?.tenant_id ?? ''); // DTO→Prisma type bridge
  }

  @Post('logbook/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Approve a logbook entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  approveLogbookEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.approveLogbookEntry(id, req.user?.sub ?? '', req.user?.tenant_id ?? '');
  }

  // ========== STUDENT PROGRESS ==========
  @Get('students/:studentId/progress')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get student competency progress for a program' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getStudentProgress(@Param('studentId', ParseUUIDPipe) studentId: string, @Query('programId') programId: string, @Req() req: Request) {
    return this.tvetService.getStudentCompetencyProgress(studentId, req.user?.tenant_id ?? '', programId);
  }

  // ========== STATS ==========
  @Get('stats') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get TVET statistics overview' })
  getStats(@Req() req: Request) { return this.tvetService.getTvetStats(req.user?.tenant_id ?? ''); }

  @Get('stats/principal') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get principal-level TVET stats' })
  getPrincipalStats(@Req() req: Request) { return this.tvetService.getPrincipalStats(req.user?.tenant_id ?? ''); }

  @Get('stats/liaison') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get liaison officer stats' })
  getLiaisonStats(@Req() req: Request) { return this.tvetService.getLiaisonStats(req.user?.tenant_id ?? ''); }

  @Get('stats/hod') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get HOD-level TVET stats' })
  getHodStats(@Req() req: Request) { return this.tvetService.getHodStats(req.user?.tenant_id ?? ''); }

  @Get('stats/workshop') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get workshop supervisor stats' })
  getWorkshopStats(@Req() req: Request) { return this.tvetService.getWorkshopStats(req.user?.tenant_id ?? ''); }

  @Get('stats/pass-rates') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get competency pass rates' })
  getPassRates(@Req() req: Request) { return this.tvetService.getCompetencyPassRates(req.user?.tenant_id ?? ''); }

  // ========== INSTRUCTOR ==========
  @Get('instructor/units') @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get units assigned to the current instructor' })
  getInstructorUnits(@Req() req: Request) {
    return this.tvetService.getInstructorAssignedUnits(req.user?.tenant_id ?? '', req.user?.sub ?? '');
  }

  @Get('instructor/pending-assessments') @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get pending assessment count for instructor' })
  getPendingAssessmentsCount(@Req() req: Request) {
    return this.tvetService.getPendingAssessmentsCount(req.user?.tenant_id ?? '', req.user?.sub ?? '');
  }

  @Get('instructor/trainee-count') @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get trainee count for instructor' })
  getInstructorTraineeCount(@Req() req: Request) {
    return this.tvetService.getInstructorTraineeCount(req.user?.tenant_id ?? '', req.user?.sub ?? '');
  }

  @Get('logbooks/pending-count') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get count of logbooks pending approval' })
  getPendingLogbooksCount(@Req() req: Request) {
    return this.tvetService.getPendingLogbooksCount(req.user?.tenant_id ?? '');
  }

  // ========== TRADES ==========
  @Get('trades') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER) @ApiOperation({ summary: 'List trades' })
  getTrades(@Req() req: Request) { return this.tvetService.getTrades(req.user?.tenant_id ?? ''); }

  @Get('trades/:id') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER) @ApiOperation({ summary: 'Get trade by ID' }) @ApiParam({ name: 'id', format: 'uuid' })
  getTradeById(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.getTradeById(id, req.user?.tenant_id ?? '');
  }

  @Post('trades') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a trade department' })
  createTrade(@Req() req: Request, @Body() dto: CreateTradeDto) {
    return this.tvetService.createTrade(req.user?.tenant_id ?? '', dto);
  }

  @Patch('trades/:id') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a trade' }) @ApiParam({ name: 'id', format: 'uuid' })
  updateTrade(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request, @Body() dto: UpdateTradeDto) {
    return this.tvetService.updateTrade(id, req.user?.tenant_id ?? '', dto);
  }

  @Delete('trades/:id') @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a trade' }) @ApiParam({ name: 'id', format: 'uuid' })
  deleteTrade(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.deleteTrade(id, req.user?.tenant_id ?? '');
  }

  // ========== INDUSTRY PARTNERS ==========
  @Get('partners') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER) @ApiOperation({ summary: 'List industry partners' })
  getPartners(@Req() req: Request) { return this.tvetService.getPartners(req.user?.tenant_id ?? ''); }

  @Get('partners/:id') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER) @ApiOperation({ summary: 'Get partner by ID' }) @ApiParam({ name: 'id', format: 'uuid' })
  getPartnerById(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.getPartnerById(id, req.user?.tenant_id ?? '');
  }

  @Post('partners') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Register an industry partner' })
  createPartner(@Req() req: Request, @Body() dto: CreatePartnerDto) {
    return this.tvetService.createPartner(req.user?.tenant_id ?? '', dto);
  }

  @Patch('partners/:id') @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a partner' }) @ApiParam({ name: 'id', format: 'uuid' })
  updatePartner(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request, @Body() dto: UpdatePartnerDto) {
    return this.tvetService.updatePartner(id, req.user?.tenant_id ?? '', dto);
  }

  @Delete('partners/:id') @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove a partner' }) @ApiParam({ name: 'id', format: 'uuid' })
  deletePartner(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.deletePartner(id, req.user?.tenant_id ?? '');
  }
}
