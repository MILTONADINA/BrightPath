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
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BoardingWardenService } from './boarding-warden.service';
import { BoardingWardenAllocationsService } from './boarding-warden-allocations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  MarkHostelAttendanceDto,
  CreateBoardingAllocationDto,
  UpdateBoardingAllocationStatusDto,
} from './dto/warden.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { BOARDING_WARDEN_DASHBOARD_ROLES } from './boarding-welfare.access';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingWardenController {
  constructor(
    private readonly service: BoardingWardenService,
    private readonly allocations: BoardingWardenAllocationsService,
  ) {}
  @Get('warden/stats')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Warden dashboard summary stats' })
  @ApiResponse({ status: 200, description: 'Warden stats' })
  getStats(@Req() req: BoardingRequest) {
    return this.service.getStats(
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }
  @Get('houses')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'List boarding houses with occupancy' })
  @ApiResponse({ status: 200, description: 'Boarding houses' })
  listHouses(@Req() req: BoardingRequest) {
    return this.service.listHouses(
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }
  @Get('attendance')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'List recent hostel attendance' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Hostel attendance records' })
  listAttendance(
    @Req() req: BoardingRequest,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.service.listAttendance(
      requireTenantId(req.user?.tenant_id),
      limit,
      boardingRequestScope(req),
    );
  }
  @Post('attendance')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Mark hostel attendance' })
  @ApiResponse({ status: 201, description: 'Attendance recorded' })
  markAttendance(
    @Body() data: MarkHostelAttendanceDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.markAttendance(
      tenantId,
      data,
      boardingRequestScope(req),
    );
  }
  @Get('warden/allocations')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'List pending boarding-house allocation requests' })
  @ApiQuery({ name: 'status', required: false, enum: ['pending'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'Pending allocation requests' })
  listAllocations(
    @Req() req: BoardingRequest,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    return this.allocations.listPending(
      requireTenantId(req.user?.tenant_id),
      { limit, after },
      boardingRequestScope(req),
    );
  }
  @Post('warden/allocations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.WARDEN, UserRole.MATRON)
  @ApiOperation({ summary: 'Create a pending boarding-house allocation' })
  @ApiResponse({ status: 201, description: 'Allocation request created' })
  createAllocation(
    @Body() data: CreateBoardingAllocationDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.allocations.create(tenantId, data, boardingRequestScope(req));
  }
  @Patch('warden/allocations/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.WARDEN, UserRole.MATRON)
  @ApiOperation({ summary: 'Approve or reject a pending boarding allocation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Allocation status updated' })
  @ApiResponse({ status: 404, description: 'Allocation not found' })
  transitionAllocation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateBoardingAllocationStatusDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.allocations.transition(
      id,
      tenantId,
      data.status,
      boardingRequestScope(req),
    );
  }
}
