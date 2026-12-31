import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  cancelDecision,
  revokeDecision,
  type CohortExportState,
} from './api-cohort-export.helper';
import {
  COHORT_EXPORT_GRANT_TABLE,
  type CohortExportActor,
  type CohortExportGrantSource,
} from './cohort-export-ports';
import {
  COHORT_EXPORT_JOB_SELECT,
  exportAuditRow,
  exportNotFound,
  toCohortExportJobDto,
} from './cohort-export-mapping.helper';
import { cohortExportVisibleWhere } from './cohort-export-scope.helper';
import type { CohortExportJobDto } from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT FR-005, FR-012, FR-013: cancel and revoke.
 *
 * Cancel is terminal FAILED/CANCELLED with any partial artifact reference dropped; it is
 * never READY, and a replay returns the same cancelled state. Revoke sets
 * REVOKED_FOR_FUTURE_ACCESS and revokes every open retrieval grant so the proxy stops at
 * its next chunk boundary; it never claims that delivered bytes were recalled.
 */
@Injectable()
export class CohortExportLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_EXPORT_GRANT_TABLE)
    private readonly grants: CohortExportGrantSource,
  ) {}

  async cancel(
    actor: CohortExportActor,
    exportId: string,
  ): Promise<CohortExportJobDto> {
    const job = await this.findOwned(actor, exportId, 'CANCEL');
    const decision = cancelDecision(
      job.state as CohortExportState,
      job.failure_reason,
    );
    if (decision === 'ALREADY_CANCELLED')
      return toCohortExportJobDto(job, new Date());
    if (decision === 'NOT_CANCELLABLE') throw stateConflict();
    return this.transition(
      actor,
      job,
      ['REQUESTED', 'SNAPSHOT_BOUND', 'GENERATING', 'VERIFIED'],
      {
        state: 'FAILED',
        failure_reason: 'CANCELLED',
        artifact_digest: null,
        completeness: null,
      },
      'export.cancelled',
    );
  }

  async revoke(
    actor: CohortExportActor,
    exportId: string,
  ): Promise<CohortExportJobDto> {
    const job = await this.findOwned(actor, exportId, 'REVOKE');
    const decision = revokeDecision(job.state as CohortExportState);
    if (decision === 'ALREADY_REVOKED')
      return toCohortExportJobDto(job, new Date());
    if (decision === 'NOT_REVOCABLE') throw stateConflict();
    return this.transition(
      actor,
      job,
      ['READY', 'PARTIAL'],
      {
        state: 'REVOKED_FOR_FUTURE_ACCESS',
      },
      'export.revoked',
    );
  }

  private async findOwned(
    actor: CohortExportActor,
    exportId: string,
    action: 'CANCEL' | 'REVOKE',
  ) {
    const job = await this.prisma.export_jobs.findFirst({
      where: await cohortExportVisibleWhere(
        actor,
        this.grants,
        { id: exportId, requester_id: actor.actorId },
        action,
      ),
      select: { ...COHORT_EXPORT_JOB_SELECT, organization_id: true },
    });
    if (!job) throw exportNotFound();
    return job;
  }

  /** Compare-and-set on the expected states, retrieval revocation and audit in one tx. */
  private async transition(
    actor: CohortExportActor,
    job: { id: string; organization_id: string },
    fromStates: CohortExportState[],
    data: Record<string, unknown>,
    action: string,
  ): Promise<CohortExportJobDto> {
    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const scope = {
        id: job.id,
        tenant_id: actor.tenantId,
        organization_id: job.organization_id,
      };
      const res = await tx.export_jobs.updateMany({
        where: { ...scope, state: { in: fromStates } },
        data: { ...data, state_changed_at: now },
      });
      if (res.count !== 1) throw stateConflict();
      await tx.export_retrievals.updateMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: job.organization_id,
          export_id: job.id,
          revoked_at: null,
        },
        data: { revoked_at: now },
      });
      await tx.audit_logs.create({
        data: exportAuditRow(
          actor.tenantId,
          job.organization_id,
          actor.actorId,
          job.id,
          action,
          { delivered_bytes_recalled: false },
        ),
      });
      return tx.export_jobs.findFirstOrThrow({
        where: scope,
        select: COHORT_EXPORT_JOB_SELECT,
      });
    });
    return toCohortExportJobDto(updated, now);
  }
}

function stateConflict(): DomainException {
  return new DomainException(
    ErrorCode.EXPORT_STATE_CONFLICT,
    'The export is not in a state that allows this action',
  );
}
