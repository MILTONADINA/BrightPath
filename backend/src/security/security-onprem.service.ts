import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { listGatePassesInScope } from './security-gate-pass-scope.helper';
import {
  countActiveIncidentsInScope,
  listRecentIncidentsInScope,
} from '../security-ops/security-record-scope.helper';
import { resolveSecurityActor } from '../security-ops/security-operations.helper';
import {
  LEGACY_VISITOR_LIST_MAX,
  listLegacyVisitorLogs,
} from './security-visitor-logs.helper';

/** The verified principal as SupabaseGuard attaches it. */
export type SecurityPrincipal = { sub?: string; tenant_id?: string };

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
  async getStats(userId: string, scope?: ActorOrganizationScope) {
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
        countActiveIncidentsInScope(this.prisma, tenantId, scope),
      ],
    );
    return { todayCheckIns, onSite, pendingPasses, incidents };
  }

  /**
   * Legacy visitor logs of the caller's leaf school, optionally name-filtered
   * (feature 33 FR-007, FR-013): bounded at 100, tenant AND school predicated,
   * identity columns only where the school's entry procedure names them.
   */
  async listVisitors(
    user: SecurityPrincipal | undefined,
    search?: string,
    limit = 50,
  ) {
    const actor = await resolveSecurityActor(this.prisma, user);
    return listLegacyVisitorLogs(this.prisma, actor, { search, limit });
  }

  /** Legacy visitors of the caller's school still checked in (minimised). */
  async listCurrentVisitors(user: SecurityPrincipal | undefined) {
    const actor = await resolveSecurityActor(this.prisma, user);
    return listLegacyVisitorLogs(this.prisma, actor, {
      currentOnly: true,
      limit: LEGACY_VISITOR_LIST_MAX,
    });
  }

  /** Gate passes for the tenant, optionally status-filtered. */
  async listGatePasses(
    userId: string,
    status?: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    return listGatePassesInScope(this.prisma, tenantId, scope, status);
  }

  /** Recent security incidents for the tenant. */
  async listIncidents(
    userId: string,
    limit = 30,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.tenantOf(userId);
    if (!tenantId) return [];
    return listRecentIncidentsInScope(this.prisma, tenantId, scope, limit);
  }
}
