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
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateExeatRequestDto, RejectExeatDto } from './dto/boarding.dto';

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
  createExeat(
    @Body() data: CreateExeatRequestDto,
    @Req() req: Request & { userRoles?: string[] },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    const callerSub = req.user?.sub ?? '';
    // Pass the caller identity + DB-resolved roles (set by RolesGuard) so the
    // service can assert a PARENT caller is linked to data.student_id before
    // filing a leave/release request — staff short-circuit inside the helper.
    // requested_by is stamped from the JWT (never client-supplied) so the
    // attribution of a child-safety record can't be spoofed — mirrors
    // announcements.author_id / refunds.requested_by.
    return this.boardingService.createExeatRequest(
      { ...data, tenant_id: tenantId, requested_by: callerSub },
      callerSub,
      req.userRoles ?? [],
    );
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
}
