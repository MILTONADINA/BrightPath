import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingController {
  constructor(private readonly boardingService: BoardingService) {}

  // ========== DORMITORIES ==========
  @Post('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createDormitory(
    @Body() data: Prisma.dormitoriesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.boardingService.createDormitory({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAllDormitories(
    @Req() req: Request,
    @Query('type') type?: string,
    @Query('isActive') isActive?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findAllDormitories(tenantId, {
      type,
      isActive:
        isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    });
  }

  @Get('dormitories/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findDormitory(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findDormitoryById(id, tenantId);
  }

  @Patch('dormitories/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateDormitory(
    @Param('id') id: string,
    @Body() data: Prisma.dormitoriesUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateDormitory(id, tenantId, data);
  }

  @Delete('dormitories/:id')
  @Roles(UserRole.ADMIN)
  deleteDormitory(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.deleteDormitory(id, tenantId);
  }

  // ========== ROOMS ==========
  @Post('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createRoom(
    @Body() data: Omit<Prisma.dormitory_roomsUncheckedCreateInput, 'tenant_id'>,
    @Req() _req: Request,
  ) {
    // Note: dormitory_rooms doesn't have tenant_id directly - it's via dormitory
    return this.boardingService.createRoom(
      data as Prisma.dormitory_roomsUncheckedCreateInput,
    );
  }

  @Get('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAllRooms(
    @Req() req: Request,
    @Query('dormitoryId') dormitoryId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findAllRooms(tenantId, dormitoryId);
  }

  @Patch('rooms/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateRoom(
    @Param('id') id: string,
    @Body() data: Prisma.dormitory_roomsUncheckedUpdateInput,
  ) {
    return this.boardingService.updateRoom(id, data);
  }

  @Delete('rooms/:id')
  @Roles(UserRole.ADMIN)
  deleteRoom(@Param('id') id: string) {
    return this.boardingService.deleteRoom(id);
  }

  // ========== BED ALLOCATIONS ==========
  @Post('allocations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  allocateBed(
    @Body()
    data: {
      studentId: string;
      roomId: string;
      bedNumber: string;
      startDate: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.allocateBed({
      ...data,
      startDate: new Date(data.startDate),
      tenantId,
    });
  }

  @Post('allocations/:id/end')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  endAllocation(
    @Param('id') id: string,
    @Body() data: { endDate: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.endBedAllocation(
      id,
      tenantId,
      new Date(data.endDate),
    );
  }

  @Get('allocations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAllocations(
    @Req() req: Request,
    @Query('roomId') roomId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findBedAllocations(tenantId, {
      roomId,
      studentId,
      status,
    });
  }

  // ========== EXEAT REQUESTS ==========
  @Post('exeats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  createExeat(
    @Body() data: Prisma.exeat_requestsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.boardingService.createExeatRequest({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('exeats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findExeats(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findExeatRequests(tenantId, {
      studentId,
      status,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Post('exeats/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  approveExeat(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user?.sub ?? '';
    return this.boardingService.approveExeatRequest(id, tenantId, approverId);
  }

  @Post('exeats/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  rejectExeat(
    @Param('id') id: string,
    @Body() data: { reason: string },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.rejectExeatRequest(id, tenantId, data.reason);
  }

  @Post('exeats/:id/return')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  recordExeatReturn(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.recordExeatReturn(id, tenantId);
  }

  // ========== MESS BILLS ==========
  @Post('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  createMessBill(
    @Body() data: Prisma.mess_billsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.boardingService.createMessBill({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  findMessBills(
    @Req() req: Request,
    @Query('hostelAllocationId') hostelAllocationId?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findMessBills(tenantId, {
      hostelAllocationId,
      status,
    });
  }

  @Patch('mess-bills/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  updateMessBill(
    @Param('id') id: string,
    @Body() data: Prisma.mess_billsUncheckedUpdateInput,
  ) {
    return this.boardingService.updateMessBill(id, data);
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.getBoardingStats(tenantId);
  }
}
