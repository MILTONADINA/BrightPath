/**
 * Ticket reads (FR-001, FR-002, US-20.1, US-20.3).
 *
 * List and detail predicate: tenant AND (requester = actor AND leaf = actor's
 * leaf OR leaf in the actor's ict.ticket.read grant). The legacy role-label
 * manager scope (ADMIN/PRINCIPAL/TECHNICIAN) is gone: role labels grant no ICT
 * authority. Legacy `tenant_settings` it_ticket_* rows are backfilled by the
 * migration and are no longer read here (they stay read-only for one release).
 */
import {
  ICT_CAPABILITY,
  ICT_OPERATION,
} from '../common/capabilities/ict-support.capabilities';
import {
  decodeCreatedAtCursor,
  createdAtCursorArgs,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  IctSupportTicketDto,
  IctSupportTicketPageDto,
} from './dto/ict-ticket-response.dto';
import type { IctSupportTicketListQueryDto } from './dto/it-ticket-query.dto';
import {
  type IctActorContext,
  ictNotFound,
  ictScope,
  ticketReadWhere,
} from './tickets/ict-ticket-access.helper';
import {
  ICT_TICKET_SELECT,
  type IctTicketRow,
  toIctTicketDto,
} from './tickets/ict-ticket-projection.helper';

export const ICT_TICKET_PAGE_DEFAULT = 25;
export const ICT_TICKET_PAGE_MAX = 100;

export function boundedTicketLimit(limit: number | undefined): number {
  const value = Number.isInteger(limit)
    ? (limit as number)
    : ICT_TICKET_PAGE_DEFAULT;
  return Math.min(Math.max(value, 1), ICT_TICKET_PAGE_MAX);
}

/** Keyset page ordered by (created_at desc, id desc); index-backed. */
export async function listScopedTickets(
  prisma: PrismaService,
  ctx: IctActorContext,
  query: IctSupportTicketListQueryDto,
): Promise<IctSupportTicketPageDto> {
  const limit = boundedTicketLimit(query.limit);
  const where = ticketReadWhere(ctx, ictScope(ctx, ICT_CAPABILITY.TICKET_READ));
  const cursor = decodeCreatedAtCursor(query.after);
  if (cursor) {
    // The cursor row itself must be inside the caller's scope; a foreign or
    // unknown cursor id is the uniform not-found, not an existence oracle.
    const anchor = await prisma.ict_support_tickets.findFirst({
      where: { AND: [where, { id: cursor.id }] },
      select: { id: true },
    });
    if (!anchor) throw ictNotFound(ICT_OPERATION.TICKET_LIST.operationId);
  }
  const [rows, total] = await Promise.all([
    prisma.ict_support_tickets.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: ICT_TICKET_SELECT,
      ...createdAtCursorArgs(cursor),
    }) as Promise<IctTicketRow[]>,
    prisma.ict_support_tickets.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  const data: IctSupportTicketDto[] = page.data.map(toIctTicketDto);
  return {
    data,
    meta: {
      ...page.meta,
      // Completeness is declared: the cursor chain covers the full scoped set
      // whose size is `total`; this page alone is complete only without more.
      complete: !page.meta.hasMore,
    },
  };
}

export async function getScopedTicket(
  prisma: PrismaService,
  ctx: IctActorContext,
  ticketId: string,
): Promise<IctSupportTicketDto> {
  const where = ticketReadWhere(ctx, ictScope(ctx, ICT_CAPABILITY.TICKET_READ));
  const row = (await prisma.ict_support_tickets.findFirst({
    where: { AND: [where, { id: ticketId }] },
    select: ICT_TICKET_SELECT,
  })) as IctTicketRow | null;
  if (!row) throw ictNotFound(ICT_OPERATION.TICKET_GET.operationId);
  return toIctTicketDto(row);
}
