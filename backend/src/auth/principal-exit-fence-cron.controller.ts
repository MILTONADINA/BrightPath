import { Controller, Get, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { PrincipalExitFenceRunResponseDto } from './dto/principal-exit-fence-run-response.dto';

/** Fences processed per invocation; the next tick resumes whatever is left. */
export const EXIT_FENCE_BATCH = 50;

/**
 * Internal scheduled-task endpoint: run the staff exit fences whose effective
 * boundary has passed (FEATURE-30 FR-013, FR-017).
 *
 * GET /api/v1/internal/cron/principal-exit-fence — invoked by Vercel Cron
 * every 5 minutes (CronSecretGuard / CRON_SECRET bearer): an in-process @Cron
 * does not fire on request-scoped serverless functions. Each work item keeps
 * its own state, so an interrupted run resumes item by item on the next tick.
 * The log line carries counts only, never a fence or principal identifier.
 * Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class PrincipalExitFenceCronController {
  private readonly logger = new Logger(PrincipalExitFenceCronController.name);

  constructor(private readonly admin: PrincipalAccessAdminService) {}

  @Get('principal-exit-fence')
  @ApiOkResponse({ type: PrincipalExitFenceRunResponseDto })
  async run(): Promise<PrincipalExitFenceRunResponseDto> {
    const report = await this.admin.runDueExitFences(
      new Date(),
      EXIT_FENCE_BATCH,
    );
    const failed = report.fences.filter((f) => f.failed).length;
    if (report.ran > 0)
      this.logger.log(`exit fences run: ${report.ran}, failed: ${failed}`);
    return { ok: true, ...report };
  }
}
