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
} from './dto/disciplinary.dto';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  // ========== INCIDENTS ==========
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
}
