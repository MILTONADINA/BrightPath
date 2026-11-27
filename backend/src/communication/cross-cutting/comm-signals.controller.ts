import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { CommSignalReadingItemDto } from '../dto/comm-internal-cron-response.dto';
import { measureCommOutboxSignals } from './comm-signal-measure.helper';

/**
 * Internal signal read for the scheduler and the on-call role (FR-026 AC-011), behind
 * CronSecretGuard. It takes no parameter and returns aggregate ages with their owner,
 * threshold and runbook; never a tenant, school, recipient or content value. Excluded
 * from the public OpenAPI surface like the outbox drain.
 */
@ApiExcludeController()
@Controller('internal/cron/comm-signals')
@UseGuards(CronSecretGuard)
export class CommSignalsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ type: [CommSignalReadingItemDto] })
  read(): Promise<CommSignalReadingItemDto[]> {
    return measureCommOutboxSignals(this.prisma, new Date());
  }
}
