import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeDigest } from '../common/list-snapshot.helper';
import {
  canTransition,
  catalogueOperationIdFor,
  EXPORT_PURPOSES,
  type ExportPurpose,
  type ExportState,
} from '../common/graph-api-cohort-export-policy-helper';
import {
  asJsonRecord,
  EXPORT_DEFAULT_BYTE_LIMIT,
  EXPORT_DEFAULT_ROW_LIMIT,
  exportOrganizationWhere,
  exportRequestScope,
  exportTenantOf,
  isUniqueViolation,
  toExportJobView,
  type ExportJobView,
} from './export-lifecycle-common.helper';
import {
  listOwnExports,
  type ExportListPage,
} from './export-lifecycle-list.helper';

export {
  EXPORT_DEFAULT_BYTE_LIMIT,
  EXPORT_DEFAULT_ROW_LIMIT,
  EXPORT_REQUEST_ROLES,
  type ExportJobView,
} from './export-lifecycle-common.helper';

export interface ExportRequestInput {
  organizationId: string;
  purpose: ExportPurpose;
  intentId: string;
  filters: Record<string, unknown>;
}

/**
 * FR-004 / FR-005 / US-52.2: the export lifecycle service. Every read and write
 * predicates tenant, requester and the caller's school scope in the same
 * `where`. Absent and not-yours answer identically.
 */
@Injectable()
export class ExportLifecycleService {
  constructor(private readonly prisma: PrismaService) {}

  async requestExport(
    userId: string,
    input: ExportRequestInput,
  ): Promise<ExportJobView> {
    if (!(EXPORT_PURPOSES as readonly string[]).includes(input.purpose)) {
      throw new DomainException(
        ErrorCode.EXPORT_PURPOSE_UNSUPPORTED,
        'This export purpose is not available.',
      );
    }
    const tenantId = await exportTenantOf(this.prisma, userId);
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    if (
      !scope.tenantWide &&
      !scope.organizationIds.includes(input.organizationId)
    ) {
      throw new ForbiddenException('No role row authorizes this export');
    }
    const filtersDigest = scopeDigest(input.filters);
    try {
      const job = await this.prisma.export_jobs.create({
        data: {
          tenant_id: tenantId,
          organization_id: input.organizationId,
          requester_id: userId,
          purpose: input.purpose,
          catalogue_operation_id: catalogueOperationIdFor(input.purpose),
          intent_id: input.intentId,
          state: 'REQUESTED',
          filters: input.filters as Prisma.InputJsonValue,
          row_limit: EXPORT_DEFAULT_ROW_LIMIT,
          byte_limit: EXPORT_DEFAULT_BYTE_LIMIT,
        },
      });
      return toExportJobView(job);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Same intent, requester, purpose, school and filters: the existing job is
      // returned (ZERO_OR_ONE). A different request under that key conflicts.
      const existing = await this.prisma.export_jobs.findUnique({
        where: {
          tenant_id_intent_id: {
            tenant_id: tenantId,
            intent_id: input.intentId,
          },
        },
      });
      if (
        existing &&
        existing.requester_id === userId &&
        existing.purpose === input.purpose &&
        existing.organization_id === input.organizationId &&
        scopeDigest(asJsonRecord(existing.filters)) === filtersDigest
      ) {
        return toExportJobView(existing);
      }
      throw new DomainException(
        ErrorCode.EXPORT_INTENT_CONFLICT,
        'This intent key was used for a different export request.',
      );
    }
  }

  async getExport(userId: string, jobId: string): Promise<ExportJobView> {
    const job = await this.readOwnJob(userId, jobId);
    return toExportJobView(job);
  }

  /** FR-001: keyset page of the caller's own jobs, scoped before the page is taken. */
  listExports(
    userId: string,
    input: { limit: number; after?: string },
  ): Promise<ExportListPage> {
    return listOwnExports(this.prisma, userId, input);
  }

  /**
   * FR-005: cancel before READY ends in FAILED and never READY. A replay of a
   * cancel returns the same terminal state. The guarded `updateMany` makes a
   * race with a concurrent transition a no-op, not a second effect.
   */
  async cancelExport(userId: string, jobId: string): Promise<ExportJobView> {
    const job = await this.readOwnJob(userId, jobId);
    if (job.state === 'FAILED') return toExportJobView(job);
    if (!canTransition(job.state as ExportState, 'FAILED')) {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'This export can no longer be cancelled.',
      );
    }
    await this.prisma.export_jobs.updateMany({
      where: {
        id: jobId,
        tenant_id: job.tenant_id,
        organization_id: job.organization_id,
        requester_id: userId,
        state: job.state,
      },
      data: { state: 'FAILED', state_changed_at: new Date() },
    });
    return this.getExport(userId, jobId);
  }

  private async readOwnJob(userId: string, jobId: string) {
    const tenantId = await exportTenantOf(this.prisma, userId);
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const job = await this.prisma.export_jobs.findFirst({
      where: {
        id: jobId,
        tenant_id: tenantId,
        requester_id: userId,
        ...exportOrganizationWhere(scope),
      },
    });
    if (!job) throw new NotFoundException();
    return job;
  }
}
