import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import {
  assertReportDeliveryResult,
  ReportDeliveryResult,
} from './report-delivery-result';
import { AppRole } from '../auth/app-roles';
import { assertReportCardClassAccess } from '../academic/report-cards/report-card-class-authz.helper';
import {
  publicQueueErrorCode,
  publicQueueFailureMessage,
} from './queue-public-error.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { JOBS_CAPABILITIES } from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import { resolveJobsCapabilityScope } from './job-read-capability.helper';

export interface ReportJobResult {
  jobId: string;
  status: string;
  result: ReportDeliveryResult | null;
  error: string | null;
  /** Registered error code / reason class only; never raw provider text (FR-011). */
  error_code?: string | null;
}

/**
 * FR-011 leaf-school predicate. Report jobs are school work: the school is the
 * persisted class's `organization_id` (read with the tenant predicate). A
 * tenant-wide grant covers every school of the tenant; a school-scoped grant
 * covers only its schools. Anything else answers the SAME 404 as an absent id.
 */
function scopeCoversSchool(
  scope: ActorOrganizationScope,
  organizationId: string,
): boolean {
  return scope.tenantWide || scope.organizationIds.includes(organizationId);
}

function persistedResult(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return undefined;
  }
  return (payload as Record<string, unknown>).result;
}

function persistedClassId(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const value = (payload as Record<string, unknown>).classId;
  return typeof value === 'string' ? value : null;
}

@Injectable()
export class JobResultService {
  constructor(private readonly prisma: PrismaService) {}

  async getReportResult(
    jobId: string,
    tenantId?: string | null,
    userId?: string | null,
    roles: AppRole[] = [],
  ): Promise<ReportJobResult> {
    if (!tenantId || !userId) {
      throw new ForbiddenException('A tenant-scoped caller is required');
    }
    // FR-011: authority is the caller's role ROWS carrying
    // jobs.report_result.read in THIS tenant (fail closed, 403 before any job
    // lookup, so the denial is no existence oracle). `roles` feeds only the
    // retained assertReportCardClassAccess class check below.
    const organizationScope = await resolveJobsCapabilityScope(
      this.prisma,
      JOBS_CAPABILITIES.REPORT_RESULT_READ,
      tenantId,
      userId,
    );

    const row = await this.prisma.job_queue.findFirst({
      where: {
        id: jobId,
        tenant_id: tenantId,
        queue: QUEUE_NAMES.REPORT,
        name: 'generate-bulk-reports',
      },
      select: {
        id: true,
        status: true,
        payload: true,
        last_error: true,
        organization_id: true,
      },
    });
    if (!row) throw new NotFoundException('Report job not found');
    const classId = persistedClassId(row.payload);
    if (!classId) {
      throw new InternalServerErrorException(
        'Report job is missing its class authorization scope',
      );
    }
    const klass = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (
      !klass ||
      (row.organization_id !== null &&
        row.organization_id !== klass.organization_id) ||
      !scopeCoversSchool(organizationScope, klass.organization_id)
    ) {
      throw new NotFoundException('Report job not found');
    }
    await assertReportCardClassAccess(
      this.prisma,
      tenantId,
      classId,
      userId,
      roles,
    );

    if (row.status !== 'completed') {
      return {
        jobId: row.id,
        status: row.status,
        result: null,
        error:
          row.status === 'failed' || row.status === 'blocked'
            ? publicQueueFailureMessage(row.last_error)
            : null,
        error_code:
          row.status === 'failed' || row.status === 'blocked'
            ? publicQueueErrorCode(row.last_error)
            : null,
      };
    }

    try {
      return {
        jobId: row.id,
        status: row.status,
        result: assertReportDeliveryResult(persistedResult(row.payload)),
        error: null,
      };
    } catch (error) {
      throw new InternalServerErrorException(
        'Completed report job has no durable result',
        { cause: error },
      );
    }
  }
}
