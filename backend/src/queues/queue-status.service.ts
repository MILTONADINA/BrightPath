import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JOBS_CAPABILITIES } from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import { redactFailedJob } from './queue-public-error.helper';
import { DEAD_LETTER_LIST_MAX } from './job-dead-letter.helper';
import {
  holdsGlobalJobsCapability,
  resolveJobsCapabilityScope,
} from './job-read-capability.helper';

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
  /** SCALE-4: jobs whose retry budget is exhausted (dead-letter state). */
  deadLettered: number;
  /** Newest dead letters in scope, at most DEAD_LETTER_LIST_MAX; empty for control-plane. */
  recentDeadLetters: FailedJobSummary[];
}

/**
 * Caller identity for the queue status read, from server-derived signed
 * context only: `tenantId` from the JWT profile (SupabaseStrategy) and
 * `userId` from the verified subject. Role labels are deliberately NOT an
 * input: authority comes from the caller's persisted role rows for
 * JOBS_CAPABILITIES.QUEUE_STATUS_READ (FR-011).
 */
export interface QueueStatusScope {
  tenantId?: string | null;
  userId?: string;
}

type FailedJobRow = Omit<FailedJobSummary, 'error_code'>;

const FAILED_JOB_SELECT = {
  id: true,
  queue: true,
  name: true,
  attempts: true,
  last_error: true,
  updated_at: true,
} as const;

interface ResolvedScope {
  where: { tenant_id?: string; organization_id?: { in: string[] } };
  /** Platform operator: control-plane counts only, no per-job rows. */
  controlPlaneOnly: boolean;
}

/**
 * Read-only queue observability (feature 95 FR-011).
 *
 * SCOPE IS DERIVED FROM THE ROLE ROWS THAT CARRY jobs.queue_status.read, NOT
 * FROM A ROLE LABEL OR A TENANT'S ABSENCE.
 * - Caller with a tenant and a tenant-wide capability row -> that tenant's jobs.
 * - Caller with a tenant and school-scoped capability rows -> tenant AND
 *   leaf-school (`organization_id`) predicates; unscoped rows are not visible.
 * - No tenant and a GLOBAL PLATFORM_ADMIN capability row -> control-plane
 *   counts only (no job rows, no error details from any tenant).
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
    const { where, controlPlaneOnly } = await this.resolveScope(scope);
    const count = (status: string) =>
      this.prisma.job_queue.count({ where: { ...where, status } });

    const take = Math.min(Math.max(failureLimit, 1), DEAD_LETTER_LIST_MAX);
    const [pending, processing, failed, blocked, recent, deadLettered, dead] =
      await Promise.all([
        count('pending'),
        count('processing'),
        count('failed'),
        count('blocked'),
        controlPlaneOnly
          ? Promise.resolve([] as FailedJobRow[])
          : this.prisma.job_queue.findMany({
              where: { ...where, status: 'failed' },
              orderBy: { updated_at: 'desc' },
              take,
              select: FAILED_JOB_SELECT,
            }),
        this.prisma.job_queue.count({
          where: { ...where, dead_lettered_at: { not: null } },
        }),
        controlPlaneOnly
          ? Promise.resolve([] as FailedJobRow[])
          : this.prisma.job_queue.findMany({
              where: { ...where, dead_lettered_at: { not: null } },
              orderBy: [{ dead_lettered_at: 'desc' }, { id: 'desc' }],
              take,
              select: FAILED_JOB_SELECT,
            }),
      ]);

    return {
      pending,
      processing,
      failed,
      blocked,
      recentFailures: recent.map(redactFailedJob),
      deadLettered,
      recentDeadLetters: dead.map(redactFailedJob),
    };
  }

  /** Fail-closed, capability-derived scope (tenant + leaf-school predicates). */
  private async resolveScope(scope: QueueStatusScope): Promise<ResolvedScope> {
    if (scope.tenantId) {
      const orgScope = await resolveJobsCapabilityScope(
        this.prisma,
        JOBS_CAPABILITIES.QUEUE_STATUS_READ,
        scope.tenantId,
        scope.userId,
      );
      if (orgScope.tenantWide) {
        return {
          where: { tenant_id: scope.tenantId },
          controlPlaneOnly: false,
        };
      }
      if (orgScope.organizationIds.length > 0) {
        return {
          where: {
            tenant_id: scope.tenantId,
            organization_id: { in: [...orgScope.organizationIds] },
          },
          controlPlaneOnly: false,
        };
      }
      return this.deny(scope, 'no tenant-wide or school-scoped capability row');
    }
    const global = await holdsGlobalJobsCapability(
      this.prisma,
      JOBS_CAPABILITIES.QUEUE_STATUS_READ,
      scope.userId,
    );
    if (!global) {
      return this.deny(
        scope,
        'no tenant context and no global control-plane capability row',
      );
    }
    // Control-plane counts only: granted by a global capability row.
    return { where: {}, controlPlaneOnly: true };
  }

  private deny(scope: QueueStatusScope, reason: string): never {
    this.logger.warn(
      `Queue status denied: ${reason} (userId=${scope.userId ?? 'unknown'})`,
    );
    throw new ForbiddenException('Queue status requires an authorized scope');
  }
}
