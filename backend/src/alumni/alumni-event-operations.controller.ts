import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { AlumniEventOpsRefusals } from './alumni-event-route-merge.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AlumniEventCapabilityGuard,
  AlumniEventDenyAsNotFound,
  RequiresAlumniEventCapability,
} from './alumni-event-capability.guard';
import {
  correctCheckIn,
  decideAttendance,
  recordCheckIn,
} from './alumni-checkin.helper';
import { alumniEventContext } from './alumni-event-model.helper';
import { AlumniEventModelService } from './alumni-event-model.service';
import {
  eventOperationsView,
  readAccommodationBasis,
  recordAccommodation,
} from './alumni-event-projection.helper';
import {
  AlumniEventAccommodationDto,
  AlumniEventAttendanceDecisionDto,
  AlumniEventCheckInCorrectionDto,
  AlumniEventCheckInDto,
  AlumniEventModelPageQueryDto,
} from './dto/alumni-event-model.dto';
import {
  AlumniEventModelAccommodationResponseDto,
  AlumniEventModelAttendanceDecisionResponseDto,
  AlumniEventModelCheckInResponseDto,
  AlumniEventModelOperationsViewResponseDto,
} from './dto/alumni-event-model-response.dto';

/** BPB-ALUMNI-EVENT-MODEL FR-009 and FR-011: check-in, attendance and operator projections. */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('alumni')
@UseGuards(SupabaseGuard, AlumniEventCapabilityGuard)
export class AlumniEventOperationsController {
  constructor(private readonly model: AlumniEventModelService) {}

  @Post('events/:id/check-ins')
  @HttpCode(HttpStatus.CREATED)
  @AlumniEventOpsRefusals({ medium: { limit: 30, ttl: 10000 }, long: { limit: 120, ttl: 60_000 } })
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation({ summary: 'Record check-in evidence for the exact published version' })
  @ApiConflictResponse({ description: 'Wrong event version or evidence already recorded' })
  @ApiResponse({ status: 201, description: 'Created' })
  checkIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventCheckInDto,
    @Req() req: RoleScopedRequest,
  ) {
    return recordCheckIn(this.model.deps, alumniEventContext(req), id, body);
  }

  @Post('check-ins/:id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation({ summary: 'Append a correction; the original evidence is retained' })
  @ApiCreatedResponse({ type: AlumniEventModelCheckInResponseDto })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventCheckInCorrectionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelCheckInResponseDto> {
    return correctCheckIn(this.model.deps, alumniEventContext(req), id, body);
  }

  @Post('events/:id/attendance-decisions')
  @HttpCode(HttpStatus.CREATED)
  @AlumniEventOpsRefusals({ long: { limit: 60, ttl: 60_000 } })
  @RequiresAlumniEventCapability('alumni.event.attendance')
  @ApiOperation({ summary: 'Reasoned, versioned attendance decision from evidence (CAS)' })
  @ApiCreatedResponse({ type: AlumniEventModelAttendanceDecisionResponseDto })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventAttendanceDecisionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelAttendanceDecisionResponseDto> {
    return decideAttendance(this.model.deps, alumniEventContext(req), id, body);
  }

  @Get('events/:id/operations-view')
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation({ summary: 'Minimum registration/accommodation projection for operators' })
  @ApiOkResponse({ type: AlumniEventModelOperationsViewResponseDto })
  operationsView(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AlumniEventModelPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelOperationsViewResponseDto> {
    return eventOperationsView(this.model.deps, alumniEventContext(req), id, query);
  }

  @Post('reservations/:id/accommodation')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.accommodation.record')
  @ApiOperation({ summary: 'Record an operational adjustment; the basis goes to the restricted partition' })
  @ApiCreatedResponse({ type: AlumniEventModelAccommodationResponseDto })
  accommodation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventAccommodationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelAccommodationResponseDto> {
    return recordAccommodation(this.model.deps, alumniEventContext(req), id, body);
  }

  @Get('reservations/:id/accommodation-basis')
  @AlumniEventDenyAsNotFound()
  @RequiresAlumniEventCapability('alumni.event.accommodation.basis.read')
  @ApiOperation({ summary: 'Read the protected basis (restricted capability; audited per read)' })
  @ApiNotFoundResponse({ description: 'Not found, or the restricted capability is absent' })
  @ApiResponse({ status: 200, description: 'OK' })
  basis(@Param('id', ParseUUIDPipe) id: string, @Req() req: RoleScopedRequest) {
    return readAccommodationBasis(this.model.deps, alumniEventContext(req), id);
  }
}
