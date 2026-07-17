import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone, tenantDayStartUtc } from '../common/tenant-timezone.util'; // prettier-ignore
import { countTicketStats } from './it-support-stats.helper';

@Injectable()
export class ItSupportService {
  constructor(private prisma: PrismaService) {}

  // Stats (using tenant_settings to track IT tickets)

  async getStats(tenantId: string) {
    // Ticket buckets are counted DB-side over the FULL set (helper) — a capped
    // findMany page silently under-counts past the cap. R75: the "resolved
    // today" boundary is the tenant-LOCAL day start, not server-UTC.
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const stats = await countTicketStats(
      this.prisma,
      tenantId,
      tenantDayStartUtc(tz),
    );

    // Count devices from tenant_settings
    const devices = await this.prisma.tenant_settings.count({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: 'it_device_' },
      },
    });

    return {
      openTickets: stats.openTickets,
      resolvedToday: stats.resolvedToday,
      activeDevices: devices,
      criticalIssues: stats.criticalIssues,
    };
  }

  // ============================================
  // Tickets
  // ============================================

  async findTickets(tenantId: string, limit: number) {
    const records = await this.prisma.tenant_settings.findMany({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: 'it_ticket_' },
      },
      orderBy: { created_at: 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(limit) || 30)),
    });

    return records.map((r) => {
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

  async updateTicketStatus(ticketId: string, status: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Scope to it_ticket_ rows: tenant_settings is a shared KV store, so a bare
    // id+tenant lookup would let a PATCH clobber a dunning/ai_settings/consent/
    // device row by passing its UUID.
    const ticket = await this.prisma.tenant_settings.findFirst({
      where: { id: ticketId, tenant_id: tenantId, setting_category: { startsWith: 'it_ticket_' } }, // prettier-ignore
    });
    if (!ticket) throw new NotFoundException('Ticket not found');

    const currentData = ticket.settings as Record<string, unknown>;
    const updateData: Record<string, unknown> = {
      ...currentData,
      status,
    };

    if (status === 'resolved') {
      updateData.resolved_at = new Date().toISOString();
    }

    const updated = await this.prisma.tenant_settings.update({
      where: { id: ticketId },
      data: {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- cast required by the Prisma Json input type; the lint rule's analysis disagrees with the build tsc here
        settings: updateData as object,
        updated_at: new Date(),
      },
    });

    return {
      id: updated.id,
      ...updateData,
    };
  }

  // ============================================
  // Devices
  // ============================================

  async findDevices(tenantId: string) {
    const records = await this.prisma.tenant_settings.findMany({
      where: {
        tenant_id: tenantId,
        setting_category: { startsWith: 'it_device_' },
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
