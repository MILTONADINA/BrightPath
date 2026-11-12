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
import { ICT_OPERATION, ICT_REQUIREMENT_ROW } from '../common/capabilities/ict-support.capabilities';
import { IctSupportAssignTicketDto } from './dto/assign-ticket.dto';
import { IctSupportCreateTicketDto } from './dto/create-ticket.dto';
import { IctSupportCapabilitiesDto, IctSupportStatsDto, IctSupportTicketDto, IctSupportTicketMutationDto, IctSupportTicketPageDto } from './dto/ict-ticket-response.dto'; // prettier-ignore
import { IctSupportTicketListQueryDto } from './dto/it-ticket-query.dto';
import { IctSupportUpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { ItSupportService } from './it-support.service';
import { IctReleaseGuard, IctReleaseRow } from './tickets/ict-release.guard';
import { requireIctActor } from './tickets/ict-ticket-access.helper';

const IDEMPOTENCY_HEADER = { name: 'Idempotency-Key', required: true } as const;

/**
 * Feature 20 ticket desk, relative to /api/v1 (US-20.1, US-20.3). Thin: DTO
 * binding, release-row marker, Swagger. Authority is the ICT capability grant
 * resolved server-side (deny-by-default, OWNER-GRANT-001); role labels are not
 * authority, so routes skip role checks and the service enforces capability.
 * Every route is denied under FIRST_SCHOOL_PORTAL_V1 by IctReleaseGuard.
 */
@ApiTags('ICT Support')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'No session' })
@ApiForbiddenResponse({ description: 'ICT.CAPABILITY.DENIED (no resource detail)' })
@ApiServiceUnavailableResponse({ description: 'RELEASE_AUTHORITY_UNAVAILABLE: row not admitted by the release profile' })
@Controller('it-support')
@UseGuards(SupabaseGuard, RolesGuard, IctReleaseGuard)
export class ItSupportController {
  constructor(private readonly itSupportService: ItSupportService) {}

  @Get('capabilities')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.AUTHORITY)
  @ApiOperation({ summary: 'ICT capabilities of the caller (presentation only)' })
  @ApiOkResponse({ type: IctSupportCapabilitiesDto })
  getCapabilities(@Request() req: AuthenticatedRequest): Promise<IctSupportCapabilitiesDto> {
    return this.itSupportService.getCapabilities(requireIctActor(req.user, ICT_OPERATION.CAPABILITIES_READ.operationId));
  }

  @Get('stats')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.AUTHORITY)
  @ApiOperation({ summary: 'ICT dashboard counts over the full scoped set (counts only)' })
  @ApiOkResponse({ type: IctSupportStatsDto })
  getStats(@Request() req: AuthenticatedRequest): Promise<IctSupportStatsDto> {
    return this.itSupportService.getStats(requireIctActor(req.user, ICT_OPERATION.STATS.operationId));
  }

  @Get('tickets')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @ApiOperation({ summary: 'List requester-own or ICT-scoped tickets (keyset, max 100)' })
  @ApiOkResponse({ type: IctSupportTicketPageDto })
  @ApiBadRequestResponse({ description: 'Invalid query or cursor' })
  @ApiNotFoundResponse({ description: 'ICT.RESOURCE.NOT_FOUND: cursor outside scope' })
  listTickets(
    @Request() req: AuthenticatedRequest,
    @Query() query: IctSupportTicketListQueryDto,
  ): Promise<IctSupportTicketPageDto> {
    return this.itSupportService.listTickets(requireIctActor(req.user, ICT_OPERATION.TICKET_LIST.operationId), query);
  }

  @Get('tickets/:ticketId')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @ApiOperation({ summary: 'One minimized ticket' })
  @ApiOkResponse({ type: IctSupportTicketDto })
  @ApiNotFoundResponse({ description: 'ICT.RESOURCE.NOT_FOUND (uniform for unknown or out-of-scope)' })
  getTicket(
    @Request() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
  ): Promise<IctSupportTicketDto> {
    return this.itSupportService.getTicket(requireIctActor(req.user, ICT_OPERATION.TICKET_GET.operationId), ticketId);
  }

  @Post('tickets')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Raise a ticket (requester and school are server-derived)' })
  @ApiCreatedResponse({ type: IctSupportTicketMutationDto, description: 'notices may carry ICT.CONTENT.REDACTED' })
  @ApiBadRequestResponse({ description: 'Validation failed (closed vocabularies, bounds)' })
  @ApiConflictResponse({ description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  createTicket(
    @Request() req: AuthenticatedRequest,
    @Body() dto: IctSupportCreateTicketDto,
  ): Promise<IctSupportTicketMutationDto> {
    return this.itSupportService.createTicket(requireIctActor(req.user, ICT_OPERATION.TICKET_CREATE.operationId), dto);
  }

  @Post('tickets/:ticketId/assignment')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Assign a ticket to a technician holding an ICT grant for its school' })
  @ApiCreatedResponse({ type: IctSupportTicketMutationDto })
  @ApiNotFoundResponse({ description: 'ICT.RESOURCE.NOT_FOUND (uniform)' })
  @ApiConflictResponse({ description: 'ICT.VERSION.CONFLICT, ICT.ASSIGNMENT.CONFLICT or intent reuse' })
  assignTicket(
    @Request() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: IctSupportAssignTicketDto,
  ): Promise<IctSupportTicketMutationDto> {
    const actor = requireIctActor(req.user, ICT_OPERATION.TICKET_ASSIGN.operationId);
    return this.itSupportService.assignTicket(actor, ticketId, dto);
  }

  @Patch('tickets/:ticketId')
  @SkipRoles()
  @IctReleaseRow(ICT_REQUIREMENT_ROW.TICKET)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Change ticket status (compare-and-set); closure records an evidence class' })
  @ApiOkResponse({ type: IctSupportTicketMutationDto })
  @ApiNotFoundResponse({ description: 'ICT.RESOURCE.NOT_FOUND (uniform)' })
  @ApiConflictResponse({ description: 'ICT.VERSION.CONFLICT or intent reuse' })
  changeTicketStatus(
    @Request() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: IctSupportUpdateTicketStatusDto,
  ): Promise<IctSupportTicketMutationDto> {
    const actor = requireIctActor(req.user, ICT_OPERATION.TICKET_STATUS.operationId);
    return this.itSupportService.changeTicketStatus(actor, ticketId, dto);
  }
}
