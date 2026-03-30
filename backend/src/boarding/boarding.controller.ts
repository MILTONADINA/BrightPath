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
  ParseUUIDPipe,
  BadRequestException,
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
import { Prisma } from '@prisma/client';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateDormitoryDto,
  UpdateDormitoryDto,
  CreateRoomDto,
  UpdateRoomDto,
  AllocateBedDto,
  EndAllocationDto,
  CreateExeatRequestDto,
  RejectExeatDto,
  CreateMessBillDto,
  UpdateMessBillDto,
} from './dto/boarding.dto';

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingController {
  constructor(private readonly boardingService: BoardingService) {}

  // ========== DORMITORIES ==========
  @ApiOperation({ summary: 'Create dormitory' })
  @ApiResponse({ status: 201, description: 'Create dormitory' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new dormitory' })
  @ApiResponse({ status: 201, description: 'Dormitory created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createDormitory(
    @Body() data: CreateDormitoryDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createDormitory({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.dormitoriesUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('dormitories')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all dormitories with optional filters' })
  @ApiQuery({ name: 'type', required: false, description: 'Filter by gender restriction type' })
  @ApiQuery({ name: 'isActive', required: false, description: 'Filter by active status', enum: ['true', 'false'] })
  @ApiResponse({ status: 200, description: 'List of dormitories' })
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
  @ApiOperation({ summary: 'Get dormitory details by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory details with rooms and allocations' })
  @ApiResponse({ status: 404, description: 'Dormitory not found' })
  findDormitory(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findDormitoryById(id, tenantId);
  }

  @Patch('dormitories/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a dormitory' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory updated' })
  @ApiResponse({ status: 404, description: 'Dormitory not found' })
  updateDormitory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDormitoryDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateDormitory(id, tenantId, data as unknown as Prisma.dormitoriesUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('dormitories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a dormitory' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Dormitory deleted' })
  @ApiResponse({ status: 404, description: 'Dormitory not found' })
  deleteDormitory(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.deleteDormitory(id, tenantId);
  }

  // ========== ROOMS ==========
  @Post('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new room in a dormitory' })
  @ApiResponse({ status: 201, description: 'Room created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createRoom(
    @Body() data: CreateRoomDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // Verify parent dormitory belongs to tenant before creating room
    return this.boardingService.createRoom(tenantId, data as unknown as Prisma.dormitory_roomsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('rooms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all rooms, optionally filtered by dormitory' })
  @ApiQuery({ name: 'dormitoryId', required: false, description: 'Filter by dormitory ID' })
  @ApiResponse({ status: 200, description: 'List of rooms' })
  findAllRooms(
    @Req() req: Request,
    @Query('dormitoryId') dormitoryId?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findAllRooms(tenantId, dormitoryId);
  }

  @Patch('rooms/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a room' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Room updated' })
  updateRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoomDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateRoom(id, tenantId, data as unknown as Prisma.dormitory_roomsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  @Delete('rooms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a room' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Room deleted' })
  deleteRoom(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.deleteRoom(id, tenantId);
  }

  // ========== BED ALLOCATIONS ==========
  @Post('allocations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Allocate a bed to a student' })
  @ApiResponse({ status: 201, description: 'Bed allocated' })
  @ApiResponse({ status: 400, description: 'Student already allocated or room at capacity' })
  allocateBed(
    @Body() data: AllocateBedDto,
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
  @ApiOperation({ summary: 'End a bed allocation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Allocation ended' })
  @ApiResponse({ status: 404, description: 'Allocation not found' })
  endAllocation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: EndAllocationDto,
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
  @ApiOperation({ summary: 'List bed allocations with optional filters' })
  @ApiQuery({ name: 'roomId', required: false, description: 'Filter by room ID' })
  @ApiQuery({ name: 'studentId', required: false, description: 'Filter by student ID' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by allocation status' })
  @ApiResponse({ status: 200, description: 'List of bed allocations' })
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
  @ApiOperation({ summary: 'Create a new exeat (leave) request' })
  @ApiResponse({ status: 201, description: 'Exeat request created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createExeat(
    @Body() data: CreateExeatRequestDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createExeatRequest({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.exeat_requestsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('exeats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List exeat requests with optional filters' })
  @ApiQuery({ name: 'studentId', required: false, description: 'Filter by student ID' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by status' })
  @ApiQuery({ name: 'fromDate', required: false, description: 'Filter from date' })
  @ApiQuery({ name: 'toDate', required: false, description: 'Filter to date' })
  @ApiResponse({ status: 200, description: 'List of exeat requests' })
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
  @ApiOperation({ summary: 'Approve an exeat request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat approved' })
  @ApiResponse({ status: 404, description: 'Exeat request not found' })
  @ApiResponse({ status: 400, description: 'Request is not pending' })
  approveExeat(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user?.sub ?? '';
    return this.boardingService.approveExeatRequest(id, tenantId, approverId);
  }

  @Post('exeats/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Reject an exeat request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat rejected' })
  @ApiResponse({ status: 404, description: 'Exeat request not found' })
  rejectExeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RejectExeatDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.rejectExeatRequest(id, tenantId, data.reason);
  }

  @Post('exeats/:id/return')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record student return from exeat' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Return recorded' })
  @ApiResponse({ status: 404, description: 'Exeat request not found' })
  @ApiResponse({ status: 400, description: 'Exeat was not approved' })
  recordExeatReturn(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.recordExeatReturn(id, tenantId);
  }

  // ========== MESS BILLS ==========
  @Post('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Create a new mess bill' })
  @ApiResponse({ status: 201, description: 'Mess bill created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createMessBill(
    @Body() data: CreateMessBillDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createMessBill({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.mess_billsUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Get('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List mess bills with optional filters' })
  @ApiQuery({ name: 'hostelAllocationId', required: false, description: 'Filter by hostel allocation ID' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by payment status' })
  @ApiResponse({ status: 200, description: 'List of mess bills' })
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
  @ApiOperation({ summary: 'Update a mess bill' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Mess bill updated' })
  updateMessBill(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateMessBillDto,
  ) {
    return this.boardingService.updateMessBill(id, data as unknown as Prisma.mess_billsUncheckedUpdateInput); // DTO→Prisma type bridge
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get boarding statistics' })
  @ApiResponse({ status: 200, description: 'Boarding statistics including occupancy rates' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.getBoardingStats(tenantId);
  }
}
