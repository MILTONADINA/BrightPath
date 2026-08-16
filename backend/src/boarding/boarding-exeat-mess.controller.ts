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
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  BOARDING_EXEAT_REQUEST_ROLES,
  BOARDING_WELFARE_MANAGE_ROLES,
  BOARDING_WELFARE_READ_ROLES,
} from './boarding-welfare.access';
import { CreateExeatRequestDto, RejectExeatDto } from './dto/boarding.dto';

@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingExeatMessController {
  constructor(private readonly boardingService: BoardingService) {}

  @Post('exeats')
  @Roles(...BOARDING_EXEAT_REQUEST_ROLES)
  @ApiOperation({ summary: 'Create a new exeat (leave) request' })
  @ApiResponse({ status: 201, description: 'Exeat request created' })
  createExeat(
    @Body() data: CreateExeatRequestDto,
    @Req() req: Request & { authorizedRoles?: string[] },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    const callerSub = req.user?.sub ?? '';
    // Pass the caller identity + roles that authorized THIS route so an
    // unrelated secondary staff role cannot bypass the PARENT child guard.
    // requested_by is stamped from the JWT (never client-supplied) so the
    // attribution of a child-safety record can't be spoofed — mirrors
    // announcements.author_id / refunds.requested_by.
    return this.boardingService.createExeatRequest(
      { ...data, tenant_id: tenantId, requested_by: callerSub },
      callerSub,
      req.authorizedRoles ?? [],
    );
  }

  @Get('exeats')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({ summary: 'List exeat requests with optional filters' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'after', required: false })
  @ApiResponse({ status: 200, description: 'List of exeat requests' })
  findExeats(
    @Req() req: Request,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.boardingService.findExeatRequests(tenantId, {
      studentId,
      status,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
      ...(limit !== undefined ? { limit } : {}),
      ...(after ? { after } : {}),
    });
  }

  @Post('exeats/:id/approve')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Approve an exeat request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat approved' })
  approveExeat(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const approverId = req.user?.sub ?? '';
    return this.boardingService.approveExeatRequest(id, tenantId, approverId);
  }

  @Post('exeats/:id/reject')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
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
  @Roles(...BOARDING_WELFARE_READ_ROLES)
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
