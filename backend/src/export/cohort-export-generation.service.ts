import { Inject, Injectable, Logger } from '@nestjs/common';
import type { export_jobs } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  decideGenerationOutcome,
  type CohortExportPurpose,
  type CohortExportState,
} from './api-cohort-export.helper';
import {
  COHORT_EXPORT_ARTIFACT_STORE,
  COHORT_EXPORT_GRANT_TABLE,
  COHORT_EXPORT_POLICY,
  COHORT_EXPORT_SOURCES,
  CohortTooLargeError,
  isCustodyBound,
  type CohortExportArtifactStore,
  type CohortExportGrantSource,
  type CohortExportPolicy,
  type CohortExportSource,
  type CohortExportSources,
} from './cohort-export-ports';
import {
  bindCohortSnapshot,
  checkSourceAgainstSnapshot,
  renderCohortCsv,
} from './cohort-export-snapshot.helper';
import {
  addSeconds,
  boundCohortRowCount,
  currentlyHoldsCapability,
  failExportJob,
  finalizeGeneration,
  markGenerating,
  GenerationTimeout,
  persistSnapshotBinding,
  withDeadline,
} from './cohort-export-generation.helper';

/**
 * BPB-API-COHORT-EXPORT FR-006, FR-007, FR-010: bind one frozen cohort, then render only
 * that cohort. A source change, cancel, timeout, process failure or revoked requester
 * ends FAILED; a cap ends PARTIAL with truncation evidence; nothing else is READY.
 * Invoked by CohortExportCronController (cohort-export-worker.helper.ts); state survives a
 * killed process, and an official VERIFIED result is issued by the official-issue helper.
 */
@Injectable()
export class CohortExportGenerationService {
  private readonly logger = new Logger(CohortExportGenerationService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_EXPORT_POLICY) private readonly policy: CohortExportPolicy,
    @Inject(COHORT_EXPORT_SOURCES)
    private readonly sources: CohortExportSources,
    @Inject(COHORT_EXPORT_ARTIFACT_STORE)
    private readonly store: CohortExportArtifactStore,
    @Inject(COHORT_EXPORT_GRANT_TABLE)
    private readonly grants: CohortExportGrantSource,
  ) {}

  async runOnce(
    tenantId: string,
    exportId: string,
  ): Promise<CohortExportState> {
    // System worker path: the job itself supplies the leaf for every later predicate.
    const job = await this.prisma.export_jobs.findFirst({
      where: { id: exportId, tenant_id: tenantId },
    });
    if (!job) return 'FAILED';
    const purpose = job.purpose as CohortExportPurpose;
    const source = this.sources.find((s) => s.purpose === purpose);
    const policy = this.policy.forPurpose(purpose);
    if (!source || !policy || !isCustodyBound(job))
      return failExportJob(this.prisma, job, 'PURPOSE_DISABLED');
    const authorized = await currentlyHoldsCapability(
      this.prisma,
      this.grants,
      tenantId,
      job.requester_id,
      job.organization_id,
      purpose,
      'REQUEST',
    );
    if (!authorized)
      return failExportJob(this.prisma, job, 'REQUESTER_REVOKED');
    if (job.state === 'REQUESTED') {
      const refusal = await this.bind(job, source);
      if (refusal) return failExportJob(this.prisma, job, refusal);
    } else if (job.state !== 'SNAPSHOT_BOUND' && job.state !== 'GENERATING') {
      return job.state as CohortExportState;
    }
    await markGenerating(this.prisma, job);
    try {
      return await withDeadline(
        this.generate(job, source, policy.retention_seconds),
        policy.generation_timeout_ms,
      );
    } catch (err) {
      const reason =
        err instanceof GenerationTimeout ? 'TIMEOUT' : 'PROCESS_FAILED';
      this.logger.warn(`export ${job.id} generation ended ${reason}`);
      return failExportJob(this.prisma, job, reason);
    }
  }

  /** Resolve the cohort under the job's one leaf and freeze it. */
  private async bind(
    job: export_jobs,
    source: CohortExportSource,
  ): Promise<string | null> {
    try {
      const members = await source.resolveMembers(
        job.tenant_id,
        { tenantWide: false, organizationIds: [job.organization_id] },
        job.filters as Record<string, string>,
      );
      await persistSnapshotBinding(
        this.prisma,
        job,
        bindCohortSnapshot(members, new Date()),
        source,
      );
      return null;
    } catch (err) {
      return err instanceof CohortTooLargeError
        ? 'COHORT_TOO_LARGE'
        : 'FILTER_REFUSED';
    }
  }

  private async generate(
    job: export_jobs,
    source: CohortExportSource,
    retentionSeconds: number,
  ): Promise<CohortExportState> {
    const scope = {
      tenant_id: job.tenant_id,
      organization_id: job.organization_id,
    };
    const members = await this.prisma.export_snapshot_members.findMany({
      where: { ...scope, export_id: job.id },
      orderBy: { ordinal: 'asc' },
      take: job.row_limit,
    });
    const frozen = bindCohortSnapshot(
      members.map((m) => ({
        source_id: m.source_id,
        source_version: m.source_version,
        organization_id: m.member_organization_id,
      })),
      job.as_of ?? new Date(),
    );
    const read = await source.readRows(
      job.tenant_id,
      [job.organization_id],
      members.map((m) => m.source_id),
      job.filters as Record<string, string>,
    );
    const check = checkSourceAgainstSnapshot(
      frozen,
      read.versions,
      job.tenant_id,
    );
    const rendered = renderCohortCsv(source.columns, read.rows, job.row_limit);
    const verdict = decideGenerationOutcome({
      cancelled: false,
      timedOut: false,
      processFailed: false,
      sourceChanged: !check.ok,
      rowCap: job.row_limit,
      cohortRowCount: await boundCohortRowCount(this.prisma, job),
      renderedRowCount: rendered.row_count,
      artifactDigest:
        rendered.bytes.length <= job.byte_limit ? rendered.digest : null,
      unsafeActiveContent: false,
      requiresVerification: job.official_document,
    });
    if (verdict.state === 'FAILED')
      return failExportJob(this.prisma, job, verdict.reason);
    const stored = await this.store.put(
      job.tenant_id,
      rendered.digest,
      rendered.bytes,
    );
    const done = await finalizeGeneration(this.prisma, job, {
      state: verdict.state,
      completeness: verdict.completeness,
      truncation: verdict.state === 'PARTIAL' ? verdict.truncation : null,
      digest: rendered.digest,
      objectRef: stored.object_ref,
      sizeBytes: rendered.bytes.length,
      rowCount: rendered.row_count,
      format: source.format,
      expiresAt: addSeconds(new Date(), retentionSeconds),
    });
    // Cancelled while rendering: the compare-and-set lost, so the job is never READY.
    return done ? verdict.state : 'FAILED';
  }
}
