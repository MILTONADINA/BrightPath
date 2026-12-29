import {
  Controller,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { PlacementRoomSchoolGuard } from './placement-room-school.guard';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { EndPlacementDto, PlaceLearnerDto } from './dto/boarding-placement.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { BoardingBedAllocationView } from './dto/boarding-residence-response.dto';

/**
 * The /boarding/placements contract (BP-BOARDING-PLACE-001, US-06.2). It runs
 * the same transactional write as the legacy allocations route, under the
 * placement intent and refusal codes.
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingPlacementsController {
  constructor(private readonly boardingService: BoardingService) {}

  @Post('placements')
  // BP-BOARDING-PLACE-001: no role list. The room's school admits its staff and
  // the BOARDING_PLACE capability for the dormitory decides; a role label never
  // assigns a bed.
  @SkipRoles()
  @UseGuards(PlacementRoomSchoolGuard)
  @ApiOperation({
    summary:
      'Place a learner in a bed under the school placement policy (idempotent by intent_id); requires BOARDING_PLACE for the dormitory',
  })
  @ApiResponse({
    status: 201,
    type: BoardingBedAllocationView,
    description: 'Placement recorded',
  })
  @ApiConflictResponse({
    description:
      'BED_TAKEN, CAPACITY_EXCEEDED or PLACEMENT_POLICY_NOT_CONFIGURED',
  })
  @ApiResponse({ status: 400, description: 'NOT_ELIGIBLE or BED_INVALID' })
  @ApiResponse({
    status: 403,
    description: 'BOARDING_CAPABILITY_REQUIRED: no BOARDING_PLACE grant',
  })
  placeLearner(@Body() data: PlaceLearnerDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.boardingService.allocateBed({
      studentId: data.learner_id,
      roomId: data.room_id,
      bedNumber: data.bed_number,
      startDate: new Date(data.start_date),
      placementReason: data.reason,
      safeguardingReviewNote: data.review_note,
      intentId: data.intent_id,
      tenantId,
      actorId,
      organizationScope: boardingRequestScope(req),
    });
  }

  @Post('placements/:id/end')
  // The same rule as placing: the placement room's school and BOARDING_PLACE.
  @SkipRoles()
  @UseGuards(PlacementRoomSchoolGuard)
  @ApiOperation({
    summary:
      'End a placement; its history is retained; requires BOARDING_PLACE for the dormitory',
  })
  @ApiResponse({
    status: 403,
    description: 'BOARDING_CAPABILITY_REQUIRED: no BOARDING_PLACE grant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: BoardingBedAllocationView,
    description: 'Placement ended',
  })
  endPlacement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: EndPlacementDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.endBedAllocation(
      id,
      tenantId,
      new Date(data.end_date),
      boardingRequestScope(req),
      requireActorId(req.user?.sub),
    );
  }
}
