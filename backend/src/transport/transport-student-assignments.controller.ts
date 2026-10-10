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
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssignStudentDto } from './dto/transport.dto';
import { EndTripAssignmentResponseDto } from './dto/transport-trips.dto';
import {
  TRANSPORT_OPERATION_ROLES,
  TRANSPORT_STATS_ROLES,
} from './transport-read-organization-scope.helper';
import { TransportStatsResponse } from './transport-money.swagger';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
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
      'With tripId: one serializable transaction checks eligibility, custody and consent, vehicle records and capacity; a lost race is a 409, never an over-full trip.',
  })
  @ApiResponse({ status: 201, description: 'Student assigned' })
  assignStudent(@Body() data: AssignStudentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const actor = req.user?.sub ?? '';
    if (data.tripId) {
      return this.transportService.assignLearnerToTrip(
        {
          tenantId,
          tripId: data.tripId,
          studentId: data.studentId,
          consentRef: data.consentRef as string,
          intentId: data.intentId as string,
        },
        actor,
      );
    }
    return this.transportService.assignStudentToRoute(
      { ...data, routeId: data.routeId as string, tenantId },
      actor,
    );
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
  @ApiOkResponse({ type: EndTripAssignmentResponseDto })
  endTripAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.transportService.endTripAssignment(
      id,
      req.user?.tenant_id ?? '',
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
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.removeStudentFromRoute(
      id,
      tenantId,
      req.user?.sub ?? '',
    );
  }

  @Get('assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List student transport assignments' })
  @ApiResponse({ status: 200, description: 'List of student assignments' })
  findAssignments(
    @Req() req: Request,
    @Query('routeId') routeId?: string,
    @Query('studentId') studentId?: string,
    @Query('active') active?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findStudentAssignments(
      tenantId,
      {
        routeId,
        studentId,
        active:
          active === 'true' ? true : active === 'false' ? false : undefined,
      },
      req.user?.sub ?? '',
    );
  }

  @Get('stats')
  @Roles(...TRANSPORT_STATS_ROLES)
  @TransportStatsResponse()
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.getTransportStats(
      tenantId,
      req.user?.sub ?? '',
    );
  }
}
