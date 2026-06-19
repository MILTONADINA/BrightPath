import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { BoardingWardenService } from './boarding-warden.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { MarkHostelAttendanceDto } from './dto/warden.dto';

/**
 * BoardingWardenController — Warden Dashboard endpoints (R5-05), wired to the
 * boarding_houses / boarding_house_allocations / hostel_attendance tables.
 * tenant_id is taken from the JWT only.
 */
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingWardenController {
  constructor(private readonly service: BoardingWardenService) {}

  @Get('warden/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Warden dashboard summary stats' })
  @ApiResponse({ status: 200, description: 'Warden stats' })
  getStats(@Req() req: Request) {
    return this.service.getStats(req.user?.tenant_id ?? '');
  }

  @Get('houses')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List boarding houses with occupancy' })
  @ApiResponse({ status: 200, description: 'Boarding houses' })
  listHouses(@Req() req: Request) {
    return this.service.listHouses(req.user?.tenant_id ?? '');
  }

  @Get('attendance')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List recent hostel attendance' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Hostel attendance records' })
  listAttendance(@Req() req: Request, @Query('limit') limit?: string) {
    return this.service.listAttendance(
      req.user?.tenant_id ?? '',
      limit ? Number(limit) : undefined,
    );
  }

  @Post('attendance')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Mark hostel attendance' })
  @ApiResponse({ status: 201, description: 'Attendance recorded' })
  markAttendance(@Body() data: MarkHostelAttendanceDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.service.markAttendance(tenantId, data);
  }
}
