import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import {
  FilesUseOperationGate,
  FilesUseProfileGuard,
} from './usage/files-use-profile.guard';
import { FilesCleanupService } from './usage/files-cleanup.service';
import { DurableProcessCleanupResultDto } from './usage/dto/files-use-cleanup.dto';
import {
  CronOperation,
  CronOperationAdmissionGuard,
} from '../common/guards/cron-operation-admission.guard';

/**
 * Legacy scheduled-task endpoint, migrated onto the feature 15 FR-008 cleanup
 * contract (current-state delta item 2: no parallel second file API).
 *
 * GET /api/v1/internal/cron/file-purge used to run the `file_records` reaper
 * (files-storage-gc.helper purgeExpiredFileObjects) directly. It is now a thin
 * alias of POST /internal/files/cleanup: the same FilesCleanupService runs
 * one claim-CAS reconciliation of one object. Vercel Cron can only issue GET,
 * which is why the alias exists at all.
 *
 * While OWNER-FILE-001 holds, the files-use profile gate denies this route
 * before any stale-claim recovery, selection or claim; the deployed cron entry
 * is to be removed from backend/vercel.json by the integrator (see the stage
 * notes). Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(FilesUseProfileGuard, CronSecretGuard, CronOperationAdmissionGuard)
export class FilesCronController {
  constructor(private readonly cleanup: FilesCleanupService) {}

  @Get('file-purge')
  @FilesUseOperationGate('cleanup')
  // Feature 95 FR-006: denied unless the active profile admits it.
  @CronOperation('file-purge')
  run(): Promise<DurableProcessCleanupResultDto> {
    return this.cleanup.runOnce();
  }
}
