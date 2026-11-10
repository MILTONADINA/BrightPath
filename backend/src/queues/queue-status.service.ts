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
  /** Registered error code / reason class only (FR-011). */
  error_code: string | null;
  updated_at: Date | null;
}

/** Queue health snapshot returned by GET /queues/status. */
export interface QueueStatus {
  pending: number;
  processing: number;
  failed: number;
  blocked: number;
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

type FailedJobRow = Omit<FailedJobSummary, 'error_code'>;

interface ResolvedScope {
  where: { tenant_id?: string; organization_id?: { in: string[] } };
  /** Platform operator: control-plane counts only, no per-job rows. */
  controlPlaneOnly: boolean;
}

/**
 * Read-only queue observability (feature 95 FR-011).
 *
 * SCOPE IS DERIVED FROM THE AUTHORIZING ROLE ROWS, NOT FROM A TENANT'S ABSENCE.
 * - Caller with a tenant and a tenant-wide grant -> that tenant's jobs.
 * - Caller with a tenant and school-scoped grants -> tenant AND leaf-school
 *   (`organization_id`) predicates; global/unscoped rows are not visible.
 * - PLATFORM_ADMIN with no tenant -> control-plane counts only (no job rows,
 *   no error details from any tenant).
 * - Anything else -> DENIED (403) and logged.
 * `last_error` leaves only as a registered code + generic message.
 */
@Injectable()
export class QueueStatusService {
  private readonly logger = new Logger(QueueStatusService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getStatus(
    scope: QueueStatusScope = {},
    failureLimit = 20,
  ): Promise<QueueStatus> {
    const { where, controlPlaneOnly } = this.resolveScope(scope);
    const count = (status: string) =>
      this.prisma.job_queue.count({ where: { ...where, status } });

    const [pending, processing, failed, blocked, recent] = await Promise.all([
      count('pending'),
      count('processing'),
      count('failed'),
      count('blocked'),
      controlPlaneOnly
        ? Promise.resolve([] as FailedJobRow[])
        : this.prisma.job_queue.findMany({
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
      blocked,
      recentFailures: recent.map(redactFailedJob),
    };
  }

  /** Fail-closed scope resolution (tenant + leaf-school predicates). */
  private resolveScope(scope: QueueStatusScope): ResolvedScope {
    const orgScope = scope.organizationScope;
    if (scope.tenantId) {
      if (orgScope?.tenantWide) {
        return { where: { tenant_id: scope.tenantId }, controlPlaneOnly: false };
      }
      if (orgScope && orgScope.organizationIds.length > 0) {
        return {
          where: {
            tenant_id: scope.tenantId,
            organization_id: { in: [...orgScope.organizationIds] },
          },
          controlPlaneOnly: false,
        };
      }
      return this.deny(scope, 'no tenant-wide or school-scoped authorizing row');
    }

    const isPlatformAdmin = (scope.roles ?? []).some(
      (role) => normalizeRole(role) === APP_ROLES.PLATFORM_ADMIN,
    );
    if (!isPlatformAdmin || !orgScope?.tenantWide) {
      return this.deny(scope, `no tenant context and no ${APP_ROLES.PLATFORM_ADMIN} grant`);
    }
    // Control-plane counts only — granted by role, not by absence of a tenant.
    return { where: {}, controlPlaneOnly: true };
  }

  private deny(scope: QueueStatusScope, reason: string): never {
    this.logger.warn(
      `Queue status denied: ${reason} (userId=${scope.userId ?? 'unknown'})`,
    );
    throw new ForbiddenException('Queue status requires an authorized scope');
  }
}
