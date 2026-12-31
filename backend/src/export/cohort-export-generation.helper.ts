import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { export_jobs } from '@prisma/client';
import {
  cohortExportCapability,
  holdsCohortExportCapability,
} from '../common/capabilities/api-cohort-export.capabilities';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  CohortExportPurpose,
  CohortTruncationEvidence,
} from './api-cohort-export.helper';
import { isStoredExportGrants } from './cohort-export-ports';
import { exportAuditRow } from './cohort-export-mapping.helper';
import type { CohortExportGrantSource } from './cohort-export-ports';
import type { CohortSnapshot } from './cohort-export-snapshot.helper';

/**
 * BPB-API-COHORT-EXPORT FR-006/FR-014 generation helpers. Re-authorization always reads
 * the CURRENT stored grants for the one leaf; a grant at a sibling school contributes
 * nothing.
 */
export async function currentlyHoldsCapability(
  prisma: UserRoleScopeReader,
  grants: CohortExportGrantSource,
  tenantId: string,
  userId: string,
  organizationId: string,
  purpose: CohortExportPurpose,
  action: 'REQUEST' | 'RETRIEVE',
  secondFactorVerified = false,
): Promise<boolean> {
  if (isStoredExportGrants(grants)) {
    try {
      return await grants.holds({
        tenantId,
        organizationId,
        userId,
        capability: cohortExportCapability(purpose, action),
        secondFactorVerified,
      });
    } catch (error) {
      // PROVISIONAL: a background act has no session, so it fails closed.
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        return false;
      throw error;
    }
  }
  const rows = await resolveActorRoleRows(prisma, tenantId, userId);
  const roles = rolesEffectiveInOrganization(rows, organizationId);
  return holdsCohortExportCapability(
    roles,
    cohortExportCapability(purpose, action),
    grants,
  );
}

/** Snapshot member rows for the identifier-set table (one per frozen member). */
export function snapshotMemberRows(
  tenantId: string,
  organizationId: string,
  exportId: string,
  snapshot: CohortSnapshot,
) {
  return snapshot.members.map((m, ordinal) => ({
    tenant_id: tenantId,
    organization_id: organizationId,
    export_id: exportId,
    ordinal,
    source_id: m.source_id,
    source_version: m.source_version,
    member_organization_id: m.organization_id,
  }));
}

export class GenerationTimeout extends Error {
  constructor() {
    super('export generation timed out');
  }
}

/** Run `work` with a deadline; the caller maps a timeout to FAILED/TIMEOUT, never READY. */
export async function withDeadline<T>(
  work: Promise<T>,
  ms: number,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new GenerationTimeout()), ms);
  });
  try {
    return await Promise.race([work, deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function addSeconds(at: Date, seconds: number): Date {
  return new Date(at.getTime() + seconds * 1000);
}

/** The job fields the fail path needs. */
export interface FailableJob {
  id: string;
  tenant_id: string;
  organization_id: string;
  requester_id: string;
}

/**
 * Move a not-yet-finished job to FAILED with a typed reason and its audit row in one
 * transaction. A job that already finished (or was cancelled) is left as it is.
 */
export async function failExportJob(
  prisma: PrismaService,
  job: FailableJob,
  reason: string,
): Promise<'FAILED'> {
  await prisma.$transaction(async (tx) => {
    const res = await tx.export_jobs.updateMany({
      where: {
        id: job.id,
        tenant_id: job.tenant_id,
        organization_id: job.organization_id,
        // VERIFIED is an official document not yet issued (FR-009): it may still fail.
        state: {
          in: ['REQUESTED', 'SNAPSHOT_BOUND', 'GENERATING', 'VERIFIED'],
        },
      },
      data: {
        state: 'FAILED',
        failure_reason: reason,
        artifact_digest: null,
        completeness: null,
        state_changed_at: new Date(),
      },
    });
    if (res.count === 1) {
      await tx.audit_logs.create({
        data: exportAuditRow(
          job.tenant_id,
          job.organization_id,
          job.requester_id,
          job.id,
          'export.failed',
          { reason },
        ),
      });
    }
  });
  return 'FAILED';
}

/**
 * FR-006: persist the frozen cohort (compare-and-set REQUESTED -> SNAPSHOT_BOUND), its
 * identifier set and the audit row in one transaction.
 */
export async function persistSnapshotBinding(
  prisma: PrismaService,
  job: FailableJob,
  snapshot: CohortSnapshot,
  template: { template_id: string; template_version: string },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const res = await tx.export_jobs.updateMany({
      where: {
        id: job.id,
        tenant_id: job.tenant_id,
        organization_id: job.organization_id,
        state: 'REQUESTED',
      },
      data: {
        state: 'SNAPSHOT_BOUND',
        cohort_row_count: snapshot.cohort_row_count,
        cohort_digest: snapshot.cohort_digest,
        as_of: snapshot.as_of,
        template_id: template.template_id,
        template_version: template.template_version,
        state_changed_at: new Date(),
      },
    });
    if (res.count !== 1) throw new Error('export state changed concurrently');
    await tx.export_snapshot_members.createMany({
      data: snapshotMemberRows(
        job.tenant_id,
        job.organization_id,
        job.id,
        snapshot,
      ),
    });
    await tx.audit_logs.create({
      data: exportAuditRow(
        job.tenant_id,
        job.organization_id,
        job.requester_id,
        job.id,
        'export.snapshot_bound',
        { rows: snapshot.cohort_row_count },
      ),
    });
  });
}

/**
 * FR-006 / FR-010: the size of the frozen cohort. The bound row count is
 * authoritative; without it the snapshot members are counted by the database
 * (never by a read capped at the row limit, which could not show a cap).
 */
export async function boundCohortRowCount(
  prisma: PrismaService,
  job: Pick<
    export_jobs,
    'id' | 'tenant_id' | 'organization_id' | 'cohort_row_count'
  >,
): Promise<number> {
  if (job.cohort_row_count !== null) return job.cohort_row_count;
  return prisma.export_snapshot_members.count({
    where: {
      tenant_id: job.tenant_id,
      organization_id: job.organization_id,
      export_id: job.id,
    },
  });
}

export interface GenerationResult {
  state: 'READY' | 'VERIFIED' | 'PARTIAL';
  completeness: 'COMPLETE' | 'PARTIAL';
  truncation: CohortTruncationEvidence | null;
  digest: string;
  objectRef: string;
  sizeBytes: number;
  rowCount: number;
  format: string;
  expiresAt: Date;
}

/**
 * FR-006: record the content-addressed artifact and finish the job in one transaction.
 * The job update is a compare-and-set from GENERATING, so a job cancelled while it
 * rendered is never finished; returns whether this call finished it.
 */
export async function finalizeGeneration(
  prisma: PrismaService,
  job: FailableJob,
  r: GenerationResult,
): Promise<boolean> {
  const scope = {
    tenant_id: job.tenant_id,
    organization_id: job.organization_id,
  };
  return prisma.$transaction(async (tx) => {
    await tx.export_artifacts.createMany({
      data: [
        {
          ...scope,
          digest: r.digest,
          object_ref: r.objectRef,
          size_bytes: r.sizeBytes,
          format: r.format,
          row_count: r.rowCount,
        },
      ],
      skipDuplicates: true,
    });
    const res = await tx.export_jobs.updateMany({
      where: { ...scope, id: job.id, state: 'GENERATING' },
      data: {
        state: r.state,
        completeness: r.completeness,
        truncation_evidence: r.truncation ? { ...r.truncation } : undefined,
        artifact_digest: r.digest,
        artifact_row_count: r.rowCount,
        expires_at: r.expiresAt,
        retain_until: r.expiresAt,
        state_changed_at: new Date(),
      },
    });
    if (res.count !== 1) return false;
    await tx.audit_logs.create({
      data: exportAuditRow(
        job.tenant_id,
        job.organization_id,
        job.requester_id,
        job.id,
        r.state === 'PARTIAL' ? 'export.partial' : 'export.generated',
        { rows: r.rowCount },
      ),
    });
    return true;
  });
}

/** SNAPSHOT_BOUND -> GENERATING (a restart re-enters GENERATING from the frozen cohort). */
export async function markGenerating(
  prisma: PrismaService,
  job: FailableJob,
): Promise<void> {
  await prisma.export_jobs.updateMany({
    where: {
      id: job.id,
      tenant_id: job.tenant_id,
      organization_id: job.organization_id,
      state: { in: ['SNAPSHOT_BOUND', 'GENERATING'] },
    },
    data: { state: 'GENERATING', state_changed_at: new Date() },
  });
}
