import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { redactFailedJob } from './queue-public-error.helper';

/** A recent permanently-failed job, trimmed for the admin status view. */
export interface FailedJobSummary {
  id: string;
  queue: string;
  name: string;
  attempts: number;
  last_error: string | null;
  updated_at: Date | null;
}

/** Queue health snapshot returned by GET /queues/status. */
export interface QueueStatus {
  pending: number;
  processing: number;
  failed: number;
  recentFailures: FailedJobSummary[];
}

/**
 * Authorization inputs for the queue status read. Both come from
 * server-derived, signed context: `tenantId` from the JWT profile
 * (SupabaseStrategy) and `roles` from the normalized set RolesGuard attaches
 * to the request (`req.userRoles`). Never populate these from client input.
 */
export interface QueueStatusScope {
  tenantId?: string | null;
  roles?: readonly string[];
  /** Caller id — used only to make a denial observable in the log. */
  userId?: string;
  organizationScope?: ActorOrganizationScope;
}

/**
 * Read-only queue observability. Counts pending/processing/failed rows and
 * surfaces the most recent permanent failures (with their last_error) so an
 * admin can see silently-dead jobs (receipts, report-cards, SMS, imports).
 *
 * SCOPE IS DERIVED FROM ROLE, NOT FROM THE ABSENCE OF A TENANT.
 * - Caller with a tenant  -> tenant-scoped view (their jobs only).
 * - PLATFORM_ADMIN with no tenant -> global, cross-tenant view.
 * - No tenant AND not PLATFORM_ADMIN -> DENIED (403) and logged.
 *
 * Previously a null `tenant_id` alone selected the unscoped view, so any
 * ADMIN/OWNER whose profiles row had no tenant_id (profiles.tenant_id is
 * nullable) saw every tenant's job payload metadata and error strings.
 * Tenancy is not an authorization signal; role membership is.
 */
@Injectable()
export class QueueStatusService {
  private readonly logger = new Logger(QueueStatusService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getStatus(
    scope: QueueStatusScope = {},
    failureLimit = 20,
  ): Promise<QueueStatus> {
    const where = this.resolveScope(scope);

    const [pending, processing, failed, recent] = await Promise.all([
      this.prisma.job_queue.count({ where: { ...where, status: 'pending' } }),
      this.prisma.job_queue.count({
        where: { ...where, status: 'processing' },
      }),
      this.prisma.job_queue.count({ where: { ...where, status: 'failed' } }),
      this.prisma.job_queue.findMany({
        where: { ...where, status: 'failed' },
        orderBy: { updated_at: 'desc' },
        take: Math.min(Math.max(failureLimit, 1), 100),
        select: {
          id: true,
          queue: true,
          name: true,
          attempts: true,
          last_error: true,
          updated_at: true,
        },
      }),
    ]);

    return {
      pending,
      processing,
      failed,
      recentFailures: recent.map(redactFailedJob),
    };
  }

  /**
   * Fail-closed scope resolution. Returns the Prisma `where` fragment, or
   * throws when the caller's scope cannot be resolved to something provable.
   */
  private resolveScope(scope: QueueStatusScope): { tenant_id?: string } {
    if (!scope.organizationScope?.tenantWide) {
      this.logger.warn(
        `Queue status denied: tenant-wide role-row scope is required ` +
          `(userId=${scope.userId ?? 'unknown'})`,
      );
      throw new ForbiddenException(
        'Queue status requires tenant-wide organization authority',
      );
    }
    if (scope.tenantId) {
      return { tenant_id: scope.tenantId };
    }

    const isPlatformAdmin = (scope.roles ?? []).some(
      (role) => normalizeRole(role) === APP_ROLES.PLATFORM_ADMIN,
    );

    if (!isPlatformAdmin) {
      this.logger.warn(
        `Queue status denied: no tenant context and no ${APP_ROLES.PLATFORM_ADMIN} role ` +
          `(userId=${scope.userId ?? 'unknown'}, roles=${(scope.roles ?? []).join(',') || 'none'})`,
      );
      throw new ForbiddenException(
        'Queue status requires a tenant context or the platform_admin role',
      );
    }

    // Global, cross-tenant view — granted by role, not by absence of a tenant.
    return {};
  }
}
