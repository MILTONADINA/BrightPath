import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { BOARDING_WARDEN_DASHBOARD_ROLES } from './boarding-welfare.access';
import { BoardingApiController } from './boarding-api-controller.decorator';
import { RecordOccupancyDto } from './dto/boarding-occupancy.dto';
import { recordOccupancy } from './boarding-occupancy.helper';
import { listDormitoryOccupancy } from './boarding-occupancy-list.helper';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  BoardingOccupancyObservationView,
  BoardingOccupancyPageView,
} from './dto/boarding-residence-response.dto';

/** BP-BOARDING-OCCUPANCY-001: physical occupancy, separate from placement and leave. */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingOccupancyController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('occupancy-observations')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Record a physical occupancy observation (idempotent by intent_id; contradictions are UNCERTAIN_STATE)',
  })
  @ApiResponse({
    status: 201,
    type: BoardingOccupancyObservationView,
    description: 'Observation recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'INTENT_CONFLICT or UNCERTAIN_STATE',
  })
  record(@Body() data: RecordOccupancyDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return recordOccupancy(
      this.prisma,
      tenantId,
      boardingRequestScope(req),
      actorId,
      data,
    );
  }

  @Get('dormitories/:id/occupancy')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Latest physical observation per placed learner; no observation is NOT_RECORDED',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: BoardingOccupancyPageView,
    description: 'Occupancy page',
  })
  @ApiResponse({ status: 404, description: 'Dormitory not in actor scope' })
  occupancy(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CursorListQueryDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return listDormitoryOccupancy(
      this.prisma,
      tenantId,
      id,
      { limit: query.limit, after: query.after },
      boardingRequestScope(req),
    );
  }
}
