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
  CreateExeatRequestDto,
  RejectExeatDto,
  CreateMessBillDto,
  UpdateMessBillDto,
} from './dto/boarding.dto';

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingExeatMessController {
  constructor(private readonly boardingService: BoardingService) {}

  @Post('exeats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Create a new exeat (leave) request' })
  @ApiResponse({ status: 201, description: 'Exeat request created' })
  createExeat(@Body() data: CreateExeatRequestDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createExeatRequest({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.exeat_requestsUncheckedCreateInput);
  }

  @Get('exeats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List exeat requests with optional filters' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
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
  recordExeatReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.recordExeatReturn(id, tenantId);
  }

  @Post('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Create a new mess bill' })
  @ApiResponse({ status: 201, description: 'Mess bill created' })
  createMessBill(@Body() data: CreateMessBillDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.boardingService.createMessBill({
      ...data,
      tenant_id: tenantId,
    } as unknown as Prisma.mess_billsUncheckedCreateInput);
  }

  @Get('mess-bills')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List mess bills with optional filters' })
  @ApiQuery({ name: 'hostelAllocationId', required: false })
  @ApiQuery({ name: 'status', required: false })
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
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.updateMessBill(
      id,
      data as unknown as Prisma.mess_billsUncheckedUpdateInput,
      tenantId,
    );
  }
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get boarding statistics' })
  @ApiResponse({ status: 200, description: 'Boarding statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.getBoardingStats(tenantId);
  }
}
