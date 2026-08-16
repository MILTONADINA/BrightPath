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
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from './disciplinary-access';
import {
  DisciplinaryCreateIncidentDto,
  UpdateIncidentDto,
} from './dto/disciplinary.dto';
import { toValidDate } from '../common/date-query.helper';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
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
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'List all incidents' })
  @ApiResponse({ status: 200, description: 'List of incidents' })
  findAllIncidents(
    @Req() req: Request,
    // uuid filter column — 400 a malformed value instead of 500ing in Prisma.
    @Query('studentId', new ParseUUIDPipe({ optional: true }))
    studentId?: string,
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
      fromDate: toValidDate(fromDate, 'fromDate'),
      toDate: toValidDate(toDate, 'toDate'),
    });
  }

  @Get('incidents/:id')
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Get incident by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident details' })
  findIncident(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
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
}
