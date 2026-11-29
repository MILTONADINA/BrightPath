import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import { TimetableVersionExceptionDto } from './dto/timetable-version.dto';
import { TimetableExceptionViewDto } from './dto/timetable-version-transition-response.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import {
  TimetableMutationThrottle,
  TimetableVersionApi,
} from './timetable-version-api.decorator';
import { TimetableVersionExceptionService } from './timetable-version-exception.service';

/** Reasoned clash exceptions, evaluated by NestJS for the accommodation reviewer. */
@TimetableVersionApi()
@Controller('timetables/versions')
@RequireTimetableCapability(TIMETABLE_CAPABILITY.EXCEPTION)
export class TimetableVersionExceptionController {
  constructor(private readonly exceptions: TimetableVersionExceptionService) {}

  @Post(':id/exceptions')
  @TimetableMutationThrottle()
  @ApiOperation({
    summary:
      'Record a reasoned clash exception on a draft (idempotent by intent_id)',
  })
  // POST without @HttpCode: Nest sends 201, so 201 is what is documented.
  @ApiCreatedResponse({
    type: TimetableExceptionViewDto,
    description: 'The recorded exception',
  })
  @ApiResponse({
    status: 409,
    description:
      'TIMETABLE.POLICY_STALE: the policy changed after the exception was drafted',
  })
  @ApiResponse({
    status: 422,
    description:
      'TIMETABLE.VALIDATION_FAILED (no_collision, exceptions_not_allowed)',
  })
  record(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TimetableVersionExceptionDto,
  ) {
    return this.exceptions.record(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }
}
