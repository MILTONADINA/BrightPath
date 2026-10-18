import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AssignmentActiveFilter,
  TransportAssignmentListQueryDto,
  AssignmentPageResponseDto,
  AssignStudentDto,
} from './dto/transport.dto';
import { narrowAssignStudent } from './transport-assign-student-input.helper';
import {
  requireActorId,
  requireTenantId,
} from './transport-require-tenant.helper';
import {
  TRANSPORT_OPERATION_ROLES,
  TRANSPORT_STATS_ROLES,
} from './transport-read-organization-scope.helper';
import { TransportStatsResponse } from './transport-money.swagger';
import {
  TransportAssignStudentResponse,
  TransportEndSeatResponse,
} from './transport-write-response.swagger';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';

@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportStudentAssignmentsController {
  constructor(private readonly transportService: TransportService) {}

  @Post('assignments')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Assign a student to a transport route, or to a trip (tripId)',
    description:
      'With tripId: one serializable transaction checks eligibility, custody and consent, vehicle records and capacity; a lost capacity race is a 409 (TRANSPORT.CAPACITY.EXCEEDED), never an over-full trip.',
  })
  @TransportAssignStudentResponse()
  assignStudent(@Body() data: AssignStudentDto, @Req() req: Request) {
    const actor = requireActorId(req.user?.sub);
    const tenant = requireTenantId(req.user?.tenant_id);
    const narrowed = narrowAssignStudent(data, tenant);
    return narrowed.kind === 'trip'
      ? this.transportService.assignLearnerToTrip(narrowed.input, actor)
      : this.transportService.assignStudentToRoute(narrowed.input, actor);
  }

  @Post('trip-assignments/:id/end')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: "End a learner's seat on a trip",
    description:
      'Idempotent. Refused with 409 while the learner is on board: custody must first be handed over or resolved.',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @TransportEndSeatResponse()
  endTripAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.transportService.endTripAssignment(
      id,
      requireTenantId(req.user?.tenant_id),
      req.user?.sub ?? '',
    );
  }

  @Delete('assignments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove student from transport route' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student removed from route' })
  removeStudentAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.removeStudentFromRoute(
      id,
      tenantId,
      req.user?.sub ?? '',
    );
  }

  @Get('assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: 'List student transport assignments (paginated, max 100 per page)',
  })
  @ApiOkResponse({ type: AssignmentPageResponseDto })
  findAssignments(
    @Req() req: Request,
    @Query() query: TransportAssignmentListQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const { routeId, studentId, active, page, limit } = query;
    return this.transportService.findStudentAssignments(
      tenantId,
      {
        routeId,
        studentId,
        active:
          active === undefined
            ? undefined
            : active === AssignmentActiveFilter.TRUE,
        page,
        limit,
      },
      req.user?.sub ?? '',
    );
  }

  @Get('stats')
  @Roles(...TRANSPORT_STATS_ROLES)
  @TransportStatsResponse()
  getStats(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.getTransportStats(
      tenantId,
      req.user?.sub ?? '',
    );
  }
}
