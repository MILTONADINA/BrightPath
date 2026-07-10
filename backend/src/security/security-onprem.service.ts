import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';

/**
 * SecurityOnpremService — read-side data for the portal's on-prem security
 * dashboard (visitor logs, gate passes, incidents) plus aggregate stats.
 * tenant_id is always resolved from the authenticated caller (profiles), never
 * from the request body/params.
 */
@Injectable()
export class SecurityOnpremService {
  constructor(private prisma: PrismaService) {}

  /** Resolve the caller's tenant from their profile. */
  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** Aggregate stats for the dashboard header cards. */
  async getStats(userId: string) {
    const empty = {
      todayCheckIns: 0,
      onSite: 0,
      pendingPasses: 0,
      incidents: 0,
    };
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return empty;

    // R75: check_in_time is Timestamptz; count "today's" check-ins from the
    // tenant-local day start, not server-UTC midnight (Vercel runs UTC).
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const startOfDay = tenantDayStartUtc(tz);

    const [todayCheckIns, onSite, pendingPasses, incidents] = await Promise.all(
      [
        this.prisma.visitor_logs.count({
          where: { tenant_id: tenantId, check_in_time: { gte: startOfDay } },
        }),
        this.prisma.visitor_logs.count({
          where: { tenant_id: tenantId, status: 'checked_in' },
        }),
        this.prisma.gate_passes.count({
          where: { tenant_id: tenantId, status: 'pending' },
        }),
        this.prisma.security_incidents.count({
          where: {
            // Count active incidents. The writer creates them with status
            // 'open', so a whitelist of ['reported','investigating'] never
            // matched — exclude terminal states instead to catch every active
            // status (open/reported/investigating).
            tenant_id: tenantId,
            status: { notIn: ['resolved', 'closed'] },
          },
        }),
      ],
    );
    return { todayCheckIns, onSite, pendingPasses, incidents };
  }

  /** Visitor logs for the tenant, optionally name-filtered. */
  async listVisitors(userId: string, search?: string, limit = 50) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    const where: Prisma.visitor_logsWhereInput = { tenant_id: tenantId };
    if (search) {
      where.visitor_name = { contains: search, mode: 'insensitive' };
    }
    const rows = await this.prisma.visitor_logs.findMany({
      where,
      orderBy: { check_in_time: 'desc' },
      take: limit,
    });
    return rows.map((r) => this.mapVisitor(r));
  }

  /** Visitors currently on site (checked in, not yet checked out). */
  async listCurrentVisitors(userId: string) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.visitor_logs.findMany({
      where: { tenant_id: tenantId, status: 'checked_in' },
      orderBy: { check_in_time: 'desc' },
      take: 100,
    });
    return rows.map((r) => this.mapVisitor(r));
  }

  /** Gate passes for the tenant, optionally status-filtered. */
  async listGatePasses(userId: string, status?: string) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    const where: Prisma.gate_passesWhereInput = { tenant_id: tenantId };
    if (status) where.status = status;
    return this.prisma.gate_passes.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /** Recent security incidents for the tenant. */
  async listIncidents(userId: string, limit = 30) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    return this.prisma.security_incidents.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  /** Map a visitor_logs row to the portal VisitorLog shape. */
  private mapVisitor(r: {
    id: string;
    tenant_id: string;
    visitor_name: string;
    visitor_phone: string | null;
    purpose: string;
    visiting: string;
    badge_number: string | null;
    check_in_time: Date;
    check_out_time: Date | null;
    vehicle_registration: string | null;
    visitor_id_type: string | null;
    visitor_id_number: string | null;
    status: string;
    notes: string | null;
    created_at: Date;
  }) {
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      visitor_name: r.visitor_name,
      visitor_phone: r.visitor_phone,
      purpose: r.purpose,
      visiting: r.visiting,
      badge_number: r.badge_number,
      check_in_time: r.check_in_time,
      check_out_time: r.check_out_time,
      vehicle_registration: r.vehicle_registration,
      id_type: r.visitor_id_type,
      id_number: r.visitor_id_number,
      status: r.status,
      notes: r.notes,
      created_at: r.created_at,
    };
  }
}
