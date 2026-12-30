import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ICT_OPERATION } from '../common/capabilities/ict-support.capabilities';
import { IctSupportAssignTicketDto } from './dto/assign-ticket.dto';
import { IctSupportCreateTicketDto } from './dto/create-ticket.dto';
import { IctSupportTicketListQueryDto } from './dto/it-ticket-query.dto';
import { IctSupportUpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { ItSupportService } from './it-support.service';
import { requireIctActor } from './tickets/ict-ticket-access.helper';

/** Handler bodies of ItSupportController, moved unchanged apart from the receiver. */
export function getCapabilities(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
) {
  return itSupportService.getCapabilities(
    requireIctActor(req.user, ICT_OPERATION.CAPABILITIES_READ.operationId),
  );
}

export function getStats(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
) {
  return itSupportService.getStats(
    requireIctActor(req.user, ICT_OPERATION.STATS.operationId),
  );
}

export function listTickets(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
  query: IctSupportTicketListQueryDto,
) {
  return itSupportService.listTickets(
    requireIctActor(req.user, ICT_OPERATION.TICKET_LIST.operationId),
    query,
  );
}

export function getTicket(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
  ticketId: string,
) {
  return itSupportService.getTicket(
    requireIctActor(req.user, ICT_OPERATION.TICKET_GET.operationId),
    ticketId,
  );
}

export function createTicket(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
  dto: IctSupportCreateTicketDto,
) {
  return itSupportService.createTicket(
    requireIctActor(req.user, ICT_OPERATION.TICKET_CREATE.operationId),
    dto,
  );
}

export function assignTicket(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
  ticketId: string,
  dto: IctSupportAssignTicketDto,
) {
  const actor = requireIctActor(
    req.user,
    ICT_OPERATION.TICKET_ASSIGN.operationId,
  );
  return itSupportService.assignTicket(actor, ticketId, dto);
}

export function changeTicketStatus(
  itSupportService: ItSupportService,
  req: AuthenticatedRequest,
  ticketId: string,
  dto: IctSupportUpdateTicketStatusDto,
) {
  const actor = requireIctActor(
    req.user,
    ICT_OPERATION.TICKET_STATUS.operationId,
  );
  return itSupportService.changeTicketStatus(actor, ticketId, dto);
}
