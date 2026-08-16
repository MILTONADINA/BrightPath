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
  BadRequestException,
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
} from '@nestjs/swagger';
import { Request } from 'express';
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

/**
 * BoardingWardenController — Warden Dashboard endpoints (R5-05), wired to the
 * boarding_houses / boarding_house_allocations / hostel_attendance tables.
 * tenant_id is taken from the JWT only.
 */
// Warden/matron run the boarding dashboard, so they share the read +
// attendance gates alongside admin/principal/teacher.
const WARDEN_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.WARDEN,
  UserRole.MATRON,
  UserRole.TEACHER,
] as const;

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingWardenController {
  constructor(
    private readonly service: BoardingWardenService,
    private readonly allocations: BoardingWardenAllocationsService,
  ) {}

  @Get('warden/stats')
  @Roles(...WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Warden dashboard summary stats' })
  @ApiResponse({ status: 200, description: 'Warden stats' })
  getStats(@Req() req: Request) {
    return this.service.getStats(req.user?.tenant_id ?? '');
  }

  @Get('houses')
  @Roles(...WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'List boarding houses with occupancy' })
  @ApiResponse({ status: 200, description: 'Boarding houses' })
  listHouses(@Req() req: Request) {
    return this.service.listHouses(req.user?.tenant_id ?? '');
  }

  @Get('attendance')
  @Roles(...WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'List recent hostel attendance' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Hostel attendance records' })
  listAttendance(
    @Req() req: Request,
    // DefaultValuePipe(20) covers an absent param; ParseIntPipe 400s a
    // non-numeric value instead of forwarding NaN into the raw SQL LIMIT → 500.
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.service.listAttendance(req.user?.tenant_id ?? '', limit);
  }

  @Post('attendance')
  @Roles(...WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Mark hostel attendance' })
  @ApiResponse({ status: 201, description: 'Attendance recorded' })
  markAttendance(@Body() data: MarkHostelAttendanceDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.service.markAttendance(tenantId, data);
  }

  @Get('warden/allocations')
  @Roles(...WARDEN_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'List pending boarding-house allocation requests' })
  @ApiQuery({ name: 'status', required: false, enum: ['pending'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'Pending allocation requests' })
  listAllocations(
    @Req() req: Request,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    return this.allocations.listPending(req.user?.tenant_id ?? '', {
      limit,
      after,
    });
  }

  @Post('warden/allocations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.WARDEN, UserRole.MATRON)
  @ApiOperation({ summary: 'Create a pending boarding-house allocation' })
  @ApiResponse({ status: 201, description: 'Allocation request created' })
  createAllocation(
    @Body() data: CreateBoardingAllocationDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.allocations.create(tenantId, data);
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
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.allocations.transition(id, tenantId, data.status);
  }
}
