import { Controller, Get, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { LibraryService } from './library.service';

/**
 * Scheduled release of lapsed holds (FR-019: expiry releases capacity, once).
 * Triggered by Vercel Cron via GET /api/v1/internal/cron/library-reservation-expiry
 * with the cron bearer; the sweep itself (a closed CONTROL_PLANE catalogue entry,
 * see LIBRARY_EXPIRY_SWEEP) is bounded, per-tenant and idempotent, and a lapsed
 * hold never blocks lending in the meantime because a loan and a new claim release
 * it themselves. Like every product route it answers 503 in a release-restricted
 * runtime until a release profile admits the library rows (BP-RELEASE-AC-001).
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class LibraryExpiryCronController {
  private readonly logger = new Logger(LibraryExpiryCronController.name);

  constructor(private readonly libraryService: LibraryService) {}

  @Get('library-reservation-expiry')
  async run() {
    const released = await this.libraryService.expireReservations();
    this.logger.log(
      JSON.stringify({ event: 'library.reservation.sweep', released }),
    );
    return { ok: true as const, released };
  }
}
