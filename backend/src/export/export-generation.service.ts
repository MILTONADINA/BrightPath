import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canTransition,
  type ExportState,
} from './graph-api-cohort-export-policy-helper';
import {
  exportOrganizationWhere,
  exportRequestScope,
} from './export-lifecycle-common.helper';
import {
  verdictForPagedRead,
  SNAPSHOT_CONFLICT_LABEL,
  type PagedReadPage,
  type PagedReadVerdict,
} from './export-paged-read-verdict.helper';

export interface PagedReadView {
  export_id: string;
  verdict: PagedReadVerdict['verdict'];
  conflict_label: string | null;
  state: ExportState;
  truncation: PagedReadVerdict['truncation'];
}

/**
 * FR-007 / US-52.2: applies the page-by-page snapshot verdict inside the one
 * guarded state write of a generation. A changed page or row count is a typed
 * conflict that fails the export and writes no completeness claim; a capped
 * read is PARTIAL; only a COMPLETE read keeps the export GENERATING (READY needs
 * a bound artifact digest, which is a separate step). Every read and write
 * predicates tenant and the caller's school scope.
 */
@Injectable()
export class ExportGenerationService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPagedRead(
    userId: string,
    tenantId: string,
    exportId: string,
    pages: readonly PagedReadPage[],
    now: Date = new Date(),
  ): Promise<PagedReadView> {
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const job = await this.prisma.export_jobs.findFirst({
      where: {
        id: exportId,
        tenant_id: tenantId,
        ...exportOrganizationWhere(scope),
      },
    });
    if (!job) throw new NotFoundException();
    if (job.cohort_row_count === null) {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'The cohort is not frozen; no generation read can be checked.',
      );
    }
    const from = job.state as ExportState;
    if (from !== 'SNAPSHOT_BOUND' && from !== 'GENERATING') {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'Pages can be checked only while the export is generating.',
      );
    }
    const verdict = verdictForPagedRead({
      snapshotRowCount: job.cohort_row_count,
      pages,
      rowCap: job.row_limit,
    });
    const to: ExportState =
      verdict.verdict === 'CONFLICT'
        ? 'FAILED'
        : verdict.verdict === 'PARTIAL'
          ? 'PARTIAL'
          : 'GENERATING';
    if (to !== from && !canTransition(from, to)) {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'This generation read cannot move the export to that state.',
      );
    }
    const written = await this.prisma.export_jobs.updateMany({
      where: {
        id: exportId,
        tenant_id: tenantId,
        organization_id: job.organization_id,
        state: job.state,
      },
      data: {
        state: to,
        completeness:
          verdict.verdict === 'COMPLETE'
            ? 'COMPLETE'
            : verdict.verdict === 'PARTIAL'
              ? 'PARTIAL'
              : null,
        artifact_row_count:
          verdict.verdict === 'CONFLICT' ? null : verdict.truncation.rowCount,
        truncation_evidence: {
          verdict: verdict.verdict,
          conflict_label:
            verdict.verdict === 'CONFLICT' ? SNAPSHOT_CONFLICT_LABEL : null,
          ...verdict.truncation,
        } as Prisma.InputJsonValue,
      },
    });
    if (written.count === 0) {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'The export changed while its pages were checked.',
      );
    }
    return {
      export_id: exportId,
      verdict: verdict.verdict,
      conflict_label:
        verdict.verdict === 'CONFLICT' ? SNAPSHOT_CONFLICT_LABEL : null,
      state: to,
      truncation: verdict.truncation,
    };
  }
}
