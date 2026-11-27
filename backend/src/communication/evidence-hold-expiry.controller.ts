import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  EVIDENCE_EXPIRY_BATCH_LIMIT,
  expireDueEvidenceHolds,
  EvidenceExpiryRunResultDto,
} from './evidence-hold-rules.helper';

/**
 * features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001): explicit expiry
 * treatment. Invoked by Vercel Cron (GET) behind CronSecretGuard and by the host
 * cron CLI (cron-jobs.ts). It accepts no tenant or hold parameter; each run appends
 * an expiry record for at most EVIDENCE_EXPIRY_BATCH_LIMIT time-limited holds past
 * hold_until. Holds and snapshots are append-only, so no evidence is deleted, and a
 * legal hold never expires by time. Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron/comm-evidence-expiry')
@UseGuards(CronSecretGuard)
export class EvidenceHoldExpiryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ type: EvidenceExpiryRunResultDto })
  run(): Promise<EvidenceExpiryRunResultDto> {
    return expireDueEvidenceHolds(
      this.prisma,
      new Date(),
      EVIDENCE_EXPIRY_BATCH_LIMIT,
    );
  }
}
