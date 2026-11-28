import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BOARDING_WELFARE_READ_ROLES } from './boarding-welfare.access';
import { RecordDepartureDto, RecordReturnDto } from './dto/boarding.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { BoardingDepartureView } from './dto/boarding-custody-response.dto';
import { LeaveRequestResponseDto } from './dto/boarding-leave-response.dto';

/** Custody transitions at the gate (BP-BOARDING-DEPART-001). Approval never implies departure. */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingExeatCustodyController {
  constructor(private readonly exeat: BoardingExeatService) {}

  @Post('departures')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Record the actual departure of a learner on an approved leave (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingDepartureView,
    description: 'Departure recorded',
  })
  @ApiConflictResponse({
    description:
      'TRANSITION_OUT_OF_ORDER, ALREADY_DEPARTED, INTENT_CONFLICT or CUSTODY_CHANGED',
  })
  recordDeparture(
    @Body() data: RecordDepartureDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.exeat.recordDeparture(
      data.leave_id,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }

  @Post('returns')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'Record the observed return of a departed learner (idempotent by intent_id; the arrival time is observed, not expected)',
  })
  @ApiResponse({
    status: 200,
    type: LeaveRequestResponseDto,
    description: 'Return recorded',
  })
  @ApiConflictResponse({
    description:
      'TRANSITION_OUT_OF_ORDER or ALREADY_RETURNED; the discrepancy is kept for reconciliation',
  })
  recordExeatReturn(
    @Body() data: RecordReturnDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.exeat.recordExeatReturn(
      data.leave_id,
      tenantId,
      actorId,
      data,
      boardingRequestScope(req),
    );
  }
}
