import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import { TimetableVersionPolicyDto } from './dto/timetable-version.dto';
import { TimetableVersionPolicyViewDto } from './dto/timetable-version-policy-view.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import { TimetableVersionApi } from './timetable-version-api.decorator';
import { TimetableVersionPolicyService } from './timetable-version-policy.service';

/** School scheduling policy versions (LB-07): no default, append-only. */
@TimetableVersionApi()
@Controller('timetables/policies')
export class TimetableVersionPolicyController {
  constructor(private readonly policies: TimetableVersionPolicyService) {}

  @Post()
  @RequireTimetableCapability(TIMETABLE_CAPABILITY.POLICY)
  @ApiOperation({
    summary: 'Append a timetable policy version (idempotent by intent_id)',
  })
  @ApiOkResponse({ type: TimetableVersionPolicyDto })
  create(
    @Req() req: RoleScopedRequest,
    @Body() dto: TimetableVersionPolicyDto,
  ) {
    return this.policies.create(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Get('current')
  @RequireTimetableCapability(TIMETABLE_CAPABILITY.POLICY)
  @ApiOperation({
    summary:
      'The latest policy version; 409 TIMETABLE.POLICY_NOT_CONFIGURED when none',
  })
  @ApiOkResponse({ type: TimetableVersionPolicyViewDto })
  current(
    @Req() req: RoleScopedRequest,
  ): Promise<TimetableVersionPolicyViewDto> {
    return this.policies.current(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
    );
  }
}
