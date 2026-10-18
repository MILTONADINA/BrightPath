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
import { Roles } from '../auth/roles.decorator';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  CreateHearingDto,
  DisciplinaryHearingsQueryDto,
  UpdateHearingDto,
  RecordHearingOutcomeDto,
} from './dto/disciplinary.dto';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class DisciplinaryHearingsController {
  constructor(private readonly disciplinaryService: DisciplinaryService) {}

  // ========== HEARINGS ==========
  @Post('hearings')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Schedule a disciplinary hearing' })
  @ApiResponse({ status: 201, description: 'Hearing scheduled' })
  scheduleHearing(@Body() data: CreateHearingDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.scheduleHearing({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('hearings')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'List disciplinary hearings' })
  @ApiResponse({ status: 200, description: 'List of hearings' })
  findHearings(
    @Req() req: Request,
    @Query() query: DisciplinaryHearingsQueryDto = {},
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.findHearings(tenantId, {
      incidentId: query.incidentId,
      studentId: query.studentId,
      status: query.status,
      upcoming: query.upcoming ?? false,
      ...(query.page !== undefined ? { page: query.page } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
  }

  @Patch('hearings/:id')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Update a hearing' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Hearing updated' })
  updateHearing(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateHearingDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.updateHearing(id, tenantId, data);
  }

  @Post('hearings/:id/outcome')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Record hearing outcome' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Outcome recorded' })
  recordHearingOutcome(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RecordHearingOutcomeDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.disciplinaryService.recordHearingOutcome(id, tenantId, data);
  }
}
