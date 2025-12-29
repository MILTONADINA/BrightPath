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
import { DisciplinaryService } from './disciplinary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  // ========== INCIDENTS ==========
  @Post('incidents')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createIncident(
    @Body() data: Prisma.behavior_incidentsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const reportedBy = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.disciplinaryService.createIncident({
      ...data,
      tenant_id: tenantId,
      reported_by: reportedBy,
    });
  }

  @Get('incidents')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  findIncident(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.findIncidentById(id, tenantId);
  }

  @Patch('incidents/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateIncident(
    @Param('id') id: string,
    @Body() data: Prisma.behavior_incidentsUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.updateIncident(id, tenantId, data);
  }

  @Delete('incidents/:id')
  @Roles(UserRole.ADMIN)
  deleteIncident(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.deleteIncident(id, tenantId);
  }

  // ========== ACTIONS ==========
  @Post('actions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createAction(
    @Body() data: Prisma.discipline_actionsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const assignedBy = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.disciplinaryService.createAction({
      ...data,
      tenant_id: tenantId,
      assigned_by: assignedBy,
    });
  }

  @Patch('actions/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateAction(
    @Param('id') id: string,
    @Body() data: Prisma.discipline_actionsUncheckedUpdateInput,
  ) {
    return this.disciplinaryService.updateAction(id, data);
  }

  @Post('actions/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  completeAction(
    @Param('id') id: string,
    @Body() data: { notes?: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.completeAction(id, tenantId, data.notes);
  }

  // ========== HEARINGS ==========
  @Post('hearings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  scheduleHearing(
    @Body() data: Prisma.disciplinary_hearingsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.disciplinaryService.scheduleHearing({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('hearings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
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
  updateHearing(
    @Param('id') id: string,
    @Body() data: Prisma.disciplinary_hearingsUncheckedUpdateInput,
  ) {
    return this.disciplinaryService.updateHearing(id, data);
  }

  @Post('hearings/:id/outcome')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  recordHearingOutcome(
    @Param('id') id: string,
    @Body()
    data: { decision: string; notes: string; sanctionRecommended?: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.recordHearingOutcome(id, tenantId, data);
  }

  // ========== SANCTIONS ==========
  @Post('sanctions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createSanction(
    @Body() data: Prisma.disciplinary_sanctionsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const imposedBy = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.disciplinaryService.createSanction({
      ...data,
      tenant_id: tenantId,
      imposed_by: imposedBy,
    });
  }

  @Get('sanctions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  updateSanction(
    @Param('id') id: string,
    @Body() data: Prisma.disciplinary_sanctionsUncheckedUpdateInput,
  ) {
    return this.disciplinaryService.updateSanction(id, data);
  }

  @Post('sanctions/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  completeSanction(
    @Param('id') id: string,
    @Body() data: { notes?: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.disciplinaryService.completeSanction(id, tenantId, data.notes);
  }

  // ========== COUNSELING ==========
  @Post('counseling')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createCounselingSession(
    @Body() data: Prisma.counseling_sessionsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const counselorId = req.user?.sub ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.disciplinaryService.createCounselingSession({
      ...data,
      tenant_id: tenantId,
      counselor_id: counselorId,
    });
  }

  @Get('counseling')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  updateCounselingSession(
    @Param('id') id: string,
    @Body() data: Prisma.counseling_sessionsUncheckedUpdateInput,
  ) {
    return this.disciplinaryService.updateCounselingSession(id, data);
  }

  // ========== SUMMARIES & STATS ==========
  @Get('students/:studentId/summary')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getStudentBehaviorSummary(
    @Param('studentId') studentId: string,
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
