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
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { AlumniEventOpsRefusals } from './alumni-event-route-merge.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AlumniEventCapabilityGuard,
  AlumniEventDenyAsNotFound,
  RequiresAlumniEventCapability,
} from './alumni-event-capability.guard';
import { AlumniEventModelService } from './alumni-event-model.service';
import * as routes from './alumni-event-operations-routes.helper';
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
import * as docs from './alumni-event-operations.swagger';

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
  @AdmitsSchoolGrant('alumni.event.operate')
  @HttpCode(HttpStatus.CREATED)
  @AlumniEventOpsRefusals({
    medium: { limit: 30, ttl: 10000 },
    long: { limit: 120, ttl: 60_000 },
  })
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation(docs.CHECK_IN_OPERATION)
  @ApiConflictResponse(docs.CHECK_IN_CONFLICT)
  @ApiResponse(docs.CHECK_IN_RESPONSE)
  checkIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventCheckInDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.recordCheckInRoute(this.model.deps, id, body, req);
  }

  @Post('check-ins/:id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation(docs.CORRECT_OPERATION)
  @ApiCreatedResponse({ type: AlumniEventModelCheckInResponseDto })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventCheckInCorrectionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelCheckInResponseDto> {
    return routes.correctCheckInRoute(this.model.deps, id, body, req);
  }

  @Post('events/:id/attendance-decisions')
  @AdmitsSchoolGrant('alumni.event.attendance')
  @HttpCode(HttpStatus.CREATED)
  @AlumniEventOpsRefusals({ long: { limit: 60, ttl: 60_000 } })
  @RequiresAlumniEventCapability('alumni.event.attendance')
  @ApiOperation(docs.DECIDE_OPERATION)
  @ApiCreatedResponse({ type: AlumniEventModelAttendanceDecisionResponseDto })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventAttendanceDecisionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelAttendanceDecisionResponseDto> {
    return routes.decideAttendanceRoute(this.model.deps, id, body, req);
  }

  @Get('events/:id/operations-view')
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation(docs.OPERATIONS_VIEW_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelOperationsViewResponseDto })
  operationsView(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AlumniEventModelPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelOperationsViewResponseDto> {
    return routes.operationsViewRoute(this.model.deps, id, query, req);
  }

  @Post('reservations/:id/accommodation')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.accommodation.record')
  @ApiOperation(docs.ACCOMMODATION_OPERATION)
  @ApiCreatedResponse({ type: AlumniEventModelAccommodationResponseDto })
  accommodation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventAccommodationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelAccommodationResponseDto> {
    return routes.recordAccommodationRoute(this.model.deps, id, body, req);
  }

  @Get('reservations/:id/accommodation-basis')
  @AlumniEventDenyAsNotFound()
  @RequiresAlumniEventCapability('alumni.event.accommodation.basis.read')
  @ApiOperation(docs.BASIS_OPERATION)
  @ApiNotFoundResponse(docs.BASIS_NOT_FOUND)
  @ApiResponse(docs.BASIS_RESPONSE)
  basis(@Param('id', ParseUUIDPipe) id: string, @Req() req: RoleScopedRequest) {
    return routes.readAccommodationBasisRoute(this.model.deps, id, req);
  }
}
