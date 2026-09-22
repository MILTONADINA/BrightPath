import { Controller, Get, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaService } from '../prisma/prisma.service';
import { cleanupExpiredEvents } from './event-feed-retention.helper';

@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class EventsCronController {
  private readonly logger = new Logger(EventsCronController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('event-feed-retention')
  async run() {
    const result = await cleanupExpiredEvents(this.prisma);
    this.logger.log(
      `event_feed_cleanup deleted=${result.deleted} backlog=${result.backlog} ` +
        `oldest_expired_at=${result.oldest_expired_at ?? 'none'}`,
    );
    return { ok: true as const, ...result };
  }
}
