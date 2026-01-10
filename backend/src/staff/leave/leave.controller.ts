import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { LeaveService } from './leave.service';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';

@Controller('staff/leave')
@UseGuards(SupabaseGuard)
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  @Post('requests')
  createRequest(@Body() createDto: CreateLeaveRequestDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (tenantId) createDto.tenant_id = tenantId;
    return this.leaveService.createRequest(createDto);
  }

  @Get('requests')
  findAll(@Query('status') status: LeaveStatus, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.findAll(tenantId, status);
  }

  @Get('requests/staff/:staffId')
  findByStaff(@Param('staffId') staffId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.findByStaff(staffId, tenantId);
  }

  @Post('requests/:id/approve')
  approve(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.approve(id, tenantId, approverId);
  }

  @Post('requests/:id/reject')
  reject(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user!.sub;
    return this.leaveService.reject(id, tenantId, approverId, reason);
  }

  @Post('requests/:id/cancel')
  cancel(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const staffId = req.user!.sub; // Use sub as staff identifier
    return this.leaveService.cancel(id, tenantId, staffId);
  }

  @Get('balance/:staffId')
  getBalance(@Param('staffId') staffId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.leaveService.getBalance(staffId, tenantId);
  }
}
