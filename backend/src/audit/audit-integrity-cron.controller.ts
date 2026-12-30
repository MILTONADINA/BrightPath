import { Controller, Get, Inject, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  type AuditCheckpointMirror,
  type AuditCheckpointSigner,
} from './audit-checkpoint.port';
import { AuditVerifyService } from './audit-verify.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { runAuditIntegrityPass } from './audit-integrity-pass.helper';
import { AuditIntegrityPassSummaryDto } from './dto/audit-integrity-pass-summary.dto';

/**
 * Internal scheduled-task endpoint for the FR-008 detection SLO.
 *
 * GET /api/v1/internal/cron/audit-integrity: invoked by Vercel Cron every 15
 * minutes (CronSecretGuard / CRON_SECRET bearer), mirroring
 * files-cron.controller: an in-process @Cron does not fire on request-scoped
 * serverless functions. Before this route sealing, checkpointing and
 * verification ran only when someone exported or verified, so a mutated
 * retained fact could stay undetected indefinitely.
 *
 * The pass seals pending authoritative facts, checkpoints on cadence through
 * the custody port (fails closed while custody is unprovisioned), runs the
 * live verifier on each chain (tenant chains and the platform chain) and
 * records and pages every break. It never repairs. A lease keeps concurrent
 * invocations from double-running. Excluded from the public OpenAPI surface;
 * it takes no input.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class AuditIntegrityCronController {
  private readonly logger = new Logger('AuditIntegrityCron');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUDIT_CHECKPOINT_SIGNER)
    private readonly signer: AuditCheckpointSigner,
    @Inject(AUDIT_CHECKPOINT_MIRROR)
    private readonly mirror: AuditCheckpointMirror,
    private readonly verify: AuditVerifyService,
    private readonly alerts: AuditIntegrityAlertService,
  ) {}

  @Get('audit-integrity')
  @ApiOkResponse({ type: AuditIntegrityPassSummaryDto })
  run(): Promise<AuditIntegrityPassSummaryDto> {
    return runAuditIntegrityPass({
      prisma: this.prisma,
      signer: this.signer,
      mirror: this.mirror,
      verify: this.verify,
      alerts: this.alerts,
      logger: this.logger,
    });
  }
}
