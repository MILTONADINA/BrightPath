import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import {
  FilesUseOperationGate,
  FilesUseProfileGuard,
} from './files-use-profile.guard';
import { FilesCleanupService } from './files-cleanup.service';
import { DurableProcessCleanupResultDto } from './dto/files-use-cleanup.dto';

/**
 * POST /api/v1/internal/files/cleanup — FR-008 durable file cleanup.
 *
 * Internal: cron secret only, excluded from OpenAPI so it never reaches a
 * client SDK. The profile gate runs first, so while OWNER-FILE-001 holds the
 * route is denied before any stale-claim recovery, selection or claim.
 * Idempotency comes from the per-object claim CAS, not from a request key
 * (a scheduler sends none), hence @SkipIdempotency.
 */
@ApiExcludeController()
@Controller('internal/files')
@UseGuards(FilesUseProfileGuard, CronSecretGuard)
export class FilesCleanupController {
  constructor(private readonly cleanup: FilesCleanupService) {}

  @Post('cleanup')
  @HttpCode(HttpStatus.OK)
  @SkipIdempotency()
  @FilesUseOperationGate('cleanup')
  @ApiOkResponse({ type: DurableProcessCleanupResultDto })
  run(): Promise<DurableProcessCleanupResultDto> {
    return this.cleanup.runOnce();
  }
}
