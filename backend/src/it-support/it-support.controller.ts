import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Request, UseGuards } from '@nestjs/common'; // prettier-ignore
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ICT_REQUIREMENT_ROW } from '../common/capabilities/ict-support.capabilities';
import { IctSupportAssignTicketDto } from './dto/assign-ticket.dto';
import { IctSupportCreateTicketDto } from './dto/create-ticket.dto';
import { IctSupportCapabilitiesDto, IctSupportStatsDto, IctSupportTicketDto, IctSupportTicketMutationDto, IctSupportTicketPageDto } from './dto/ict-ticket-response.dto'; // prettier-ignore
import { IctSupportTicketListQueryDto } from './dto/it-ticket-query.dto';
import { IctSupportUpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { ItSupportService } from './it-support.service';
import { IctReleaseGuard, IctReleaseRow } from './tickets/ict-release.guard';
import * as doc from './it-support.controller.swagger';
import * as routes from './it-support.controller.routes';

/**
 * Feature 20 ticket desk, relative to /api/v1 (US-20.1, US-20.3). Thin: DTO
 * binding, release-row marker, Swagger. Authority is the ICT capability grant
 * resolved server-side (deny-by-default, OWNER-GRANT-001); role labels are not
 * authority, so routes skip role checks and the service enforces capability.
 * Every route is denied under FIRST_SCHOOL_PORTAL_V1 by IctReleaseGuard.
 */
@ApiTags('ICT Support')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiServiceUnavailableResponse(doc.CLASS_UNAVAILABLE)
@Controller('it-support')
@UseGuards(SupabaseGuard, RolesGuard, IctReleaseGuard)
export class ItSupportController {
  constructor(private readonly itSupportService: ItSupportService) {}

  @Get('capabilities')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.AUTHORITY)
  @ApiOperation(doc.GET_CAPABILITIES_OPERATION)
  @ApiOkResponse(doc.GET_CAPABILITIES_OK)
  getCapabilities(
    @Request() req: AuthenticatedRequest,
  ): Promise<IctSupportCapabilitiesDto> {
    return routes.getCapabilities(this.itSupportService, req);
  }

  @Get('stats')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.AUTHORITY)
  @ApiOperation(doc.GET_STATS_OPERATION)
  @ApiOkResponse(doc.GET_STATS_OK)
  getStats(@Request() req: AuthenticatedRequest): Promise<IctSupportStatsDto> {
    return routes.getStats(this.itSupportService, req);
  }

  @Get('tickets')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @ApiOperation(doc.LIST_TICKETS_OPERATION)
  @ApiOkResponse(doc.LIST_TICKETS_OK)
  @ApiBadRequestResponse(doc.LIST_TICKETS_BAD_REQUEST)
  @ApiNotFoundResponse(doc.LIST_TICKETS_NOT_FOUND)
  listTickets(
    @Request() req: AuthenticatedRequest,
    @Query() query: IctSupportTicketListQueryDto,
  ): Promise<IctSupportTicketPageDto> {
    return routes.listTickets(this.itSupportService, req, query);
  }

  @Get('tickets/:ticketId')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @ApiOperation(doc.GET_TICKET_OPERATION)
  @ApiOkResponse(doc.GET_TICKET_OK)
  @ApiNotFoundResponse(doc.GET_TICKET_NOT_FOUND)
  getTicket(
    @Request() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
  ): Promise<IctSupportTicketDto> {
    return routes.getTicket(this.itSupportService, req, ticketId);
  }

  @Post('tickets')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiHeader(doc.IDEMPOTENCY_HEADER)
  @ApiOperation(doc.CREATE_TICKET_OPERATION)
  @ApiCreatedResponse(doc.CREATE_TICKET_CREATED)
  @ApiBadRequestResponse(doc.CREATE_TICKET_BAD_REQUEST)
  @ApiConflictResponse(doc.CREATE_TICKET_CONFLICT)
  createTicket(
    @Request() req: AuthenticatedRequest,
    @Body() dto: IctSupportCreateTicketDto,
  ): Promise<IctSupportTicketMutationDto> {
    return routes.createTicket(this.itSupportService, req, dto);
  }

  @Post('tickets/:ticketId/assignment')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiHeader(doc.IDEMPOTENCY_HEADER)
  @ApiOperation(doc.ASSIGN_TICKET_OPERATION)
  @ApiCreatedResponse(doc.MUTATION_CREATED)
  @ApiNotFoundResponse(doc.TICKET_NOT_FOUND)
  @ApiConflictResponse(doc.ASSIGN_TICKET_CONFLICT)
  assignTicket(
    @Request() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: IctSupportAssignTicketDto,
  ): Promise<IctSupportTicketMutationDto> {
    return routes.assignTicket(this.itSupportService, req, ticketId, dto);
  }

  @Patch('tickets/:ticketId')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiHeader(doc.IDEMPOTENCY_HEADER)
  @ApiOperation(doc.CHANGE_TICKET_STATUS_OPERATION)
  @ApiOkResponse(doc.CHANGE_TICKET_STATUS_OK)
  @ApiNotFoundResponse(doc.TICKET_NOT_FOUND)
  @ApiConflictResponse(doc.CHANGE_TICKET_STATUS_CONFLICT)
  changeTicketStatus(
    @Request() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: IctSupportUpdateTicketStatusDto,
  ): Promise<IctSupportTicketMutationDto> {
    return routes.changeTicketStatus(this.itSupportService, req, ticketId, dto);
  }
}
