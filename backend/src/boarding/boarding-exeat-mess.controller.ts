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
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const callerSub = requireActorId(req.user?.sub);
    return this.boardingService.createExeatRequest(
      { ...data, tenant_id: tenantId, requested_by: callerSub },
      callerSub,
      req.authorizedRoles ?? [],
      boardingRequestScope(req),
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
    @Req() req: BoardingRequest,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.findExeatRequests(
      tenantId,
      {
        studentId,
        status,
        fromDate: fromDate ? new Date(fromDate) : undefined,
        toDate: toDate ? new Date(toDate) : undefined,
        ...(limit !== undefined ? { limit } : {}),
        ...(after ? { after } : {}),
      },
      boardingRequestScope(req),
    );
  }
  @Post('exeats/:id/approve')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Approve an exeat request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat approved' })
  approveExeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const approverId = requireActorId(req.user?.sub);
    return this.boardingService.approveExeatRequest(
      id,
      tenantId,
      approverId,
      boardingRequestScope(req),
    );
  }
  @Post('exeats/:id/reject')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Reject an exeat request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Exeat rejected' })
  rejectExeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: RejectExeatDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.rejectExeatRequest(
      id,
      tenantId,
      data.reason,
      boardingRequestScope(req),
    );
  }

  @Post('exeats/:id/return')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({ summary: 'Record student return from exeat' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Return recorded' })
  recordExeatReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.boardingService.recordExeatReturn(
      id,
      tenantId,
      boardingRequestScope(req),
    );
  }
}
