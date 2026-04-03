import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { LeaveService } from './leave.service';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SkipRoles } from '../../auth/skip-roles.decorator';

@ApiTags('Staff Leave')
@ApiBearerAuth('supabase-jwt')
@Controller('staff/leave')
@UseGuards(SupabaseGuard, RolesGuard)
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  @ApiOperation({ summary: 'Submit leave request' })
  @ApiResponse({ status: 201, description: 'Submit leave request' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('requests')
  @SkipRoles() // Any authenticated staff member can submit a leave request
  @ApiOperation({ summary: 'Create a leave request' })
  createRequest(@Body() createDto: CreateLeaveRequestDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (tenantId) createDto.tenant_id = tenantId;
    return this.leaveService.createRequest(createDto);
  }

  @Get('requests')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'List all leave requests' })
  findAll(@Query('status') status: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.findAll(tenantId, status as LeaveStatus);
  }

  @Get('requests/staff/:staffId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get leave requests for a staff member' })
  findByStaff(@Param('staffId', ParseUUIDPipe) staffId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.findByStaff(staffId, tenantId);
  }

  @Post('requests/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Approve a leave request' })
  approve(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.approve(id, tenantId, approverId);
  }

  @Post('requests/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Reject a leave request' })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('reason') reason: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.reject(id, tenantId, approverId, reason);
  }

  @Post('requests/:id/cancel')
  @SkipRoles() // Any authenticated staff member can cancel their own request
  @ApiOperation({ summary: 'Cancel a leave request' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const staffId = req.user!.sub; // Use sub as staff identifier
    return this.leaveService.cancel(id, tenantId, staffId);
  }

  @Get('balance/:staffId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get leave balance for a staff member' })
  getBalance(@Param('staffId', ParseUUIDPipe) staffId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.getBalance(staffId, tenantId);
  }
}
