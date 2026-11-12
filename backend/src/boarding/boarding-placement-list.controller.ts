import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { BOARDING_WARDEN_DASHBOARD_ROLES } from './boarding-welfare.access';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { listBoardingPlacements } from './boarding-placement-list.helper';
import {
  BoardingPlacementListPageDto,
  BoardingPlacementListQueryDto,
} from './dto/placement-list.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * GET /boarding/placements (BP-BOARDING-PLACE-001, US-06.2 / FR-002). Kept
 * apart from the placement write controller so each stays under its cap.
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingPlacementListController {
  constructor(private readonly prisma: PrismaService) {}

  // The role list only resolves the actor's school scope; the BOARDING_PLACE
  // or BOARDING_OCCUPANCY grant for a dormitory decides what is listed. A
  // role label alone lists nothing (deny by default).
  @Get('placements')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'List placements (history included) for the dormitories the caller holds a placement or occupancy grant for; minimized fields; physical_state is always NOT_RECORDED',
  })
  @ApiOkResponse({
    description: 'Placement page (data, meta.nextCursor)',
    type: BoardingPlacementListPageDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid limit or pagination cursor' })
  @ApiNotFoundResponse({
    description: 'dormitory_id is not one of the caller assignments',
  })
  listPlacements(
    @Query() query: BoardingPlacementListQueryDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return listBoardingPlacements(
      this.prisma,
      tenantId,
      actorId,
      query,
      boardingRequestScope(req),
    );
  }
}
