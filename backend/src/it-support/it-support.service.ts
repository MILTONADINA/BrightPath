import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone, tenantDayStartUtc } from '../common/tenant-timezone.util'; // prettier-ignore
import { countTicketStats } from './it-support-stats.helper';
import { ItTicketQueryDto } from './dto/it-ticket-query.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import {
  organizationSettingsWhere,
  requireItSupportScope,
  resolveTicketOrganization,
  ticketReadScopeWhere,
  updateTicketStatusAtomically,
} from './it-support-ticket-scope.helper';

@Injectable()
export class ItSupportService {
  constructor(private prisma: PrismaService) {}

  // Stats (using tenant_settings to track IT tickets)

  async getStats(
    tenantId: string,
    organizationScope: ActorOrganizationScope | undefined,
  ) {
    const scope = requireItSupportScope(organizationScope);
    // Ticket buckets are counted DB-side over the FULL set (helper) — a capped
    // findMany page silently under-counts past the cap. R75: the "resolved
    // today" boundary is the tenant-LOCAL day start, not server-UTC.
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const stats = await countTicketStats(
      this.prisma,
      tenantId,
      tenantDayStartUtc(tz),
      scope,
    );

    // Count devices from tenant_settings
    const devices = await this.prisma.tenant_settings.count({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: 'it_device_' },
        ...organizationSettingsWhere(scope),
      },
    });

    return {
      openTickets: stats.openTickets,
      resolvedToday: stats.resolvedToday,
      activeDevices: devices,
      criticalIssues: stats.criticalIssues,
    };
  }

  // Tickets

  async findTickets(
    tenantId: string,
    actorUserId: string,
    queryOrLimit: ItTicketQueryDto | number = {},
  ) {
    const query =
      typeof queryOrLimit === 'number' ? { limit: queryOrLimit } : queryOrLimit;
    const limit = Math.min(Math.max(query.limit ?? 30, 1), 100);
    const where = {
      tenant_id: tenantId,
      setting_category: { startsWith: 'it_ticket_' },
      ...(await ticketReadScopeWhere(this.prisma, tenantId, actorUserId)),
    };
    const [records, total] = await Promise.all([
      this.prisma.tenant_settings.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.tenant_settings.count({ where }),
    ]);

    const data = records.map((r) => {
      const data = r.settings as Record<string, unknown>;
      return {
        id: r.id,
        tenant_id: r.tenant_id,
        title: String((data?.title as string) ?? ''),
        description: data?.description ?? null,
        category: String((data?.category as string) ?? ''),
        priority: String((data?.priority as string) ?? 'normal'),
        status: String((data?.status as string) ?? 'open'),
        requested_by: data?.requested_by ?? null,
        assigned_to: data?.assigned_to ?? null,
        resolved_at: data?.resolved_at ?? null,
        created_at: r.created_at?.toISOString() ?? '',
        updated_at: r.updated_at?.toISOString() ?? '',
      };
    });
    return toCursorPage(data, limit, total);
  }

  async createTicket(
    tenantId: string,
    userId: string,
    data: {
      title: string;
      description?: string;
      category: string;
      priority: string;
    },
  ) {
    const organizationId = await resolveTicketOrganization(
      this.prisma,
      tenantId,
      userId,
    );
    // UUID key — Date.now() collided on concurrent creates (@@unique → P2002).
    const ticketId = `it_ticket_${randomUUID()}`;

    const record = await this.prisma.tenant_settings.create({
      data: {
        tenant_id: tenantId,
        setting_category: ticketId,
        settings: {
          title: data.title,
          description: data.description ?? null,
          category: data.category,
          priority: data.priority,
          status: 'open',
          requested_by: userId, // authoritative from JWT sub — never client-supplied (anti-spoof)
          organization_id: organizationId,
        },
      },
    });

    return {
      id: record.id,
      tenant_id: tenantId,
      ...data,
      status: 'open',
      created_at: record.created_at?.toISOString() ?? '',
    };
  }

  async updateTicketStatus(
    ticketId: string,
    status: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope | undefined,
  ) {
    const updated = await updateTicketStatusAtomically(
      this.prisma,
      ticketId,
      tenantId,
      status,
      organizationScope,
    );
    return { id: updated.id, ...updated.settings };
  }

  // Devices

  async findDevices(
    tenantId: string,
    organizationScope: ActorOrganizationScope | undefined,
  ) {
    const records = await this.prisma.tenant_settings.findMany({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: 'it_device_' },
        ...organizationSettingsWhere(organizationScope),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    return records.map((r) => {
      const data = r.settings as Record<string, unknown>;
      return {
        id: r.id,
        tenant_id: r.tenant_id,
        name: String((data?.name as string) ?? ''),
        type: String((data?.type as string) ?? ''),
        asset_tag: data?.asset_tag ?? null,
        serial_number: data?.serial_number ?? null,
        manufacturer: data?.manufacturer ?? null,
        model: data?.model ?? null,
        status: String((data?.status as string) ?? 'active'),
        assigned_to: data?.assigned_to ?? null,
        location: data?.location ?? null,
        created_at: r.created_at?.toISOString() ?? '',
      };
    });
  }
}
