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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { DisciplinaryService } from './disciplinary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateIncidentDto,
  UpdateIncidentDto,
  CreateActionDto,
  UpdateActionDto,
  CompleteActionDto,
  CreateHearingDto,
  UpdateHearingDto,
  RecordHearingOutcomeDto,
  CreateSanctionDto,
  UpdateSanctionDto,
  CompleteSanctionDto,
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  // ========== INCIDENTS ==========
  @ApiOperation({ summary: 'Create disciplinary incident' })
  @ApiResponse({ status: 201, description: 'Create disciplinary incident' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('incidents')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a behavior incident' })
  @ApiResponse({ status: 201, description: 'Incident created' })
  createIncident(
    @Body() data: CreateIncidentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const reportedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.createIncident({
      ...data,
      tenant_id: tenantId,
      reported_by: reportedBy,
    });
  }

  @Get('incidents')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all incidents' })
  @ApiResponse({ status: 200, description: 'List of incidents' })
  findAllIncidents(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('severity') severity?: string,
    @Query('status') status?: string,
    @Query('incidentType') incidentType?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findAllIncidents(tenantId, {
      studentId,
      severity,
      status,
      incidentType,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Get('incidents/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get incident by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident details' })
  findIncident(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findIncidentById(id, tenantId);
  }

  @Patch('incidents/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident updated' })
  updateIncident(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateIncidentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateIncident(id, tenantId, data);
  }

  @Delete('incidents/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident deleted' })
  deleteIncident(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.deleteIncident(id, tenantId);
  }

  // ========== ACTIONS ==========
  @Post('actions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a discipline action' })
  @ApiResponse({ status: 201, description: 'Action created' })
  createAction(
    @Body() data: CreateActionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const assignedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.createAction({
      ...data,
      tenant_id: tenantId,
      assigned_by: assignedBy,
    });
  }

  @Patch('actions/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a discipline action' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action updated' })
  updateAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateActionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateAction(id, tenantId, data);
  }

  @Post('actions/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Mark a discipline action as complete' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Action completed' })
  completeAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteActionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.completeAction(id, tenantId, data.notes);
  }

  // ========== HEARINGS ==========
  @Post('hearings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Schedule a disciplinary hearing' })
  @ApiResponse({ status: 201, description: 'Hearing scheduled' })
  scheduleHearing(
    @Body() data: CreateHearingDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.scheduleHearing({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('hearings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List disciplinary hearings' })
  @ApiResponse({ status: 200, description: 'List of hearings' })
  findHearings(
    @Req() req: Request,
    @Query('incidentId') incidentId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
    @Query('upcoming') upcoming?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findHearings(tenantId, {
      incidentId,
      studentId,
      status,
      upcoming: upcoming === 'true',
    });
  }

  @Patch('hearings/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a hearing' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Hearing updated' })
  updateHearing(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateHearingDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateHearing(id, tenantId, data);
  }

  @Post('hearings/:id/outcome')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record hearing outcome' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Outcome recorded' })
  recordHearingOutcome(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RecordHearingOutcomeDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.recordHearingOutcome(id, tenantId, data);
  }

  // ========== SANCTIONS ==========
  @Post('sanctions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a sanction' })
  @ApiResponse({ status: 201, description: 'Sanction created' })
  createSanction(
    @Body() data: CreateSanctionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const imposedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.createSanction({
      ...data,
      tenant_id: tenantId,
      imposed_by: imposedBy,
    });
  }

  @Get('sanctions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List sanctions' })
  @ApiResponse({ status: 200, description: 'List of sanctions' })
  findSanctions(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('incidentId') incidentId?: string,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('active') active?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findSanctions(tenantId, {
      studentId,
      incidentId,
      type,
      status,
      active: active === 'true',
    });
  }

  @Patch('sanctions/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a sanction' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sanction updated' })
  updateSanction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateSanctionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateSanction(id, tenantId, data);
  }

  @Post('sanctions/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Complete a sanction' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Sanction completed' })
  completeSanction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CompleteSanctionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.completeSanction(id, tenantId, data.notes);
  }

  // ========== COUNSELING ==========
  @Post('counseling')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a counseling session' })
  @ApiResponse({ status: 201, description: 'Counseling session created' })
  createCounselingSession(
    @Body() data: CreateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const counselorId = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.disciplinaryService.createCounselingSession({
      ...data,
      tenant_id: tenantId,
      counselor_id: counselorId,
    });
  }

  @Get('counseling')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List counseling sessions' })
  @ApiResponse({ status: 200, description: 'List of counseling sessions' })
  findCounselingSessions(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('counselorId') counselorId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findCounselingSessions(tenantId, {
      studentId,
      counselorId,
      type,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Patch('counseling/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a counseling session' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Counseling session updated' })
  updateCounselingSession(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCounselingSessionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateCounselingSession(id, tenantId, data);
  }

  // ========== SUMMARIES & STATS ==========
  @Get('students/:studentId/summary')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get student behavior summary' })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student behavior summary' })
  getStudentBehaviorSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.getStudentBehaviorSummary(
      studentId,
      tenantId,
    );
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get disciplinary statistics' })
  @ApiResponse({ status: 200, description: 'Disciplinary statistics' })
  getStats(
    @Req() req: Request,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const dateRange =
      fromDate && toDate
        ? { from: new Date(fromDate), to: new Date(toDate) }
        : undefined;
    return this.disciplinaryService.getDisciplinaryStats(tenantId, dateRange);
  }
}
