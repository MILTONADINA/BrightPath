import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import { CommOutboxWorkerService } from './comm-outbox-worker.service';
import { CommOutboxDrainResultDto } from '../dto/comm-internal-cron-response.dto';

/**
 * Internal outbox drain, invoked by Vercel Cron (GET) behind CronSecretGuard. It
 * accepts no tenant or row parameter; the worker claims by lease, so concurrent
 * invocations are safe. Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron/comm-outbox')
@UseGuards(CronSecretGuard)
export class CommOutboxDrainController {
  constructor(private readonly worker: CommOutboxWorkerService) {}

  @Get()
  @ApiOkResponse({ type: CommOutboxDrainResultDto })
  run(): Promise<CommOutboxDrainResultDto> {
    return this.worker.drain(50);
  }
}
