import { Inject, Injectable } from '@nestjs/common';
import {
  ALL_ICT_CAPABILITIES,
  ICT_CAPABILITY,
  ICT_GRANT_SOURCE,
  ICT_OPERATION,
  type IctGrantSource,
} from '../common/capabilities/ict-support.capabilities';
import { resolveTenantTimezone, tenantDayStartUtc } from '../common/tenant-timezone.util'; // prettier-ignore
import { PrismaService } from '../prisma/prisma.service';
import type { IctSupportAssignTicketDto } from './dto/assign-ticket.dto';
import type { IctSupportCreateTicketDto } from './dto/create-ticket.dto';
import type {
  IctSupportCapabilitiesDto,
  IctSupportStatsDto,
  IctSupportTicketDto,
  IctSupportTicketMutationDto,
  IctSupportTicketPageDto,
} from './dto/ict-ticket-response.dto';
import type { IctSupportTicketListQueryDto } from './dto/it-ticket-query.dto';
import type { IctSupportUpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import {
  countActiveDevices,
  countTicketStats,
} from './it-support-stats.helper';
import {
  getScopedTicket,
  listScopedTickets,
} from './it-support-ticket-scope.helper';
import {
  type IctActor,
  type IctActorContext,
  ictCapabilityDenied,
  ictScope,
  loadIctActorContext,
} from './tickets/ict-ticket-access.helper';
import { createIctTicket } from './tickets/ict-ticket-create.helper';
import {
  assignIctTicket,
  changeIctTicketStatus,
} from './tickets/ict-ticket-update.helper';

/**
 * Feature 20 ticket desk (US-20.1, US-20.3). Thin orchestration: the actor
 * context (tenant, actor, leaf, ICT grants) is resolved server-side for every
 * call and the helpers carry the scope predicates, idempotency and audit.
 * Device reads moved to group g2 (backend/src/it-support/devices/).
 */
@Injectable()
export class ItSupportService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ICT_GRANT_SOURCE) private readonly grants: IctGrantSource,
  ) {}

  private context(actor: IctActor): Promise<IctActorContext> {
    return loadIctActorContext(this.prisma, this.grants, actor);
  }

  /** Presentation hint only: capabilities held for at least one leaf. */
  async getCapabilities(actor: IctActor): Promise<IctSupportCapabilitiesDto> {
    const ctx = await this.context(actor);
    const held = ALL_ICT_CAPABILITIES.filter((c) => {
      const scope = ictScope(ctx, c);
      return scope.tenantWide || scope.organizationIds.length > 0;
    });
    return { capabilities: [...held] };
  }

  /** Counts only, no row data; needs ict.ticket.read or ict.inventory.read. */
  async getStats(actor: IctActor): Promise<IctSupportStatsDto> {
    const ctx = await this.context(actor);
    const ticketScope = ictScope(ctx, ICT_CAPABILITY.TICKET_READ);
    const inventoryScope = ictScope(ctx, ICT_CAPABILITY.INVENTORY_READ);
    const none = (s: typeof ticketScope) =>
      !s.tenantWide && s.organizationIds.length === 0;
    if (none(ticketScope) && none(inventoryScope)) {
      throw ictCapabilityDenied(ICT_OPERATION.STATS.operationId);
    }
    const tz = await resolveTenantTimezone(this.prisma, actor.tenantId);
    const [tickets, activeDevices] = await Promise.all([
      countTicketStats(
        this.prisma,
        actor.tenantId,
        tenantDayStartUtc(tz),
        ticketScope,
      ),
      countActiveDevices(this.prisma, actor.tenantId, inventoryScope),
    ]);
    return { ...tickets, activeDevices };
  }

  async listTickets(
    actor: IctActor,
    query: IctSupportTicketListQueryDto,
  ): Promise<IctSupportTicketPageDto> {
    return listScopedTickets(this.prisma, await this.context(actor), query);
  }

  async getTicket(
    actor: IctActor,
    ticketId: string,
  ): Promise<IctSupportTicketDto> {
    return getScopedTicket(this.prisma, await this.context(actor), ticketId);
  }

  async createTicket(
    actor: IctActor,
    dto: IctSupportCreateTicketDto,
  ): Promise<IctSupportTicketMutationDto> {
    return createIctTicket(this.prisma, await this.context(actor), dto);
  }

  async assignTicket(
    actor: IctActor,
    ticketId: string,
    dto: IctSupportAssignTicketDto,
  ): Promise<IctSupportTicketMutationDto> {
    const [ctx, assigneeGrants] = await Promise.all([
      this.context(actor),
      this.grants.listGrants(actor.tenantId, dto.assignee_id),
    ]);
    return assignIctTicket(this.prisma, ctx, assigneeGrants, ticketId, dto);
  }

  async changeTicketStatus(
    actor: IctActor,
    ticketId: string,
    dto: IctSupportUpdateTicketStatusDto,
  ): Promise<IctSupportTicketMutationDto> {
    return changeIctTicketStatus(
      this.prisma,
      await this.context(actor),
      ticketId,
      dto,
    );
  }
}
