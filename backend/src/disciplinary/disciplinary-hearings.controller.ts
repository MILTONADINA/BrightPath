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
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  CreateHearingDto,
  DisciplinaryHearingsQueryDto,
  UpdateHearingDto,
  RecordHearingOutcomeDto,
} from './dto/disciplinary.dto';
import { disciplineActorOf } from './disciplinary-sanction-update.helper';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct/conduct-throttle';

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
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Schedule a disciplinary hearing' })
  @ApiResponse({ status: 201, description: 'Hearing scheduled' })
  scheduleHearing(@Body() data: CreateHearingDto, @Req() req: Request) {
    // FR-003: scheduled `pending`; the decision moves only via the outcome.
    return this.disciplinaryService.scheduleHearing(
      disciplineActorOf(req),
      data,
    );
  }

  @Get('hearings')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({ summary: 'List disciplinary hearings' })
  @ApiResponse({ status: 200, description: 'List of hearings' })
  findHearings(
    @Req() req: Request,
    @Query() query: DisciplinaryHearingsQueryDto = {},
  ) {
    return this.disciplinaryService.findHearings(disciplineActorOf(req), {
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
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Update a hearing' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Hearing updated' })
  @ApiResponse({ status: 404, description: 'Hearing not found' })
  @ApiResponse({ status: 409, description: 'Hearing is finalized' })
  updateHearing(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateHearingDto,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.updateHearing(
      id,
      disciplineActorOf(req),
      data,
    );
  }

  @Post('hearings/:id/outcome')
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({ summary: 'Record hearing outcome' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Outcome recorded' })
  @ApiResponse({ status: 404, description: 'Hearing not found' })
  recordHearingOutcome(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RecordHearingOutcomeDto,
    @Req() req: Request,
  ) {
    return this.disciplinaryService.recordHearingOutcome(
      id,
      disciplineActorOf(req),
      data,
    );
  }
}
