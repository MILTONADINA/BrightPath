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
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { DisciplinaryService } from './disciplinary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from './disciplinary-access';
import {
  DisciplinaryIncidentsQueryDto,
  UpdateIncidentDto,
} from './dto/disciplinary.dto';
import { toValidDate } from '../common/date-query.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { disciplineActorOf } from './disciplinary-sanction-update.helper';
import {
  CONDUCT_INTAKE_THROTTLE,
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct/conduct-throttle';

/**
 * Legacy incident routes (feature 60). The pass-through create and
 * DELETE /disciplinary/incidents/:id are retired: there is ONE intake path,
 * POST /disciplinary/allegations, and conduct history is never deleted. Reads
 * and the descriptive-field edit are predicated on tenant AND school leaf in
 * the service (FR-020); status is not client-settable (FR-003).
 */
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
  @Throttle(CONDUCT_INTAKE_THROTTLE)
  @ApiOperation({
    summary:
      'RETIRED: record conduct reports at POST /disciplinary/allegations',
    deprecated: true,
  })
  @ApiResponse({
    status: 410,
    description:
      'CONDUCT.INTAKE.LEGACY_RETIRED: use POST /disciplinary/allegations',
  })
  createIncident(): never {
    // One intake path: the legacy body cannot carry the provenance, policy and
    // intent fields the allegation intake requires, so it is refused before any
    // read or effect rather than translated with guessed values.
    throw new DomainException(
      ErrorCode.CONDUCT_INTAKE_LEGACY_RETIRED,
      'Legacy incident intake is retired; record a conduct allegation instead',
      { replacement: 'POST /disciplinary/allegations' },
    );
  }

  @Get('incidents')
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({ summary: 'List incidents in the caller schools' })
  @ApiResponse({ status: 200, description: 'Paginated incidents (max 100)' })
  findAllIncidents(
    @Req() req: Request,
    @Query() query: DisciplinaryIncidentsQueryDto = {},
  ) {
    return this.disciplinaryService.findAllIncidents(disciplineActorOf(req), {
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
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({ summary: 'Get incident by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident details' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  findIncident(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.disciplinaryService.findIncidentById(
      id,
      disciplineActorOf(req),
    );
  }

  @Patch('incidents/:id')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Edit the descriptive fields of an incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Incident updated' })
  @ApiResponse({ status: 400, description: 'status/finding/tenant field sent' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  updateIncident(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateIncidentDto,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.updateIncident(
      id,
      disciplineActorOf(req),
      data,
    );
  }
}
