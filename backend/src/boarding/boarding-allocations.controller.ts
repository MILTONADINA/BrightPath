import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import { ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PlacementRoomSchoolGuard } from './placement-room-school.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  EndAllocationDto,
  UpdateAllocationStatusDto,
} from './dto/boarding.dto';
import { BOARDING_WELFARE_READ_ROLES } from './boarding-welfare.access';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingAllocationsController {
  constructor(private readonly boardingService: BoardingService) {}

  @Post('allocations/:id/end')
  // The same rule as POST placements/:id/end: ending takes the rule of placing.
  @SkipRoles()
  @UseGuards(PlacementRoomSchoolGuard)
  @ApiOperation({
    summary: 'End a bed allocation; requires BOARDING_PLACE for the dormitory',
  })
  @ApiResponse({
    status: 403,
    description: 'BOARDING_CAPABILITY_REQUIRED: no BOARDING_PLACE grant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Allocation ended' })
  endAllocation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: EndAllocationDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.endBedAllocation(
      id,
      tenantId,
      new Date(data.endDate),
      boardingRequestScope(req),
      requireActorId(req.user?.sub),
    );
  }

  @Patch('allocations/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.WARDEN, UserRole.MATRON)
  @ApiOperation({ summary: 'Approve or reject a pending bed allocation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Allocation status updated' })
  @ApiResponse({ status: 404, description: 'Allocation not found' })
  @ApiResponse({ status: 409, description: 'Allocation is no longer pending' })
  updateAllocationStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAllocationStatusDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.transitionAllocationStatus(
      id,
      tenantId,
      data.status,
      boardingRequestScope(req),
    );
  }

  @Get('allocations')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({ summary: 'List bed allocations with optional filters' })
  @ApiQuery({ name: 'roomId', required: false })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'List of bed allocations' })
  findAllocations(
    @Req() req: BoardingRequest,
    @Query('roomId') roomId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.findBedAllocations(
      tenantId,
      { roomId, studentId, status, search, limit, after },
      boardingRequestScope(req),
    );
  }
}
