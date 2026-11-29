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
import { TimetableVersionWithdrawDto } from './dto/timetable-version.dto';
import { TimetableWithdrawalViewDto } from './dto/timetable-version-transition-response.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import {
  TimetableMutationThrottle,
  TimetableVersionApi,
} from './timetable-version-api.decorator';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';

/**
 * Withdraw operation (BP-TIMETABLE-WITHDRAW-001): records an immutable withdrawal fact
 * and keeps the draft. It cannot publish or supersede; that needs the publish capability.
 */
@TimetableVersionApi()
@Controller('timetables/versions')
@RequireTimetableCapability(TIMETABLE_CAPABILITY.WITHDRAW)
export class TimetableVersionWithdrawController {
  constructor(private readonly withdrawals: TimetableVersionWithdrawService) {}

  @Post(':id/withdraw')
  @TimetableMutationThrottle()
  @ApiOperation({
    summary:
      'Withdraw the current published version at an effective time with notice (idempotent by intent_id)',
  })
  // POST without @HttpCode: Nest sends 201, so 201 is what is documented.
  @ApiCreatedResponse({
    type: TimetableWithdrawalViewDto,
    description: 'The withdrawal fact; the draft is retained',
  })
  @ApiResponse({
    status: 409,
    description: 'TIMETABLE.NOT_PUBLISHED or TIMETABLE.VERSION_CONFLICT',
  })
  @ApiResponse({
    status: 422,
    description: 'TIMETABLE.VALIDATION_FAILED (notice_too_short)',
  })
  withdraw(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TimetableVersionWithdrawDto,
  ) {
    return this.withdrawals.withdraw(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }
}
