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
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { DisciplinaryService } from './disciplinary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from './disciplinary-access';
import {
  DisciplinaryCreateIncidentDto,
  DisciplinaryIncidentsQueryDto,
  UpdateIncidentDto,
} from './dto/disciplinary.dto';
import { toValidDate } from '../common/date-query.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  // ========== INCIDENTS ==========
  @Post('incidents')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Create a behavior incident' })
  @ApiResponse({ status: 201, description: 'Incident created' })
  createIncident(
    @Body() data: DisciplinaryCreateIncidentDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const reportedBy = requireActorId(req.user?.sub);
    return this.disciplinaryService.createIncident({
      ...data,
      tenant_id: tenantId,
      reported_by: reportedBy,
      // FR-001: a legacy intake is an allegation; the client cannot set status.
      status: 'allegation',
    });
  }

  @Get('incidents')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'List all incidents' })
  @ApiResponse({ status: 200, description: 'List of incidents' })
  findAllIncidents(
    @Req() req: Request,
    @Query() query: DisciplinaryIncidentsQueryDto = {},
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.findAllIncidents(tenantId, {
      studentId: query.studentId,
      severity: query.severity,
      status: query.status,
      incidentType: query.incidentType,
      fromDate: toValidDate(query.fromDate, 'fromDate'),
      toDate: toValidDate(query.toDate, 'toDate'),
      ...(query.page !== undefined ? { page: query.page } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Get('incidents/:id')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Get incident by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident details' })
  findIncident(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.findIncidentById(id, tenantId);
  }

  @Patch('incidents/:id')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Update an incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident updated' })
  updateIncident(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateIncidentDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.updateIncident(id, tenantId, data);
  }

  @Delete('incidents/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident deleted' })
  deleteIncident(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.deleteIncident(id, tenantId);
  }
}
