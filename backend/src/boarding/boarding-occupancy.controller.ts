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
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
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
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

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
  @ApiResponse({ status: 201, description: 'Observation recorded' })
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
  @ApiQuery({ name: 'limit', required: false, description: '1 to 100' })
  @ApiQuery({ name: 'after', required: false, description: 'Cursor' })
  @ApiResponse({ status: 200, description: 'Occupancy page' })
  @ApiResponse({ status: 404, description: 'Dormitory not in actor scope' })
  occupancy(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit') limit: string | undefined,
    @Query('after') after: string | undefined,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return listDormitoryOccupancy(
      this.prisma,
      tenantId,
      id,
      { limit: limit === undefined ? undefined : Number(limit), after },
      boardingRequestScope(req),
    );
  }
}
