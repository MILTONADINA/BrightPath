import {
  Controller,
  Get,
  Post,
  Patch,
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
  CreateHearingDto,
  UpdateHearingDto,
  RecordHearingOutcomeDto,
  CreateSanctionDto,
  UpdateSanctionDto,
  CompleteSanctionDto,
} from './dto/disciplinary.dto';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryHearingsController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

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
}
