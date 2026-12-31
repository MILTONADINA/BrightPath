import { Controller, Get, Inject, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CohortExportGenerationService } from './cohort-export-generation.service';
import {
  COHORT_EXPORT_ARTIFACT_STORE,
  COHORT_EXPORT_GRANT_TABLE,
  COHORT_EXPORT_ISSUER,
  COHORT_EXPORT_POLICY,
  COHORT_EXPORT_SOURCES,
  type CohortExportArtifactStore,
  type CohortExportGrantSource,
  type CohortExportIssuer,
  type CohortExportPolicy,
  type CohortExportSources,
} from './cohort-export-ports';
import { runCohortExportWorker } from './cohort-export-worker.helper';
import { CohortExportCronRunResultDto } from './dto/cohort-export-cron.dto';

/**
 * Internal scheduled-task endpoint for feature 52 export generation (FR-004..FR-009).
 *
 * GET /api/v1/internal/cron/cohort-export-generate, invoked by Vercel Cron with the
 * CRON_SECRET bearer (CronSecretGuard, fail-closed when the secret is unset), mirroring
 * files-cron.controller: an in-process @Cron does not fire on serverless functions.
 * It drains one bounded batch (at most 100 jobs) through
 * CohortExportGenerationService.runOnce and issues VERIFIED official documents.
 *
 * The route takes no parameters: every scope comes from the claimed job rows. With the
 * default bindings (UNDECIDED_COHORT_EXPORT_POLICY, no grants, no store, no issuer) a
 * claimed job ends FAILED/PURPOSE_DISABLED and nothing is generated or issued.
 * Excluded from the public OpenAPI surface (internal, not a client operation).
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class CohortExportCronController {
  private readonly logger = new Logger(CohortExportCronController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly generation: CohortExportGenerationService,
    @Inject(COHORT_EXPORT_POLICY) private readonly policy: CohortExportPolicy,
    @Inject(COHORT_EXPORT_SOURCES)
    private readonly sources: CohortExportSources,
    @Inject(COHORT_EXPORT_ARTIFACT_STORE)
    private readonly store: CohortExportArtifactStore,
    @Inject(COHORT_EXPORT_GRANT_TABLE)
    private readonly grants: CohortExportGrantSource,
    @Inject(COHORT_EXPORT_ISSUER) private readonly issuer: CohortExportIssuer,
  ) {}

  @Get('cohort-export-generate')
  @ApiOkResponse({ type: CohortExportCronRunResultDto })
  async run(): Promise<CohortExportCronRunResultDto> {
    const summary = await runCohortExportWorker({
      prisma: this.prisma,
      policy: this.policy,
      sources: this.sources,
      store: this.store,
      grants: this.grants,
      issuer: this.issuer,
      runner: this.generation,
      logger: this.logger,
    });
    return { ok: true, ...summary };
  }
}
